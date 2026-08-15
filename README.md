# Paragraph Unwrap

A tiny static page with two tools, switched with the buttons at the top.

## Paragraph Unwrap

Removes the hard line breaks inside paragraphs, so each paragraph becomes a
single long line that re-flows at any window width (the "Alt+Z" soft-wrap
effect) instead of breaking at whatever width it was pasted from.

- Paste on the left, read the result on the right — it converts as you type.
- Blank lines between paragraphs are preserved (runs of them collapse to one).
- Optional: keep bullets / numbered items on their own line, and rejoin words
  that were split by a hyphen at a line break.

## Diff Checker

Paste the original block on the left and what you wrote on the right, then hit
**Check diff** (or Ctrl+Enter) to compare them character by character.

- **Whitespace and letter case are ignored** — extra spaces, different line
  wrapping and a lower-case letter are not differences. Case-only mismatches are
  counted separately so you can see they were skipped.
- Your text is shown back with characters you added struck through in **red**,
  and characters you missed spliced in where they belong in **green**.
- Every difference is also listed underneath with what it is and where it goes:
  character offset plus line and column in both blocks, with a bit of context.
  Click a listed difference to jump to it in the text above.
- Blocks are aligned with Myers' diff, then each difference is nudged onto a
  word boundary where an equally short alternative exists, so a missing word is
  reported as a word rather than as a slice across two of them.

No build step, no dependencies, no network calls.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Markup for both views |
| `style.css` | Light theme |
| `script.js` | Unwrap logic, diff engine, view switch |

## Run locally

Open `index.html` in a browser.

## Deploy on GitHub Pages

1. Push these files to the root of a repository.
2. **Settings → Pages → Source: Deploy from a branch**, branch `main`, folder `/ (root)`.
3. The site goes live at `https://<username>.github.io/<repo>/`.
