# UmmahTech Ethiopia — Telegram Channel Verification Worker

Server-side membership verifier for **`@UmmahTechEthiopia`** using Cloudflare Workers (free tier) + Telegram Bot API (`getChatMember`).  
Your `BOT_TOKEN` stays strictly inside Cloudflare encrypted secrets—never inside the app APK or GitHub.

## 1. Create the Bot & Make It Channel Admin (2 minutes)
1. Open **`@BotFather`** on Telegram and send `/newbot`.
2. Choose a display name (e.g. `UmmahTech Verify`) and a username ending in `bot` (e.g. `UmmahTechEthiopiaBot`).
3. Save the `BOT_TOKEN` privately.
4. Open **`@UmmahTechEthiopia`** → **Administrators** → **Add Admin** → add your new bot so Telegram allows `getChatMember` checks.

## 2. Deploy the Worker (Free Cloudflare Account)
From the `telegram-verifier/` folder:

```bash
npx wrangler login
npx wrangler kv namespace create VERIFY_KV
```

Copy the returned `id` into `telegram-verifier/wrangler.jsonc`, replacing `<YOUR_KV_NAMESPACE_ID>`.

Then set your two secrets and deploy:

```bash
npx wrangler secret put BOT_TOKEN        # paste token from @BotFather
npx wrangler secret put WEBHOOK_SECRET   # generate a random 32+ char string
npx wrangler deploy
```

Note the deployed URL (e.g. `https://ummahtech-channel-verifier.<your-subdomain>.workers.dev`).

## 3. Register the Telegram Webhook
Run once (replace `<BOT_TOKEN>`, `<WORKER_URL>`, and `<WEBHOOK_SECRET>`):

```bash
curl -X POST "https://api.telegram.org/bot<BOT_TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "<WORKER_URL>/webhook",
    "secret_token": "<WEBHOOK_SECRET>",
    "allowed_updates": ["message", "callback_query"]
  }'
```

Verify health:

```bash
curl "<WORKER_URL>/health"
```

Expected: `{"ok":true,"channel":"@UmmahTechEthiopia","configured":true}`.

## 4. Connect the Mobile App
Fill these **public** (non-secret) values in [`src/constants/channelVerification.ts`](../src/constants/channelVerification.ts):

```ts
export const TELEGRAM_VERIFIER_CONFIG = {
  botUsername: 'UmmahTechEthiopiaBot', // without @
  apiBaseUrl: 'https://ummahtech-channel-verifier.<your-subdomain>.workers.dev',
  channelUsername: 'UmmahTechEthiopia',
} as const;
```

Once both `botUsername` and `apiBaseUrl` are set, `ChannelJoinGate` automatically switches to real server-side verification and only unlocks after Telegram confirms membership via `getChatMember`.

> Never commit `BOT_TOKEN` or `WEBHOOK_SECRET` to this repository.
