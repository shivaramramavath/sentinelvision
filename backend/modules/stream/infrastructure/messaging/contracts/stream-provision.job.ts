export type StreamProvisionAction = 'provision' | 'remove';

export interface StreamProvisionJob {
  action: StreamProvisionAction;
  cameraId: string;
  record?: boolean;
}
