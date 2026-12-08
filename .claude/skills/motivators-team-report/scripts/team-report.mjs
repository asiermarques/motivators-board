#!/usr/bin/env node
// A Team report: the latest Record of each Person, compared together. Per Motivator: Average position, Dispersion
// (standard deviation), range, how many People have it in their Podium or bottom three, Met and Unmet; the Shared top
// and Shared bottom; the Motivators the Team disagrees on; and the Podium Motivators that are Unmet, Person by Person.
// The Report is in English.
//
// Reads the CSV files (`date,link` rows) of the config folder when no CSV or folder is given.
//
//   node team-report.mjs [csv or folder…] [--team "Ana,Luis"] [--until YYYY-MM-DD] [--json]
//        [--out file.html] [--config dir] [--title "Team Stark"] [--anonymous]
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import {
  byDate, defaultInputs, displayNames, loadConfig, motivatorCatalogue, normaliseRecord, parseArgs, personKey, readRecords,
  round, titleOf,
} from "../../_shared/snapshots.mjs";
import { aiRamp, band, dataNotes, disc, esc, figures, heatmap, mark, masthead, page, seal } from "../../_shared/report-html.mjs";

const t = {
  team: "The team", eyebrow: (n) => `Motivators · team · ${n} ${n === 1 ? "Person" : "People"}`,
  dek: (from, to, n) => `The latest Record of each Person (${from === to ? `all on ${from}` : `from ${from} to ${to}`}), ranking ${n} Motivators.`,
  sharedTop: "Shared top", sharedBottom: "Shared bottom", disagree: "Most disagreement", none: "None",
  sharedHint: (third) => `in the top / bottom ${third} for at least 2/3 of the team`,
  heat: "Position each Person gave each Motivator", fulfil: "Met and unmet",
  average: "Average", avg: "Average", most: "most important", least: "least",
  met: "met", unmet: "unmet", centre: "neither", metCol: "Met", unmetCol: "Unmet",
  attention: "Unmet in the Podium", nobody: "Nobody has an unmet Motivator in their top three.",
  problems: "Data notes",
  footer: (date) => `Generated on ${date} from local Snapshots · personal data, keep it private`,
};

const USAGE = `team-report.mjs [csv or folder…] [--team "Ana,Luis"] [--until date] [--json] [--out file] [--config dir] [--title name] [--anonymous]`;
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
const title = (key) => titleOf(catalogue.find((motivator) => motivator.key === key), lang, defaultLocale);

// The Team: the latest usable Record of each Person, optionally only the named People and up to a date.
const wanted = typeof flags.team === "string" ? flags.team.split(",").map(personKey).filter(Boolean) : null;
const until = typeof flags.until === "string" ? flags.until : null;
const latest = new Map();
for (const record of byDate(raw)) {
  const id = personKey(record.name);
  if (!id) {
    problems.push(`${record.where}: no name (neither a name column nor name= in the link), left out.`);
    continue;
  }
  if (wanted && !wanted.includes(id)) continue;
  if (until && record.date && record.date > until) continue;
  const normalised = normaliseRecord(record, keys);
  if (!normalised.usable) {
    problems.push(`${record.where}: the Share link has no usable order, left out.`);
    continue;
  }
  latest.set(id, normalised);
}
for (const id of wanted ?? []) if (!latest.has(id)) problems.push(flags.anonymous ? "A Person of --team has no usable Record." : `No usable Record for "${id}".`);
const names = displayNames(raw);
let members = [...latest.values()]
  .map((member) => ({ ...member, name: names.get(personKey(member.name)) ?? member.name }))
  .sort((a, b) => a.name.localeCompare(b.name));
if (members.length === 0) {
  console.error("No usable Records for the Team.");
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(3);
}
for (const member of members) {
  if (member.ignored.length) problems.push(`${member.where}: unknown or repeated keys ignored: ${member.ignored.join(", ")}.`);
  if (member.unranked.length && config)
    problems.push(`${member.where}: ${flags.anonymous ? "this Person" : member.name} did not rank ${member.unranked.join(", ")} (added to the Configuration later?).`);
}
if (members.length < 3) problems.push(`Only ${members.length} People: Team measures say little with fewer than 3.`);
const anonymous = Boolean(flags.anonymous);
const display = (member, index) => (anonymous ? `#${index + 1}` : member.name);

