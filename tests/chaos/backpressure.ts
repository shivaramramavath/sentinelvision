export interface BackpressureReport {
  maxQueueDepth: number;
  droppedStaleFrames: number;
  dlqMessages: number;
  bounded: boolean;
}

export function simulateBackpressure(
  incomingFrames: number,
  queueLimit = 100,
  poisonEvery = 50,
): BackpressureReport {
  let queueDepth = 0;
  let maxQueueDepth = 0;
  let droppedStaleFrames = 0;
  let dlqMessages = 0;

  for (let i = 1; i <= incomingFrames; i += 1) {
    if (queueDepth >= queueLimit) {
      droppedStaleFrames += 1;
    } else {
      queueDepth += 1;
      if (queueDepth > maxQueueDepth) maxQueueDepth = queueDepth;
    }

    if (i % poisonEvery === 0 && queueDepth > 0) {
      queueDepth -= 1;
      dlqMessages += 1;
    } else if (i % 2 === 0 && queueDepth > 0) {
      queueDepth -= 1;
    }
  }

  return {
    maxQueueDepth,
    droppedStaleFrames,
    dlqMessages,
    bounded: maxQueueDepth <= queueLimit && dlqMessages > 0,
  };
}
