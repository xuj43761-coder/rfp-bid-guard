'use strict';

// Set only after a real recipient is approved. Leave empty for a local preview.
const INTENT_MAILTO = 'xuj43761@gmail.com';
const { rows, sections } = window.RFP_DEMO;
const $ = (id) => document.getElementById(id);
const filters = [...document.querySelectorAll('[data-filter]')];
const matrixList = $('matrix-rows');
const severityClasses = {
  Disqualifier: 'disqualifier',
  Deduction: 'deduction',
  'Evidence Needed': 'evidence-needed',
};
const plans = {
  single: 'Single Team Pack ($79 USD)',
  consultant: 'Consultant Multi-Client Pack ($149 USD)',
};
let activeId;

$('hero-count').textContent = rows.length;
$('hero-gates').textContent = rows.filter((row) => row.severity === 'Disqualifier').length;
$('hero-pages').textContent = new Set(rows.map((row) => row.page)).size;

function selectRow(row, moveFocus = false) {
  activeId = row.id;
  for (const button of matrixList.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.id === activeId));
  }
  const section = sections[row.section];
  $('source-title').textContent = row.requirement;
  $('source-location').textContent = `Page ${row.page} · § ${row.section}`;
  $('source-quote').textContent = row.verbatim_quote;
  $('source-proof').textContent = row.required_proof;
  $('source-decision').textContent = row.go_no_go;
  $('source-context').open = false;
  const heading = document.createElement('p');
  const sectionTitle = document.createElement('strong');
  sectionTitle.textContent = section.title;
  heading.append(sectionTitle);
  const paragraphs = section.paragraphs.map((text) => {
    const paragraph = document.createElement('p');
    if (text === row.verbatim_quote) {
      const highlight = document.createElement('mark');
      highlight.textContent = text;
      paragraph.append(highlight);
    } else {
      paragraph.textContent = text;
    }
    return paragraph;
  });
  $('source-paragraphs').replaceChildren(heading, ...paragraphs);
  if (moveFocus) {
    $('source-title').focus({ preventScroll: true });
    $('source').scrollIntoView({ block: 'nearest' });
  }
}

function showRows(severity) {
  for (const button of filters) {
    button.setAttribute('aria-pressed', String(button.dataset.filter === severity));
  }
  const matching = severity === 'All' ? rows : rows.filter((row) => row.severity === severity);
  const listItems = matching.map((row) => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.id = row.id;
    button.setAttribute('aria-controls', 'source');
    const description = document.createElement('span');
    const title = document.createElement('span');
    title.className = 'row-title';
    title.textContent = row.requirement;
    const meta = document.createElement('span');
    meta.className = 'row-meta';
    meta.textContent = `${row.id} · ${row.category} · p. ${row.page}`;
    description.append(title, meta);
    const badge = document.createElement('span');
    badge.className = `severity ${severityClasses[row.severity]}`;
    badge.textContent = row.severity;
    button.append(description, badge);
    button.addEventListener('click', (event) => {
      // Move to the evidence on narrow layouts or when activated by keyboard.
      selectRow(row, event.detail === 0 || window.matchMedia('(max-width: 650px)').matches);
    });
    item.append(button);
    return item;
  });
  matrixList.replaceChildren(...listItems);
  matrixList.scrollTop = 0;
  $('results-count').textContent = `${matching.length} of ${rows.length} requirements`;
  selectRow(matching.find((row) => row.id === activeId) ?? matching[0]);
}

for (const button of filters) {
  button.addEventListener('click', () => showRows(button.dataset.filter));
}
showRows('All');

const exportColumns = [
  ['ID', 'id'],
  ['Category', 'category'],
  ['Severity', 'severity'],
  ['Requirement', 'requirement'],
  ['Page', 'page'],
  ['Section', 'section'],
  ['Verbatim Quote', 'verbatim_quote'],
  ['Required Proof', 'required_proof'],
  ['Go/No-Go Check', 'go_no_go'],
];
const exportTable = [
  exportColumns.map(([label]) => label),
  ...rows.map((row) => exportColumns.map(([, key]) => row[key])),
];
const markdownRow = (cells) => '| ' + cells.map((cell) => String(cell).replaceAll('|', '\\|')).join(' | ') + ' |';
const markdown = [
  '# RFP-2026-CLD-041 — Fictional Compliance & Risk Matrix',
  '',
  markdownRow(exportTable[0]),
  markdownRow(exportColumns.map(() => '---')),
  ...exportTable.slice(1).map(markdownRow),
  '',
].join('\n');

$('copy-md').addEventListener('click', async () => {
  const fallback = $('manual-copy');
  try {
    await navigator.clipboard.writeText(markdown);
    fallback.hidden = true;
    $('export-status').textContent = `Copied ${rows.length} requirements as Markdown.`;
  } catch {
    fallback.hidden = false;
    const field = $('manual-markdown');
    field.value = markdown;
    field.focus();
    field.select();
    $('export-status').textContent = 'Select and copy the Markdown using your keyboard or device.';
  }
});

$('download-csv').addEventListener('click', () => {
  const csv = exportTable.map(
    (row) => row.map((value) => '"' + String(value).replaceAll('"', '""') + '"').join(','),
  ).join('\r\n') + '\r\n';
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'rfp-guard-sample-matrix.csv';
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  $('export-status').textContent = `CSV download started for all ${rows.length} requirements.`;
});

const intentPlan = $('intent-plan');
const intentTiming = $('intent-timing');
const intentPreview = $('intent-preview');
const intentStatus = $('intent-status');
if (INTENT_MAILTO) {
  $('interest-note').textContent = 'Open a draft in your email app and send it when ready. This step does not place an order.';
  $('intent-action').textContent = 'Open email draft';
}
function clearInterestPreview() {
  intentPreview.hidden = true;
  intentStatus.textContent = '';
}
$('intent-form').addEventListener('change', clearInterestPreview);
for (const button of document.querySelectorAll('.choose-plan')) {
  button.addEventListener('click', () => {
    intentPlan.value = button.dataset.plan;
    clearInterestPreview();
    intentPlan.focus();
    $('interest').scrollIntoView({ block: 'nearest' });
  });
}
$('intent-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const selectedPlan = plans[intentPlan.value];
  const subject = `Early access interest — ${selectedPlan}`;
  const body = `I’m interested in the ${selectedPlan}.\nNext bid deadline: ${intentTiming.value}.\nPlease let me know when the toolkit becomes available.`;
  if (INTENT_MAILTO) {
    window.location.href = `mailto:${INTENT_MAILTO}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    intentStatus.textContent = 'Email draft requested. Send it from your email app to register interest.';
    return;
  }
  const message = $('intent-message');
  message.value = `${subject}\n\n${body}`;
  intentPreview.hidden = false;
  message.focus();
  message.select();
  intentStatus.textContent = 'Message prepared for copying. Nothing was sent.';
});
