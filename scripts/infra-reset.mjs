import { spawnSync } from 'node:child_process';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

const rl = readline.createInterface({ input, output });
const answer = await rl.question(
  'This will stop infrastructure containers and DELETE all volumes (Redis & Kafka data).\nType "RESET" to confirm: ',
);
rl.close();

if (answer.trim() !== 'RESET') {
  console.log('Aborted. No containers or volumes were removed.');
  process.exit(1);
}

const result = spawnSync('docker', ['compose', '-f', 'infra/docker-compose.yml', 'down', '-v'], {
  stdio: 'inherit',
});

process.exit(result.status ?? 1);
