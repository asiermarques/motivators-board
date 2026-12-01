import { describe, expect, it } from "vitest";
import { ConfigError, loadConfig, parseConfig, type Origins } from "./config";
import { SHIPPED_STRINGS, type UiStrings } from "./strings";

const origins: Origins = {
  settings: "config.example/settings.yml",
  motivators: "config.example/motivators/",
  motivatorFiles: ["config.example/motivators/craft.md", "config.example/motivators/discovery.md"],
  folders: ["config/", "config.example/"],
  strings: {},
  stringsFolder: "config/i18n/",
  keys: { craft: "config.example/motivators/craft.md", discovery: "config.example/motivators/discovery.md" },
  translations: {},
};

const images = { "craft.svg": "/assets/craft.svg", "discovery.svg": "/assets/discovery.svg", "logo.svg": "/assets/logo.svg" };

const craft = { key: "craft", icon: "craft.svg", colour: "#2f7d6d", title: "Craft", description: "Doing it well." };
const discovery = { key: "discovery", icon: "discovery.svg", colour: "#c0361c", title: "Discovery", description: "Learning." };
const settings = { title: "Our Motivators", logo: "logo.svg", footer: "Made by us", locale: "en" };

function problemsOf(raw: Parameters<typeof parseConfig>[0]): string[] {
  try {
    parseConfig(raw, images, origins);
    return [];
  } catch (error) {
    if (error instanceof ConfigError) return error.problems;
    throw error;
  }
}

describe("parseConfig", () => {
  it("turns the raw Configuration into Motivators in Configuration order and the settings", () => {
    const config = parseConfig({ motivators: [craft, discovery], settings, problems: [], strings: {}, translations: [] }, images, origins);
    expect(config).toEqual({
      settings: { title: "Our Motivators", logo: "/assets/logo.svg", footer: "Made by us", locale: "en", locales: ["en"] },
      motivators: [
        { key: "craft", icon: "/assets/craft.svg", colour: "#2f7d6d", texts: { en: { title: "Craft", description: "Doing it well." } } },
        { key: "discovery", icon: "/assets/discovery.svg", colour: "#c0361c", texts: { en: { title: "Discovery", description: "Learning." } } },
      ],
      strings: { en: SHIPPED_STRINGS.en },
    });
  });

  it("leaves the logo and the footer out when they are not set, and gives a default title", () => {
    const config = parseConfig({ motivators: [craft], settings: { locale: "en" }, problems: [], strings: {}, translations: [] }, images, origins);
    expect(config.settings).toEqual({ title: "Motivators Board", locale: "en", locales: ["en"] });
  });

  it("lists the problems found while reading the Motivator files with its own", () => {
    expect(problemsOf({ motivators: [craft], settings: {}, problems: ["config.example/motivators/x.md:1: broken"], strings: {}, translations: [] })).toEqual([
      "config.example/motivators/x.md:1: broken",
      'config.example/settings.yml needs a "locale", the Locale of the Titles, Descriptions and UI strings, e.g. "en"',
    ]);
  });

  it("reports a Configuration with no Motivator", () => {
    expect(problemsOf({ motivators: [], settings, problems: [], strings: {}, translations: [] })).toEqual([
      "config.example/motivators/ has no Motivator file; add a .md file for each Motivator",
    ]);
  });

  it("reports an icon or a logo that is not in the config folder", () => {
    expect(
      problemsOf({ motivators: [{ ...craft, icon: "lens.svg" }], settings: { ...settings, logo: "brand.png" }, problems: [], strings: {}, translations: [] }),
    ).toEqual([
      'config.example/motivators/craft.md: icon "lens.svg" was not found in config/ or config.example/',
      'config.example/settings.yml: logo "brand.png" was not found in config/ or config.example/',
    ]);
  });

  it("reports a Motivator key outside [a-z0-9-]+, which is the name of its Motivator file", () => {
    const keys = { "Craft Work": "config.example/motivators/Craft Work.md" };
    expect(() => parseConfig({ motivators: [craft], settings, problems: [], strings: {}, translations: [] }, images, { ...origins, keys })).toThrow(
      new ConfigError([
        'config.example/motivators/Craft Work.md: the Motivator key "Craft Work" must use only lowercase letters, digits and "-"; rename the file, e.g. "craft-work.md"',
      ]),
    );
  });

  it("reports a Reserved parameter used as a Motivator key, even in a file that could not be read", () => {
    const keys = { order: "config.example/motivators/order.md", name: "config.example/motivators/name.md" };
    const raw = { motivators: [craft], settings, problems: ["config.example/motivators/name.md:5: the Description is empty"], strings: {}, translations: [] };
    expect(() => parseConfig(raw, images, { ...origins, keys })).toThrow(
      new ConfigError([
        "config.example/motivators/name.md:5: the Description is empty",
        'config.example/motivators/order.md: "order" is reserved for the Share link (name, lang, met, unmet, order) and cannot be a Motivator key; rename the file',
        'config.example/motivators/name.md: "name" is reserved for the Share link (name, lang, met, unmet, order) and cannot be a Motivator key; rename the file',
      ]),
    );
  });

  it("reports met and unmet, the Fulfilment parameters, as Reserved parameters", () => {
    const keys = { met: "config.example/motivators/met.md", unmet: "config.example/motivators/unmet.md" };
    expect(() => parseConfig({ motivators: [craft], settings, problems: [], strings: {}, translations: [] }, images, { ...origins, keys })).toThrow(
      new ConfigError([
        'config.example/motivators/met.md: "met" is reserved for the Share link (name, lang, met, unmet, order) and cannot be a Motivator key; rename the file',
        'config.example/motivators/unmet.md: "unmet" is reserved for the Share link (name, lang, met, unmet, order) and cannot be a Motivator key; rename the file',
      ]),
    );
  });

  it("reports a locale that is not a language code", () => {
    expect(problemsOf({ motivators: [craft], settings: { ...settings, locale: "English" }, problems: [], strings: {}, translations: [] })).toEqual([
      'config.example/settings.yml: locale "English" must be a language code such as "en" or "pt-BR"',
    ]);
  });

  it("reports settings it does not know, pointing a misnamed list of Locales to locales", () => {
    expect(problemsOf({ motivators: [craft], settings: { ...settings, languages: ["en", "es"], colour: "red" }, problems: [], strings: {}, translations: [] })).toEqual([
      'config.example/settings.yml: "languages" is not a setting; declare the Locales with "locales" and the Default locale with "locale"',
      'config.example/settings.yml: "colour" is not a setting; use title, logo, footer, locale and locales',
    ]);
  });

  it("reports a locale that is a list of Locales", () => {
    expect(problemsOf({ motivators: [craft], settings: { ...settings, locale: ["en", "es"] }, problems: [], strings: {}, translations: [] })).toEqual([
      'config.example/settings.yml: "locale" must be one language code such as "en", the Default locale; list every Locale in "locales"',
    ]);
  });

  it("reports settings that are not a list of key: value lines", () => {
    expect(problemsOf({ motivators: [craft], settings: ["en"], problems: [], strings: {}, translations: [] })).toEqual([
      'config.example/settings.yml must be a list of "key: value" lines',
      'config.example/settings.yml needs a "locale", the Locale of the Titles, Descriptions and UI strings, e.g. "en"',
    ]);
  });
});

