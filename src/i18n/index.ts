import i18n from "i18next";
import { initReactI18next } from "react-i18next";

export type AppLanguage = "en" | "he";

export const SUPPORTED_LANGUAGES: AppLanguage[] = ["en", "he"];
export const DEFAULT_LANGUAGE: AppLanguage = "en";

/** Languages that render right-to-left. */
const RTL_LANGUAGES = new Set<AppLanguage>(["he"]);

/**
 * Auto-load every locale JSON file. The path encodes language and namespace:
 *   ./locales/<lng>/<namespace>.json
 * Dropping a new `locales/he/email.json` (and its `en` twin) is enough to
 * register a new namespace — no edit to this file required.
 */
const modules = import.meta.glob<{ default: Record<string, unknown> }>(
  "./locales/*/*.json",
  { eager: true },
);

const resources: Record<string, Record<string, Record<string, unknown>>> = {};
const namespaces = new Set<string>();
for (const [path, mod] of Object.entries(modules)) {
  const match = path.match(/\/locales\/([^/]+)\/([^/]+)\.json$/);
  if (!match) continue;
  const lng = match[1]!;
  const ns = match[2]!;
  (resources[lng] ??= {})[ns] = mod.default;
  namespaces.add(ns);
}

export function isRTL(lng: string): boolean {
  return RTL_LANGUAGES.has(lng as AppLanguage);
}

/** Reflect the active language onto <html lang> and <html dir>. */
export function applyDocumentDirection(lng: string): void {
  const root = document.documentElement;
  root.lang = lng;
  root.dir = isRTL(lng) ? "rtl" : "ltr";
}

i18n.use(initReactI18next).init({
  resources,
  lng: DEFAULT_LANGUAGE,
  fallbackLng: DEFAULT_LANGUAGE,
  ns: namespaces.size ? Array.from(namespaces) : ["common"],
  defaultNS: "common",
  interpolation: { escapeValue: false },
  returnNull: false,
  react: { useSuspense: false },
});

// Keep document direction in sync whenever the language changes.
i18n.on("languageChanged", applyDocumentDirection);
applyDocumentDirection(i18n.language);

/** Change the active UI language (persisting is handled by the caller/store). */
export async function setI18nLanguage(lng: AppLanguage): Promise<void> {
  await i18n.changeLanguage(lng);
}

export default i18n;
