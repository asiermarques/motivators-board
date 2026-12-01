// Builds the i18next instance from the UI strings of the Configuration, in every declared Locale: the shipped ones with
// the Adopter's overrides. Every Locale is in the bundle, so changing it never waits for a fetch.
import { createInstance, type i18n } from "i18next";
import { initReactI18next } from "react-i18next";
import type { Config } from "./model";

export function createI18n(config: Pick<Config, "strings">, locale: string): i18n {
  const instance = createInstance();
  instance.use(initReactI18next).init({
    lng: locale,
    resources: Object.fromEntries(Object.entries(config.strings).map(([name, strings]) => [name, { translation: strings }])),
    initAsync: false,
    // React escapes what it renders.
    interpolation: { escapeValue: false },
  });
  return instance;
}
