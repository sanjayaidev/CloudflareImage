# Flux Forge

A web port of the Godot "Cloudflare Workers AI" image generator. Generates images
with **FLUX.1 Schnell** via Cloudflare Workers AI, free up to 100,000 requests/day.

## What changed from the Godot version

| Godot | Web |
|---|---|
| `cloudflare.gd` autoload (HTTPRequest) | `app/api/generate/route.ts` server route |
| `cloudF_UI.gd` (Control scene) | `app/page.tsx` (React UI) |
| `ai_prompt.json` on disk | prompt history in `localStorage` |
| saved `.png` files | "Download" button on the generated image |
| `target_mesh` texture apply | not applicable on the web — image is just shown/downloaded |

The Cloudflare call happens in the **API route**, not directly from the browser, so the
request matches what the Cloudflare API expects without CORS issues.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Deploy to Vercel

1. Push this folder to a GitHub repo.
2. Go to [vercel.com/new](https://vercel.com/new) and import the repo.
3. No environment variables are required — leave the defaults and click **Deploy**.

Vercel auto-detects Next.js, so no extra config is needed.

## Where to get your Cloudflare credentials

1. Create a free account at https://dash.cloudflare.com (no card needed).
2. Your **Account ID** is on the right side of the dashboard homepage.
3. Go to **My Profile → API Tokens → Create Token**, use the **Workers AI** template
   (read access is enough).
4. Paste both into the app. They're stored only in your browser's `localStorage` —
   never committed, never sent anywhere except your own `/api/generate` route, which
   forwards them straight to Cloudflare.

## Security note

This app keeps things simple by storing your Account ID/API Token in browser
`localStorage` and sending them with each generate request, same shape as the
original Godot UI's plain text fields. If you deploy this somewhere multiple people
can access, consider instead storing the token as a server-side environment variable
(`CF_ACCOUNT_ID` / `CF_API_TOKEN`) and removing the input fields, so the token never
touches the client at all.
