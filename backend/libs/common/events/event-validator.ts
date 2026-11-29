import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import Ajv2020Module, { type ValidateFunction } from 'ajv/dist/2020.js';
import addFormatsModule from 'ajv-formats';

const Ajv2020 = ((
  Ajv2020Module as unknown as { default?: typeof Ajv2020Module }
).default ?? Ajv2020Module) as unknown as new (
  opts: Record<string, unknown>,
) => {
  compile: (schema: unknown) => ValidateFunction;
};

const addFormats = ((
  addFormatsModule as unknown as { default?: typeof addFormatsModule }
).default ?? addFormatsModule) as unknown as (ajv: unknown) => void;

export interface EventEnvelope {
  schemaVersion: number;
  eventId: string;
  ts: number;
}

export type FramesRawV1 = EventEnvelope & {
  schemaVersion: 1;
  cameraId: string;
  seq: number;
  redisKey: string;
  width: number;
  height: number;
};

export type TracksUpdatedV1 = EventEnvelope & {
  schemaVersion: 1;
  cameraId: string;
  trackId: string;
  frameSeq: number;
  bbox: { x: number; y: number; w: number; h: number };
  confidence: number;
};

export type MatchesCandidateV1 = EventEnvelope & {
  schemaVersion: 1;
  caseId: string;
  trackId: string;
  cameraId: string;
  scores: {
    face: number;
    reid: number;
    temporal: number;
    camera: number;
  };
  probability: number;
  band: 'low' | 'medium' | 'high';
  modalities: Array<'face' | 'reid'>;
  modelVersion: string;
  explanation?: Record<string, unknown>;
  cropKeys?: string[];
  evidence?: Record<string, unknown>;
  verification?: {
    runnerUpMargin?: number;
    framesAboveThreshold?: number;
    conflicts?: string[];
    trail?: {
      prevSightingId?: string | null;
      faceSim?: number | null;
      reidSim?: number | null;
      elapsedSec?: number | null;
      bodyTrusted?: boolean;
    } | null;
    quality?: Record<string, number>;
  };
};

export type CandidatesEmittedV1 = EventEnvelope & {
  schemaVersion: 1;
  candidateId: string;
  caseId: string;
  cameraId: string;
  trackId: string;
  decision: 'AUTO_ACCEPT' | 'NEEDS_HUMAN' | 'DISCARD';
  probability: number;
};

export type CameraEventsV1 = EventEnvelope & {
  schemaVersion: 1;
  cameraId: string;
  eventType: 'ONLINE' | 'OFFLINE' | 'CONFIG_UPDATED' | 'CONSENT_CHANGED';
};

export type AuditEventsV1 = EventEnvelope & {
  schemaVersion: 1;
  actorId: string;
  action: string;
  resourceType: string;
  resourceId: string;
  metadata?: Record<string, unknown>;
};

export interface EventValidationResult {
  valid: boolean;
  errors: string[];
}

export interface IEventValidator {
  validate(topic: string, payload: unknown): EventValidationResult;
  assertValid<T>(topic: string, payload: unknown): T;
}

export class EventValidationError extends Error {
  constructor(
    public readonly topic: string,
    public readonly errors: string[],
  ) {
    super(`Invalid event payload for "${topic}": ${errors.join('; ')}`);
    this.name = 'EventValidationError';
  }
}

function resolveDefaultSchemasDir(): string {
  const candidates = [
    resolve(process.cwd(), 'contracts/events'),
    resolve(process.cwd(), '../contracts/events'),
  ];
  for (const dir of candidates) {
    try {
      if (readdirSync(dir).some((f) => f.endsWith('.json'))) {
        return dir;
      }
    } catch {
      // Try next candidate
    }
  }
  return candidates[1];
}

export class AjvEventValidator implements IEventValidator {
  private readonly validators = new Map<string, ValidateFunction>();

  constructor(schemasDir: string = resolveDefaultSchemasDir()) {
    const ajv = new Ajv2020({ allErrors: true, strict: false });
    addFormats(ajv);

    const files = readdirSync(schemasDir).filter((f) => f.endsWith('.json'));
    for (const file of files) {
      const schema = JSON.parse(
        readFileSync(resolve(schemasDir, file), 'utf8'),
      ) as { $id?: string };
      const topic = schema.$id ?? file.replace(/\.json$/, '');
      const validateFn = ajv.compile(schema);
      this.validators.set(topic, validateFn);
      // Also allow lookup by base topic name when v1 is implied
      const baseTopic = topic.replace(/\.v\d+$/, '');
      if (!this.validators.has(baseTopic)) {
        this.validators.set(baseTopic, validateFn);
      }
    }
  }

  validate(topic: string, payload: unknown): EventValidationResult {
    const validateFn = this.validators.get(topic);
    if (!validateFn) {
      return {
        valid: false,
        errors: [`No schema registered for topic "${topic}"`],
      };
    }

    const ok = validateFn(payload);
    if (ok) {
      return { valid: true, errors: [] };
    }

    const errors = (validateFn.errors ?? []).map((e) =>
      `${e.instancePath || '/'} ${e.message ?? 'invalid'}`.trim(),
    );
    return { valid: false, errors };
  }

  assertValid<T>(topic: string, payload: unknown): T {
    const result = this.validate(topic, payload);
    if (!result.valid) {
      throw new EventValidationError(topic, result.errors);
    }
    return payload as T;
  }
}
