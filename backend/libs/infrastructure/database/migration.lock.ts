import crypto from 'node:crypto';
import net from 'node:net';

export const MIGRATE_LOCK_KEY = 'lock:migrate';
export const MIGRATE_LOCK_TTL_MS = 10 * 60 * 1000;

function encodeResp(args: string[]): string {
  const parts = [`*${args.length}\r\n`];
  for (const arg of args) {
    const buf = Buffer.from(arg, 'utf8');
    parts.push(`$${buf.length}\r\n${arg}\r\n`);
  }
  return parts.join('');
}

function parseResp(
  buffer: Buffer,
  offset = 0,
): { value: unknown; nextOffset: number } | null {
  if (offset >= buffer.length) return null;
  const lineEnd = buffer.indexOf('\r\n', offset);
  if (lineEnd === -1) return null;
  const prefix = String.fromCharCode(buffer[offset]);
  const header = buffer.subarray(offset + 1, lineEnd).toString('utf8');

  if (prefix === '+' || prefix === '-') {
    if (prefix === '-') throw new Error(`Redis error: ${header}`);
    return { value: header, nextOffset: lineEnd + 2 };
  }
  if (prefix === ':') return { value: Number(header), nextOffset: lineEnd + 2 };
  if (prefix === '$') {
    const len = Number(header);
    if (len === -1) return { value: null, nextOffset: lineEnd + 2 };
    const start = lineEnd + 2;
    const end = start + len;
    if (end + 2 > buffer.length) return null;
    return {
      value: buffer.subarray(start, end).toString('utf8'),
      nextOffset: end + 2,
    };
  }
  throw new Error(`Unsupported RESP prefix: ${prefix}`);
}

async function execRedis(
  host: string,
  port: number,
  args: string[],
): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port });
    let buffer = Buffer.alloc(0);

    socket.on('connect', () => {
      socket.write(encodeResp(args));
    });
    socket.on('data', (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk]);
      try {
        const parsed = parseResp(buffer, 0);
        if (parsed) {
          socket.end();
          resolve(parsed.value);
        }
      } catch (err) {
        socket.destroy();
        reject(err);
      }
    });
    socket.on('error', reject);
  });
}

export class RedisMigrationLock {
  constructor(
    private readonly host: string,
    private readonly port: number,
  ) {}

  async acquire(
    key = MIGRATE_LOCK_KEY,
    ttlMs = MIGRATE_LOCK_TTL_MS,
  ): Promise<string | null> {
    const token = crypto.randomUUID();
    const res = await execRedis(this.host, this.port, [
      'SET',
      key,
      token,
      'NX',
      'PX',
      String(ttlMs),
    ]);
    return res === 'OK' ? token : null;
  }

  async release(token: string, key = MIGRATE_LOCK_KEY): Promise<void> {
    const lua =
      "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end";
    await execRedis(this.host, this.port, ['EVAL', lua, '1', key, token]);
  }
}
