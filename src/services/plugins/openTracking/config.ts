/**
 * Configuration for the open-tracking plugin: the tracker server base URL and an
 * optional API key (stored encrypted) used to read open events back.
 */

import {
  getSetting,
  setSetting,
  getSecureSetting,
  setSecureSetting,
} from "@/services/db/settings";

export const TRACKING_BASE_URL_KEY = "tracking_base_url";
export const TRACKING_API_KEY_KEY = "tracking_api_key";

/** Tracker base URL (https, no trailing slash) or null when not configured. */
export async function getTrackingBaseUrl(): Promise<string | null> {
  const url = (await getSetting(TRACKING_BASE_URL_KEY))?.trim();
  if (!url) return null;
  return url.replace(/\/+$/, "");
}

export async function setTrackingBaseUrl(url: string): Promise<void> {
  await setSetting(TRACKING_BASE_URL_KEY, url.trim());
}

export async function getTrackingApiKey(): Promise<string | null> {
  return getSecureSetting(TRACKING_API_KEY_KEY);
}

export async function setTrackingApiKey(key: string): Promise<void> {
  await setSecureSetting(TRACKING_API_KEY_KEY, key);
}
