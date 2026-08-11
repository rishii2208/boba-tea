# Paragraph Unwrap

A tiny static page that removes the hard line breaks inside paragraphs, so each
paragraph becomes a single long line that re-flows at any window width (the
"Alt+Z" soft-wrap effect) instead of breaking at whatever width it was pasted from.

- Paste on the left, read the result on the right — it converts as you type.
- Blank lines between paragraphs are preserved (runs of them collapse to one).
- Optional: keep bullets / numbered items on their own line, and rejoin words
  that were split by a hyphen at a line break.
- No build step, no dependencies, no network calls.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Markup |
| `style.css` | Light theme |
| `script.js` | Unwrap logic + clipboard |

## Run locally

Open `index.html` in a browser.

## Deploy on GitHub Pages

1. Push these files to the root of a repository.
2. **Settings → Pages → Source: Deploy from a branch**, branch `main`, folder `/ (root)`.
3. The site goes live at `https://<username>.github.io/<repo>/`.
