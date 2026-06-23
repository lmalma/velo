/**
 * Open-tracking feature plugin. When enabled AND a tracker base URL is
 * configured, it appends an invisible tracking pixel to outgoing email HTML and
 * records the token→message mapping locally so opens can be correlated later.
 *
 * Privacy note: read receipts via hidden pixels are intrusive and have legal
 * implications (e.g. GDPR). The plugin ships disabled by default and does nothing
 * until the user both enables it and configures a server.
 */

import type { FeaturePlugin } from "../types";
import { getTrackingBaseUrl } from "./config";
import { generateToken, buildPixelHtml } from "./pixel";
import { recordTrackingPixel } from "./db";

export const OPEN_TRACKING_PLUGIN_ID = "open-tracking";

export const openTrackingPlugin: FeaturePlugin = {
  id: OPEN_TRACKING_PLUGIN_ID,
  name: "Read receipts (open tracking)",
  description:
    "Inject an invisible pixel into outgoing emails to see when, where and how often a recipient opens them. Requires a tracker server — see docs/open-tracking.md.",
  defaultEnabled: false,

  async transformOutgoingHtml(ctx) {
    const baseUrl = await getTrackingBaseUrl();
    if (!baseUrl) return ctx.html; // enabled but not configured → no-op

    const token = ctx.messageRef ?? generateToken();
    try {
      await recordTrackingPixel({
        token,
        accountId: ctx.accountId,
        recipients: ctx.to,
        subject: ctx.subject,
      });
    } catch (err) {
      console.error("Failed to record tracking pixel:", err);
    }
    return ctx.html + buildPixelHtml(baseUrl, token);
  },
};
