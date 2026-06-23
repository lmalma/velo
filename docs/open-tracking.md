# Open tracking (read receipts)

The **open-tracking** plugin injects an invisible 1×1 pixel into outgoing emails.
When the recipient's mail client loads images, it requests the pixel from your
tracker server, which logs the time, approximate location (from IP), user agent,
and repeat opens. Velo then shows you when/where/how often a message was opened.

> ⚠️ **This requires a server you run** — the desktop app cannot detect opens on
> its own, because the recipient is on another machine and the pixel must be
> fetched from an always-on URL.

## ⚖️ Before you enable it

Hidden tracking pixels are intrusive and can have **legal implications** (GDPR
and similar laws may require disclosure/consent). The plugin ships **disabled by
default** and does nothing until you both enable it *and* configure a server.
Use it responsibly.

## Accuracy caveats

- **Gmail proxies images** through Google, so you often get Google's proxy
  IP/time rather than the recipient's, and an open may be pre-fetched/cached.
- **Apple Mail Privacy Protection** pre-loads all images → false "opened".
- Many clients **block remote images by default** → no signal at all.

Treat the data as a weak hint, not proof.

## Deploy the tracker (Cloudflare Workers)

The server is in [`server/tracker/`](../server/tracker). It uses a Worker + a D1
database.

```bash
cd server/tracker
npm i -g wrangler            # if needed
wrangler login

wrangler d1 create velo_tracker
# paste the printed database_id into wrangler.toml

wrangler d1 execute velo_tracker --remote --file=schema.sql
wrangler secret put API_KEY  # choose a long random string

wrangler deploy
# note the deployed URL, e.g. https://velo-tracker.<you>.workers.dev
```

### Endpoints

| Route | Method | Purpose |
|-------|--------|---------|
| `/p/<token>.gif` | GET | Logs an open, returns a 1×1 GIF (no auth) |
| `/api/opens/<token>` | GET | Returns logged opens (requires `Authorization: Bearer <API_KEY>`) |

## Configure Velo

1. **Settings → Plugins → Read receipts (open tracking)** — enable it.
2. Set **Tracker base URL** to your Worker URL (https).
3. Set **API key** to the secret you chose (stored encrypted locally).

From then on, outgoing emails get a pixel, and opens are recorded under each
sent message's token. The mapping of token → message is kept locally in SQLite
(`tracking_pixels`); fetched opens are cached in `tracking_opens`.
