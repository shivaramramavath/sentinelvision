export type PeerConnectionLifecycleHandler = (state: RTCPeerConnectionState) => void;

export interface IceServersResponse {
  iceServers: RTCIceServer[];
  ttlSec: number;
}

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

  async isUsingRelay(): Promise<boolean> {
    if (!this.pc) return false;
    try {
      const report = await this.pc.getStats();
      const candidateTypes = new Map<string, string>();
      let selectedPair: { localCandidateId?: string; remoteCandidateId?: string } | null = null;

      report.forEach((stat) => {
        if (stat.type === 'local-candidate' || stat.type === 'remote-candidate') {
          const ct = (stat as { candidateType?: string }).candidateType;
          if (ct) candidateTypes.set(stat.id, ct);
        }
        if (stat.type === 'candidate-pair') {
          const pair = stat as {
            state?: string;
            nominated?: boolean;
            localCandidateId?: string;
            remoteCandidateId?: string;
          };
          if (pair.nominated || pair.state === 'succeeded') {
            selectedPair = pair;
          }
        }
      });

      if (!selectedPair) return false;
      const pair = selectedPair as { localCandidateId?: string; remoteCandidateId?: string };
      return (
        candidateTypes.get(pair.localCandidateId ?? '') === 'relay' ||
        candidateTypes.get(pair.remoteCandidateId ?? '') === 'relay'
      );
    } catch {
      return false;
    }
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
