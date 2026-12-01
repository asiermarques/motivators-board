// Reads one Motivator file (Markdown with a YAML frontmatter) into the raw shape of a Motivator. The Motivator key is
// the file name, so it is not read here. Build time only: it never reaches the bundle.
// Adapted from progression-radar 1.3.0 (scripts/category-markdown.ts).
import { LineCounter, isMap, isScalar, parseDocument } from "yaml";

export interface RawMotivator {
  /** File name of the icon image in the config folder. */
  icon: string;
  colour: string;
  title: string;
  /** Markdown. */
  description: string;
}

export interface MotivatorReading {
  /** Missing when the file has any problem. */
  motivator?: RawMotivator;
  /** Each mistake as `<file>:<line>: <message>`. */
  problems: string[];
}

const FIELDS = ["icon", "colour", "title"] as const;
const HEX_COLOUR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/** Splits "---\n…\n---\n" off the start of the file. `bodyLine` is the line (1-based) where the body begins. */
function splitFrontmatter(source: string): { yaml: string; body: string; bodyLine: number } | "missing" | "unclosed" {
  const lines = source.split("\n");
  if (lines[0].trimEnd() !== "---") return "missing";
  const end = lines.findIndex((line, index) => index > 0 && line.trimEnd() === "---");
  if (end === -1) return "unclosed";
  return { yaml: lines.slice(1, end).join("\n"), body: lines.slice(end + 1).join("\n"), bodyLine: end + 2 };
}

export interface RawTranslation {
  title: string;
  /** Markdown. */
  description: string;
}

export interface TranslationReading {
  /** Missing when the file has any problem. */
  translation?: RawTranslation;
  /** Each mistake as `<file>:<line>: <message>`. */
  problems: string[];
}

type Report = (line: number, message: string) => void;

/** What one kind of file may hold in its frontmatter, and how to say that a field is not allowed. */
interface Kind<Field extends string> {
  fields: readonly Field[];
  notAllowed: (name: string) => string;
}

const MOTIVATOR_FILE: Kind<(typeof FIELDS)[number]> = {
  fields: FIELDS,
  notAllowed: (name) => `"${name}" is not allowed in the frontmatter; use only "icon", "colour" and "title" (the Motivator key is the file name)`,
};

/** The Motivator file a translation file belongs to, e.g. "craft.md" for "config/motivators/craft.es.md". */
const motivatorFileOf = (label: string) => label.slice(label.lastIndexOf("/") + 1).replace(/\.[^.]*\.md$/, ".md");

/** Reads the frontmatter and the Description of a file, or reports why it cannot. */
function readParts<Field extends string>(source: string, label: string, kind: Kind<Field>, report: Report) {
  const parts = splitFrontmatter(source.replace(/\r\n?/g, "\n"));
  if (parts === "missing") {
    const held = kind.fields.length === 1 ? `"${kind.fields[0]}"` : `${kind.fields.slice(0, -1).map((name) => `"${name}"`).join(", ")} and "${kind.fields.at(-1)}"`;
    report(1, `the file must start with a frontmatter ("---" on the first line) holding ${held}`);
    return undefined;
  }
  if (parts === "unclosed") {
    report(1, 'the frontmatter is not closed; add a "---" line after it');
    return undefined;
  }
  const front = readFrontmatter(parts.yaml, label, kind, report);
  const description = parts.body.trim();
  if (description === "") report(parts.bodyLine, "the Description is empty; write it below the frontmatter");
  return front && { front, description };
}

/**
 * Reads a Motivator file. `label` is how the file is named in problems, e.g. "config/motivators/craft.md".
 * Throws on a YAML syntax error in the frontmatter, like the other YAML files do.
 */
export function readMotivatorFile(source: string, label: string): MotivatorReading {
  const problems: string[] = [];
  const parts = readParts(source, label, MOTIVATOR_FILE, (line, message) => problems.push(`${label}:${line}: ${message}`));
  if (problems.length > 0 || !parts) return { problems };
  return { motivator: { ...parts.front, description: parts.description }, problems };
}

/**
 * Reads a Motivator translation file, `<key>.<locale>.md`: the Title and the Description of a Motivator in one
 * Locale other than the Default locale. Its icon and colour are in the Motivator file. Throws on a YAML syntax error.
 */
export function readMotivatorTranslation(source: string, label: string): TranslationReading {
  const problems: string[] = [];
  const kind: Kind<"title"> = {
    fields: ["title"],
    notAllowed: (name) =>
      `"${name}" is not allowed in a Motivator translation file, which only holds a "title" and the Description; the icon and the colour are in ${motivatorFileOf(label)}`,
  };
  const parts = readParts(source, label, kind, (line, message) => problems.push(`${label}:${line}: ${message}`));
  if (problems.length > 0 || !parts) return { problems };
  return { translation: { title: parts.front.title, description: parts.description }, problems };
}

function readFrontmatter<Field extends string>(yaml: string, label: string, kind: Kind<Field>, report: Report): Record<Field, string> | undefined {
  // The frontmatter starts on line 2 of the file, after the opening "---".
  const lineCounter = new LineCounter();
  const document = parseDocument(yaml, { lineCounter });
  if (document.errors.length > 0) {
    const error = document.errors[0];
    const line = (error.linePos?.[0].line ?? 1) + 1;
    const message = error.message.split("\n")[0].replace(/ at line \d+, column \d+:?$/, "");
    throw new Error(`${label}:${line}: ${message}`);
  }

  const map = document.contents;
  // An empty frontmatter lacks every field, which is reported below.
  if (map !== null && !isMap(map)) {
    report(2, 'the frontmatter must be a list of "key: value" lines');
    return undefined;
  }

  const lineOf = (offset: number) => lineCounter.linePos(offset).line + 1;
  const values: Record<string, unknown> = {};
  const lines: Record<string, number> = {};
  for (const pair of map?.items ?? []) {
    const name = isScalar(pair.key) ? String(pair.key.value) : String(pair.key);
    const line = isScalar(pair.key) && pair.key.range ? lineOf(pair.key.range[0]) : 2;
    if (!(kind.fields as readonly string[]).includes(name)) {
      report(line, kind.notAllowed(name));
      continue;
    }
    values[name] = isScalar(pair.value) ? pair.value.value : pair.value?.toJSON?.();
    lines[name] = line;
  }

  let valid = true;
  for (const name of kind.fields) {
    const value = values[name];
    if (!(name in values)) {
      report(1, `the frontmatter needs ${name === "icon" ? "an" : "a"} "${name}"`);
      valid = false;
    } else if (typeof value !== "string" || value.trim() === "") {
      report(lines[name], `"${name}" must be a non-empty text`);
      valid = false;
    } else if (name === "colour" && !HEX_COLOUR.test(value)) {
      report(lines[name], '"colour" must be a hex colour such as "#2f7d6d"');
      valid = false;
    }
  }
  if (!valid) return undefined;
  return Object.fromEntries(kind.fields.map((name) => [name, (values[name] as string).trim()])) as Record<Field, string>;
}
