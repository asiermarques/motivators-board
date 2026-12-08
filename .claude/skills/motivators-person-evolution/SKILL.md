---
name: motivators-person-evolution
description: Show how one Person's motivators evolved across motivators-board Snapshot CSVs (`date,link` rows in config/, each link a Share link with name=, order=, met=, unmet=) - the Position of each Motivator at every Record, Shifts, the Change indicator (Kendall tau distance) between Records, what entered or left their top three, and Met/Unmet changes. Writes a private static HTML report in English (no JavaScript): key figures, a bump chart of every Motivator across sessions, a Met/Unmet track per Motivator and what changed between sessions. Use it whenever someone wants to compare a person's Moving Motivators / motivators-board results over time, prepare a one-to-one from past sessions, see "how have Jon Snow's motivators changed" or what changed since the last session, even if they don't say "report" or "evolution". For several people at once use motivators-team-report instead.
---

# A Person's evolution from Snapshots

A **Person report** follows one Person across their **Records** (one per Snapshot) and shows how their **Order** and
**Fulfilment** changed. The reader is a **Facilitator** preparing a one-to-one: they want to see what moved, what it
might mean, and what to ask about. They don't want a verdict on the person.

The vocabulary (Record, Position, Shift, Change indicator, Podium, Met/Unmet) comes from
`docs/UBIQUITOUS_LANGUAGE.md`. Position 1 is the most important.

## 1. Find the input and the Person

The Snapshots live in the **config folder** (`config/`, or the folder in `MOTIVATORS_BOARD_CONFIG_DIR` / `--config`)
as CSV files of `date,link` rows. The Person's name is in the link itself (`name=`):

```csv
date,link
2024-03-04,https://board.example.com/#name=Jon+Snow&lang=en&met=purpose&order=money,status,…,belonging
2026-11-30,https://board.example.com/#name=Jon+Snow&lang=en&unmet=power&order=money,…,purpose
```

- With no CSV or folder given, the script reads every `.csv` in the config folder and keeps the Records of the Person,
  so usually you pass nothing. If the user points at another file or folder, pass it instead.
- The domain and path of the link don't matter: only its fragment (or, in a link pasted with `?`, its query string) is
  read. Unquoted links whose lists contain commas are fine. Other shapes (extra columns, no header, `;`) are accepted
  too, but `date,link` is the documented format.
- Run it from the repository root. The same config folder gives Titles, translations and colours.

## 2. Compute the measures

```sh
node .claude/skills/motivators-person-evolution/scripts/person-evolution.mjs [csv or folder…] --person "Jon Snow" --json [options]
```

- Names match without case or accents, and a unique partial match is accepted ("jon" → "Jon Snow"). With no match, or
  several, the script exits with code 2 and lists the People with their Record counts. Show the list and ask which
  one.
- `--from` / `--until YYYY-MM-DD` limit the period. The report is always in English, with the Motivator Titles in
  English when the Configuration has them.

Read the JSON:

- `firstToLast.changeIndicator` is 0 to 1: the share of pairs of Motivators whose relative order flipped. Roughly,
  under 0.1 is very stable, 0.1–0.25 is some reordering, and over 0.3 is a substantial change.
- `steps[]`, one per pair of consecutive Records: `changeIndicator`, `enteredPodium` / `leftPodium` and
  `fulfilmentChanges`. A big step tells you when the change happened.
- `motivators[]`: `positions` per Record (in date order), `fulfilment` per Record, `shift` from first to last (+ means
  it gained importance), `biggestStep` and `range`.
- `unmetInPodiumAtLastRecord`: a top-three Motivator that is not met now. This is often the most useful thing to raise.
- `problems`: Records left out, unknown keys, Motivators added to the Configuration after a Record (not ranked
  there), several Records on the same date. Mention any that change what the data says.

With a single Record there is no evolution. Say so, offer the current snapshot (Podium, Unmet), and suggest
recording the Person again after the next session.

## 3. Write the report

```sh
node .claude/skills/motivators-person-evolution/scripts/person-evolution.mjs <same options> [--out export/<file>.html]
```

The default output is `export/person-<name-slug>-<last date>.html`, in the git-ignored `export/` folder. The page is
visual, with no written reading and no section headings:

- **Key figures**: the biggest rise and drop, and today's Podium with its seals and Met / Unmet marks.
- **Positions across sessions**: a bump chart of every Motivator. Lines that rose 2 or more places are indigo, those
  that dropped are red, those that moved 3+ places and came back are dark ink, and Met / Unmet show on the nodes. Above the chart, the Change indicator between each pair of
  sessions (Δ). Hovering a line isolates it.
- **Met and unmet across sessions**, aligned with the chart above: one track per Motivator that was ever marked. A
  full circle is Met, an empty one Unmet, a dot neither. A stretch is matcha when it moved towards met, red when it
  moved towards unmet, and dashed when it stayed unmet. On the right, the state now and for how many sessions.
- **Between sessions**: a card per pair of Records with its Change indicator and what entered or left the Podium.
- **Data notes**: collapsed at the end.

## 4. Tell the user

Give the path, offer to open it (`open <path>` on macOS), and sum up 3–4 key findings in a few lines:

- How much changed overall, in plain words, and then what changed: the biggest rises and drops by Title with their
  Positions ("Belonging went from 4th to 1st"), and Podium entries and exits.
- Order and Fulfilment together. A Motivator that rose while becoming Unmet, or a top Motivator that stayed Unmet
  across Records, deserves attention. A drop paired with Met may just mean the need is being satisfied.
- Offer hypotheses as questions for the one-to-one, never conclusions about engagement, performance or intent to
  leave.

## Privacy

These are one person's personal data. Keep the report local: don't publish it as an artifact or send it anywhere
unless the user explicitly asks. Never modify the Snapshots.
