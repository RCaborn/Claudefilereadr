# Max27

A planner for one year, 2027. Seven pillars of life hold the goals, projects run side by side, and everything feeds one planner that Claude can arrange and you can rearrange.

Open `index.html` in a browser, or serve the folder with `python3 -m http.server`. There is no build step and nothing to install.

## How it works

- **A calm home page.** Today shows the next thing with its timer, the rest of the day in one list, habits, one chart and the week in a strip. In the evening the chart makes way for closing the day. Anything unfinished or forgotten waits behind “loose ends”. Projects, pillar scores and what is coming up can be switched on in Settings, and each has its own section anyway.
- **Seven pillars.** Career, health, wealth, social, travel, learning and fulfilment. Each has its own colour, its own hours a week and a score out of 100: half for the hours given, half for how far its goals are. Every goal counts the same.
- **Goals, however they count.** Tick it once, count it up, save towards it in several pots, beat a time or a number, reach it in one good week or month, let it count itself from hours, steps, savings, side income, applications or a habit, or give something up and count the days without it. A slip takes off its own day and nothing before it.
- **Habits for part of the year.** A habit belongs to a goal, can start and stop on a date, and shows by day.
- **Projects.** Each has its own page made of blocks you can add, move and take off: tasks, hours, goals, board, timeline, habits, notes and links. Its tasks, with their tags, also show on Today and in the planner.
- **One planner, six views.** Day, week, month, timeline, board and list. Move something in one and it moves in all of them. Press an empty slot to put something there, drag a block, stretch it, or use the arrow keys. On a phone, press and hold.
- **A week that arranges itself.** Claude places blocks around the calendar, from the hours wanted for each pillar and project, due dates, habits and goals with nothing planned. What you pinned or already did stays put. Without Claude the same job is done by rule. Every arrangement can be undone in one press.
- **Time, not just ticks.** A timer that fills as it runs, blocks that log their length when done, and time added by hand. Hours show by pillar, by project and by day, next to what got done.
- **Progress charts.** Every goal with a number has one, drawn from what is already logged: a running total against the pace it needs, a best result closing in on its target, or a bar for each week or month against its aim. Each chart sits with its subject, on Health, Money, Jobs, the report and the goal itself. Today has one tile you swipe through by hand, and you choose what is in it or take it off.
- **A weekly report.** Claude reads the week, says what went well, what slipped and what is next, and passes a line of advice to whoever arranges the next week.
- **One line in.** "Email Sam fri 2pm 45m #sales" becomes a task. "ran 5k 24:30, slept 7.5, £45 side income, applied to a bank" files itself in the right places. The page says how it has read a line before you press Enter. On Today, a task that names no day goes on today's list.
- **What waits on what.** Later tasks shift when an earlier one slips. "What if it slips?" on the timeline shows the knock-on before you commit to it.
- **Undo everywhere.** Up to 50 steps, with Ctrl Z or the message at the bottom.
- **Also here.** Jobs and business leads, money with pots, regular payments and balances, health and records, people to keep up with, notes, and weekly and monthly check-ins.

## Extras inside Claude

Run as a Claude artifact, the page can also:

- save privately to the owner's account and stay in step across devices (`db`). It opens at once from the copy this device kept, holds changes until the account answers, and never writes an old copy over a newer one
- keep a safety copy a day for two weeks, then one a month, and bring back one deleted item or everything
- show Google Calendar in the planner, arrange the week around it, and add reminders when asked (`mcp`)
- read runs, hikes and workouts from Strava, through its own connector or AI Passport, or those plus sleep, steps and resting heart rate from Garmin through AI Passport (`mcp`). One account is read at a time. It shows what it found before adding anything
- ask Claude to arrange the week, write the report, sort a list of goals, break a goal down, read a pasted job advert or look for open roles (`sample`)
- talk to Max, who turns what you type or say into edits: Haiku for small ones, Sonnet for planning, and lines that only say what was done are read by the page without Claude (`sample`, `dictation`). Edits happen at once with an undo; deleting, arranging a week and Google Calendar wait for a press. The chat is kept in `chat`, which needs its own `db` rule. When a message needs it he reads Notion, Gmail and Google Drive or searches the web, in at most three rounds; he can write a Notion page, save a Notion memory, leave a Gmail draft or move a Google event, each after a press (`mcp`). The web search sees only the question he wrote, never the plan, and is closed once something private was read for the same message
- take dictation, save a backup file and install as an app with its own window, tray menu and nudges, and keep it down the left or right side of the screen (`dictation`, `downloads`, `desktop`)

Each one is optional and asks first. Without them the page works on its own, and saves in this browser. Activity files from the watch (FIT, TCX, GPX) and the CSV from Garmin Connect can be added anywhere.

Everything the page reads is checked on the way in. A date or amount written badly by an older version or another assistant is mended or left out, so one bad item cannot stop a screen.

**This repository is public. Never commit a backup or personal data.** It ships with no goals, names or numbers of anyone's.

## Look

Pastel tiles with a light touch of glass, big numerals, one colour to a pillar or a project. It is light on every device unless you choose night, or to match the device, in Settings. Glass turns solid if the device asks for less transparency, cannot blur, or Settings says so, and motion stops when the device asks for less of it.

## Files

| File | Holds |
| --- | --- |
| `index.html` | the shell |
| `styles.css` | the look, day and night |
| `core.js` | data, saving, dates, scheduling, goals and pace; no page code |
| `words.js` | reads the days, times, lengths and spoken numbers in a line; no page code |
| `said.js` | breaks what was typed or spoken into parts, and reads what was done and what it moves on; no page code |
| `week.js` | pillar hours and scores, blocks of time, arranging a week, the weekly report |
| `charts.js` | the small charts |
| `links.js` | Google Calendar, dictation, and what is asked of Claude |
| `garmin.js` | Strava and Garmin: account link, watch files, and what counts towards which habit |
| `views.js` | Today, the planner, projects, goals and the report |
| `progress.js` | the progress charts, and the tile you swipe through |
| `more.js` | habits, jobs, money, health, people and notes |
| `acts.js` | what the buttons do for blocks, time, goals and projects |
| `talk.js` | Max, the assistant: the face, the chat log, what Claude is told, checking each edit, taking a message back |
| `desk.js` | the installed app: window, tray menu, nudges |
| `sunday.js` | the Sunday review, for a scheduled Claude run with the page closed. The page does not load it |
| `app.js` | forms, dragging, the timer, check-ins, settings, safety copies and start-up |

They are plain scripts loaded in the order `index.html` lists them, sharing one `Max` object.
