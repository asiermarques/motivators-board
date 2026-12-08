// Shared by the motivators-team-report and motivators-person-evolution skills: reads Snapshot CSVs, turns each
// Record's Share link into an Order and Fulfilments with the same Normalisation as the app (src/model.ts), loads the
// Configuration (config/ over the Sample configuration). The pages themselves are drawn by report-html.mjs.
//
// No dependencies, Node.js 22+. Interim tooling until `snapshot:report` exists (docs/adr/0002): it follows the same
// rules (Position 1 = most important, Kendall tau distance as the Change indicator, HTML with no JavaScript).
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join, relative } from "node:path";

// ---------------------------------------------------------------------------------------------------------------------
// Arguments

/** `--flag value` and bare `--flag` (true) into `flags`, everything else into `positional`. */
export function parseArgs(argv) {
  const flags = {};
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith("--")) {
      const [name, inline] = arg.slice(2).split(/=(.*)/s);
      if (inline !== undefined) flags[name] = inline;
      else if (i + 1 < argv.length && !argv[i + 1].startsWith("--")) flags[name] = argv[++i];
      else flags[name] = true;
    } else positional.push(arg);
  }
  return { flags, positional };
}

// ---------------------------------------------------------------------------------------------------------------------
// CSV

/** RFC 4180 with a BOM, CRLF and either `,` or `;` (spreadsheets in many locales export `;`) as the delimiter. */
export function parseCsv(text) {
  text = text.replace(/^﻿/, "");
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const count = (ch) => firstLine.split(ch).length - 1;
  const delimiter = count(";") > count(",") ? ";" : ",";
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') (field += '"'), i++;
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delimiter) row.push(field), (field = "");
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field), rows.push(row), (row = []), (field = "");
    } else field += ch;
  }
  if (field !== "" || row.length > 0) row.push(field), rows.push(row);
  const kept = rows.filter((cells) => cells.some((cell) => cell.trim() !== ""));
  return Object.assign(kept, { delimiter });
}

const COLUMNS = {
  id: ["id", "record", "record id"],
  date: ["date", "fecha", "day", "día", "dia", "when", "recorded", "recorded at"],
  name: ["name", "person", "nombre", "persona", "who"],
  link: ["link", "url", "share link", "share_link", "sharelink", "share url", "enlace"],
};

