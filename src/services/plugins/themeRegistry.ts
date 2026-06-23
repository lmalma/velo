/**
 * Runtime registry of color themes = the 8 built-ins plus any installed theme
 * packs. Components should resolve themes through here instead of reading
 * COLOR_THEMES directly, so custom packs participate everywhere.
 */

import { COLOR_THEMES, DEFAULT_COLOR_THEME, type ColorTheme } from "@/constants/themes";
import type { ThemePackManifest } from "./types";

const packs = new Map<string, ColorTheme>();

function manifestToTheme(m: ThemePackManifest): ColorTheme {
  return {
    id: m.id,
    name: m.name,
    swatch: m.swatch,
    light: m.light,
    dark: m.dark,
  };
}

/** Register (or replace) a theme pack. Built-in ids cannot be overridden. */
export function registerThemePack(manifest: ThemePackManifest): void {
  if (COLOR_THEMES.some((t) => t.id === manifest.id)) {
    console.warn(`Theme pack "${manifest.id}" clashes with a built-in theme; ignoring.`);
    return;
  }
  packs.set(manifest.id, manifestToTheme(manifest));
}

export function clearThemePacks(): void {
  packs.clear();
}

/** All selectable themes: built-ins first, then installed packs. */
export function getAllThemes(): ColorTheme[] {
  return [...COLOR_THEMES, ...packs.values()];
}

export function isThemePack(id: string): boolean {
  return packs.has(id);
}

/** Resolve a theme id to its definition, falling back to the default. */
export function resolveTheme(id: string): ColorTheme {
  return (
    COLOR_THEMES.find((t) => t.id === id) ??
    packs.get(id) ??
    COLOR_THEMES.find((t) => t.id === DEFAULT_COLOR_THEME)!
  );
}
