import { BasePeerClient } from './base-peer-client';

export class WhepOfflineError extends Error {
  constructor(message = 'Stream is currently offline') {
    super(message);
    this.name = 'WhepOfflineError';
  }
}

export interface IWhepClient {
  connect(params: {
    whepUrl: string;
    token: string;
    iceServers?: RTCIceServer[];
    onTrack: (stream: MediaStream) => void;
    onConnectionStateChange: (state: RTCPeerConnectionState) => void;
  }): Promise<void>;
  disconnect(): void;
}

export class WhepClient extends BasePeerClient implements IWhepClient {
  private abortController: AbortController | null = null;

  async connect(params: {
    whepUrl: string;
    token: string;
    iceServers?: RTCIceServer[];
    onTrack: (stream: MediaStream) => void;
    onConnectionStateChange: (state: RTCPeerConnectionState) => void;
  }): Promise<void> {
    this.disconnect();
    this.abortController = new AbortController();

    const pc = this.createPeerConnection(
      params.iceServers && params.iceServers.length > 0
        ? { iceServers: params.iceServers }
        : undefined,
    );
    const remoteStream = new MediaStream();

    pc.addTransceiver('video', { direction: 'recvonly' });
    pc.addTransceiver('audio', { direction: 'recvonly' });

    pc.ontrack = (event) => {
      if (event.streams[0]) {
        params.onTrack(event.streams[0]);
      } else {
        remoteStream.addTrack(event.track);
        params.onTrack(remoteStream);
      }
    };

    pc.onconnectionstatechange = () => {
      params.onConnectionStateChange(pc.connectionState);
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await this.waitForIceGathering(pc);

    const localSdp = pc.localDescription?.sdp ?? offer.sdp ?? '';
    const response = await fetch(params.whepUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/sdp',
        Authorization: `Bearer ${params.token}`,
      },
      body: localSdp,
      signal: this.abortController.signal,
    });

    if (response.status === 404 || response.status === 503) {
      this.disconnect();
      throw new WhepOfflineError('Camera stream is offline');
    }

    if (!response.ok) {
      this.disconnect();
      throw new Error(`WHEP negotiation failed (${response.status})`);
    }

    const answerSdp = await response.text();
    await pc.setRemoteDescription({
      type: 'answer',
      sdp: answerSdp,
    });
  }

  disconnect(): void {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    this.closePeerConnection();
  }
}
