---
name: motivators-team-report
description: Build a Team report from motivators-board Snapshot CSVs (`date,link` rows in config/, each link a Share link with name=, order=, met=, unmet=) - what motivates the team as a whole, the Average position and Dispersion of each Motivator, the Shared top and Shared bottom, where the team disagrees, and whose top-three Motivators are Unmet. Writes a private static HTML report in English (no JavaScript): key figures, a Person × Motivator heatmap and Met/Unmet bars. Use it whenever someone has a CSV or folder of Moving Motivators / motivators-board results for several people and wants a team view, a team summary, a comparison of team members, a retrospective input or "what drives Team Stark", even if they don't say "report" or "Team report". For one person's change over time use motivators-person-evolution instead.
---

# Team report from Snapshots

A **Team report** compares the **latest Record of each Person** in one or more Snapshot CSVs. It answers: what
does this team value together, where does it disagree, and who has a top Motivator that is not met right now? The
reader is a **Facilitator** (a manager, a coach) preparing a conversation, so the report has to be honest about what
the numbers can and cannot say.

The vocabulary (Person, Record, Snapshot, Position, Podium, Met/Unmet, Shared top…) comes from
`docs/UBIQUITOUS_LANGUAGE.md`. Use those words when you sum up the findings too. The report itself is always in
English, with the Motivator Titles in English when the Configuration has them.

## 1. Find the input

The Snapshots live in the **config folder** (`config/`, or the folder in `MOTIVATORS_BOARD_CONFIG_DIR` / `--config`)
as CSV files of `date,link` rows. The Person's name is in the link itself (`name=`):

```csv
date,link
2026-11-30,https://board.example.com/#name=Arya+Stark&lang=en&met=autonomy&unmet=money&order=power,status,…,autonomy
```

- With no CSV or folder given, the script reads every `.csv` in the config folder, so usually you pass nothing. If
  the user points at another file or folder, pass it instead.
- The domain and path of the link don't matter: only its fragment (or, in a link pasted with `?`, its query string) is
  read. Unquoted links whose lists contain commas are fine.
- It also accepts other shapes it may meet (extra `id`/`name` columns, no header, `;` as the delimiter, the date in
  the file name), but `date,link` is the documented format.
- Run it from the repository root. The same config folder gives each Motivator its Title, translation and colour
  (over the Sample configuration).

## 2. Compute the measures

```sh
node .claude/skills/motivators-team-report/scripts/team-report.mjs [csv or folder…] --json [options]
```

| option | use |
| --- | --- |
| `--team "Arya Stark,Jon Snow,Sansa Stark"` | only these People (case and accents don't matter); the default is everyone in the files |
| `--until 2025-12-31` | the team as it was at that date: each Person's latest Record up to it |
| `--title "Team Stark"` | team name for the heading and the file name |
| `--anonymous` | People shown as #1, #2…; use it when the report will be shown to the team itself |
| `--config dir` | another config folder: its CSVs and its Motivators |

If the files mix several teams, ask which People make up the team, or use `--team`. The glossary defines a Team only
as "the People compared together".

Read the JSON. The parts that matter most:

- `sharedTop` / `sharedBottom`: in the top or bottom third of Positions for at least 2/3 of the People.
- `mostDisagreement`: Dispersion (standard deviation of Positions) at least a quarter of the number of Motivators.
- `unmetInPodium`: People whose top three hold an Unmet Motivator. This is usually the most actionable finding.
- `motivators[]`: per Motivator, `averagePosition`, `dispersion`, `best`/`worst`, `inPodium`, `inBottom3`, `met`,
  `unmet`.
- `people[].date` and `problems`: check them before interpreting. Very different dates mean you are comparing
  different moments. Records left out, unknown keys, or Motivators someone never ranked are all listed here.

## 3. Write the report

```sh
node .claude/skills/motivators-team-report/scripts/team-report.mjs <same options> [--out export/<file>.html]
```

The default output is `export/<team-slug>-<latest date>.html`. `export/` is git-ignored because it holds personal
data. The script prints the path. The page is visual, with no written reading:

- **Key figures**: Shared top, Shared bottom and Most disagreement, with the range of Positions given.
- **Heatmap**, across the whole width: Person × Motivator, dyed in indigo by Position, with Met / Unmet marks and a
  row of team averages. Hovering a cell lights its row and column.
- **Met and unmet**: diverging bars per Motivator on the left and, on the right, a card for each Person with an unmet
  Motivator in their Podium.
- **Data notes**: collapsed at the end.

## 4. Tell the user

Give the path, offer to open it (`open <path>` on macOS), and sum up 3–4 key findings in a few lines: what the team
shares, where it splits, and who has an unmet Motivator in their Podium. Back each one with its numbers (an average of
2.0, a range of 2–9).

- Frame disagreement as something to ask about, not a verdict. "Autonomy ranges from 1st to 9th" is a finding; "Arya
  is autonomy-driven" is not. A Position is a ranking, not an intensity.
- With fewer than 5 People, or Records months apart, say so in one sentence. Never infer personality, performance or
  "fit" from the data.

## Privacy

These are sensitive, personal data. Keep the report local: don't publish it as an artifact or send it anywhere unless
the user asks for that explicitly. Suggest `--anonymous` when it will be shown to the team. The Snapshots themselves
are never modified.
