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


/* ------------------------------------------------------------------ *
 * View switch                                                         *
 * ------------------------------------------------------------------ */

const tabs = document.querySelectorAll('.tab');
const views = {
  unwrap: [document.getElementById('headUnwrap'), document.getElementById('unwrapOptions'), document.getElementById('unwrapView')],
  diff:   [document.getElementById('headDiff'), document.getElementById('diffView')],
};
const TITLES = { unwrap: 'Paragraph Unwrap', diff: 'Diff Checker' };

function showView(name) {
  const view = views[name] ? name : 'unwrap';
  for (const [key, nodes] of Object.entries(views)) {
    for (const node of nodes) node.hidden = key !== view;
  }
  for (const tab of tabs) tab.classList.toggle('is-active', tab.dataset.view === view);
  document.title = TITLES[view];
}

for (const tab of tabs) {
  tab.addEventListener('click', () => {
    const view = tab.dataset.view;
    showView(view);
    history.replaceState(null, '', view === 'unwrap' ? location.pathname + location.search : '#diff');
  });
}

showView(location.hash === '#diff' ? 'diff' : 'unwrap');
window.addEventListener('hashchange', () => showView(location.hash === '#diff' ? 'diff' : 'unwrap'));


/* ------------------------------------------------------------------ *
 * Diff checker                                                        *
 *                                                                     *
 * Compares the two blocks character by character, ignoring every kind *
 * of whitespace and ignoring letter case. Characters written that are *
 * not in the original are "extra" (red); characters in the original   *
 * that were not written are "missing" (green).                        *
 * ------------------------------------------------------------------ */

const origText = document.getElementById('origText');
const userText = document.getElementById('userText');
const origMeta = document.getElementById('origMeta');
const userMeta = document.getElementById('userMeta');
const checkBtn = document.getElementById('checkBtn');
const diffSummary = document.getElementById('diffSummary');
const diffMsg = document.getElementById('diffMsg');
const diffResult = document.getElementById('diffResult');
const diffOut = document.getElementById('diffOut');
const findings = document.getElementById('findings');

const MAX_EDITS = 2000;                // beyond this the two blocks are unrelated
const EQ = 0, DEL = -1, INS = 1;

// Strip whitespace, fold case, but remember where every kept character sat in
// the text it came from, so results can be reported at real positions.
function prep(text) {
  const cmp = [], raw = [], start = [], end = [];
  let i = 0;
  for (const ch of text) {
    if (ch.trim()) {
      cmp.push(ch.toLowerCase());
      raw.push(ch);
      start.push(i);
      end.push(i + ch.length);
    }
    i += ch.length;
  }
  return { cmp, raw, start, end, n: cmp.length };
}

// Myers' O(ND) diff. Returns the edit trace, or null past the edit ceiling.
function myers(a, b, maxD) {
  const N = a.length, M = b.length;
  const max = Math.min(maxD, N + M);
  const off = max;
  const v = new Int32Array(2 * max + 2);
  const trace = [];

  for (let d = 0; d <= max; d++) {
    trace.push(v.slice(off - d, off + d + 1));   // state before this round
    for (let k = -d; k <= d; k += 2) {
      let x;
      if (k === -d || (k !== d && v[off + k - 1] < v[off + k + 1])) x = v[off + k + 1];
      else x = v[off + k - 1] + 1;
      let y = x - k;
      while (x < N && y < M && a[x] === b[y]) { x++; y++; }
      v[off + k] = x;
      if (x >= N && y >= M) return { trace, d };
    }
  }
  return null;
}

// Walk the trace back to a flat list of edit steps, in forward order.
function backtrack(trace, d, N, M) {
  const ops = [];
  let x = N, y = M;

  for (let dd = d; dd > 0; dd--) {
    const v = trace[dd];               // index k is stored at k + dd
    const k = x - y;
    const prevK = (k === -dd || (k !== dd && v[k - 1 + dd] < v[k + 1 + dd])) ? k + 1 : k - 1;
    const prevX = v[prevK + dd];
    const prevY = prevX - prevK;

    while (x > prevX && y > prevY) { x--; y--; ops.push(EQ); }
    if (prevK === k + 1) { y--; ops.push(INS); } else { x--; ops.push(DEL); }
    x = prevX; y = prevY;
  }
  while (x > 0 && y > 0) { x--; y--; ops.push(EQ); }

  ops.reverse();
  return ops;
}