describe("UI strings", () => {
  const withStrings = (locale: string, strings: Record<string, unknown>, labels: Record<string, string>) =>
    parseConfig({ motivators: [craft], settings: { ...settings, locale }, problems: [], strings, translations: [] }, images, { ...origins, strings: labels });

  it("uses the shipped UI strings of the Locale", () => {
    expect(withStrings("en", {}, {}).strings).toEqual({ en: SHIPPED_STRINGS.en });
  });

  it("replaces the shipped UI strings with the Adopter's overrides, one by one", () => {
    const strings = withStrings("en", { en: { board: { least: "Matters less" } } }, { en: "config/i18n/en.yml" }).strings.en;
    expect(strings.board).toEqual({ ...SHIPPED_STRINGS.en.board, least: "Matters less" });
    expect(strings.share).toEqual(SHIPPED_STRINGS.en.share);
  });

  it("reports overrides that are not UI strings, or not texts", () => {
    expect(() =>
      withStrings("en", { en: { board: { least: 3, lest: "x" }, extra: "y" } }, { en: "config/i18n/en.yml" }),
    ).toThrow(
      new ConfigError([
        'config/i18n/en.yml: "board.least" must be a text',
        'config/i18n/en.yml: "board.lest" is not a UI string',
        'config/i18n/en.yml: "extra" is not a UI string',
      ]),
    );
  });

  it("uses the shipped Spanish UI strings, with the Adopter's overrides", () => {
    expect(withStrings("es", {}, {}).strings).toEqual({ es: SHIPPED_STRINGS.es });
    const strings = withStrings("es", { es: { share: { copy: "Copia el enlace" } } }, { es: "config/i18n/es.yml" }).strings.es;
    expect(strings.share).toEqual({ ...SHIPPED_STRINGS.es.share, copy: "Copia el enlace" });
  });

  it("ships every UI string, with the same interpolations, in every shipped Locale", () => {
    const flat = (strings: UiStrings, prefix = ""): Map<string, string> =>
      new Map(
        Object.entries(strings).flatMap(([key, value]) =>
          typeof value === "string" ? [[prefix + key, value] as const] : [...flat(value, `${prefix}${key}.`)],
        ),
      );
    const variables = (text: string) => [...text.matchAll(/{{\s*(\w+)\s*}}/g)].map((match) => match[1]).sort();
    const reference = flat(SHIPPED_STRINGS.en);
    for (const [locale, strings] of Object.entries(SHIPPED_STRINGS)) {
      const own = flat(strings);
      expect([...own.keys()], locale).toEqual([...reference.keys()]);
      for (const [name, text] of reference) expect(variables(own.get(name) ?? ""), `${locale} ${name}`).toEqual(variables(text));
    }
  });

  it("reports every UI string missing for a Locale that is not shipped", () => {
    let problems: string[] = [];
    try {
      withStrings("fr", { fr: { board: { least: "Moins important" } } }, { fr: "config/i18n/fr.yml" });
    } catch (error) {
      problems = (error as ConfigError).problems;
    }
    expect(problems).toContain('config/i18n/fr.yml: the UI string "board.most" is missing for the Locale "fr"');
    expect(problems).not.toContain('config/i18n/fr.yml: the UI string "board.least" is missing for the Locale "fr"');
  });

  it("names the file to write when a Locale that is not shipped has no UI strings at all", () => {
    let problems: string[] = [];
    try {
      withStrings("fr", {}, {});
    } catch (error) {
      problems = (error as ConfigError).problems;
    }
    expect(problems[0]).toBe('config/i18n/fr.yml: the UI string "board.label" is missing for the Locale "fr"');
  });

  it("reports a strings file for a Locale that settings.yml does not declare", () => {
    expect(() => withStrings("en", { fr: { board: { least: "Moins" } } }, { fr: "config/i18n/fr.yml" })).toThrow(
      new ConfigError(['config/i18n/fr.yml: the Locale "fr" is not declared in config.example/settings.yml (en); remove the file or add "fr" to locales']),
    );
  });

  it("reports a strings file that is not a list of key: value lines", () => {
    expect(() => withStrings("en", { en: ["x"] }, { en: "config/i18n/en.yml" })).toThrow(
      new ConfigError(['config/i18n/en.yml must be a list of "key: value" lines']),
    );
  });
});