// ---------------------------------------------------------------------------------------------------------------------
// Measures

const count = keys.length;
const third = Math.max(1, Math.ceil(count / 3));
const share = 2 / 3;
const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
const sd = (values) => Math.sqrt(mean(values.map((value) => (value - mean(values)) ** 2)));
const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

const motivators = keys
  .map((key) => {
    const ranked = members.filter((member) => key in member.positions);
    const positions = ranked.map((member) => member.positions[key]);
    if (positions.length === 0) return null;
    const bottomOf = (member) => member.ranked.length - member.positions[key] < 3;
    const topThird = ranked.filter((member) => member.positions[key] <= third).length;
    const bottomThird = ranked.filter((member) => member.positions[key] > member.ranked.length - third).length;
    return {
      key,
      title: title(key),
      averagePosition: round(mean(positions)),
      dispersion: round(sd(positions)),
      median: median(positions),
      best: Math.min(...positions),
      worst: Math.max(...positions),
      inPodium: ranked.filter((member) => member.positions[key] <= 3).length,
      inBottom3: ranked.filter(bottomOf).length,
      met: members.filter((member) => member.fulfilment[key] === "met").length,
      unmet: members.filter((member) => member.fulfilment[key] === "unmet").length,
      people: positions.length,
      sharedTop: positions.length >= 2 && topThird >= Math.ceil(share * positions.length),
      sharedBottom: positions.length >= 2 && bottomThird >= Math.ceil(share * positions.length),
    };
  })
  .filter(Boolean)
  .sort((a, b) => a.averagePosition - b.averagePosition || a.dispersion - b.dispersion);

const disagreementThreshold = count / 4;
const disagreement = [...motivators]
  .sort((a, b) => b.dispersion - a.dispersion)
  .filter((m) => m.dispersion >= disagreementThreshold && m.people >= 3)
  .slice(0, 3);
const attention = members
  .map((member, index) => ({
    person: display(member, index),
    motivators: member.podium.filter((key) => member.fulfilment[key] === "unmet").map((key) => ({ title: title(key), position: member.positions[key] })),
  }))
  .filter((entry) => entry.motivators.length);
const dates = members.map((member) => member.date).filter(Boolean).sort();

const result = {
  team: typeof flags.title === "string" ? flags.title : null,
  people: members.map((member, index) => ({
    name: display(member, index),
    date: member.date,
    where: member.where,
    podium: member.podium.map(title),
    unmet: Object.keys(member.fulfilment).filter((key) => member.fulfilment[key] === "unmet").map(title),
  })),
  motivatorCount: count,
  sharedTop: motivators.filter((m) => m.sharedTop).map((m) => m.title),
  sharedBottom: motivators.filter((m) => m.sharedBottom).map((m) => m.title),
  mostDisagreement: disagreement.map((m) => ({ title: m.title, dispersion: m.dispersion, best: m.best, worst: m.worst })),
  unmetInPodium: attention,
  motivators,
  rules: { sharedTopBottom: `top/bottom ${third} Positions for at least 2/3 of the People`, disagreement: `Dispersion ≥ ${disagreementThreshold}` },
  configuration: config?.source ?? "none found: titles are Motivator keys",
  problems,
};

if (flags.json) {
  console.log(JSON.stringify(result, null, 2));
  process.exit(0);
}

// ---------------------------------------------------------------------------------------------------------------------
// HTML

