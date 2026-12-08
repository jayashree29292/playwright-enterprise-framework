const fs = require('fs');
const path = require('path');
const { askClaude } = require('../shared/claude');

async function main() {
  const ticketArg = process.argv[2];
  if (!ticketArg) {
    console.error('Usage: node agents/requirement-review/review.js requirements/HB-101.txt');
    process.exit(1);
  }

  // Guardrail: the agent only reads tickets from the requirements folder
  const ticketPath = path.resolve(ticketArg);
  if (!ticketPath.startsWith(path.resolve('requirements') + path.sep)) {
    console.error('Ticket must live inside the requirements folder');
    process.exit(1);
  }
  if (!fs.existsSync(ticketPath)) {
    console.error('Ticket file not found: ' + ticketArg);
    process.exit(1);
  }

  const rules = fs.readFileSync(path.join(__dirname, 'rules.md'), 'utf8');
  const ticket = fs.readFileSync(ticketPath, 'utf8').slice(0, 3000);
  const answer = await askClaude({ system: rules, user: 'Ticket:\n\n' + ticket, maxTokens: 1500 });

  const keyMatch = ticket.match(/^Key:\s*(\S+)/m);
  const key = (keyMatch ? keyMatch[1] : path.basename(ticketPath, path.extname(ticketPath))).replace(/[^\w-]/g, '');

  fs.mkdirSync('agent-reports', { recursive: true });
  const outFile = path.join('agent-reports', key + '-review.md');
  const header = '# Requirement review for ' + key + '\n\nAI draft. The QA engineer decides which points to raise with the product owner.\n\n';
  fs.writeFileSync(outFile, header + answer + '\n');
  console.log(answer);
  console.log('\nReview saved to ' + outFile);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