// A shortest edit script can usually be written several equally short ways:
// deleting "wo t" from "one t|wo t|hree" costs exactly what deleting "two "
// from "one |two |three" costs. Nudge each block to whichever of its equivalent
// positions sits on a word boundary, so a missing word is reported as a word
// instead of as a slice across two of them.

function edgeScore(text, from, to) {
  const before = from > 0 ? text[from - 1] : '';
  const after = to < text.length ? text[to] : '';
  return (before && before.trim() ? 0 : 2) + (after && after.trim() ? 0 : 2);
}

function pointScore(text, at) {
  const before = at > 0 ? text[at - 1] : '';
  const after = at < text.length ? text[at] : '';
  return (before && before.trim() ? 0 : 1) + (after && after.trim() ? 0 : 1);
}

function slide(groups, A, B, aText, bText) {
  const MAX_SHIFT = 40;

  for (let i = 0; i < groups.length; i++) {
    const g = groups[i], prev = groups[i - 1], next = groups[i + 1];
    const miss = g.type === 'missing';

    // A block may not slide into its neighbours.
    const aLow = prev ? (prev.type === 'missing' ? prev.aEnd : prev.aAt) : 0;
    const bLow = prev ? (prev.type === 'missing' ? prev.bAt : prev.bEnd) : 0;
    const aHigh = next ? (next.type === 'missing' ? next.aStart : next.aAt) : A.n;
    const bHigh = next ? (next.type === 'missing' ? next.bAt : next.bStart) : B.n;

    const own = miss ? A : B;                    // side the block sits in
    const other = miss ? B : A;                  // side it is anchored against
    const ownText = miss ? aText : bText;
    const otherText = miss ? bText : aText;
    const ownLow = miss ? aLow : bLow, ownHigh = miss ? aHigh : bHigh;
    const otherLow = miss ? bLow : aLow, otherHigh = miss ? bHigh : aHigh;

    const s = miss ? g.aStart : g.bStart;
    const e = miss ? g.aEnd : g.bEnd;
    const p = miss ? g.bAt : g.aAt;

    const score = (ss, ee, pp) =>
      edgeScore(ownText, own.start[ss], own.end[ee - 1]) +
      pointScore(otherText, pp < other.n ? other.start[pp] : otherText.length);

    let best = 0, bestScore = score(s, e, p);

    for (let d = 1, x = s, y = e, q = p; d <= MAX_SHIFT; d++) {
      if (y >= ownHigh || q >= otherHigh || own.cmp[y] !== own.cmp[x]) break;
      x++; y++; q++;
      const sc = score(x, y, q);
      if (sc > bestScore) { bestScore = sc; best = d; }
    }
    for (let d = 1, x = s, y = e, q = p; d <= MAX_SHIFT; d++) {
      if (x <= ownLow || q <= otherLow || own.cmp[x - 1] !== own.cmp[y - 1]) break;
      x--; y--; q--;
      const sc = score(x, y, q);
      if (sc > bestScore) { bestScore = sc; best = -d; }
    }

    if (!best) continue;
    if (miss) { g.aStart += best; g.aEnd += best; g.bAt += best; }
    else { g.bStart += best; g.bEnd += best; g.aAt += best; }
  }
}

