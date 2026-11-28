import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const [, , ...args] = process.argv;
if (args.length === 0) {
  console.error('Usage: node scripts/run-ml.mjs <module> [args...]');
  process.exit(1);
}

const isWin = process.platform === 'win32';
const venvPython = path.resolve('ml-service', '.venv', isWin ? 'Scripts/python.exe' : 'bin/python');
const pythonBin = fs.existsSync(venvPython) ? venvPython : isWin ? 'python' : 'python3';

const result = spawnSync(pythonBin, ['-m', ...args], {
  stdio: 'inherit',
  cwd: path.resolve('ml-service'),
});

process.exit(result.status ?? 1);
