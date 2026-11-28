export type PeerConnectionLifecycleHandler = (state: RTCPeerConnectionState) => void;

export abstract class BasePeerClient {
  protected pc: RTCPeerConnection | null = null;

  protected createPeerConnection(
    config: RTCConfiguration = {
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    },
  ): RTCPeerConnection {
    this.closePeerConnection();
    const pc = new RTCPeerConnection(config);
    this.pc = pc;
    return pc;
  }

  protected async waitForIceGathering(pc: RTCPeerConnection, timeoutMs = 1500): Promise<void> {
    if (pc.iceGatheringState === 'complete') {
      return;
    }

    await new Promise<void>((resolve) => {
      const timer = window.setTimeout(() => {
        pc.removeEventListener('icegatheringstatechange', onChange);
        resolve();
      }, timeoutMs);

      const onChange = (): void => {
        if (pc.iceGatheringState === 'complete') {
          window.clearTimeout(timer);
          pc.removeEventListener('icegatheringstatechange', onChange);
          resolve();
        }
      };

      pc.addEventListener('icegatheringstatechange', onChange);
    });
  }

  protected closePeerConnection(): void {
    if (this.pc) {
      this.pc.ontrack = null;
      this.pc.onconnectionstatechange = null;
      this.pc.oniceconnectionstatechange = null;
      this.pc.close();
      this.pc = null;
    }
  }
}
