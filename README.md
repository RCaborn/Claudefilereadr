# Max27

A command room for 2027. One list of tasks feeds a year dial, a kanban board, an hour-by-hour planner and a Gantt timeline, next to goals, a job and client pipeline, money, health, people, notes and check-ins.

Open `index.html` in a browser, or serve the folder with `python3 -m http.server`. There is no build step and nothing to install.

## How it works

- **Your move.** Today picks the one next task worth doing, says why, and starts a focus timer on it.
- **How long have you got?** Say 15 minutes or three hours. The page fills the time with the best work that fits, you swap what you do not fancy, and it runs the list against the clock. An application run does the same with saved roles. Minutes are logged to the day and to the task.
- **One line in.** "Email Sam fri 2pm 45m" becomes a task. "ran 5k 24:30, slept 7.5, applied to Barclays" files itself in the right places. The page says how it has read a line before you press Enter.
- **Close the day.** Habits, one thing that went well, energy and the first move for tomorrow, in one window, for today or any day before it. Today asks for it once the working day ends, and says when yesterday was left blank.
- **The week so far.** Applications, focus hours and habits against their targets, with a mark for where tonight should be.
- **Keys.** N adds or logs, F fills an hour, C closes the day, Ctrl Z undoes, one step at a time. Press ? for the rest. They can be switched off.
- **One list.** The board, planner, timeline and dial show the same tasks. Move one anywhere and it moves everywhere. Every change can be undone.
- **What waits on what.** Set "Waits on" and later tasks shift when an earlier one slips. "What if it slips?" on the timeline shows the knock-on before you commit to it.
- **Weak points.** The page looks for late work, goals with nothing feeding them, overbooked weeks, stale job adverts, quiet applications and months with no plan, each with a button that fixes it.
- **Goals with pace.** A goal can count itself from applications, savings, income, habits, records or focus hours, and says what it needs per week. A goal can also be a time or a number to beat, such as a 5k in 25:00.
- **Six stats.** Career, business, health, focus, money and growth. XP is worked out from what is logged and never stored. 2,000 XP fills a stat, and routine work can add only 40 a week to each, so it takes a year. Six lights sit behind the glass, one for each stat, and brighten with what it earned in the last seven days.
- **Weekly and monthly check-ins.** They fill in the numbers, ask what moved and what got in the way, and put the next steps on the board.

## Extras inside Claude

Run as a Claude artifact, the page can also:

- save privately to the owner's account and stay in step across devices (`db`). It opens at once from the copy this device kept, holds changes until the account answers, and never writes an old copy over a newer one
- keep a safety copy a day for two weeks, then one a month, and bring back one deleted item or everything
- show Google Calendar on the planner, and add reminders when asked (`mcp`)
- read runs, workouts, sleep, steps and resting heart rate from a Garmin account through the AI Passport connector (`mcp`). It shows what it found before adding anything, then ticks the habits and beats the records they belong to
- ask Claude to challenge the plan, break down a goal, read a pasted job advert or look for open roles (`sample`)
- take dictation, save a backup file and install as an app (`dictation`, `downloads`, `desktop`)

Each one is optional and asks first. Without them the page works on its own, and saves in this browser. Activity files from the watch (FIT, TCX, GPX) and the CSV from Garmin Connect can be added anywhere.

Everything the page reads is checked on the way in. A date or amount written badly by an older version or another assistant is mended or left out, so one bad item cannot stop a screen.

**This repository is public. Never commit a backup or personal data.** The starter plan in `app.js` is generic.

## Files

| File | Holds |
| --- | --- |
| `index.html` | the shell |
| `styles.css` | the look, day and night: glass panels, or solid ones if the device asks or Settings says so |
| `core.js` | data, dates, scheduling, goals, scoring and weak points; no page code |
| `plot.js` | the year dial, the hexagon and the charts |
| `links.js` | Google Calendar and Claude |
| `garmin.js` | the Garmin: account link, watch files, and what counts towards which habit |
| `views.js` | the eleven screens |
| `app.js` | forms, dragging, runs and the timer, check-ins, settings, safety copies and start-up |

They are plain scripts loaded in that order, sharing one `Max` object.
