# LangChat

Open chat rooms for Chinese, English and Korean speakers. Open the site, start a room, show the QR code, and anyone who scans it lands straight in the chat. Each message is auto-translated by Claude Haiku into the other two languages (English, 中文, 한국어) and all versions are shown. No accounts, no encryption.

## Deploy on Vercel (free)

1. Push this repo to GitHub and import it in Vercel.
2. In the project: **Storage → Marketplace → Upstash (Redis)** → create a free database and connect it. Vercel injects `KV_REST_API_URL` / `KV_REST_API_TOKEN` automatically.
3. Add env var `ANTHROPIC_API_KEY`. Optional: `TRANSLATE_MODEL` (default `claude-haiku-5-5`).
4. Deploy.

Without Redis it falls back to in-memory storage (fine for `npm run dev`, not for Vercel). Without an API key, messages work but aren't translated.

## Notes
- Vercel has no websockets, so clients poll every 1.5s (paused when the tab is hidden).
- Rooms keep the last 200 messages and expire after 24h idle.


## Rate limits
Per IP: 10 messages/min and 400/day; 120 polls/min. Per room: 60 messages/min. Global: 5000 translated messages/day (hard cap on Anthropic spend). Messages max 500 chars. Cross-origin POSTs are rejected. Override with env vars `RL_SEND_PER_MIN`, `RL_SEND_PER_DAY`, `RL_ROOM_PER_MIN`, `RL_GLOBAL_PER_DAY`, `RL_READ_PER_MIN`.
