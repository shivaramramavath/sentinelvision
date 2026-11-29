import { Inject, Injectable, Logger } from '@nestjs/common';
import { APP_CONFIG } from '../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../libs/configuration/env.schema.js';
import { SECRET_BOX } from '../../../cameras/cameras.tokens.js';
import { CameraType } from '../../../cameras/domain/enums/camera.enums.js';
import type { ISecretBox } from '../../../cameras/domain/interfaces/secret-box.interface.js';
import type {
  EnsureCameraPathsInput,
  IStreamServer,
  PathStatus,
  StreamPaths,
} from '../../domain/interfaces/stream-server.interface.js';
import { buildCameraStreamPaths } from '../../domain/value-objects/stream-paths.vo.js';

interface MediaMtxPathConfig {
  source?: string;
  sourceOnDemand?: boolean;
  record?: boolean;
  runOnReady?: string;
  runOnReadyRestart?: boolean;
}

interface MediaMtxPathInfo {
  ready?: boolean;
  readers?: unknown[];
  bytesReceived?: number;
}

@Injectable()
export class MediaMtxAdapter implements IStreamServer {
  private readonly logger = new Logger(MediaMtxAdapter.name);
  private readonly apiBaseUrl: string;
  private readonly rtspInternalBase: string;
  private readonly serviceToken: string;

  constructor(
    @Inject(APP_CONFIG) config: AppConfig,
    @Inject(SECRET_BOX) private readonly secretBox: ISecretBox,
  ) {
    this.apiBaseUrl = config.MEDIAMTX_API_URL.replace(/\/+$/, '');
    this.rtspInternalBase = config.MEDIAMTX_RTSP_INTERNAL_URL.replace(
      /\/+$/,
      '',
    );
    this.serviceToken = config.STREAM_SERVICE_TOKEN;
  }

  async ensureCameraPaths(input: EnsureCameraPathsInput): Promise<StreamPaths> {
    const paths = buildCameraStreamPaths(input.id);

    const ingestConfig: MediaMtxPathConfig = {
      record: input.record,
    };

    if (input.type === CameraType.Cctv) {
      if (!input.encryptedSourceUrl) {
        throw new Error(
          `CCTV camera ${input.id} is missing encrypted RTSP source`,
        );
      }
      ingestConfig.source = this.secretBox.decrypt(input.encryptedSourceUrl);
      ingestConfig.sourceOnDemand = false;
    } else {
      // Mobile WebRTC / RTSP publishers push directly to the ingest path.
      ingestConfig.source = 'publisher';
    }

    const tokenQuery = `token=${encodeURIComponent(this.serviceToken)}`;
    const ingestRtspUrl = `${this.rtspInternalBase}/${paths.ingest}?${tokenQuery}`;
    const aiRtspUrl = `${this.rtspInternalBase}/${paths.ai}?${tokenQuery}`;

    const previewConfig: MediaMtxPathConfig = {
      source: ingestRtspUrl,
      sourceOnDemand: true,
      record: false,
    };

    // Derived AI substream: transcodes ingest to 960x540 @ 5fps when ingest becomes ready (only if AI-eligible).
    const aiEnabled = input.aiEnabled ?? true;
    if (aiEnabled) {
      const aiConfig: MediaMtxPathConfig = {
        source: 'publisher',
        record: false,
      };
      ingestConfig.runOnReady =
        `ffmpeg -hide_banner -loglevel error -rtsp_transport tcp -i "${ingestRtspUrl}" ` +
        `-vf scale=960:540 -r 5 -an -c:v libx264 -preset ultrafast -tune zerolatency ` +
        `-f rtsp -rtsp_transport tcp "${aiRtspUrl}"`;
      ingestConfig.runOnReadyRestart = true;

      await this.upsertPath(paths.ingest, ingestConfig);
      await this.upsertPath(paths.preview, previewConfig);
      await this.upsertPath(paths.ai, aiConfig);
    } else {
      await this.upsertPath(paths.ingest, ingestConfig);
      await this.upsertPath(paths.preview, previewConfig);
      await this.deletePath(paths.ai);
    }

    this.logger.log(
      `Provisioned MediaMTX paths for camera ${input.id}: ${paths.ingest}, ${paths.preview}, ${paths.ai}`,
    );

    return paths;
  }

