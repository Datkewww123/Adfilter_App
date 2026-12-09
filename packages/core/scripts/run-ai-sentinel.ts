import fs from 'node:fs';
import path from 'node:path';
import {
  HISTORICAL_DRY_RUN_INCIDENTS,
  normalizeHost,
  runHistoricalDryRun,
} from '../src/index';

interface CliOptions {
  targetDomain?: string;
  outputPath?: string;
}

function parseArgs(argv: readonly string[]): CliOptions {
  let targetDomain: string | undefined;
  let outputPath: string | undefined;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--domain' && argv[i + 1]) {
      targetDomain = normalizeHost(argv[i + 1]!);
      i += 1;
    } else if (arg === '--output' && argv[i + 1]) {
      outputPath = argv[i + 1];
      i += 1;
    }
  }

  return { targetDomain, outputPath };
}

function main(): void {
  const options = parseArgs(process.argv.slice(2));
  const incidents = options.targetDomain
    ? HISTORICAL_DRY_RUN_INCIDENTS.filter(
        (item) => normalizeHost(item.targetDomain) === options.targetDomain,
      )
    : HISTORICAL_DRY_RUN_INCIDENTS;

  const summary = runHistoricalDryRun(incidents);

  if (options.outputPath) {
    const resolved = path.resolve(process.cwd(), options.outputPath);
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
    fs.writeFileSync(resolved, JSON.stringify(summary, null, 2), 'utf8');
  }

  console.log(
    `AI Sentinel Dry-Run -> days=${summary.totalDays}, accepted=${summary.acceptedCount}, rejected=${summary.rejectedCount}, matchedExpectations=${summary.allMatchedExpectations}`,
  );

  if (!summary.allMatchedExpectations) {
    process.exitCode = 1;
  }
}

main();
