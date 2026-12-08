#!/usr/bin/env node
// The evolution of one Person's Motivators across their Records: Positions per date, Shifts, the Change indicator
// (Kendall tau distance) between consecutive Records and first → last, Podium and Fulfilment changes.
//
// Reads the CSV files (`date,link` rows) of the config folder when no CSV or folder is given.
//
//   node person-evolution.mjs [csv or folder…] --person "Ana" [--json] [--out file.html]
//        [--config dir] [--from YYYY-MM-DD] [--until YYYY-MM-DD]
//
// The Report is in English.
//
// Without --person, or with a name that matches nobody, it lists the People in the Snapshots and exits with 2.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import {
  byDate, defaultInputs, displayNames, kendallTau, loadConfig, motivatorCatalogue, normaliseRecord, parseArgs, personKey,
  readRecords, round, titleOf,
} from "../../_shared/snapshots.mjs";
import { band, bumpChart, dataNotes, disc, esc, figures, fulfilmentTrack, gauge, mark, masthead, page, seal } from "../../_shared/report-html.mjs";

const LABELS = {
  en: {
    eyebrow: (n) => `Motivators · evolution · ${n} ${n === 1 ? "Record" : "Records"}`,
    dek: (from, to, n) => (from === to ? `One session, on ${from}, ranking ${n} Motivators.` : `From ${from} to ${to}: how the order of ${n} Motivators changed from one session to the next.`),
    changeWord: (d) => (d < 0.1 ? "very stable" : d <= 0.25 ? "some reordering" : "a substantial change"),
    rise: "Biggest rise", drop: "Biggest drop", podium: "Podium today", none: "No change",
    positions: (n) => `${n > 0 ? "+" : "−"}${Math.abs(n)} ${Math.abs(n) === 1 ? "place" : "places"}`,
    bump: "Position of each Motivator across sessions", track: "Met and unmet across sessions", steps: "Between sessions",
    rose: "Rose 2+ places", dropped: "Dropped 2+ places", swung: "Moved 3+ places and came back", steady: "Steadier",
    becameMet: "Towards met", becameUnmet: "Towards unmet", stayedUnmet: "Stayed unmet",
    entered: "Entered the Podium", left: "Left the Podium", nothing: "No changes in the Podium",
    met: "met", unmet: "unmet", centre: "neither", streak: (n) => `${n} sessions`,
    noMarks: "No Motivator was marked met or unmet in these sessions.",
    sessions: "Sessions",
    one: "Only one session so far: record this Person again after the next one to see an evolution.",
    problems: "Data notes",
    footer: (date) => `Generated on ${date} from local Snapshots · personal data, keep it private`,
  },
};

const USAGE = `person-evolution.mjs [csv or folder…] --person "Name" [--json] [--out file] [--config dir] [--from date] [--until date]`;
const { flags, positional } = parseArgs(process.argv.slice(2));
let inputs = positional;
if (inputs.length === 0) {
  try {
    inputs = defaultInputs(typeof flags.config === "string" ? flags.config : undefined);
  } catch (error) {
    console.error(`${error.message}\nUsage: ${USAGE}`);
    process.exit(1);
  }
}

const { records: raw, problems } = readRecords(inputs);
const config = loadConfig(flags.config);
const catalogue = motivatorCatalogue(config, raw);
const keys = catalogue.map((motivator) => motivator.key);
const defaultLocale = config?.locale ?? "en";
// Reports are in English: Motivator Titles too, when the Configuration has them in English.
const lang = "en";
const t = LABELS.en;
const title = (key) => titleOf(catalogue.find((motivator) => motivator.key === key), lang, defaultLocale);