describe("Locales", () => {
  const two = { ...settings, locales: ["en", "es"] };
  const craftEs = { key: "craft", locale: "es", title: "Oficio", description: "Hacerlo bien." };
  const discoveryEs = { key: "discovery", locale: "es", title: "Descubrimiento", description: "Aprender." };
  const translationFiles = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, `config.example/motivators/${id}.md`]));
  const parse = (raw: Partial<Parameters<typeof parseConfig>[0]>, files: Record<string, string>) =>
    parseConfig({ motivators: [craft, discovery], settings: two, problems: [], strings: {}, translations: [], ...raw }, images, { ...origins, translations: files });
  const problemsWith = (raw: Partial<Parameters<typeof parseConfig>[0]>, files: Record<string, string>) => {
    try {
      parse(raw, files);
      return [];
    } catch (error) {
      return (error as ConfigError).problems;
    }
  };

  it("declares just the Default locale when settings.yml has no locales, as in 1.x", () => {
    const config = parseConfig({ motivators: [craft], settings, problems: [], strings: {}, translations: [] }, images, origins);
    expect(config.settings.locales).toEqual(["en"]);
    expect(Object.keys(config.strings)).toEqual(["en"]);
  });

  it("holds every Motivator's Title and Description, and the UI strings, in every declared Locale", () => {
    const config = parse({ translations: [craftEs, discoveryEs] }, translationFiles("craft.es", "discovery.es"));
    expect(config.settings).toMatchObject({ locale: "en", locales: ["en", "es"] });
    expect(config.motivators[0].texts).toEqual({ en: { title: "Craft", description: "Doing it well." }, es: { title: "Oficio", description: "Hacerlo bien." } });
    expect(config.motivators[1].texts.es).toEqual({ title: "Descubrimiento", description: "Aprender." });
    expect(config.strings).toEqual({ en: SHIPPED_STRINGS.en, es: SHIPPED_STRINGS.es });
  });

  it("keeps the order of locales, wherever the Default locale is in it", () => {
    const config = parse({ settings: { ...settings, locale: "es", locales: ["en", "es"] }, translations: [{ ...craftEs, locale: "en" }, { ...discoveryEs, locale: "en" }] }, translationFiles("craft.en", "discovery.en"));
    expect(config.settings.locales).toEqual(["en", "es"]);
    expect(config.settings.locale).toBe("es");
  });

  it("names every Motivator translation file missing for a declared Locale", () => {
    expect(problemsWith({ translations: [craftEs] }, translationFiles("craft.es"))).toEqual([
      'config.example/motivators/discovery.es.md is missing: write the Title and the Description of "discovery" in the Locale "es"',
    ]);
  });

  it("does not call a translation file that could not be read missing too", () => {
    const problems = ["config.example/motivators/discovery.es.md:4: the Description is empty; write it below the frontmatter"];
    expect(problemsWith({ translations: [craftEs], problems }, translationFiles("craft.es", "discovery.es"))).toEqual(problems);
  });

  it("reports a translation file for an undeclared Locale, for the Default locale, or with no Motivator file", () => {
    const files = translationFiles("craft.es", "discovery.es", "craft.fr", "discovery.en", "ghost.es");
    const translations = [craftEs, discoveryEs, { ...craftEs, locale: "fr" }, { ...discoveryEs, locale: "en" }, { ...craftEs, key: "ghost" }];
    expect(problemsWith({ translations }, files)).toEqual([
      'config.example/motivators/craft.fr.md: the Locale "fr" is not declared in config.example/settings.yml (en, es); remove the file or add "fr" to locales',
      'config.example/motivators/discovery.en.md: "en" is the Default locale, so this Title and Description belong in discovery.md; remove the file',
      "config.example/motivators/ghost.es.md: there is no ghost.md for this translation; add it or rename the file",
    ]);
  });

  it("reports a Default locale that is not one of the declared Locales", () => {
    expect(problemsWith({ settings: { ...settings, locales: ["es"] }, translations: [craftEs, discoveryEs] }, translationFiles("craft.es", "discovery.es"))).toEqual([
      'config.example/settings.yml: the Default locale "en" must be one of the declared Locales (es); add it to locales',
    ]);
  });

  it("reports locales that are not a list of distinct language codes", () => {
    expect(problemsWith({ settings: { ...settings, locales: "en, es" } }, {})).toEqual([
      'config.example/settings.yml: "locales" must be a list of language codes such as [en, es]',
    ]);
    expect(problemsWith({ settings: { ...settings, locales: ["en", "Spanish", "en"] } }, {})).toEqual([
      'config.example/settings.yml: locales: "Spanish" must be a language code such as "en" or "pt-BR"',
      'config.example/settings.yml: locales: "en" is declared twice',
    ]);
  });

  it("requires every UI string in each declared Locale that is not shipped", () => {
    const fr = translationFiles("craft.fr", "discovery.fr");
    const translations = [{ ...craftEs, locale: "fr" }, { ...discoveryEs, locale: "fr" }];
    const problems = problemsWith({ settings: { ...settings, locales: ["en", "fr"] }, translations }, fr);
    expect(problems).toContain('config/i18n/fr.yml: the UI string "board.label" is missing for the Locale "fr"');
    expect(problems.every((problem) => problem.startsWith("config/i18n/fr.yml"))).toBe(true);
  });
});

describe("loadConfig", () => {
  it("loads the Sample configuration without problems", () => {
    const config = loadConfig();
    expect(config.settings.locale).toBe("en");
    expect(config.settings.locales).toEqual(["en", "es"]);
    expect(config.motivators.length).toBeGreaterThanOrEqual(8);
    for (const motivator of config.motivators) {
      expect(motivator.key).toMatch(/^[a-z0-9-]+$/);
      expect(motivator.icon).toBeTruthy();
      expect(Object.keys(motivator.texts)).toEqual(["en", "es"]);
      expect(motivator.texts.es.title).not.toBe(motivator.texts.en.title);
    }
    expect(config.strings.es).toEqual(SHIPPED_STRINGS.es);
  });
});