function compare(aText, bText) {
  const A = prep(aText), B = prep(bText);

  let head = 0;                        // shared opening run
  while (head < A.n && head < B.n && A.cmp[head] === B.cmp[head]) head++;
  let tail = 0;                        // shared closing run
  while (tail < A.n - head && tail < B.n - head && A.cmp[A.n - 1 - tail] === B.cmp[B.n - 1 - tail]) tail++;

  const aMid = A.cmp.slice(head, A.n - tail);
  const bMid = B.cmp.slice(head, B.n - tail);

  const groups = [];
  let approx = false;
  const path = aMid.length && bMid.length ? myers(aMid, bMid, MAX_EDITS) : { trace: null, d: 0 };

  if (!path) {                         // too far apart to align meaningfully
    approx = true;
    if (aMid.length) groups.push({ type: 'missing', aStart: head, aEnd: A.n - tail, bAt: head });
    if (bMid.length) groups.push({ type: 'extra', bStart: head, bEnd: B.n - tail, aAt: head });
  } else {
    const ops = path.trace
      ? backtrack(path.trace, path.d, aMid.length, bMid.length)
      : new Array(aMid.length).fill(DEL).concat(new Array(bMid.length).fill(INS));

    let ai = head, bi = head, open = null;
    for (const op of ops) {
      if (op === EQ) { ai++; bi++; open = null; }
      else if (op === DEL) {
        if (open && open.type === 'missing' && open.aEnd === ai) open.aEnd = ai + 1;
        else groups.push(open = { type: 'missing', aStart: ai, aEnd: ai + 1, bAt: bi });
        ai++;
      } else {
        if (open && open.type === 'extra' && open.bEnd === bi) open.bEnd = bi + 1;
        else groups.push(open = { type: 'extra', bStart: bi, bEnd: bi + 1, aAt: ai });
        bi++;
      }
    }
  }

  slide(groups, A, B, aText, bText);

  // Characters that matched but were typed in a different case.
  let caseOnly = 0;
  let ai = 0, bi = 0;
  for (const g of groups) {
    const stop = g.type === 'missing' ? g.aStart : g.aAt;
    while (ai < stop) { if (A.raw[ai] !== B.raw[bi]) caseOnly++; ai++; bi++; }
    if (g.type === 'missing') { ai = g.aEnd; } else { bi = g.bEnd; }
  }
  while (ai < A.n && bi < B.n) { if (A.raw[ai] !== B.raw[bi]) caseOnly++; ai++; bi++; }

  return { A, B, groups, approx, caseOnly };
}

/* ---- rendering ---- */

const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

function lineStarts(text) {
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') starts.push(i + 1);
  return starts;
}

function where(starts, i) {
  let lo = 0, hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid] <= i) lo = mid; else hi = mid - 1;
  }
  return `char ${(i + 1).toLocaleString()} · line ${lo + 1}, col ${i - starts[lo] + 1}`;
}

// A one-line excerpt around the spot, with the offending text marked.
function snippet(text, from, to, insert) {
  const PAD = 32;
  const a = Math.max(0, from - PAD), b = Math.min(text.length, to + PAD);
  const flat = (s) => esc(s.replace(/\s+/g, ' '));
  const mid = insert != null ? insert : text.slice(from, to);
  const cls = insert != null ? 'missing' : 'extra';
  return (a > 0 ? '…' : '') + flat(text.slice(a, from)) +
         `<mark class="${cls}">${flat(mid)}</mark>` +
         flat(text.slice(to, b)) + (b < text.length ? '…' : '');
}

function say(text, kind) {
  diffMsg.textContent = text;
  diffMsg.className = 'note' + (kind ? ' ' + kind : '');
  diffMsg.hidden = !text;
}

