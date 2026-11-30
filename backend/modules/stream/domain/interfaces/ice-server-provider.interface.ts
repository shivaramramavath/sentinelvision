export interface IceServerEntry {
  urls: string[];
  username?: string;
  credential?: string;
}

export interface IceServersResponse {
  iceServers: IceServerEntry[];
  ttlSec: number;
}

export interface IIceServerProvider {
  getIceServers(userId: string): IceServersResponse;
}