const colourOf = (key) => catalogue.find((motivator) => motivator.key === key)?.colour;
const word = (f) => (f === "met" ? t.met : f === "unmet" ? t.unmet : t.centre);
const number = new Intl.NumberFormat(lang, { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const dateFormat = new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", year: "numeric" });
const day = (iso) => (iso ? dateFormat.format(new Date(`${iso}T12:00:00`)) : "?");
const line = (key, extra = "") => `<span class="pl">${disc(colourOf(key))}<span>${esc(title(key))}</span>${extra}</span>`;
const titleList = (list, extra = () => "") => (list.length ? `<span class="podium">${list.map((m) => line(m.key, extra(m))).join("")}</span>` : `<span class="t">${esc(t.none)}</span>`);

const body = [];
const heading = typeof flags.title === "string" ? flags.title : t.team;
body.push(
  masthead({
    eyebrow: t.eyebrow(members.length),
    title: heading,
    dek: esc(t.dek(day(dates[0]), day(dates.at(-1)), count)),
    side: dates[0] === dates.at(-1) ? `<span>${esc(dates[0] ?? "")}</span>` : `<span>${esc(dates[0] ?? "")}</span><b>●</b><span>${esc(dates.at(-1) ?? "")}</span>`,
  }),
);
body.push(
  figures([
    { label: t.sharedTop, value: titleList(motivators.filter((m) => m.sharedTop)), names: true, sub: esc(t.sharedHint(third)) },
    { label: t.sharedBottom, value: titleList(motivators.filter((m) => m.sharedBottom)), names: true },
    { label: t.disagree, value: titleList(disagreement, (m) => `<span class="arrow">${m.best}–${m.worst}</span>`), names: true },
  ]),
);

const legendItem = (html, text) => `<span>${html}${esc(text)}</span>`;

const heat = heatmap({
  columns: motivators.map((m) => ({ title: m.title, colour: colourOf(m.key) })),
  rows: members.map((member, i) => ({
    label: esc(display(member, i)),
    sub: day(member.date),
    cells: motivators.map((m) => {
      const position = member.positions[m.key];
      const f = member.fulfilment[m.key];
      return position === undefined ? null : { position, count, mark: f, markLabel: word(f), tip: `${display(member, i)} · ${m.title}: ${position} · ${word(f)}` };
    }),
  })),
  footer: {
    label: esc(t.average),
    cells: motivators.map((m) => ({ position: Math.round(m.averagePosition), count, text: number.format(m.averagePosition), tip: `${m.title}: ${t.avg} ${number.format(m.averagePosition)} · ${m.best}–${m.worst}` })),
  },
});
const marksLegend = `${legendItem(mark("met", t.met), t.met)}${legendItem(mark("unmet", t.unmet), t.unmet)}`;
body.push(band(`<div class="panel" role="figure" aria-label="${esc(t.heat)}">${heat}<div class="legend"><span>1 ${esc(t.most)} ${aiRamp()} ${count} ${esc(t.least)}</span>${marksLegend}</div></div>` ));

const bars = [`<div class="fbars"><div class="fh l">${esc(t.unmetCol)}</div><div></div><div class="fh">${esc(t.metCol)}</div>`];
motivators.forEach((m, i) => {
  const w = (n) => n / Math.max(1, members.length);
  bars.push(
    `<div class="fl"><span class="n">${m.unmet || ""}</span><span class="bar unmet" style="--w:${w(m.unmet)};--i:${i}"></span></div><div class="fm">${line(m.key)}</div><div class="fr"><span class="bar met" style="--w:${w(m.met)};--i:${i}"></span><span class="n">${m.met || ""}</span></div>`,
  );
});
bars.push(`</div>`);
const cards = attention.length
  ? `<div class="cards">${members
      .map((member, i) => ({ member, i, keys: member.podium.filter((key) => member.fulfilment[key] === "unmet") }))
      .filter((entry) => entry.keys.length)
      .map(({ member, i, keys: unmetKeys }) => `<article class="card"><h3>${esc(display(member, i))}</h3><ul>${unmetKeys.map((key, k) => `<li>${seal(member.positions[key], k)}${line(key)}${mark("unmet", t.unmet)}</li>`).join("")}</ul></article>`)
      .join("")}</div>`
  : `<p class="empty-note">${esc(t.nobody)}</p>`;
// Met and unmet on the left, the People with an unmet Motivator in their Podium on the right.
body.push(
  band(
    `<div class="split"><div class="panel" role="figure" aria-label="${esc(t.fulfil)}">${bars.join("")}</div>` +
      `<div><div class="k step-k">${esc(t.attention)}</div>${cards}</div></div>`,
  ),
);
body.push(dataNotes(problems, t.problems));

const today = new Date().toISOString().slice(0, 10);
const slug = (typeof flags.title === "string" ? flags.title : "team").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "team";
const out = typeof flags.out === "string" ? flags.out : `export/${slug}-${dates.at(-1) ?? today}.html`;
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, page({ lang, title: heading, body: body.join("\n"), footer: `<span>${esc(t.footer(today))}</span><span>motivators-board</span>` }));
console.log(out);
