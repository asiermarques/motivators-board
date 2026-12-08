# Reports with Claude Code

Two [Claude Code](https://claude.com/claude-code) skills turn the boards you keep into Reports:

- **`motivators-team-report`**: what motivates a Team as a whole, from the latest Record of each Person.
- **`motivators-person-evolution`**: how one Person's motivators changed from one session to the next.

Each one computes the measures with a script and writes a visual, static HTML page to `export/`: key figures, charts,
heatmaps and the evolution over time. Claude sums up the key findings in its reply. Nothing is sent anywhere: the data,
the scripts and the Reports stay on your machine.

These skills are a stopgap until `snapshot:report` exists ([ADR 0002](adr/0002-evolution-and-team-views-from-local-snapshots.md)),
and they follow the same rules. The words used here (Person, Record, Position, Podium, Met, Unmet…) are defined in
[UBIQUITOUS_LANGUAGE.md](UBIQUITOUS_LANGUAGE.md).

## Contents

- [What you need](#what-you-need)
- [Keeping the Snapshots](#keeping-the-snapshots)
- [Asking for a Report](#asking-for-a-report)
- [Reading a Team report](#reading-a-team-report)
- [Reading a Person report](#reading-a-person-report)
- [Running the scripts yourself](#running-the-scripts-yourself)
- [Privacy](#privacy)
- [Troubleshooting](#troubleshooting)

## What you need

- Claude Code, opened at the root of the repository that holds your `config/`.
- Node.js 22.12 or newer, the same version the board needs.
- The skills in `.claude/skills/` of that repository. In this repository they are already there. In an **Adopter
  repository**, copy the whole `.claude/skills/` folder from motivators-board, including `_shared/`, which both
  skills use. They are not part of the npm package.

Claude Code finds the skills by itself. Type `/` to see them listed, or just ask in your own words.

## Keeping the Snapshots

Snapshots are CSV files in the **config folder**: `config/`, or the folder set in `MOTIVATORS_BOARD_CONFIG_DIR`.
Every row is a **Record**, made of the date of the session and the Person's **Share link**:

```csv
date,link
2024-03-04,https://board.example.com/#name=Arya+Stark&lang=en&met=competition&unmet=autonomy&order=power,money,status,stability,purpose,growth,belonging,competition,autonomy
2024-03-04,https://board.example.com/#name=Jon+Snow&lang=en&met=purpose&unmet=belonging&order=money,status,power,competition,stability,autonomy,growth,purpose,belonging
2026-11-30,https://board.example.com/#name=Arya+Stark&lang=en&met=growth,autonomy&order=money,stability,status,power,belonging,purpose,competition,growth,autonomy
```

- **`date`**: `YYYY-MM-DD`. `DD/MM/YYYY` is read too.
- **`link`**: the link from **Copy link** at the end of the session. The Person's name comes from the link (`name=`),
  so it needs no column of its own.
- **Any domain works.** Only the part after `#` is read, so links from your deployment, from `localhost` or from an old
  domain all count. A link pasted with `?` instead of `#` is read too.
- Quotes around the link are optional. The commas inside the link are put back together.
- You can keep one file or several, for example one per team or per quarter. Every `.csv` in the config folder is
  read, and you can also point at a particular file.

A Person is recognised by their name, without case or accents: `Jon Snow` and `jon snow` are the same Person. Keep
the same name between sessions, or that Person's history splits in two.

Rows are history: add new ones and leave the old ones as they are. If you remove or add a Motivator in the
Configuration later, older Records still work. The scripts ignore keys they no longer know, and they leave a
Motivator out of a Record that never ranked it. Both cases are listed in the Report's data notes.

## Asking for a Report

Ask Claude Code in plain words. The Reports are always in English. For a team called Team Stark, with Arya, Jon,
Sansa, Bran and Robb Stark as its members, for example:

| you want | ask |
| --- | --- |
| A Team report | "What motivates Team Stark?" · "Make a team report of Team Stark" |
| A Team at a past date | "Team report for Team Stark as it was in 2025" |
| Some People only | "Team report with Arya, Jon and Sansa only" |
| A Report to show the Team | "An anonymous team report of Team Stark for the retrospective" |
| One Person's evolution | "How have Jon Snow's motivators changed?" · "Prepare my one-to-one with Sansa Stark" |
| A period | "Arya Stark's evolution from 2025 until now" |

Claude runs the script, reads the measures and writes the Report to `export/`. It replies with the path and 3–4 key
findings. A Report is a single HTML file with no JavaScript and the Board's own fonts embedded, so you can open it in
any browser, offline, print it or save it as a PDF. It follows the light or dark mode of your system.

If a name matches nobody, or several People, Claude shows the People in the Snapshots and asks which one you meant.

## Reading a Team report

The Team is the **latest Record of each Person** in the Snapshots, up to a date if you give one. Position 1 is the
most important.

- **Shared top / Shared bottom**: Motivators in the top or bottom third of Positions for at least 2/3 of the People.
  With 9 Motivators, that is the first or last 3.
- **Most disagreement**: Motivators whose Dispersion, the standard deviation of their Positions, is at least a quarter
  of the number of Motivators. They are good topics to discuss, because each Person may mean something different by
  them.

The page has these sections:

- **Key figures**: the Shared top, the Shared bottom and the Most disagreement, with the range of Positions given.
- **Heatmap**, across the whole width: the Position each Person gave each Motivator, in indigo (the deeper, the more
  important), with Met as a full circle and Unmet as an empty one. The last row is the team average. Hover over a cell to light its row and
  column.
- **Met and unmet**: on the left, how many People have each Motivator met or unmet; on the right, a card for each
  Person whose top three holds an unmet Motivator. That is often the most useful thing to talk about.

With fewer than 3 People the Team measures say very little, and the Report says so. Records from very different
dates describe different moments, so check the dates in the heatmap.

## Reading a Person report

- **Change indicator**: the share of pairs of Motivators whose order flipped, based on the Kendall tau distance.
  Roughly, under 10% is very stable, 10–25% is some reordering, and over 30% is a substantial change. The Report gives
  it from the first Record to the last, and between each pair of Records, so you can see when the change happened.
- **Biggest rise / drop**: the Motivators whose Position changed most from the first Record to the last.
- **Podium today**: the three most important Motivators of the last Record, with their seals and Met / Unmet marks.
- **Positions across sessions**: a bump chart, one line per Motivator. Indigo lines rose 2 or more Positions, red
  ones dropped 2 or more, dark ones moved 3 or more and came back, and grey ones stayed steadier. A full circle on a node is Met and an empty one Unmet. The Δ
  between two dates is the Change indicator. Hover over a line to follow it alone.
- **Met and unmet across sessions**, right under it and aligned with its dates: a track per Motivator that was ever
  marked. Matcha stretches moved towards met, red ones towards unmet, and dashed ones stayed unmet. On the right, the
  state now and for how many sessions in a row. An unmet Motivator that stays unmet is often the one to talk about.
- **Between sessions**: a card per pair of Records with how much the order changed and what entered or left the
  Podium.

With a single Record there is no evolution yet. Record the Person again after the next session.

When Claude sums up a Report, it offers hypotheses and questions for the conversation, never conclusions about the
Person. A ranking says what matters *more*, not how much: the last Motivator may still matter.

## Running the scripts yourself

The skills only add Claude's summary in the reply. The measures and the page come from two scripts that you can run
on their own from the repository root:

```sh
node .claude/skills/motivators-team-report/scripts/team-report.mjs [csv or folder…] [options]
node .claude/skills/motivators-person-evolution/scripts/person-evolution.mjs [csv or folder…] --person "Jon Snow" [options]
```

With no CSV or folder they read every `.csv` in the config folder. They print the path of the Report they write.

| option | script | does |
| --- | --- | --- |
| `--json` | both | prints the measures as JSON instead of writing the Report |
| `--out file.html` | both | where to write; the default is `export/<team or person-name>-<date>.html` |
| `--config dir` | both | another config folder: its CSVs and its Motivators |
| `--team "Arya Stark,Jon Snow"` | team | only these People |
| `--until YYYY-MM-DD` | both | the latest Records up to that date |
| `--from YYYY-MM-DD` | person | the Records from that date |
| `--title "Team Stark"` | team | the Team's name, in the heading and the file name |
| `--anonymous` | team | People shown as #1, #2… |

Reports are always in English. The Motivator Titles are in English too when the Configuration declares `en`; otherwise
they are in the Default locale.

## Privacy

What motivates someone, and whether it is met in their life, is personal data.

- The config folder of an Adopter repository is meant to be committed, so **CSVs in it are committed too**. Keep
  that repository private, or add `config/*.csv` to its `.gitignore` if the history should stay only on your
  machine.
- `export/` is git-ignored in this repository. Add it to the `.gitignore` of an Adopter repository too.
- `npm run build` never bundles the CSVs. It only warns that each one "is not a configuration file and is ignored".
- Reports load nothing from anywhere and run no code: the fonts are embedded, a restrictive Content Security Policy
  blocks everything else, and every name and text is escaped. The hover effects are CSS only.
- Use `--anonymous` (or ask for an anonymous Report) when the Team will see it. Share a Person report only with that
  Person.

## Troubleshooting

| message | what to do |
| --- | --- |
| `No input given and there is no .csv file in "config"` | Add a CSV to `config/`, or pass its path. Check `MOTIVATORS_BOARD_CONFIG_DIR`. |
| `Nobody called "…"` / `matches several People` | Use one of the names listed, as it appears in the links. |
| `the Share link has no usable order` | The link was copied before any Card was moved. Copy it again from the board. |
| `unknown or repeated keys ignored` | The link names a Motivator the Configuration no longer has. Nothing to do. |
| `not ranked in this Record` | A Motivator was added to the Configuration after that session. It is left out of that Record. |
| `no name` | The link has no `name=`. Type the name on the board and copy the link again, or edit the row. |
| Titles show as keys (`autonomy`) | Run from the repository root, or pass `--config`, so the Motivator files are found. |
