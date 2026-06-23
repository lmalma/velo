/**
 * Read open events for a tracked message back from the tracker server, caching
 * them locally. Falls back to the local cache when the server is unreachable or
 * unconfigured.
 */

import { fetch } from "@tauri-apps/plugin-http";
import { getTrackingBaseUrl, getTrackingApiKey } from "./config";
import { cacheOpens, getCachedOpens, type OpenEvent } from "./db";

interface OpensResponse {
  opens?: OpenEvent[];
}

export async function fetchOpens(token: string): Promise<OpenEvent[]> {
  const baseUrl = await getTrackingBaseUrl();
  if (!baseUrl) return getCachedOpens(token);

  const apiKey = await getTrackingApiKey();
  try {
    const res = await fetch(`${baseUrl}/api/opens/${encodeURIComponent(token)}`, {
      method: "GET",
      headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
    });
    if (!res.ok) throw new Error(`tracker responded ${res.status}`);
    const data = (await res.json()) as OpensResponse;
    const opens = data.opens ?? [];
    await cacheOpens(token, opens);
    return getCachedOpens(token);
  } catch (err) {
    console.warn("Failed to fetch opens, using cached:", err);
    return getCachedOpens(token);
  }
}
