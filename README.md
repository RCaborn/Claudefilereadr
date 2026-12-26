# Max27

A one-stop dashboard for 2027: planner, kanban board, Gantt timeline, goals, job and business pipeline, money, health, notes and a focus timer.

Open `index.html` in a browser, or serve the folder with `python3 -m http.server`. There is no build step and nothing to install.

## How it fits together

- **One list of tasks.** The board, planner, timeline and Today all read the same task. Move it in one and it moves in the others.
- **Dependencies.** Set "Waits on" for a task. If the earlier task runs over it, the later one is pushed back.
- **Dates from everywhere.** Goal deadlines, job and lead follow-ups and dated notes also appear on the planner.
- **Six stats.** Career, business, health, focus, money and growth. XP is worked out from what is logged and never stored, so undoing something removes its XP. 2,000 XP fills a stat.

## Where data lives

- Opened as a file or website: this browser's local storage. Use Settings, Copy backup.
- Published as a Claude artifact with the `db` capability: the owner's private database, on any device.

**This repository is public. Never commit a backup or personal data.** The starter plan in `app.js` is generic placeholder content.

## Files

`index.html` shell, `styles.css` look, `app.js` everything else (store, views, drag, forms).
