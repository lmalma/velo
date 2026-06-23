/**
 * Registry of first-party feature plugins and their enabled state.
 *
 * Plugins register at startup; the user toggles them in Settings → Plugins.
 * Enabled state is persisted per-plugin in the settings table. Hook runners let
 * the app invoke all enabled plugins at a given extension point.
 */

import { getSetting, setSetting } from "@/services/db/settings";
import type { FeaturePlugin, OutgoingHtmlContext } from "./types";

const plugins = new Map<string, FeaturePlugin>();
const enabled = new Set<string>();
let stateLoaded = false;

const settingKey = (id: string) => `plugin_enabled_${id}`;

export function registerFeaturePlugin(plugin: FeaturePlugin): void {
  plugins.set(plugin.id, plugin);
}

export function listFeaturePlugins(): FeaturePlugin[] {
  return [...plugins.values()];
}

export function isPluginEnabled(id: string): boolean {
  return enabled.has(id);
}

/** Load persisted enabled-state for all registered plugins. Call once at startup. */
export async function loadPluginState(): Promise<void> {
  for (const plugin of plugins.values()) {
    const saved = await getSetting(settingKey(plugin.id));
    const on = saved === null ? plugin.defaultEnabled === true : saved === "true";
    if (on) enabled.add(plugin.id);
    else enabled.delete(plugin.id);
  }
  stateLoaded = true;
}

export function isStateLoaded(): boolean {
  return stateLoaded;
}

export async function setPluginEnabled(id: string, on: boolean): Promise<void> {
  if (!plugins.has(id)) return;
  if (on) enabled.add(id);
  else enabled.delete(id);
  await setSetting(settingKey(id), String(on));
}

/**
 * Run every enabled `transformOutgoingHtml` hook in registration order, threading
 * each result into the next. Returns the original HTML when no plugin changes it.
 * A throwing plugin is skipped (its transform is dropped) so one bad plugin can
 * never block sending mail.
 */
export async function runOutgoingHtmlTransforms(ctx: OutgoingHtmlContext): Promise<string> {
  let html = ctx.html;
  for (const plugin of plugins.values()) {
    if (!enabled.has(plugin.id) || !plugin.transformOutgoingHtml) continue;
    try {
      html = await plugin.transformOutgoingHtml({ ...ctx, html });
    } catch (err) {
      console.error(`Plugin "${plugin.id}" transformOutgoingHtml failed:`, err);
    }
  }
  return html;
}

export function runThreadViewed(threadId: string, accountId: string): void {
  for (const plugin of plugins.values()) {
    if (!enabled.has(plugin.id) || !plugin.onThreadViewed) continue;
    try {
      plugin.onThreadViewed(threadId, accountId);
    } catch (err) {
      console.error(`Plugin "${plugin.id}" onThreadViewed failed:`, err);
    }
  }
}

/** Test helper — reset all registry state. */
export function __resetForTests(): void {
  plugins.clear();
  enabled.clear();
  stateLoaded = false;
}