function checkDiff() {
  // NFC so that an accent typed as a combining mark matches the same letter
  // pasted pre-composed — they look identical, so they should not read as a diff.
  const a = origText.value.normalize('NFC'), b = userText.value.normalize('NFC');

  if (!a.trim() || !b.trim()) {
    diffResult.hidden = true;
    diffSummary.textContent = '';
    say(!a.trim() && !b.trim() ? 'Paste both blocks first.'
      : !a.trim() ? 'The original block is empty.' : 'Your block is empty — everything is missing.');
    return;
  }

  const { A, B, groups, approx, caseOnly } = compare(a, b);
  const aStarts = lineStarts(a), bStarts = lineStarts(b);
  const missing = groups.filter((g) => g.type === 'missing').length;
  const extra = groups.length - missing;

  diffSummary.innerHTML =
    `<b>${groups.length}</b> difference${groups.length === 1 ? '' : 's'} · ` +
    `<span class="n-missing">${missing} missing</span> · ` +
    `<span class="n-extra">${extra} extra</span>` +
    (caseOnly ? ` · ${caseOnly} case-only (ignored)` : '');

  if (!groups.length) {
    diffOut.innerHTML = '';
    findings.innerHTML = '';
    diffResult.hidden = true;
    say('No character differences — the two blocks match' +
        (caseOnly ? `, apart from ${caseOnly} letter${caseOnly === 1 ? '' : 's'} typed in a different case` : '') +
        '. Spacing and line breaks are ignored.', 'ok');
    return;
  }

  say(approx
    ? 'The two blocks are too far apart to align character by character, so the whole differing stretch is reported as one block.'
    : '', approx ? 'warn' : '');

  // Your text, with extra characters struck through in red and the missing
  // ones spliced in green exactly where they belong.
  let html = '', cursor = 0, n = 0;
  const rows = [];

  for (const g of groups) {
    n++;
    if (g.type === 'extra') {
      const from = B.start[g.bStart], to = B.end[g.bEnd - 1];
      const text = b.slice(from, to);
      html += esc(b.slice(cursor, from)) +
              `<mark class="extra" id="m${n}" data-n="${n}">${esc(text)}</mark>`;
      cursor = to;
      rows.push({ n, type: 'extra', text,
        where: `in your text at ${where(bStarts, from)}`,
        ctx: snippet(b, from, to, null) });
    } else {
      const from = A.start[g.aStart], to = A.end[g.aEnd - 1];
      const text = a.slice(from, to);
      const at = g.bAt < B.n ? B.start[g.bAt] : b.length;
      const cut = Math.max(cursor, at);
      html += esc(b.slice(cursor, cut)) +
              `<mark class="missing" id="m${n}" data-n="${n}">${esc(text)}</mark>`;
      cursor = cut;
      rows.push({ n, type: 'missing', text,
        where: `write it in your text at ${where(bStarts, cut)} — original: ${where(aStarts, from)}`,
        ctx: snippet(b, cut, cut, text) });
    }
  }
  html += esc(b.slice(cursor));

  diffOut.innerHTML = html;
  findings.innerHTML = rows.map((r) => `
    <li><button type="button" class="finding" data-mark="m${r.n}">
      <span class="row1">
        <span class="badge ${r.type}">${r.n}. ${r.type}</span>
        <span class="chars ${r.type}">"${esc(r.text.replace(/\s+/g, ' '))}"</span>
        <span class="where">${r.where}</span>
      </span>
      <span class="ctx">${r.ctx}</span>
    </button></li>`).join('');

  diffResult.hidden = false;
}

findings.addEventListener('click', (e) => {
  const btn = e.target.closest('.finding');
  if (!btn) return;
  const mark = document.getElementById(btn.dataset.mark);
  if (!mark) return;
  mark.scrollIntoView({ block: 'center', behavior: 'smooth' });
  mark.classList.remove('flash');
  void mark.offsetWidth;               // restart the animation
  mark.classList.add('flash');
});

function diffMetas() {
  origMeta.textContent = stats(origText.value);
  userMeta.textContent = stats(userText.value);
}

function markStale() {
  diffMetas();
  if (diffResult.hidden && !diffSummary.textContent) return;
  diffResult.hidden = true;
  diffSummary.textContent = '';
  say('Text changed — click “Check diff” again.');
}

checkBtn.addEventListener('click', checkDiff);
origText.addEventListener('input', markStale);
userText.addEventListener('input', markStale);

for (const el of [origText, userText]) {
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); checkDiff(); }
  });
}

document.getElementById('origClear').addEventListener('click', () => { origText.value = ''; markStale(); origText.focus(); });
document.getElementById('userClear').addEventListener('click', () => { userText.value = ''; markStale(); userText.focus(); });
document.getElementById('diffClear').addEventListener('click', () => {
  origText.value = userText.value = '';
  diffResult.hidden = true;
  diffSummary.textContent = '';
  say('');
  diffMetas();
  origText.focus();
});

diffMetas();
