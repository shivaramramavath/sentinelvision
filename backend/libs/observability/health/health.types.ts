export type IsoDate = string;

export interface HealthResponse {
  status: 'ok';
  service: 'api';
  time: IsoDate;
}
