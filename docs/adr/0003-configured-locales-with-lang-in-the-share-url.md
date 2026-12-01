---
title: Configured locales, one motivator file with all its translations, and lang in the share URL
status: Accepted
date: 2026-11-11
tags: [i18n, configuration, data-model, maintainability]
---

# 0003. Configured locales, one motivator file with all its translations, and lang in the share URL

## Context and problem statement

The interface must be multilingual, and the motivators are configured by each adopter (as Markdown files, following
progression-radar's configuration pattern). We need to decide who chooses the language, where translations of the
motivators live, and whether the language travels with a shared link.

## Decision drivers

- **Product:** the person playing chooses the language, and a link opened by someone else shows the same language.
- **Maintainability:** translations of a motivator must not drift apart (a key existing in one language and not in
  another); missing translations should fail fast in CI.
- **Robustness:** links must keep working when an adopter removes a language.

## Considered options

1. **Fixed language per deployment, chosen by the adopter**: simplest; links carry no language.
2. **Browser language with an optional selector, not in the URL**: automatic, but the same link renders differently
   for different viewers.
3. **User selector with `lang` in the URL, translations in one folder per locale**: shareable language, but keys can
   diverge between folders.
4. **User selector with `lang` in the URL, one file per motivator holding all its translations**.

## Decision outcome

Chosen option: **"User selector with `lang` in the URL, one file per motivator holding all its translations"**,
because the language is part of what is shared and a single file per motivator makes divergent keys between
languages impossible by construction.

- The settings file declares the available locales and a default one.
- `config/motivators/<key>.md` holds the motivator's icon/colour and its title and description per locale.
- UI strings are translated with i18next; adopters may override them per locale.
- `lang=<locale>` is written in the share URL; an unknown or removed locale falls back to the default one, and the
  initial language when the URL has none is the default locale.
- The configuration check fails if any motivator or UI string lacks a translation for a declared locale.

### Consequences

- **Good:** the same link looks the same for everyone; translations of a motivator are reviewed together.
- **Trade-offs:** larger configuration files and a bigger public contract (every string × every locale).
- **Follow-ups:** define the exact Markdown layout of a motivator file and document it in a motivators guide;
  `lang` is part of the share-link contract (ADR 0001, ADR 0004).

## Amendment (2026-11-12): a single Locale in 1.x

The first published version (1.1.0, the first one on npm) declares a single Locale, so a motivator file is flat. Its
frontmatter holds `icon`, `colour` and `title`, and its body is the Description:

```md
---
icon: autonomy.svg
colour: "#6b4fa0"
title: Autonomy
---

Freedom to make decisions about your work.
```

`settings.yml` declares that Locale with `locale: <locale>`. Declaring a second one is reported by `check`. `lang` is
still written in the share URL, so links made with 1.x keep their language when several Locales arrive.

The decision above still holds as the direction: one motivator file with all its translations, and a Locale selector.
Moving the motivator file to that format changes the public contract, so it ships as a major version (2.0.0). The exact
multi-locale layout is decided then.

## Amendment (2026-12-01): one file per motivator and Locale, a minor version (1.2.0)

Several Locales ship in 1.2.0, but not as one file with every translation of a motivator. The motivator file stays as
1.x left it: icon, colour, and the Title and Description in the Default locale. Each other Locale has a Motivator
translation file, `<key>.<locale>.md` next to it, with only that Locale's Title and Description:

```md
---
title: Autonomía
---

Libertad para tomar decisiones sobre tu trabajo.
```

`settings.yml` keeps `locale` as the Default locale and declares every Locale with an optional `locales` list. Without
it, a Configuration declares just `locale`, as in 1.x.

- **Why:** every 1.x Configuration stays valid, so the public contract only grows and this is a minor version, not the
  2.0.0 the first amendment expected. Adopters translate by adding files, never by rewriting the ones they have.
- **Drift:** keys can no longer be divergent "by construction". `check` takes that job instead. It fails when a
  Motivator lacks a translation file for a declared Locale, when one lacks its Title or Description or sets an icon or
  a colour, and when one is for an undeclared Locale, for the Default locale, or has no motivator file. As before,
  there is no fallback to another Locale at runtime.
- The Person chooses the Locale with a selector, shown only when several are declared, or through `lang`. Changing it
  never changes the Order or the Fulfilment, and on a Board just dealt it does not write `order`.

## Links

- ADR 0001 (share URL format), ADR 0004 (i18next as a dependency).
