const fs = require('fs');
const path = require('path');
const { askClaude } = require('../shared/claude');
const { loadSpecs } = require('../shared/playwright-report');

const MAX_FLAKY = 6;

function firstLine(text) {
  return String(text).split('\n').find((l) => l.trim().length > 0) || '(no error text)';
}

async function main() {
  const reportPath = process.argv[2] || path.join('agent-reports', 'results.json');
  if (!fs.existsSync(reportPath)) {
    console.error('Report not found: ' + reportPath);
    console.error('Create it with:\n  PLAYWRIGHT_JSON_OUTPUT_NAME=agent-reports/results.json npx playwright test --repeat-each=5 --reporter=json,list');
    process.exit(1);
  }

  // Step 1 is plain counting. No AI is needed to know which tests are flaky.
  const rows = [];
  for (const s of loadSpecs(reportPath)) {
    const runs = s.results.filter((r) => r.status !== 'skipped');
    if (runs.length === 0) continue;
    const passed = runs.filter((r) => r.status === 'passed').length;
    const errors = [...new Set(runs.filter((r) => r.status !== 'passed').map((r) => firstLine(r.error)))];
    const verdict = passed === runs.length ? 'stable' : passed === 0 ? 'always fails' : 'flaky';
    rows.push({ title: s.title, file: s.file, runs: runs.length, passed, verdict, errors });
  }

  let report = '# Flaky test analysis\n\n';
  report += '| Test | Runs | Passed | Verdict |\n|---|---|---|---|\n';
  for (const r of rows) {
    report += '| ' + r.title + ' | ' + r.runs + ' | ' + r.passed + ' | ' + r.verdict + ' |\n';
  }

  const flaky = rows.filter((r) => r.verdict === 'flaky').slice(0, MAX_FLAKY);
  report += '\nFlaky: ' + rows.filter((r) => r.verdict === 'flaky').length +
    '. Always failing: ' + rows.filter((r) => r.verdict === 'always fails').length +
    '. Stable: ' + rows.filter((r) => r.verdict === 'stable').length + '.\n';

  // Step 2 asks Claude to explain only the flaky ones
  if (flaky.length > 0 && process.env.ANTHROPIC_API_KEY) {
    const rules = fs.readFileSync(path.join(__dirname, 'rules.md'), 'utf8');
    const user = flaky
      .map((f) =>
        'Test: ' + f.title + '\nFile: ' + f.file + '\nPassed ' + f.passed + ' of ' + f.runs +
        ' runs\nDistinct errors:\n- ' + f.errors.map((e) => e.slice(0, 300)).join('\n- '))
      .join('\n\n---\n\n');
    const answer = await askClaude({ system: rules, user, maxTokens: 2500 });
    report += '\n## Likely causes (AI draft, check against the trace)\n\n' + answer + '\n';
  } else if (flaky.length > 0) {
    report += '\nSet ANTHROPIC_API_KEY to also get likely causes for the flaky tests.\n';
  } else {
    report += '\nNo flaky tests found in this report.\n';
  }

  fs.mkdirSync('agent-reports', { recursive: true });
  const outFile = path.join('agent-reports', 'flaky-report.md');
  fs.writeFileSync(outFile, report);
  console.log(report);
  console.log('Report saved to ' + outFile);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
