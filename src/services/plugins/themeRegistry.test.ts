import { describe, it, expect, beforeEach } from "vitest";
import {
  registerThemePack,
  clearThemePacks,
  getAllThemes,
  resolveTheme,
  isThemePack,
} from "./themeRegistry";
import { COLOR_THEMES, DEFAULT_COLOR_THEME } from "@/constants/themes";
import type { ThemePackManifest } from "./types";

const colors = {
  accent: "#111",
  accentHover: "#222",
  accentLight: "#333",
  bgSelected: "#444",
  sidebarActive: "#555",
};

const pack: ThemePackManifest = {
  id: "ocean",
  name: "Ocean",
  swatch: "#0066cc",
  light: colors,
  dark: colors,
};

describe("themeRegistry", () => {
  beforeEach(() => clearThemePacks());

  it("registers and resolves a theme pack", () => {
    registerThemePack(pack);
    expect(isThemePack("ocean")).toBe(true);
    expect(getAllThemes().some((t) => t.id === "ocean")).toBe(true);
    expect(resolveTheme("ocean").name).toBe("Ocean");
  });

  it("lists built-ins first, then packs", () => {
    registerThemePack(pack);
    const all = getAllThemes();
    expect(all.slice(0, COLOR_THEMES.length).map((t) => t.id)).toEqual(
      COLOR_THEMES.map((t) => t.id),
    );
    expect(all[all.length - 1]!.id).toBe("ocean");
  });

  it("ignores packs that clash with a built-in id", () => {
    registerThemePack({ ...pack, id: "indigo" });
    expect(isThemePack("indigo")).toBe(false);
  });

  it("falls back to the default theme for an unknown id", () => {
    expect(resolveTheme("does-not-exist").id).toBe(DEFAULT_COLOR_THEME);
  });
});
