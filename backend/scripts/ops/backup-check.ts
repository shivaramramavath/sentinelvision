export interface RecoveryTarget {
  system: 'mongo' | 'pinecone' | 'cloudinary' | 'redis' | 'kafka';
  rpoMinutes: number;
  rtoMinutes: number;
  method: string;
}

export const RECOVERY_TARGETS: RecoveryTarget[] = [
  {
    system: 'mongo',
    rpoMinutes: 60,
    rtoMinutes: 30,
    method: 'MongoDB Atlas continuous/hourly snapshot restore',
  },
  {
    system: 'pinecone',
    rpoMinutes: 60,
    rtoMinutes: 45,
    method: 'Resumable rebuild-vectors.ts from Mongo + Cloudinary',
  },
  {
    system: 'cloudinary',
    rpoMinutes: 0,
    rtoMinutes: 15,
    method: 'Provider-replicated object storage with SHA-256 verification',
  },
  {
    system: 'redis',
    rpoMinutes: 1,
    rtoMinutes: 5,
    method: 'Disposable cache/sessions; rebuilds automatically on restart',
  },
  {
    system: 'kafka',
    rpoMinutes: 5,
    rtoMinutes: 15,
    method: 'MongoDB outbox relay replays uncommitted domain events',
  },
];

export interface BackupCheckResult {
  ok: boolean;
  ageMinutes: number | null;
  rpoMinutes: number;
  withinRpo: boolean;
  lastBackupAt: string | null;
}

export function checkBackupAge(params: {
  lastBackupAt?: Date | string | null;
  rpoMinutes?: number;
  now?: Date;
}): BackupCheckResult {
  const rpoMinutes = params.rpoMinutes ?? 60;
  const now = params.now ?? new Date();
  if (!params.lastBackupAt) {
    return {
      ok: false,
      ageMinutes: null,
      rpoMinutes,
      withinRpo: false,
      lastBackupAt: null,
    };
  }
  const dt =
    params.lastBackupAt instanceof Date
      ? params.lastBackupAt
      : new Date(params.lastBackupAt);
  const ageMinutes = Math.max(
    0,
    Math.round((now.getTime() - dt.getTime()) / 60_000),
  );
  const withinRpo = ageMinutes <= rpoMinutes;
  return {
    ok: withinRpo,
    ageMinutes,
    rpoMinutes,
    withinRpo,
    lastBackupAt: dt.toISOString(),
  };
}