// People in the Snapshots, so a missing or misspelt name can be corrected.
const people = new Map();
for (const record of raw) {
  const id = personKey(record.name);
  if (!id) continue;
  const person = people.get(id) ?? { name: record.name, records: 0, last: null };
  person.records++;
  if (record.date && (!person.last || record.date > person.last)) person.last = record.date;
  people.set(id, person);
}
const wanted = typeof flags.person === "string" ? personKey(flags.person) : "";
const exact = people.has(wanted) ? [wanted] : [];
const partial = exact.length ? exact : [...people.keys()].filter((id) => wanted && id.includes(wanted));
if (partial.length !== 1) {
  console.error(wanted ? (partial.length ? `"${flags.person}" matches several People:` : `Nobody called "${flags.person}". People in the Snapshots:`) : "People in the Snapshots:");
  for (const id of partial.length ? partial : [...people.keys()].sort()) {
    const person = people.get(id);
    console.error(`  ${person.name}  (${person.records} Records, last ${person.last ?? "undated"})`);
  }
  process.exit(2);
}
const personId = partial[0];
const personName = displayNames(raw).get(personId);

const inRange = (record) =>
  (typeof flags.from !== "string" || (record.date ?? "") >= flags.from) &&
  (typeof flags.until !== "string" || (record.date ?? "9999") <= flags.until);
const records = byDate(raw.filter((record) => personKey(record.name) === personId && inRange(record)))
  .map((record) => normaliseRecord(record, keys))
  .filter((record) => {
    if (!record.usable) problems.push(`${record.where}: the Share link has no usable order, so this Record is left out.`);
    return record.usable;
  });
for (const record of records) {
  if (!record.date) problems.push(`${record.where}: no date (neither a date column nor a date in the file name).`);
  if (record.ignored.length) problems.push(`${record.where}: unknown or repeated keys ignored: ${record.ignored.join(", ")}.`);
  if (record.unranked.length && config)
    problems.push(`${record.where}: not ranked in this Record (added to the Configuration later?): ${record.unranked.join(", ")}.`);
}
const dates = records.map((record) => record.date);
for (const date of new Set(dates)) if (date && dates.filter((other) => other === date).length > 1)
  problems.push(`Several Records on ${date}: all are shown, in file order.`);
