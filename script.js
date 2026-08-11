const input = document.getElementById('input');
const output = document.getElementById('output');
const optLists = document.getElementById('optLists');
const optHyphen = document.getElementById('optHyphen');
const copyBtn = document.getElementById('copyBtn');
const clearBtn = document.getElementById('clearBtn');
const inMeta = document.getElementById('inMeta');
const outMeta = document.getElementById('outMeta');

// Lines that should start a new line of their own: bullets, numbered/lettered
// items, markdown headings and quotes.
const LIST_RE = /^(?:[•‣◦▪·]\s*\S|[-*+>]\s+\S|\(?\d{1,3}[.)]\s+\S|\(?[a-zA-Z][.)]\s+\S)/;
const HEADING_RE = /^#{1,6}\s+\S/;

function unwrap(text, keepLists, dehyphenate) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let para = '';

  const flush = () => { if (para) { out.push(para); para = ''; } };

  for (const raw of lines) {
    const line = raw.trim();

    if (!line) {                       // blank line = paragraph break
      flush();
      out.push('');
    } else if (keepLists && HEADING_RE.test(line)) {
      flush();                         // a heading stands alone
      out.push(line);
    } else if (keepLists && LIST_RE.test(line)) {
      flush();                         // a list item starts fresh, but still
      para = line;                     // absorbs its own wrapped lines
    } else if (!para) {
      para = line;
    } else if (dehyphenate && /[^\W\d_]-$/u.test(para)) {
      para = para.slice(0, -1) + line; // "exam-" + "ple" -> "example"
    } else {
      para += ' ' + line;
    }
  }
  flush();

  return out.join('\n')
    .replace(/\n{3,}/g, '\n\n')        // at most one blank line between paragraphs
    .replace(/^\n+|\n+$/g, '');
}

function stats(text) {
  if (!text) return '0 chars · 0 words · 0 lines';
  const words = text.match(/\S+/g);
  const n = (v) => v.toLocaleString();
  return `${n(text.length)} chars · ${n(words ? words.length : 0)} words · ${n(text.split('\n').length)} lines`;
}

function run() {
  output.value = unwrap(input.value, optLists.checked, optHyphen.checked);
  inMeta.textContent = stats(input.value);
  outMeta.textContent = stats(output.value);
}

async function copyOutput() {
  if (!output.value) return;
  try {
    await navigator.clipboard.writeText(output.value);
  } catch {
    output.select();                   // fallback for file:// and older browsers
    document.execCommand('copy');
    output.setSelectionRange(0, 0);
    output.blur();
  }
  copyBtn.textContent = 'Copied!';
  copyBtn.classList.add('done');
  setTimeout(() => {
    copyBtn.textContent = 'Copy';
    copyBtn.classList.remove('done');
  }, 1400);
}

input.addEventListener('input', run);
optLists.addEventListener('change', run);
optHyphen.addEventListener('change', run);
copyBtn.addEventListener('click', copyOutput);
clearBtn.addEventListener('click', () => { input.value = ''; run(); input.focus(); });

run();
