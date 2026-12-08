const fs = require('fs');
const path = require('path');
const { askClaude } = require('../shared/claude');
const { loadSpecs } = require('../shared/playwright-report');

const MAX_FAILURES = 8;
const MAX_ERROR_CHARS = 1500;

async function main() {
  const reportPath = process.argv[2] || path.join('agent-reports', 'results.json');
  if (!fs.existsSync(reportPath)) {
    console.error('Report not found: ' + reportPath);
    console.error('Create it with:\n  PLAYWRIGHT_JSON_OUTPUT_NAME=agent-reports/results.json npx playwright test --reporter=json,list');
    process.exit(1);
  }

  const failed = loadSpecs(reportPath).filter((s) => {
    const last = s.results[s.results.length - 1];
    return last && (last.status === 'failed' || last.status === 'timedOut');
  });

  if (failed.length === 0) {
    console.log('No failures in ' + reportPath + '. Nothing to analyse.');
    return;
  }

  const rules = fs.readFileSync(path.join(__dirname, 'rules.md'), 'utf8');
  const batch = failed.slice(0, MAX_FAILURES);
  const user = batch
    .map((f, i) => {
      const last = f.results[f.results.length - 1];
      return (
        'Failure ' + (i + 1) + '\nTest: ' + f.title + '\nFile: ' + f.file +
        '\nAttempts: ' + f.results.length + '\nError:\n' + last.error.slice(0, MAX_ERROR_CHARS)
      );
    })
    .join('\n\n---\n\n');

  const answer = await askClaude({ system: rules, user, maxTokens: 3000 });

  fs.mkdirSync('agent-reports', { recursive: true });
  const outFile = path.join('agent-reports', 'failure-analysis.md');
  let header = '# Failure analysis\n\nAI draft. Check each classification against the trace before acting on it.\n\n';
  header += 'Failures in report: ' + failed.length + '. Analysed: ' + batch.length + '.\n\n';
  fs.writeFileSync(outFile, header + answer + '\n');
  console.log(answer);
  console.log('\nAnalysis saved to ' + outFile);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
