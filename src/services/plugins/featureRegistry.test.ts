import { describe, it, expect, beforeEach, vi } from "vitest";

const store = new Map<string, string>();
vi.mock("@/services/db/settings", () => ({
  getSetting: vi.fn(async (k: string) => store.get(k) ?? null),
  setSetting: vi.fn(async (k: string, v: string) => {
    store.set(k, v);
  }),
}));

import {
  __resetForTests,
  registerFeaturePlugin,
  listFeaturePlugins,
  isPluginEnabled,
  setPluginEnabled,
  loadPluginState,
  runOutgoingHtmlTransforms,
} from "./featureRegistry";

const ctx = { html: "", to: [] as string[], subject: "", accountId: "acc" };

describe("featureRegistry", () => {
  beforeEach(() => {
    store.clear();
    __resetForTests();
  });

  it("registers and lists plugins", () => {
    registerFeaturePlugin({ id: "a", name: "A", description: "" });
    expect(listFeaturePlugins().map((p) => p.id)).toEqual(["a"]);
  });

  it("applies defaultEnabled when there is no saved state", async () => {
    registerFeaturePlugin({ id: "a", name: "A", description: "", defaultEnabled: true });
    await loadPluginState();
    expect(isPluginEnabled("a")).toBe(true);
  });

  it("persists enable/disable to settings", async () => {
    registerFeaturePlugin({ id: "a", name: "A", description: "" });
    await setPluginEnabled("a", true);
    expect(isPluginEnabled("a")).toBe(true);
    expect(store.get("plugin_enabled_a")).toBe("true");

    await setPluginEnabled("a", false);
    expect(isPluginEnabled("a")).toBe(false);
    expect(store.get("plugin_enabled_a")).toBe("false");
  });

  it("runs transforms only for enabled plugins, threading the output", async () => {
    registerFeaturePlugin({
      id: "up",
      name: "",
      description: "",
      transformOutgoingHtml: (c) => c.html + "<!--up-->",
    });
    registerFeaturePlugin({
      id: "down",
      name: "",
      description: "",
      transformOutgoingHtml: (c) => c.html + "<!--down-->",
    });
    await setPluginEnabled("up", true); // 'down' stays disabled

    const out = await runOutgoingHtmlTransforms({ ...ctx, html: "<p>x</p>" });
    expect(out).toBe("<p>x</p><!--up-->");
  });

  it("tolerates a throwing transform without losing the body", async () => {
    registerFeaturePlugin({
      id: "bad",
      name: "",
      description: "",
      transformOutgoingHtml: () => {
        throw new Error("boom");
      },
    });
    await setPluginEnabled("bad", true);

    const out = await runOutgoingHtmlTransforms({ ...ctx, html: "keep" });
    expect(out).toBe("keep");
  });
});
