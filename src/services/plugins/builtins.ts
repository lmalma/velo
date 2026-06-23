/**
 * Registration point for first-party feature plugins.
 *
 * Plugins are added to BUILTIN_PLUGINS and registered once at startup. The
 * open-tracking plugin registers itself here in a later change.
 */

import { registerFeaturePlugin } from "./featureRegistry";
import { openTrackingPlugin } from "./openTracking/plugin";
import type { FeaturePlugin } from "./types";

const BUILTIN_PLUGINS: FeaturePlugin[] = [openTrackingPlugin];

export function registerBuiltinPlugins(): void {
  for (const plugin of BUILTIN_PLUGINS) {
    registerFeaturePlugin(plugin);
  }
}
