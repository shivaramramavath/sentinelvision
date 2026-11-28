import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const scriptPath = path.resolve('infra/scripts/create-topics.sh');
const bashCandidates =
  process.platform === 'win32' ? ['C:\\Program Files\\Git\\bin\\bash.exe', 'bash'] : ['bash'];

const bashBin =
  bashCandidates.find((candidate) => candidate === 'bash' || fs.existsSync(candidate)) ?? 'bash';

const result = spawnSync(bashBin, [scriptPath], {
  stdio: 'inherit',
  env: { ...process.env, MSYS_NO_PATHCONV: '1' },
});

process.exit(result.status ?? 1);
