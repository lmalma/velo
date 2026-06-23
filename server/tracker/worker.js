/**
 * Velo open-tracking server — a Cloudflare Worker.
 *
 * Routes:
 *   GET /p/<token>.gif      -> log an "open" and return a 1x1 transparent GIF
 *   GET /api/opens/<token>  -> return logged opens for a token (Bearer API_KEY)
 *
 * Bindings (see wrangler.toml):
 *   env.DB       D1 database (schema in schema.sql)
 *   env.API_KEY  secret used to authorize the read API (wrangler secret put API_KEY)
 */

// 43-byte 1x1 fully-transparent GIF.
const PIXEL = Uint8Array.from([
  0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00, 0x01, 0x00, 0x80, 0x00, 0x00,
  0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x21, 0xf9, 0x04, 0x01, 0x00, 0x00, 0x00,
  0x00, 0x2c, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0x02, 0x02,
  0x44, 0x01, 0x00, 0x3b,
]);

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json",
      "access-control-allow-origin": "*",
    },
  });
}

function pixelResponse() {
  return new Response(PIXEL, {
    headers: {
      "content-type": "image/gif",
      // Defeat caching so repeat opens are recorded.
      "cache-control": "no-store, no-cache, must-revalidate, private, max-age=0",
      pragma: "no-cache",
      expires: "0",
    },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // --- tracking pixel ---
    const open = url.pathname.match(/^\/p\/([^/]+)\.gif$/);
    if (open && request.method === "GET") {
      const token = decodeURIComponent(open[1]);
      try {
        const cf = request.cf || {};
        await env.DB.prepare(
          "INSERT INTO opens (token, opened_at, ip, country, city, user_agent) VALUES (?, ?, ?, ?, ?, ?)",
        )
          .bind(
            token,
            Math.floor(Date.now() / 1000),
            request.headers.get("cf-connecting-ip") || null,
            cf.country || null,
            cf.city || null,
            request.headers.get("user-agent") || null,
          )
          .run();
      } catch (err) {
        // Never let logging failures break the pixel response.
        console.error("log open failed", err);
      }
      return pixelResponse();
    }

    // --- read opens (authorized) ---
    const opens = url.pathname.match(/^\/api\/opens\/([^/]+)$/);
    if (opens && request.method === "GET") {
      const auth = request.headers.get("authorization") || "";
      if (!env.API_KEY || auth !== `Bearer ${env.API_KEY}`) {
        return json({ error: "unauthorized" }, 401);
      }
      const token = decodeURIComponent(opens[1]);
      const { results } = await env.DB.prepare(
        "SELECT opened_at, ip, country, city, user_agent FROM opens WHERE token = ? ORDER BY opened_at ASC",
      )
        .bind(token)
        .all();
      return json({ token, opens: results || [] });
    }

    return new Response("Not found", { status: 404 });
  },
};
