import {
  ALL_CHAOS_SCENARIOS,
  type BaseChaosScenario,
  type ChaosRunResult,
  type ChaosRunnerOptions,
} from './scenarios.js';

export async function runChaosSuite(
  scenarios: BaseChaosScenario[] = ALL_CHAOS_SCENARIOS,
  options: ChaosRunnerOptions = {},
): Promise<ChaosRunResult[]> {
  const results: ChaosRunResult[] = [];
  for (const scenario of scenarios) {
    const res = await scenario.run(options);
    results.push(res);
  }
  return results;
}

if (typeof process !== 'undefined' && process.argv[1] && process.argv[1].endsWith('runner.ts')) {
  const dryRun = process.argv.includes('--dry-run');
  runChaosSuite(ALL_CHAOS_SCENARIOS, { dryRun })
    .then((results) => {
      console.log(JSON.stringify(results, null, 2));
      const failed = results.filter((r) => r.status === 'failed');
      process.exitCode = failed.length > 0 ? 1 : 0;
    })
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    });
}
