// Turns the Configuration resolved at build time into a validated, typed Config.
// Adapted from progression-radar 1.3.0 (src/config.ts).
import { images as configImages, origins as configOrigins, raw as rawConfig } from "virtual:motivators-board-config";
import { SHIPPED_STRINGS, type UiStrings } from "./strings";
import { MOTIVATOR_KEY, RESERVED_PARAMETERS, type Config, type Motivator, type MotivatorText, type Settings } from "./model";

export class ConfigError extends Error {
  constructor(readonly problems: string[]) {
    super(`Invalid configuration:\n- ${problems.join("\n- ")}`);
    this.name = "ConfigError";
  }
}

export function loadConfig(): Config {
  return parseConfig(rawConfig, configImages, configOrigins);
}

/** Where each file was read from, e.g. "config.example/settings.yml", so problems can name it. */
export interface Origins {
  settings: string;
  /** The motivators/ folder. */
  motivators: string;
  /** The Motivator file of each raw Motivator, in the same order. */
  motivatorFiles: string[];
  /** Folders searched for images, in order, e.g. ["config/", "config.example/"]. */
  folders: string[];
  /** The UI strings file of each Locale that has one, e.g. { es: "config/i18n/es.yml" }. */
  strings: Record<string, string>;
  /** Where a UI strings file is added, e.g. "config/i18n/". */
  stringsFolder: string;
  /** Every Motivator file by its Motivator key, the ones that could not be read too. */
  keys: Record<string, string>;
  /** Every Motivator translation file by "<key>.<locale>", the ones that could not be read too. */
  translations: Record<string, string>;
}

interface RawConfig {
  /** The Motivator files that could be read, in Configuration order, each with its key. */
  motivators: unknown[];
  /** The Motivator translation files that could be read, each with its key and Locale. */
  translations: (MotivatorText & { key: string; locale: string })[];
  settings: unknown;
  /** The parsed UI strings file of each Locale that has one. */
  strings: Record<string, unknown>;
  /** Mistakes already found while reading the Motivator files, listed with the ones found here. */
  problems: string[];
}

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === "object" && value !== null && !Array.isArray(value);
const isNonEmptyString = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";

const LOCALE = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/;
const DEFAULT_TITLE = "Motivators Board";
const SETTINGS = ["title", "logo", "footer", "locale", "locales"];

/** A Motivator file as read by scripts/motivator-markdown.ts, with its key. */
interface RawMotivator extends MotivatorText {
  key: string;
  icon: string;
  colour: string;
}

/** Validates the raw Configuration. Throws a ConfigError listing every problem found. */
export function parseConfig(raw: RawConfig, images: Record<string, string>, origins: Origins): Config {
  const problems = [...raw.problems];
  const searched = origins.folders.join(" or ");
  const image = (name: string, where: string, what: string) => {
    if (!images[name]) problems.push(`${where}: ${what} "${name}" was not found in ${searched}`);
    return images[name];
  };

  const read = (raw.motivators as RawMotivator[]).map((motivator, index) => ({
    ...motivator,
    icon: image(motivator.icon, origins.motivatorFiles[index], "icon"),
  }));
  for (const [key, file] of Object.entries(origins.keys)) keyProblem(key, file, problems);
  // When a Motivator file was reported as wrong there is nothing more to say about the missing list.
  if (raw.motivators.length === 0 && raw.problems.length === 0) {
    problems.push(`${origins.motivators} has no Motivator file; add a .md file for each Motivator`);
  }

  const settings = parseSettings(raw.settings, origins.settings, image, problems);
  // Without valid Locales there is no way to tell which translations and UI strings are missing.
  const locales = [...new Set(settings.locales.filter((locale) => LOCALE.test(locale)))];
  const declared = `${origins.settings} (${locales.join(", ")})`;
  translationProblems(locales, settings.locale, declared, origins, problems);

  const translations = new Map(raw.translations.map((translation) => [`${translation.key}.${translation.locale}`, translation]));
  const motivators = read.map(({ key, icon, colour, title, description }): Motivator => {
    const texts: Record<string, MotivatorText> = { [settings.locale]: { title, description } };
    for (const locale of locales) {
      const translation = translations.get(`${key}.${locale}`);
      if (locale !== settings.locale && translation) texts[locale] = { title: translation.title, description: translation.description };
    }
    return { key, texts, icon, colour };
  });

  for (const other of Object.keys(raw.strings).filter((name) => !locales.includes(name))) {
    problems.push(`${origins.strings[other]}: the Locale "${other}" is not declared in ${declared}; remove the file or add "${other}" to locales`);
  }
  const strings = Object.fromEntries(locales.map((locale) => [locale, parseStrings(raw.strings, locale, origins, problems)]));

  if (problems.length > 0) throw new ConfigError(problems);
  return { settings, motivators, strings };
}

