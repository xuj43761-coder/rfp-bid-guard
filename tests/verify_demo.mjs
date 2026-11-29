import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const required = [
  'index.html', 'styles.css', 'app.js', 'README.md',
  'sample/rfp.md', 'sample/matrix.json', 'sample/demo-data.js',
  'templates/compliance-matrix.csv', 'templates/compliance-matrix.md',
  'templates/go-no-go.md', 'templates/ai-prompts.md',
  'tests/build_sample.mjs', 'tests/verify_demo.mjs',
];
const contents = new Map(await Promise.all(required.map(async (name) => [
  name, await readFile(new URL(name, root), 'utf8'),
])));
const check = (message) => process.stdout.write(`PASS ${message}\n`);
assert.ok([...contents.values()].every((value) => value.trim()));
check(`${required.length} required files exist and are nonempty`);

const html = contents.get('index.html');
const css = contents.get('styles.css');
const app = contents.get('app.js');
const source = contents.get('sample/rfp.md');
const rows = JSON.parse(contents.get('sample/matrix.json'));
const severities = new Set(['Disqualifier', 'Deduction', 'Evidence Needed']);
const fields = ['id', 'category', 'severity', 'page', 'section', 'requirement', 'verbatim_quote', 'required_proof', 'go_no_go'];
assert.ok(rows.length >= 12);
assert.equal(new Set(rows.map((row) => row.id)).size, rows.length);
assert.deepEqual(new Set(rows.map((row) => row.severity)), severities);
rows.forEach((row) => {
  assert.deepEqual(Object.keys(row).sort(), [...fields].sort());
  assert.ok(Number.isInteger(row.page) && row.page > 0);
  for (const field of fields.filter((key) => key !== 'page')) {
    assert.ok(typeof row[field] === 'string' && row[field].trim(), `${row.id} is missing ${field}`);
  }
});
check(`${rows.length} unique matrix rows with all required fields and all 3 severities`);

// Independently verify each exact quote in its original page and section.
const pageBlocks = new Map([...source.matchAll(/^## Page (\d+)\r?\n([\s\S]*?)(?=^## Page |$(?![\s\S]))/gm)]
  .map(([, number, body]) => [Number(number), body]));
assert.deepEqual([...pageBlocks.keys()], [1, 2, 3, 4]);
for (const row of rows) {
  const sections = [...(pageBlocks.get(row.page) ?? '').matchAll(/^### (\d+\.\d+) [^\r\n]+\r?\n([\s\S]*?)(?=^### |$(?![\s\S]))/gm)];
  const [, , body] = sections.find(([, section]) => section === row.section) ?? [];
  assert.ok(body?.split(/\r?\n/).includes(row.verbatim_quote), `${row.id}: exact quote absent on page ${row.page}, section ${row.section}`);
}
const weights = [...rows.find(({ section }) => section === '3.1').verbatim_quote.matchAll(/(\d+) points/g)];
assert.equal(weights.length, 5);
assert.equal(weights.reduce((total, [, value]) => total + Number(value), 0), 100);
assert.match(source, /Fictional procurement sample/);
check(`${rows.length}/${rows.length} verbatim quotes match the original page and section across 4 pages, and scoring totals 100`);

const expectedScripts = ['sample/demo-data.js', 'app.js'];
const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
assert.deepEqual(scripts.map(([, attrs, body]) => {
  assert.equal(body.trim(), '');
  return attrs.match(/\bsrc="([^"]+)"/)?.[1];
}), expectedScripts);
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
assert.equal(new Set(ids).size, ids.length, 'Duplicate HTML IDs');
for (const [, url] of html.matchAll(/\b(?:href|src|action|poster|srcset)="([^"]+)"/gi)) {
  if (url === 'data:,') continue;
  if (url.startsWith('#')) {
    assert.ok(ids.includes(url.slice(1)), `Broken fragment: ${url}`);
  } else {
    assert.match(url, /^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.[a-z]+$/);
    assert.ok(contents.has(url), `Unverified asset: ${url}`);
  }
}
assert.doesNotMatch(html, /<(?:iframe|object|embed|base)\b|\son[a-z]+\s*=/i);
assert.doesNotMatch(css, /@import|url\s*\(/i);
assert.doesNotMatch(app, /https?:|\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|localStorage|sessionStorage)\b/i);
assert.match(html, /default-src 'none'; script-src 'self'; style-src 'self'; img-src data:; base-uri 'none'; form-action 'none'/);
check('All page links and assets resolve locally, with no external references, tracking scripts, or network submission');

for (const phrase of [
  '$79', '$149', 'Single Team Pack', 'Consultant Multi-Client Pack',
  'Early Access · Priced Interest Check', 'self-serve digital downloads',
  'No bid writing, managed uploads, or payment card collection',
  'no win or contract award guarantees',
  'No confidential RFP upload to a third-party server is required',
]) {
  assert.ok(html.includes(phrase), `Missing pricing or boundary copy: ${phrase}`);
}
assert.match(app, /const INTENT_MAILTO = 'xuj43761@gmail.com';/);
assert.match(app, /mailto:/);
assert.match(app, /Nothing was sent/);
assert.doesNotMatch(html, /type="(?:file|email|password)"/i);
check('Both USD prices, package boundaries, confidential-file workflow, and empty mailto configuration are present');

const templateCsvFields = contents.get('templates/compliance-matrix.csv').trim().split(',');
const templateMarkdownFields = contents.get('templates/compliance-matrix.md')
  .split('\n').find((line) => line.startsWith('| Requirement ID')).split('|').slice(1, -1)
  .map((field) => field.trim().toLowerCase().replace('go/no-go', 'go_no_go').replace('due time zone', 'due timezone').replaceAll(' ', '_'));
assert.deepEqual(templateCsvFields, templateMarkdownFields);
const review = contents.get('templates/go-no-go.md');
const prompts = contents.get('templates/ai-prompts.md');
assert.ok(['Go', 'Hold', 'No-Go'].every((decision) => review.includes(`**${decision}**`)));
assert.equal([...prompts.matchAll(/^```text$/gm)].length, 2);
for (const term of [/offline/i, /verbatim/i, /page/i]) assert.match(prompts, term);
check('CSV and Markdown templates align, with Go/Hold/No-Go and 2 offline citation prompts');

for (const name of [...expectedScripts, 'tests/build_sample.mjs', 'tests/verify_demo.mjs']) {
  execFileSync(process.execPath, ['--check', fileURLToPath(new URL(name, root))]);
}
execFileSync(process.execPath, [fileURLToPath(new URL('tests/build_sample.mjs', root)), '--check']);
check('JavaScript syntax is valid and the browser data matches both canonical sample files');
process.stdout.write('7/7 checks passed.\n');
