import { describe, expect, it } from "vitest";
import { readMotivatorFile, readMotivatorTranslation } from "./motivator-markdown";

const label = "config.example/motivators/craft.md";

const file = (front: string, body = "\nDoing the work **well**.\n") => `---\n${front}\n---\n${body}`;

describe("readMotivatorFile", () => {
  it("reads the icon, the colour and the Title from the frontmatter, and the Description from the body", () => {
    const reading = readMotivatorFile(file('icon: craft.svg\ncolour: "#2f7d6d"\ntitle: Craft'), label);
    expect(reading).toEqual({
      motivator: { icon: "craft.svg", colour: "#2f7d6d", title: "Craft", description: "Doing the work **well**." },
      problems: [],
    });
  });

  it("accepts Windows line endings", () => {
    const reading = readMotivatorFile(file('icon: craft.svg\ncolour: "#2f7d6d"\ntitle: Craft').replace(/\n/g, "\r\n"), label);
    expect(reading.problems).toEqual([]);
    expect(reading.motivator?.description).toBe("Doing the work **well**.");
  });

  it("reports a file without a frontmatter", () => {
    expect(readMotivatorFile("# Craft\n", label)).toEqual({
      problems: [`${label}:1: the file must start with a frontmatter ("---" on the first line) holding "icon", "colour" and "title"`],
    });
  });

  it("reports a frontmatter that is not closed", () => {
    expect(readMotivatorFile("---\ntitle: Craft\n", label).problems).toEqual([
      `${label}:1: the frontmatter is not closed; add a "---" line after it`,
    ]);
  });

  it("reports every missing or empty field, with its line", () => {
    const reading = readMotivatorFile(file('colour: "#2f7d6d"\ntitle: "  "', "\n"), label);
    expect(reading.motivator).toBeUndefined();
    expect(reading.problems).toEqual([
      `${label}:1: the frontmatter needs an "icon"`,
      `${label}:3: "title" must be a non-empty text`,
      `${label}:5: the Description is empty; write it below the frontmatter`,
    ]);
  });

  it("reports a colour that is not #rgb or #rrggbb", () => {
    const reading = readMotivatorFile(file("icon: craft.svg\ncolour: teal\ntitle: Craft"), label);
    expect(reading.motivator).toBeUndefined();
    expect(reading.problems).toEqual([`${label}:3: "colour" must be a hex colour such as "#2f7d6d"`]);
  });

  it("reports fields that are not allowed in the frontmatter", () => {
    const reading = readMotivatorFile(file('icon: craft.svg\ncolour: "#2f7d6d"\ntitle: Craft\nkey: craft'), label);
    expect(reading.problems).toEqual([
      `${label}:5: "key" is not allowed in the frontmatter; use only "icon", "colour" and "title" (the Motivator key is the file name)`,
    ]);
  });

  it("fails on a YAML syntax error, naming the file and the line", () => {
    // The line is the file's, not the frontmatter's: yaml's own "at line N" is left out.
    expect(() => readMotivatorFile(file('icon: craft.svg\ncolour: "#2f7d6d\ntitle: Craft'), label)).toThrow(
      new RegExp(`^${label}:\\d+: Missing closing "quote$`),
    );
  });
});

describe("readMotivatorTranslation", () => {
  const translation = "config.example/motivators/craft.es.md";

  it("reads the Title from the frontmatter and the Description from the body", () => {
    expect(readMotivatorTranslation(file("title: Oficio", "\nHacer el trabajo **bien**.\n"), translation)).toEqual({
      translation: { title: "Oficio", description: "Hacer el trabajo **bien**." },
      problems: [],
    });
  });

  it("reports a missing Title and an empty Description", () => {
    expect(readMotivatorTranslation(file("title: ''", "\n"), translation)).toEqual({
      problems: [
        `${translation}:2: "title" must be a non-empty text`,
        `${translation}:4: the Description is empty; write it below the frontmatter`,
      ],
    });
    expect(readMotivatorTranslation("---\n---\nAlgo.\n", translation).problems).toEqual([`${translation}:1: the frontmatter needs a "title"`]);
  });

  it("reports an icon, a colour or any other field: a translation only holds a Title and a Description", () => {
    const reading = readMotivatorTranslation(file('title: Oficio\nicon: craft.svg\ncolour: "#2f7d6d"'), translation);
    expect(reading.translation).toBeUndefined();
    expect(reading.problems).toEqual([
      `${translation}:3: "icon" is not allowed in a Motivator translation file, which only holds a "title" and the Description; the icon and the colour are in craft.md`,
      `${translation}:4: "colour" is not allowed in a Motivator translation file, which only holds a "title" and the Description; the icon and the colour are in craft.md`,
    ]);
  });

  it("reports a file without a frontmatter", () => {
    expect(readMotivatorTranslation("Oficio\n", translation).problems).toEqual([
      `${translation}:1: the file must start with a frontmatter ("---" on the first line) holding "title"`,
    ]);
  });
});
