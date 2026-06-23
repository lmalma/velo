/** Local persistence for sent tracking pixels and cached open events. */

import { getDb } from "@/services/db/connection";
import { getCurrentUnixTimestamp } from "@/utils/timestamp";

export interface TrackingPixel {
  token: string;
  account_id: string;
  thread_id: string | null;
  recipients: string | null;
  subject: string | null;
  created_at: number;
}

export interface OpenEvent {
  opened_at: number;
  ip?: string | null;
  country?: string | null;
  city?: string | null;
  user_agent?: string | null;
}

export async function recordTrackingPixel(p: {
  token: string;
  accountId: string;
  threadId?: string | null;
  recipients: string[];
  subject: string;
}): Promise<void> {
  const db = await getDb();
  await db.execute(
    `INSERT OR REPLACE INTO tracking_pixels (token, account_id, thread_id, recipients, subject, created_at)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [p.token, p.accountId, p.threadId ?? null, p.recipients.join(", "), p.subject, getCurrentUnixTimestamp()],
  );
}

export async function getPixelsForThread(threadId: string): Promise<TrackingPixel[]> {
  const db = await getDb();
  return db.select<TrackingPixel[]>(
    "SELECT * FROM tracking_pixels WHERE thread_id = $1 ORDER BY created_at DESC",
    [threadId],
  );
}

/** Cache open events for a token, deduped by (token, opened_at, ip). */
export async function cacheOpens(token: string, opens: OpenEvent[]): Promise<void> {
  if (opens.length === 0) return;
  const db = await getDb();
  for (const o of opens) {
    const id = `${token}-${o.opened_at}-${o.ip ?? ""}`;
    await db.execute(
      `INSERT OR IGNORE INTO tracking_opens (id, token, opened_at, ip, country, city, user_agent)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [id, token, o.opened_at, o.ip ?? null, o.country ?? null, o.city ?? null, o.user_agent ?? null],
    );
  }
}

export async function getCachedOpens(token: string): Promise<OpenEvent[]> {
  const db = await getDb();
  return db.select<OpenEvent[]>(
    "SELECT opened_at, ip, country, city, user_agent FROM tracking_opens WHERE token = $1 ORDER BY opened_at ASC",
    [token],
  );
}
