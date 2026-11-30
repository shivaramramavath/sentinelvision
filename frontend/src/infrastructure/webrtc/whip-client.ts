import { BasePeerClient } from './base-peer-client';

export interface WhipStatsSnapshot {
  bitrateKbps: number;
  rttMs: number;
  packetLossPct: number;
  isRelayed?: boolean;
}

export interface IWhipClient {
  connect(params: {
    whipUrl: string;
    token: string;
    stream: MediaStream;
    iceServers?: RTCIceServer[];
    maxBitrateKbps?: number;
    onConnectionStateChange: (state: RTCPeerConnectionState) => void;
  }): Promise<void>;
  restartIce(): Promise<boolean>;
  applyQuality(params: {
    maxBitrate: number;
    width: number;
    height: number;
    fps: number;
    videoTrack?: MediaStreamTrack;
  }): Promise<void>;
  updateToken(token: string): void;
  getStats(): Promise<WhipStatsSnapshot>;
  disconnect(): void;
}

export class WhipClient extends BasePeerClient implements IWhipClient {
  private abortController: AbortController | null = null;
  private currentToken = '';
  private currentWhipUrl = '';
  private lastBytesSent = 0;
  private lastStatsTs = 0;

  async connect(params: {
    whipUrl: string;
    token: string;
    stream: MediaStream;
    iceServers?: RTCIceServer[];
    maxBitrateKbps?: number;
    onConnectionStateChange: (state: RTCPeerConnectionState) => void;
  }): Promise<void> {
    this.disconnect();
    this.abortController = new AbortController();
    this.currentToken = params.token;
    this.currentWhipUrl = params.whipUrl;
    this.lastBytesSent = 0;
    this.lastStatsTs = 0;

    const pc = this.createPeerConnection(
      params.iceServers && params.iceServers.length > 0
        ? { iceServers: params.iceServers }
        : undefined,
    );

    for (const track of params.stream.getTracks()) {
      const sender = pc.addTrack(track, params.stream);
      if (track.kind === 'video' && params.maxBitrateKbps) {
        const currentParams = sender.getParameters();
        if (!currentParams.encodings || currentParams.encodings.length === 0) {
          currentParams.encodings = [{}];
        }
        currentParams.encodings[0].maxBitrate = params.maxBitrateKbps * 1000;
        await sender.setParameters(currentParams).catch(() => undefined);
      }
    }

    pc.onconnectionstatechange = () => {
      params.onConnectionStateChange(pc.connectionState);
    };

    const offer = await pc.createOffer();
    await this.negotiateOffer(pc, offer);
  }

  async restartIce(): Promise<boolean> {
    if (!this.pc || !this.currentWhipUrl || !this.currentToken) {
      return false;
    }

    try {
      this.pc.restartIce();
      const offer = await this.pc.createOffer({ iceRestart: true });
      await this.negotiateOffer(this.pc, offer);
      return true;
    } catch {
      return false;
    }
  }

  async applyQuality(params: {
    maxBitrate: number;
    width: number;
    height: number;
    fps: number;
    videoTrack?: MediaStreamTrack;
  }): Promise<void> {
    if (this.pc) {
      const videoSender = this.pc.getSenders().find((s) => s.track?.kind === 'video');
      if (videoSender) {
        const senderParams = videoSender.getParameters();
        if (!senderParams.encodings || senderParams.encodings.length === 0) {
          senderParams.encodings = [{}];
        }
        senderParams.encodings[0].maxBitrate = params.maxBitrate;
        await videoSender.setParameters(senderParams).catch(() => undefined);
      }
    }

    if (params.videoTrack) {
      await params.videoTrack
        .applyConstraints({
          width: { ideal: params.width },
          height: { ideal: params.height },
          frameRate: { ideal: params.fps, max: params.fps },
        })
        .catch(() => undefined);
    }
  }

  updateToken(token: string): void {
    this.currentToken = token;
  }

  async getStats(): Promise<WhipStatsSnapshot> {
    if (!this.pc) {
      return { bitrateKbps: 0, rttMs: 0, packetLossPct: 0 };
    }

    const report = await this.pc.getStats();
    let bytesSent = 0;
    let rttMs = 0;
    let packetLossPct = 0;
    const now = Date.now();

    report.forEach((stat) => {
      if (stat.type === 'outbound-rtp' && stat.kind === 'video') {
        bytesSent = Number((stat as { bytesSent?: number }).bytesSent ?? 0);
      }
      if (stat.type === 'remote-inbound-rtp' && stat.kind === 'video') {
        const rttSec = Number((stat as { roundTripTime?: number }).roundTripTime ?? 0);
        rttMs = Math.round(rttSec * 1000);
        const fractionLost = Number((stat as { fractionLost?: number }).fractionLost ?? 0);
        packetLossPct = Math.round(fractionLost * 1000) / 10;
      }
    });

    let bitrateKbps = 0;
    if (this.lastStatsTs > 0 && now > this.lastStatsTs && bytesSent >= this.lastBytesSent) {
      const dtSec = (now - this.lastStatsTs) / 1000;
      bitrateKbps = Math.round(((bytesSent - this.lastBytesSent) * 8) / dtSec / 1000);
    }

    this.lastBytesSent = bytesSent;
    this.lastStatsTs = now;
    const isRelayed = await this.isUsingRelay();

    return { bitrateKbps, rttMs, packetLossPct, isRelayed };
  }

  disconnect(): void {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    this.closePeerConnection();
  }

  private async negotiateOffer(
    pc: RTCPeerConnection,
    offer: RTCSessionDescriptionInit,
  ): Promise<void> {
    await pc.setLocalDescription(offer);
    await this.waitForIceGathering(pc);

    const localSdp = pc.localDescription?.sdp ?? offer.sdp ?? '';
    const response = await fetch(this.currentWhipUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/sdp',
        Authorization: `Bearer ${this.currentToken}`,
      },
      body: localSdp,
      signal: this.abortController?.signal,
    });

    if (!response.ok) {
      throw new Error(`WHIP publish failed (${response.status})`);
    }

    const answerSdp = await response.text();
    await pc.setRemoteDescription({
      type: 'answer',
      sdp: answerSdp,
    });
  }
}
