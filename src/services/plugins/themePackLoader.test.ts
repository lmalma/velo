import { describe, it, expect } from "vitest";
import { parseThemePack } from "./themePackLoader";

const colors = {
  accent: "#111",
  accentHover: "#222",
  accentLight: "#333",
  bgSelected: "#444",
  sidebarActive: "#555",
};

describe("parseThemePack", () => {
  it("accepts a valid manifest", () => {
    const p = parseThemePack({
      id: "x",
      name: "X",
      swatch: "#000",
      author: "me",
      light: colors,
      dark: colors,
    });
    expect(p?.id).toBe("x");
    expect(p?.author).toBe("me");
  });

  it("rejects non-objects and missing required fields", () => {
    expect(parseThemePack(null)).toBeNull();
    expect(parseThemePack("nope")).toBeNull();
    expect(parseThemePack({ id: "x", name: "X" })).toBeNull();
    expect(parseThemePack({ id: "x", name: "X", swatch: "#0", light: colors })).toBeNull();
  });

  it("rejects malformed color objects", () => {
    expect(
      parseThemePack({ id: "x", name: "X", swatch: "#0", light: {}, dark: colors }),
    ).toBeNull();
    expect(
      parseThemePack({
        id: "x",
        name: "X",
        swatch: "#0",
        light: { ...colors, accent: 123 },
        dark: colors,
      }),
    ).toBeNull();
  });

  it("drops optional fields that are the wrong type", () => {
    const p = parseThemePack({
      id: "x",
      name: "X",
      swatch: "#0",
      author: 42,
      light: colors,
      dark: colors,
    });
    expect(p?.author).toBeUndefined();
  });
});
