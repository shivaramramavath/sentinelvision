import { Inject, Injectable } from '@nestjs/common';
import { SECRET_BOX } from '../../cameras.tokens.js';
import type { CameraEntity } from '../../domain/entities/camera.entity.js';
import { CameraType } from '../../domain/enums/camera.enums.js';
import type {
  IIngestFactory,
  IngestDescriptor,
} from '../../domain/interfaces/camera-ingest-factory.interface.js';
import type { ISecretBox } from '../../domain/interfaces/secret-box.interface.js';

@Injectable()
export class CameraIngestFactory implements IIngestFactory {
  constructor(@Inject(SECRET_BOX) private readonly secretBox: ISecretBox) {}

  for(camera: CameraEntity): IngestDescriptor {
    if (camera.type === CameraType.Cctv) {
      return {
        kind: 'rtsp-pull',
        pathName: `cctv/${camera.id}`,
        ...(camera.rtspUrlEncrypted
          ? { sourceUrl: this.secretBox.decrypt(camera.rtspUrlEncrypted) }
          : {}),
      };
    }

    return {
      kind: 'webrtc-publish',
      pathName: `mobile/${camera.id}`,
    };
  }
}
