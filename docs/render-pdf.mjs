// Renders the submission PDFs (A4) with headless Chrome:
// - docs/design-notes.pdf: docs/design-notes.md alone.
// - docs/technical-documentation.pdf: the form's single "Technical Documentation" upload.
//   A title page, then Part 1 (design notes) and Part 2 (docs/ai-evidence-summary.md), each starting on a new page.
// Usage: node docs/render-pdf.mjs
// Needs Google Chrome and network access to cdn.jsdelivr.net (marked, mermaid, github-markdown-css, pinned versions).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const docsDir = dirname(fileURLToPath(import.meta.url));
const repoUrl = 'https://github.com/JAN-commit/whitebank-lending';
const read = (name) => readFileSync(join(docsDir, name), 'utf8');
const version = JSON.parse(readFileSync(join(docsDir, '..', 'package.json'), 'utf8')).version;
const chrome =
  process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

// Relative links to other Markdown files do not work inside a PDF; point them at the repository.
const linkToRepo = (md) =>
  md.replace(/\]\((?!https?:|#)([^)\s]+\.md)\)/g, `](${repoUrl}/blob/main/docs/$1)`);

// The design notes open with a title block (h1, byline, rule); the combined PDF moves it to the title page.
const withoutTitleBlock = (md) => md.slice(md.indexOf('\n---\n') + 5);

const pageBreak = '\n\n<div class="page-break"></div>\n\n';

const titlePage = `<div class="title-page">

# WhiteBank Lending MVP

## Technical Documentation

John Andrei Nicolas · AI'm Ready Product Engineer Challenge

Repository: ${repoUrl}

Version ${version}

**Contents**

- Part 1. Product and Technical Design Notes: problem and scope, referred-loan journey, system view, application lifecycle, security boundaries, three technical decisions, limitations and next steps.
- Part 2. AI-Assisted Development and Verification Evidence: workflow diagram and summary (up to 500 words) of \`docs/ai-evidence-log.md\`.

</div>`;

const html = (source) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>WhiteBank Lending MVP - Technical Documentation</title>
<base href="${pathToFileURL(docsDir).href}/">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/github-markdown-css@5.5.1/github-markdown-light.min.css">
<style>
  @page { size: A4; margin: 14mm 14mm 16mm; }
  body { margin: 0; }
  .markdown-body { font-size: 10.5px; line-height: 1.42; max-width: none; }
  .markdown-body h1 { font-size: 20px; margin-top: 0; }
  .markdown-body h2 { font-size: 15px; margin-top: 14px; break-after: avoid; }
  .markdown-body table { font-size: 9.5px; display: table; width: 100%; }
  .markdown-body table th, .markdown-body table td { padding: 3px 6px; }
  .markdown-body tr, .markdown-body img, .mermaid { break-inside: avoid; }
  .markdown-body img { max-height: 330px; display: block; margin: 0 auto; }
  .mermaid svg { max-height: 360px; display: block; margin: 0 auto; }
  .markdown-body p, .markdown-body li { margin-bottom: 6px; }
  /* The marker takes no space, so a full page before it cannot push it onto an otherwise blank page. */
  .page-break { display: none; }
  .page-break + * { break-before: page; }
  .title-page { padding-top: 70mm; font-size: 13px; }
  .title-page h1 { font-size: 30px; border: none; }
  .title-page h2 { font-size: 20px; border: none; margin-top: 0; }
</style></head>
<body><article class="markdown-body" id="out"></article>
<script id="md" type="text/plain">${source.replace(/<\/script/gi, '<\\/script')}</script>
<script src="https://cdn.jsdelivr.net/npm/marked@12.0.2/marked.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/mermaid@10.9.1/dist/mermaid.min.js"></script>
<script>
  const out = document.getElementById('out');
  out.innerHTML = marked.parse(document.getElementById('md').textContent);
  out.querySelectorAll('pre code.language-mermaid').forEach((code) => {
    const div = document.createElement('div');
    div.className = 'mermaid';
    div.setAttribute('role', 'img');
    div.setAttribute('aria-label', code.textContent.trim());
    div.textContent = code.textContent;
    code.parentElement.replaceWith(div);
  });
  mermaid.initialize({ startOnLoad: false, theme: 'neutral' });
  mermaid.run();
</script></body></html>`;

const work = mkdtempSync(join(tmpdir(), 'submission-pdf-'));

function render(source, pdfName) {
  const htmlPath = join(work, pdfName.replace(/\.pdf$/, '.html'));
  writeFileSync(htmlPath, html(source));
  execFileSync(chrome, [
    '--headless=new',
    '--disable-gpu',
    '--allow-file-access-from-files',
    '--no-pdf-header-footer',
    '--virtual-time-budget=20000',
    `--print-to-pdf=${join(docsDir, pdfName)}`,
    htmlPath,
  ]);
  console.log(`Wrote docs/${pdfName} (HTML kept at ${htmlPath})`);
}

const designNotes = read('design-notes.md');
render(designNotes, 'design-notes.pdf');
render(
  [
    titlePage,
    `# Part 1. Product and Technical Design Notes\n\n${withoutTitleBlock(designNotes)}`,
    `# Part 2. ${linkToRepo(read('ai-evidence-summary.md')).replace(/^# /, '')}`,
  ].join(pageBreak),
  'technical-documentation.pdf',
);
