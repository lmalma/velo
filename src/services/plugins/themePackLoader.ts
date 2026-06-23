/**
 * Loads user-installed theme packs from `<AppData>/themes/*.json` and registers
 * them in the theme registry. Theme packs are pure data — no code is executed —
 * so installing one is as safe as changing a setting.
 */

import { exists, mkdir, readDir, readTextFile, BaseDirectory } from "@tauri-apps/plugin-fs";
import { registerThemePack, clearThemePacks } from "./themeRegistry";
import type { ThemePackManifest } from "./types";
import type { ColorThemeColors } from "@/constants/themes";

export const THEMES_DIR = "themes";
const FS_OPTIONS = { baseDir: BaseDirectory.AppData };

function isColors(v: unknown): v is ColorThemeColors {
  if (!v || typeof v !== "object") return false;
  const c = v as Record<string, unknown>;
  return (
    typeof c.accent === "string" &&
    typeof c.accentHover === "string" &&
    typeof c.accentLight === "string" &&
    typeof c.bgSelected === "string" &&
    typeof c.sidebarActive === "string"
  );
}

/** Validate a parsed JSON value as a theme pack manifest. Returns null if invalid. */
export function parseThemePack(raw: unknown): ThemePackManifest | null {
  if (!raw || typeof raw !== "object") return null;
  const m = raw as Record<string, unknown>;
  if (
    typeof m.id !== "string" ||
    typeof m.name !== "string" ||
    typeof m.swatch !== "string" ||
    !isColors(m.light) ||
    !isColors(m.dark)
  ) {
    return null;
  }
  return {
    id: m.id,
    name: m.name,
    author: typeof m.author === "string" ? m.author : undefined,
    version: typeof m.version === "string" ? m.version : undefined,
    swatch: m.swatch,
    light: m.light,
    dark: m.dark,
  };
}

async function ensureThemesDir(): Promise<void> {
  try {
    if (!(await exists(THEMES_DIR, FS_OPTIONS))) {
      await mkdir(THEMES_DIR, { ...FS_OPTIONS, recursive: true });
    }
  } catch {
    // Best effort — loadThemePacks tolerates a missing dir.
  }
}

/**
 * Read every `*.json` in the themes folder, validate, and register valid packs.
 * Returns the packs that loaded successfully. Invalid files are skipped (logged),
 * never fatal.
 */
export async function loadThemePacks(): Promise<ThemePackManifest[]> {
  await ensureThemesDir();
  clearThemePacks();

  let entries: { name: string; isFile?: boolean }[] = [];
  try {
    entries = await readDir(THEMES_DIR, FS_OPTIONS);
  } catch {
    return [];
  }

  const loaded: ThemePackManifest[] = [];
  for (const entry of entries) {
    if (!entry.name?.toLowerCase().endsWith(".json")) continue;
    try {
      const text = await readTextFile(`${THEMES_DIR}/${entry.name}`, FS_OPTIONS);
      const pack = parseThemePack(JSON.parse(text));
      if (!pack) {
        console.warn(`Theme pack "${entry.name}" is invalid; skipping.`);
        continue;
      }
      registerThemePack(pack);
      loaded.push(pack);
    } catch (err) {
      console.warn(`Failed to read theme pack "${entry.name}":`, err);
    }
  }
  return loaded;
}
