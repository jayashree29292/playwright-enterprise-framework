const fs = require('fs');

function stripAnsi(text) {
  return String(text || '').replace(/\x1b\[[0-9;]*m/g, '');
}

function walk(suite, file, trail, out) {
  for (const spec of suite.specs || []) {
    const results = [];
    for (const t of spec.tests || []) {
      for (const r of t.results || []) {
        results.push({ status: r.status, error: r.error ? stripAnsi(r.error.message) : '' });
      }
    }
    out.push({ title: [...trail, spec.title].join(' > '), file: spec.file || file, results });
  }
  for (const child of suite.suites || []) {
    walk(child, file, [...trail, child.title], out);
  }
}

// Reads a Playwright json report and returns one entry per test with all its results
function loadSpecs(reportPath) {
  const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
  const all = [];
  for (const suite of report.suites || []) {
    walk(suite, suite.file, [], all);
  }

  // With --repeat-each the same test can appear more than once. Merge them so every run counts.
  const merged = new Map();
  for (const spec of all) {
    const key = spec.file + '::' + spec.title;
    if (merged.has(key)) {
      merged.get(key).results.push(...spec.results);
    } else {
      merged.set(key, { ...spec, results: [...spec.results] });
    }
  }
  return [...merged.values()];
}

module.exports = { loadSpecs, stripAnsi };