/**
 * Every declared Locale other than the Default one needs a Motivator translation file for each Motivator, and every
 * Motivator translation file needs a declared Locale other than the Default one and a Motivator file.
 */
function translationProblems(locales: string[], defaultLocale: string, declared: string, origins: Origins, problems: string[]) {
  for (const [id, file] of Object.entries(origins.translations)) {
    const key = id.slice(0, id.indexOf("."));
    const locale = id.slice(id.indexOf(".") + 1);
    if (locale === defaultLocale) {
      problems.push(`${file}: "${locale}" is the Default locale, so this Title and Description belong in ${key}.md; remove the file`);
    } else if (!locales.includes(locale)) {
      problems.push(`${file}: the Locale "${locale}" is not declared in ${declared}; remove the file or add "${locale}" to locales`);
    } else if (!origins.keys[key]) {
      problems.push(`${file}: there is no ${key}.md for this translation; add it or rename the file`);
    }
  }
  const keys = Object.keys(origins.keys).filter((key) => MOTIVATOR_KEY.test(key) && !(RESERVED_PARAMETERS as readonly string[]).includes(key));
  for (const key of keys) {
    for (const locale of locales.filter((locale) => locale !== defaultLocale)) {
      if (origins.translations[`${key}.${locale}`] === undefined) {
        problems.push(`${origins.motivators}${key}.${locale}.md is missing: write the Title and the Description of "${key}" in the Locale "${locale}"`);
      }
    }
  }
}

const SHIPPED: Record<string, UiStrings> = SHIPPED_STRINGS;

/** Every UI string by its dotted name, e.g. "board.least". */
function flatten(strings: UiStrings, prefix = ""): Map<string, string> {
  const result = new Map<string, string>();
  for (const [name, value] of Object.entries(strings)) {
    if (typeof value === "string") result.set(prefix + name, value);
    else for (const [inner, text] of flatten(value, `${prefix}${name}.`)) result.set(inner, text);
  }
  return result;
}

function unflatten(flat: Map<string, string>): UiStrings {
  const result: UiStrings = {};
  for (const [name, text] of flat) {
    const parts = name.split(".");
    let node = result;
    for (const part of parts.slice(0, -1)) node = (node[part] ??= {}) as UiStrings;
    node[parts[parts.length - 1]] = text;
  }
  return result;
}

/**
 * The UI strings of a declared Locale: the shipped ones, each replaced by the Adopter's override when there is one.
 * A Locale that is not shipped must translate every UI string.
 */
function parseStrings(raw: Record<string, unknown>, locale: string, origins: Origins, problems: string[]): UiStrings {
  const reference = flatten(SHIPPED_STRINGS.en);
  const shipped = SHIPPED[locale] ? flatten(SHIPPED[locale]) : new Map<string, string>();
  const file = origins.strings[locale] ?? `${origins.stringsFolder}${locale}.yml`;

  const overrides = new Map<string, string>();
  const own = raw[locale];
  if (own !== undefined && own !== null) {
    if (!isObject(own)) problems.push(`${file} must be a list of "key: value" lines`);
    else readOverrides(own, "", file, reference, overrides, problems);
  }

  const strings = new Map<string, string>();
  for (const name of reference.keys()) {
    const text = overrides.get(name) ?? shipped.get(name);
    if (text === undefined) problems.push(`${file}: the UI string "${name}" is missing for the Locale "${locale}"`);
    else strings.set(name, text);
  }
  return unflatten(strings);
}