  async removeCameraPaths(id: string): Promise<void> {
    const paths = buildCameraStreamPaths(id);
    await Promise.all([
      this.deletePath(paths.ai),
      this.deletePath(paths.preview),
      this.deletePath(paths.ingest),
    ]);
    this.logger.log(`Removed MediaMTX paths for camera ${id}`);
  }

  async disableAiPath(id: string): Promise<void> {
    const paths = buildCameraStreamPaths(id);
    await this.deletePath(paths.ai);
    this.logger.log(`Disabled MediaMTX AI path for camera ${id}`);
  }

  async kickPublisher(path: string): Promise<void> {
    const encoded = encodeURIComponent(path);
    try {
      const infoRes = await fetch(
        `${this.apiBaseUrl}/v3/paths/get/${encoded}`,
        { method: 'GET' },
      );
      if (infoRes.ok) {
        const info = (await infoRes.json()) as {
          source?: { type?: string; id?: string };
        };
        if (info.source?.id && info.source.type === 'webRTCSession') {
          await fetch(
            `${this.apiBaseUrl}/v3/webrtcsessions/kick/${encodeURIComponent(info.source.id)}`,
            { method: 'POST' },
          ).catch(() => undefined);
        } else if (info.source?.id && info.source.type === 'rtspSession') {
          await fetch(
            `${this.apiBaseUrl}/v3/rtspsessions/kick/${encodeURIComponent(info.source.id)}`,
            { method: 'POST' },
          ).catch(() => undefined);
        }
      }
    } catch {
      // Fall through to path deletion which also terminates active publishers.
    }

    await this.deletePath(path);
    this.logger.log(`Kicked active publisher on MediaMTX path ${path}`);
  }

  async getPathStatus(path: string): Promise<PathStatus> {
    const res = await fetch(
      `${this.apiBaseUrl}/v3/paths/get/${encodeURIComponent(path)}`,
      { method: 'GET' },
    );

    if (res.status === 404) {
      return { ready: false, readers: 0, bytesReceived: 0 };
    }

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(
        `MediaMTX getPathStatus(${path}) failed (${res.status}): ${body}`,
      );
    }

    const data = (await res.json()) as MediaMtxPathInfo;
    return {
      ready: Boolean(data.ready),
      readers: Array.isArray(data.readers) ? data.readers.length : 0,
      bytesReceived: Number(data.bytesReceived ?? 0),
    };
  }

  private async upsertPath(
    name: string,
    config: MediaMtxPathConfig,
  ): Promise<void> {
    const encoded = encodeURIComponent(name);
    const addRes = await fetch(
      `${this.apiBaseUrl}/v3/config/paths/add/${encoded}`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(config),
      },
    );

    if (addRes.ok) {
      return;
    }

    if (addRes.status === 400 || addRes.status === 409) {
      const replaceRes = await fetch(
        `${this.apiBaseUrl}/v3/config/paths/replace/${encoded}`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(config),
        },
      );
      if (replaceRes.ok) {
        return;
      }
      const errBody = await replaceRes.text().catch(() => '');
      throw new Error(
        `MediaMTX replace path ${name} failed (${replaceRes.status}): ${errBody}`,
      );
    }

    const errBody = await addRes.text().catch(() => '');
    throw new Error(
      `MediaMTX add path ${name} failed (${addRes.status}): ${errBody}`,
    );
  }

  private async deletePath(name: string): Promise<void> {
    const encoded = encodeURIComponent(name);
    const res = await fetch(
      `${this.apiBaseUrl}/v3/config/paths/delete/${encoded}`,
      { method: 'DELETE' },
    );

    if (res.ok || res.status === 404) {
      return;
    }

    const errBody = await res.text().catch(() => '');
    throw new Error(
      `MediaMTX delete path ${name} failed (${res.status}): ${errBody}`,
    );
  }
}
