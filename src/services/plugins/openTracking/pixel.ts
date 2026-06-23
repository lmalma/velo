/** Pure helpers for the tracking token and pixel markup (no I/O — easy to test). */

/** A URL-safe opaque token that maps an outgoing email to its open events. */
export function generateToken(): string {
  return crypto.randomUUID().replace(/-/g, "");
}

/**
 * Build the invisible 1×1 tracking pixel `<img>` for the given token. When the
 * recipient's client loads images, this requests `${baseUrl}/p/<token>.gif`,
 * which the tracker server logs as an "open".
 */
export function buildPixelHtml(baseUrl: string, token: string): string {
  const src = `${baseUrl}/p/${encodeURIComponent(token)}.gif`;
  return `<img src="${src}" width="1" height="1" alt="" style="display:none;max-height:1px;max-width:1px;opacity:0" />`;
}