function readOverrides(node: Raw, prefix: string, file: string, reference: Map<string, string>, into: Map<string, string>, problems: string[]) {
  for (const [key, value] of Object.entries(node)) {
    const name = prefix + key;
    if (reference.has(name)) {
      if (typeof value === "string") into.set(name, value);
      else problems.push(`${file}: "${name}" must be a text`);
    } else if (isObject(value) && [...reference.keys()].some((known) => known.startsWith(`${name}.`))) {
      readOverrides(value, `${name}.`, file, reference, into, problems);
    } else {
      problems.push(`${file}: "${name}" is not a UI string`);
    }
  }
}

function keyProblem(key: string, file: string, problems: string[]) {
  if ((RESERVED_PARAMETERS as readonly string[]).includes(key)) {
    problems.push(`${file}: "${key}" is reserved for the Share link (${RESERVED_PARAMETERS.join(", ")}) and cannot be a Motivator key; rename the file`);
  } else if (!MOTIVATOR_KEY.test(key)) {
    const suggestion = key.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
    const example = suggestion && !(RESERVED_PARAMETERS as readonly string[]).includes(suggestion) ? `, e.g. "${suggestion}.md"` : "";
    problems.push(`${file}: the Motivator key "${key}" must use only lowercase letters, digits and "-"; rename the file${example}`);
  }
}

function parseSettings(
  raw: unknown,
  file: string,
  image: (name: string, where: string, what: string) => string | undefined,
  problems: string[],
): Settings {
  if (!isObject(raw) && raw !== null && raw !== undefined) problems.push(`${file} must be a list of "key: value" lines`);
  const values = isObject(raw) ? raw : {};

  for (const name of Object.keys(values).filter((name) => !SETTINGS.includes(name))) {
    problems.push(
      /^(languages?|default_?locale)$/i.test(name)
        ? `${file}: "${name}" is not a setting; declare the Locales with "locales" and the Default locale with "locale"`
        : `${file}: "${name}" is not a setting; use title, logo, footer, locale and locales`,
    );
  }

  if (Array.isArray(values.locale)) {
    problems.push(`${file}: "locale" must be one language code such as "en", the Default locale; list every Locale in "locales"`);
  } else if (!isNonEmptyString(values.locale)) {
    problems.push(`${file} needs a "locale", the Locale of the Titles, Descriptions and UI strings, e.g. "en"`);
  } else if (!LOCALE.test(values.locale)) {
    problems.push(`${file}: locale "${values.locale}" must be a language code such as "en" or "pt-BR"`);
  }
  const locale = typeof values.locale === "string" ? values.locale : "";

  const settings: Settings = {
    title: isNonEmptyString(values.title) ? values.title : DEFAULT_TITLE,
    locale,
    locales: "locales" in values ? parseLocales(values.locales, locale, file, problems) : [locale],
  };
  if (isNonEmptyString(values.logo)) settings.logo = image(values.logo, file, "logo");
  if (isNonEmptyString(values.footer)) settings.footer = values.footer;
  return settings;
}

/** The declared Locales: `locales` lists them all, the Default locale among them. */
function parseLocales(raw: unknown, defaultLocale: string, file: string, problems: string[]): string[] {
  if (!Array.isArray(raw) || !raw.every((item) => typeof item === "string")) {
    problems.push(`${file}: "locales" must be a list of language codes such as [en, es]`);
    return [defaultLocale];
  }
  for (const locale of raw.filter((locale) => !LOCALE.test(locale))) {
    problems.push(`${file}: locales: "${locale}" must be a language code such as "en" or "pt-BR"`);
  }
  for (const locale of new Set(raw.filter((locale, index) => raw.indexOf(locale) !== index))) {
    problems.push(`${file}: locales: "${locale}" is declared twice`);
  }
  if (LOCALE.test(defaultLocale) && !raw.includes(defaultLocale)) {
    problems.push(`${file}: the Default locale "${defaultLocale}" must be one of the declared Locales (${raw.join(", ")}); add it to locales`);
  }
  return raw;
}