const looksLikeLink = (cell) => /(^|[#&?])order=/.test(cell) || /(^|[#&?])name=.*&/.test(cell);

/** Names are written with a leading `'` when they start with `=`, `+`, `-` or `@` (ADR 0002): undo it for display. */
const unneutralise = (name) => name.replace(/^'(?=[=+\-@])/, "");

const ISO_DATE = /(\d{4})-(\d{2})-(\d{2})/;

/** A cell to `YYYY-MM-DD`, accepting ISO dates and times, `DD/MM/YYYY` and `DD-MM-YYYY`. */
function normaliseDate(cell) {
  const value = cell.trim();
  const iso = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) return `${iso[1]}-${iso[2].padStart(2, "0")}-${iso[3].padStart(2, "0")}`;
  const dmy = value.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  return null;
}

/**
 * The Person's state in a Share link, whatever its domain or path: the URL fragment (`#name=…&order=…`), or the query
 * string when a link was pasted with `?` instead of `#`. A bare `name=…&order=…` is read as it is.
 */
export function shareState(link) {
  try {
    const url = new URL(link);
    return url.hash.length > 1 ? url.hash.slice(1) : url.search.length > 1 ? url.search.slice(1) : "";
  } catch {
    // Not an absolute URL, e.g. "board.example.com/#name=…" or a bare fragment.
  }
  for (const separator of ["#", "?"]) if (link.includes(separator)) return link.slice(link.indexOf(separator) + 1);
  return link.includes("=") ? link.replace(/^&/, "") : "";
}

/**
 * Where the Snapshots are when no input is given: the CSV files of the config folder (`--config`,
 * MOTIVATORS_BOARD_CONFIG_DIR or `config/`), each a dated file of `date,link` rows.
 */
export function defaultInputs(configDir) {
  const dir = configDir ?? process.env.MOTIVATORS_BOARD_CONFIG_DIR ?? "config";
  if (!existsSync(dir)) throw new Error(`No input given and the config folder "${dir}" does not exist.`);
  const files = csvFiles([dir]);
  if (files.length === 0) throw new Error(`No input given and there is no .csv file in "${dir}".`);
  return files;
}

/** Every `.csv` under the inputs (files or folders, recursively), sorted so the Snapshots read in date order. */
export function csvFiles(inputs) {
  const files = [];
  const walk = (path) => {
    if (statSync(path).isDirectory()) for (const entry of readdirSync(path)) walk(join(path, entry));
    else if (path.toLowerCase().endsWith(".csv")) files.push(path);
  };
  for (const input of inputs) {
    if (!existsSync(input)) throw new Error(`Not found: ${input}`);
    walk(input);
  }
  return files.sort();
}

/**
 * The raw Records of the Snapshot CSVs. A header row is optional: without one, the column holding Share links is
 * found by its content and the name is read from the link. A Record's date is its `date` column, or else the
 * `YYYY-MM-DD` in its file name (a Snapshot is a dated file).
 */
export function readRecords(inputs) {
  const records = [];
  const problems = [];
  for (const file of csvFiles(inputs)) {
    const rows = parseCsv(readFileSync(file, "utf8"));
    if (rows.length === 0) continue;
    const header = rows[0].map((cell) => cell.trim().toLowerCase());
    const column = (kind) => header.findIndex((cell) => COLUMNS[kind].includes(cell));
    let columns = { id: column("id"), date: column("date"), name: column("name"), link: column("link") };
    let body = rows.slice(1);
    let firstLine = 2;
    let width = header.length;
    if (columns.link === -1) {
      const linkColumn = rows[0].findIndex(looksLikeLink);
      if (linkColumn === -1) {
        const found = rows.slice(1).flatMap((row) => row.map((cell, i) => (looksLikeLink(cell) ? i : -1))).find((i) => i >= 0);
        if (found === undefined) {
          problems.push(`${file}: no column holds Share links (expected a header such as "link").`);
          continue;
        }
        columns.link = found;
      } else {
        // No header row: the first row is already a Record.
        columns = { id: -1, date: rows[0].findIndex((cell) => normaliseDate(cell) !== null), name: -1, link: linkColumn };
        body = rows;
        firstLine = 1;
        // Without a header, the link is taken to be the last column.
        width = linkColumn + 1;
      }
    }
    const fileDate = basename(file).match(ISO_DATE)?.[0] ?? null;
    body.forEach((row, index) => {
      const line = firstLine + index;
      const shown = relative(process.cwd(), file);
      const where = `${shown && !shown.startsWith("..") ? shown : file}:${line}`;
      // A link written without quotes is split at the commas of its lists: join the extra cells back into it.
      const extra = Math.max(0, row.length - width);
      if (extra) row = [...row.slice(0, columns.link), row.slice(columns.link, columns.link + extra + 1).join(rows.delimiter), ...row.slice(columns.link + extra + 1)];
      const link = (row[columns.link] ?? "").trim();
      if (!link) return problems.push(`${where}: empty Share link, skipped.`);
      const hash = shareState(link);
      if (!hash) return problems.push(`${where}: "${link.slice(0, 60)}" is not a Share link, skipped.`);
      const params = new URLSearchParams(hash);
      const list = (name) => (params.get(name) ?? "").split(",").filter(Boolean);
      const rawDate = columns.date >= 0 ? row[columns.date] ?? "" : "";
      const date = (rawDate && normaliseDate(rawDate)) || fileDate;
      if (rawDate && !normaliseDate(rawDate)) problems.push(`${where}: unreadable date "${rawDate}".`);
      const name = unneutralise((columns.name >= 0 ? row[columns.name] : "")?.trim() || params.get("name")?.trim() || "");
      records.push({
        file,
        line,
        where,
        id: columns.id >= 0 ? (row[columns.id] ?? "").trim() : "",
        date,
        name,
        lang: params.get("lang") ?? "",
        rawOrder: list("order"),
        met: list("met"),
        unmet: list("unmet"),
      });
    });
  }
  return { records, problems };
}

// ---------------------------------------------------------------------------------------------------------------------
// Configuration

const MOTIVATOR_FILE = /^([a-z0-9-]+)\.md$/;
const TRANSLATION_FILE = /^([a-z0-9-]+)\.([A-Za-z-]+)\.md$/;
const HEX_COLOUR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/** A Markdown file's frontmatter (flat `key: value` only, which is all Motivator files hold) and its body. */
function readFrontmatter(source) {
  const lines = source.replace(/^﻿/, "").split(/\r?\n/);
  if (lines[0]?.trimEnd() !== "---") return { fields: {}, body: source.trim() };
  const end = lines.findIndex((line, i) => i > 0 && line.trimEnd() === "---");
  const fields = {};
  for (const line of lines.slice(1, end)) {
    const match = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (match) fields[match[1]] = match[2].trim().replace(/^(['"])(.*)\1$/, "$2");
  }
  return { fields, body: lines.slice(end + 1).join("\n").trim() };
}

/**
 * The Configuration the Records were made with: `--config` or MOTIVATORS_BOARD_CONFIG_DIR or `config/`, over the
 * Sample configuration (`config.example/` in a clone, or inside node_modules in an Adopter repository). Its
 * `motivators/` folder, when it has one, is the whole set. Null when neither exists: the keys of the links are used.
 */
export function loadConfig(configDir) {
  const own = configDir ?? process.env.MOTIVATORS_BOARD_CONFIG_DIR ?? "config";
  const sample = ["config.example", "node_modules/motivators-board/config.example"].find((dir) => existsSync(dir));
  const pick = (name) => [own, sample].filter(Boolean).map((dir) => join(dir, name)).find((path) => existsSync(path));
  const motivatorsDir = pick("motivators");
  if (!motivatorsDir) return null;
  const settingsPath = pick("settings.yml");
  const settings = settingsPath ? readFileSync(settingsPath, "utf8") : "";
  const locale = settings.match(/^locale:\s*["']?([A-Za-z-]+)/m)?.[1] ?? "en";
  const files = readdirSync(motivatorsDir).sort();
  const motivators = files
    .filter((file) => MOTIVATOR_FILE.test(file))
    .map((file) => {
      const key = file.match(MOTIVATOR_FILE)[1];
      const { fields, body } = readFrontmatter(readFileSync(join(motivatorsDir, file), "utf8"));
      const texts = { [locale]: { title: fields.title || key, description: body } };
      for (const translation of files.filter((other) => other.startsWith(`${key}.`) && TRANSLATION_FILE.test(other))) {
        const other = readFrontmatter(readFileSync(join(motivatorsDir, translation), "utf8"));
        texts[translation.match(TRANSLATION_FILE)[2]] = { title: other.fields.title || key, description: other.body };
      }
      return { key, colour: HEX_COLOUR.test(fields.colour ?? "") ? fields.colour : "#888888", texts };
    });
  return { locale, motivators, source: motivatorsDir };
}

/** The configured Motivators, or, with no Configuration, every key the Records rank, in first-seen order. */
export function motivatorCatalogue(config, records) {
  if (config) return config.motivators;
  const keys = [...new Set(records.flatMap((record) => record.rawOrder))].filter((key) => /^[a-z0-9-]+$/.test(key));
  return keys.map((key) => ({ key, colour: "#888888", texts: {} }));
}

/** The Title of a Motivator in `lang`, falling back to the Default locale and then to its key. */
export function titleOf(motivator, lang, defaultLocale) {
  return motivator.texts[lang]?.title ?? motivator.texts[defaultLocale]?.title ?? motivator.key;
}

// ---------------------------------------------------------------------------------------------------------------------
// Normalisation and measures

/**
 * A Record as an Order, with the Normalisation of the app: unknown keys and duplicates are dropped, and a Motivator
 * listed as both Met and Unmet gets neither. Motivators the link does not rank (the Configuration gained them after
 * the Record) are NOT appended as the app does, because that would place them at the top: they are left out of every
 * measure and named in `unranked`. A Record that ranks no configured Motivator is unusable.
 */
export function normaliseRecord(record, keys) {
  const known = new Set(keys);
  const ranked = [];
  const ignored = [];
  for (const key of record.rawOrder) (known.has(key) && !ranked.includes(key) ? ranked : ignored).push(key);
  const unranked = keys.filter((key) => !ranked.includes(key));
  const met = record.met.filter((key) => known.has(key));
  const unmet = record.unmet.filter((key) => known.has(key));
  const fulfilment = {};
  for (const key of met) if (!unmet.includes(key)) fulfilment[key] = "met";
  for (const key of unmet) if (!met.includes(key)) fulfilment[key] = "unmet";
  // `order` runs from least to most important: Position 1 is its last key.
  const positions = Object.fromEntries(ranked.map((key, index) => [key, ranked.length - index]));
  const podium = [...ranked].reverse().slice(0, 3);
  return { ...record, ranked, positions, podium, fulfilment, ignored, unranked, usable: ranked.length >= 2 };
}

/** Kendall tau distance over the Motivators both Records rank: discordant pairs, and their share of all pairs (0–1). */
export function kendallTau(a, b) {
  const common = Object.keys(a.positions).filter((key) => key in b.positions);
  let discordant = 0;
  for (let i = 0; i < common.length; i++)
    for (let j = i + 1; j < common.length; j++) {
      const [x, y] = [common[i], common[j]];
      if (Math.sign(a.positions[x] - a.positions[y]) !== Math.sign(b.positions[x] - b.positions[y])) discordant++;
    }
  const pairs = (common.length * (common.length - 1)) / 2;
  return { discordant, pairs, distance: pairs ? discordant / pairs : 0, compared: common.length };
}

/** Records in date order; undated ones last, in reading order. */
export function byDate(records) {
  return [...records].sort((a, b) => (a.date ?? "9999") .localeCompare(b.date ?? "9999") || a.file.localeCompare(b.file) || a.line - b.line);
}

/** For matching names typed by a Facilitator: case, accents and extra spaces do not count. */
export function personKey(name) {
  return name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
}

/**
 * How to show each Person: the spelling of their name used most often across the Records (the first one on a tie),
 * so "ana lopez" typed once does not replace "Ana López" written everywhere else.
 */
export function displayNames(records) {
  const counts = new Map();
  for (const record of records) {
    const id = personKey(record.name);
    if (!id) continue;
    const spellings = counts.get(id) ?? new Map();
    spellings.set(record.name, (spellings.get(record.name) ?? 0) + 1);
    counts.set(id, spellings);
  }
  return new Map([...counts].map(([id, spellings]) => [id, [...spellings].reduce((best, entry) => (entry[1] > best[1] ? entry : best))[0]]));
}

export const round = (value, digits = 2) => Math.round(value * 10 ** digits) / 10 ** digits;
