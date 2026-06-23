/**
 * Hybrid plugin model for Velo.
 *
 * Two plugin kinds, deliberately different in power and trust:
 *
 * 1. **Theme packs** — pure declarative data (colors). Users can install them by
 *    dropping a JSON file in the themes folder. No code runs, so they are safe by
 *    construction.
 *
 * 2. **Feature plugins** — first-party TypeScript modules that register typed
 *    hooks the app calls at well-defined points (e.g. transform an outgoing
 *    email, react to a thread being opened). They ship with the app and are
 *    toggled on/off by the user; arbitrary third-party code is intentionally NOT
 *    executed, which keeps the security posture of the app intact.
 */

import type { ColorThemeColors } from "@/constants/themes";

/** A user-installable color theme, loaded from a JSON file on disk. */
export interface ThemePackManifest {
  /** Stable unique id (also the on-disk filename, without extension). */
  id: string;
  name: string;
  author?: string;
  version?: string;
  /** Hex color shown as the selector swatch. */
  swatch: string;
  light: ColorThemeColors;
  dark: ColorThemeColors;
}

/** Context handed to the outgoing-HTML transform hook. */
export interface OutgoingHtmlContext {
  html: string;
  to: string[];
  subject: string;
  accountId: string;
  /** Stable id for this outgoing message, if the caller has one. */
  messageRef?: string;
}

/**
 * A first-party feature plugin. All hooks are optional; a plugin implements only
 * the ones it needs.
 */
export interface FeaturePlugin {
  id: string;
  name: string;
  description: string;
  /** When true, the plugin starts enabled on first run (default false). */
  defaultEnabled?: boolean;
  /**
   * Transform the HTML body of an outgoing email before it is sent. Hooks run in
   * registration order; each receives the previous hook's output. Used e.g. by
   * the open-tracking plugin to inject a tracking pixel.
   */
  transformOutgoingHtml?: (ctx: OutgoingHtmlContext) => Promise<string> | string;
  /** Called when the user opens/views a thread. */
  onThreadViewed?: (threadId: string, accountId: string) => void;
}
