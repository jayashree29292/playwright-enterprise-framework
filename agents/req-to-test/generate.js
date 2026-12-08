const fs = require('fs');
const path = require('path');

const MAX_FILE_CHARS = 4000;

function read(file) {
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8').slice(0, MAX_FILE_CHARS) : '';
}

async function main() {
  const ticketArg = process.argv[2];
  if (!ticketArg) {
    console.error('Usage: node agents/req-to-test/generate.js requirements/HB-101.txt');
    process.exit(1);
  }

  // Guardrail 1: the agent only reads tickets from the requirements folder
  const ticketPath = path.resolve(ticketArg);
  if (!ticketPath.startsWith(path.resolve('requirements') + path.sep)) {
    console.error('Ticket must live inside the requirements folder');
    process.exit(1);
  }
  if (!fs.existsSync(ticketPath)) {
    console.error('Ticket file not found: ' + ticketArg);
    process.exit(1);
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error('Set ANTHROPIC_API_KEY first');
    process.exit(1);
  }

  const rules = fs.readFileSync(path.join(__dirname, 'rules.md'), 'utf8');
  const ticket = fs.readFileSync(ticketPath, 'utf8').slice(0, 3000);

  // The agent can only build on what already exists in the framework
  const contextFiles = [
    'fixtures/index.ts',
    'utils/testData.ts',
    ...fs.readdirSync('pages').filter((f) => f.endsWith('.ts')).map((f) => 'pages/' + f),
    'tests/ui/rooms.spec.ts',
  ];
  const context = contextFiles.map((f) => '--- ' + f + '\n' + read(f)).join('\n\n');

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
      max_tokens: 4000,
      system: rules,
      messages: [
        {
          role: 'user',
          content: 'Ticket:\n\n' + ticket + '\n\nExisting framework files:\n\n' + context,
        },
      ],
    }),
  });

  if (!res.ok) {
    console.error('API error ' + res.status + ': ' + (await res.text()));
    process.exit(1);
  }

  const data = await res.json();
  let code = data.content[0].text;
  code = code.replace(/^\x60{3}(?:typescript|ts)?\n/, '').replace(/\n\x60{3}\s*$/, '');

  // Guardrail 2: check the generated code before it is accepted
  const problems = [];
  if (!code.includes('fixtures/index')) problems.push('does not import from fixtures/index');
  if (!/\btest(\.fixme)?\(/.test(code)) problems.push('has no tests');
  ['child_process', 'require(', 'eval(', "from 'fs'", 'from "fs"'].forEach((bad) => {
    if (code.includes(bad)) problems.push('contains ' + bad);
  });
  if (problems.length > 0) {
    console.error('Generated code rejected: ' + problems.join(', '));
    process.exit(1);
  }

  const keyMatch = fs.readFileSync(ticketPath, 'utf8').match(/^Key:\s*(\S+)/m);
  const key = (keyMatch ? keyMatch[1] : path.basename(ticketPath, path.extname(ticketPath))).replace(/[^\w-]/g, '');

  fs.mkdirSync('tests/generated', { recursive: true });
  const outFile = path.join('tests', 'generated', key + '.spec.ts');
  const header = '// Written by the req-to-test agent from ' + ticketArg + '. A human must review this before it counts as real coverage.\n';
  fs.writeFileSync(outFile, header + code + '\n');
  console.log('Test written to ' + outFile);
}

main();