if (records.length === 0) {
  console.error(`No usable Records for ${personName}.`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(3);
}

// ---------------------------------------------------------------------------------------------------------------------
// Measures

const first = records[0];
const last = records.at(-1);
const motivators = keys
  .filter((key) => records.some((record) => key in record.positions))
  .map((key) => {
    const positions = records.map((record) => record.positions[key] ?? null);
    const known = positions.filter((position) => position !== null);
    const shift = key in first.positions && key in last.positions ? first.positions[key] - last.positions[key] : null;
    const steps = positions.slice(1).map((position, i) => (position !== null && positions[i] !== null ? positions[i] - position : 0));
    return {
      key,
      title: title(key),
      positions,
      fulfilment: records.map((record) => record.fulfilment[key] ?? null),
      shift,
      biggestStep: steps.reduce((max, step) => (Math.abs(step) > Math.abs(max) ? step : max), 0),
      range: known.length ? Math.max(...known) - Math.min(...known) : 0,
    };
  })
  // Most important at the last Record first.
  .sort((a, b) => (a.positions.at(-1) ?? 99) - (b.positions.at(-1) ?? 99));

const steps = records.slice(1).map((record, i) => {
  const previous = records[i];
  const tau = kendallTau(previous, record);
  const fulfilmentChanges = keys
    .filter((key) => (previous.fulfilment[key] ?? null) !== (record.fulfilment[key] ?? null))
    .map((key) => ({ key, title: title(key), from: previous.fulfilment[key] ?? null, to: record.fulfilment[key] ?? null }));
  return {
    from: previous.date,
    to: record.date,
    changeIndicator: round(tau.distance),
    discordantPairs: tau.discordant,
    pairs: tau.pairs,
    enteredPodium: record.podium.filter((key) => !previous.podium.includes(key)).map(title),
    leftPodium: previous.podium.filter((key) => !record.podium.includes(key)).map(title),
    fulfilmentChanges,
  };
});
const overall = kendallTau(first, last);
const withShift = motivators.filter((motivator) => motivator.shift !== null);
const rise = withShift.reduce((best, m) => (m.shift > (best?.shift ?? 0) ? m : best), null);
const drop = withShift.reduce((best, m) => (m.shift < (best?.shift ?? 0) ? m : best), null);
// Top-3 Motivators that are Unmet at the last Record: what a Facilitator most often wants to talk about.
const attention = last.podium.filter((key) => last.fulfilment[key] === "unmet").map(title);

const result = {
  person: personName,
  records: records.map((record) => ({
    date: record.date,
    id: record.id || undefined,
    where: record.where,
    podium: record.podium.map(title),
    met: Object.keys(record.fulfilment).filter((key) => record.fulfilment[key] === "met").map(title),
    unmet: Object.keys(record.fulfilment).filter((key) => record.fulfilment[key] === "unmet").map(title),
  })),
  motivatorCount: keys.length,
  firstToLast: { from: first.date, to: last.date, changeIndicator: round(overall.distance), discordantPairs: overall.discordant, pairs: overall.pairs },
  biggestRise: rise && { title: rise.title, shift: rise.shift },
  biggestDrop: drop && { title: drop.title, shift: drop.shift },
  unmetInPodiumAtLastRecord: attention,
  motivators: motivators.map(({ key, title, positions, fulfilment, shift, biggestStep, range }) => ({ key, title, positions, fulfilment, shift, biggestStep, range })),
  steps,
  configuration: config?.source ?? "none found: titles are Motivator keys",
  problems,
};

if (flags.json) {
  console.log(JSON.stringify(result, null, 2));
  process.exit(0);
}

// ---------------------------------------------------------------------------------------------------------------------
// HTML

const word = (f) => (f === "met" ? t.met : f === "unmet" ? t.unmet : t.centre);
const colourOf = (key) => catalogue.find((motivator) => motivator.key === key)?.colour;
const dateFormat = new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", year: "numeric" });
const day = (iso) => (iso ? dateFormat.format(new Date(`${iso}T12:00:00`)) : "?");
const count = Math.max(...records.map((record) => record.ranked.length));
// Rose or dropped from the first session to the last; or moved 3+ places on the way and came back (a swing).
const tone = (m) => (m.shift >= 2 ? "rise" : m.shift <= -2 ? "drop" : m.range >= 3 ? "swing" : "neutral");
const pct = (d) => Math.round(d * 100);
const motivatorLine = (key, extra = "") => `<span class="pl">${disc(colourOf(key))}<span>${esc(title(key))}</span>${extra}</span>`;

const body = [];
body.push(
  masthead({
    eyebrow: t.eyebrow(records.length),
    title: personName,
    dek: esc(t.dek(day(first.date), day(last.date), count)),
    side: first.date === last.date ? `<span>${esc(first.date ?? "")}</span>` : `<span>${esc(first.date ?? "")}</span><b>●</b><span>${esc(last.date ?? "")}</span>`,
  }),
);

const podium = `<span class="podium">${last.podium.map((key, i) => motivatorLine(key, mark(last.fulfilment[key], word(last.fulfilment[key]))).replace('<span class="pl">', `<span class="pl">${seal(i + 1, i)}`)).join("")}</span>`;
const moveFigure = (m, label) =>
  m
    ? { label, value: `<span class="move">${disc(colourOf(m.key))}<span class="t">${esc(m.title)}</span></span>`, sub: `<span class="arrow">${m.positions[0]} → ${m.positions.at(-1)}</span> · ${esc(t.positions(m.shift))}` }
    : { label, value: `<span class="move"><span class="t">${esc(t.none)}</span></span>` };
body.push(
  figures(
    records.length >= 2
      ? [
          moveFigure(rise, t.rise),
          moveFigure(drop, t.drop),
          { label: t.podium, value: podium, names: true },
        ]
      : [{ label: t.podium, value: podium, names: true }, { label: t.sessions, value: "1", sub: esc(t.one) }],
  ),
);

const legendLine = (colour, text) => `<span><i class="sw" style="--c:var(--${colour})"></i>${esc(text)}</span>`;
const marksLegend = `<span>${mark("met", t.met)}${esc(t.met)}</span><span>${mark("unmet", t.unmet)}${esc(t.unmet)}</span>`;

if (records.length >= 2) {
  const chart = bumpChart({
    columns: records.map((record, i) => ({ label: day(record.date), delta: i ? `Δ ${pct(steps[i - 1].changeIndicator)} %` : "" })),
    series: motivators.map((m) => ({ title: m.title, colour: colourOf(m.key), values: m.positions, marks: m.fulfilment, tone: tone(m) })),
    count,
    markLabel: word,
    aria: t.bump,
  });
  const legend = `<div class="legend">${legendLine("rise", t.rose)}${legendLine("drop", t.dropped)}${legendLine("ink-2", t.swung)}${legendLine("neutral", t.steady)}${marksLegend}</div>`;
  body.push(band(`<div class="panel" role="figure" aria-label="${esc(t.bump)}">${chart}${legend}</div>`));
}

// Met and unmet across sessions: only the Motivators that were marked at least once, most important now first.
const marked = motivators.filter((m) => m.fulfilment.some(Boolean));
const track = marked.length
  ? fulfilmentTrack({
      columns: records.map((record) => ({ label: day(record.date) })),
      rows: marked.map((m) => ({ title: m.title, colour: colourOf(m.key), states: m.fulfilment, positions: m.positions })),
      labels: { met: t.met, unmet: t.unmet, none: t.centre, streak: t.streak },
      aria: t.track,
    })
  : `<p class="empty-note">${esc(t.noMarks)}</p>`;
const trackLegend = `<div class="legend">${marksLegend}${legendLine("met", t.becameMet)}${legendLine("drop", t.becameUnmet)}<span><i class="sw dash"></i>${esc(t.stayedUnmet)}</span></div>`;
// With one session there is nothing to follow yet: the Podium above already shows what is met and unmet.
if (records.length >= 2) body.push(band(`<div class="panel" role="figure" aria-label="${esc(t.track)}">${track}${marked.length ? trackLegend : ""}</div>`));

if (steps.length) {
  const cards = records.slice(1).map((record, i) => {
    const previous = records[i];
    const step = steps[i];
    const entered = record.podium.filter((key) => !previous.podium.includes(key));
    const left = previous.podium.filter((key) => !record.podium.includes(key));
    const list = (keys, arrow, cls) => keys.map((key) => `<li>${motivatorLine(key)}<span class="tail ${cls}">${arrow}</span></li>`).join("");
    const block = (label, html) => (html ? `<div class="k step-k">${esc(label)}</div><ul>${html}</ul>` : "");
    const content = block(t.entered, list(entered, "▲", "rise")) + block(t.left, list(left, "▼", "drop"));
    return `<article class="card step"><div class="k">${esc(day(previous.date))} → ${esc(day(record.date))}</div>
<div class="v">${pct(step.changeIndicator)}<small>%</small></div>${gauge(step.changeIndicator, [0.1, 0.25])}
<div class="s">${esc(t.changeWord(step.changeIndicator))}</div>${content || `<p class="empty-note">${esc(t.nothing)}</p>`}</article>`;
  });
  body.push(band(`<div class="cards" role="list" aria-label="${esc(t.steps)}">${cards.join("")}</div>`));
}
body.push(dataNotes(problems, t.problems));

const today = new Date().toISOString().slice(0, 10);
const slug = personKey(personName).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "person";
const out = typeof flags.out === "string" ? flags.out : `export/person-${slug}-${last.date ?? today}.html`;
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, page({ lang, title: personName, body: body.join("\n"), footer: `<span>${esc(t.footer(today))}</span><span>motivators-board</span>` }));
console.log(out);
