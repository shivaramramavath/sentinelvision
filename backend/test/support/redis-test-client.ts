import net from 'node:net';

function encodeCommand(args: string[]): string {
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
  if (prefix === ':') {
    return { value: Number(header), nextOffset: lineEnd + 2 };
  }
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
  if (prefix === '*') {
    const count = Number(header);
    if (count === -1) return { value: null, nextOffset: lineEnd + 2 };
    const items: unknown[] = [];
    let cursor = lineEnd + 2;
    for (let i = 0; i < count; i++) {
      const parsed = parseResp(buffer, cursor);
      if (!parsed) return null;
      items.push(parsed.value);
      cursor = parsed.nextOffset;
    }
    return { value: items, nextOffset: cursor };
  }
  throw new Error(`Unsupported RESP prefix: ${prefix}`);
}

export async function runRedisCommands(
  commands: string[][],
  host = process.env.REDIS_HOST ?? '127.0.0.1',
  port = Number(process.env.REDIS_PORT ?? 6379),
): Promise<unknown[]> {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port });
    const results: unknown[] = [];
    let buffer = Buffer.alloc(0);

    socket.on('connect', () => {
      for (const cmd of commands) {
        socket.write(encodeCommand(cmd));
      }
    });

    socket.on('data', (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk]);
      try {
        while (results.length < commands.length) {
          const parsed = parseResp(buffer, 0);
          if (!parsed) break;
          results.push(parsed.value);
          buffer = buffer.subarray(parsed.nextOffset);
        }
        if (results.length === commands.length) {
          socket.end();
          resolve(results);
        }
      } catch (err) {
        socket.destroy();
        reject(err);
      }
    });

    socket.on('error', (err) => {
      reject(err);
    });
  });
}
