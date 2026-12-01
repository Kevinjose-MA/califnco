# AquaPure — Califnco Round 1

Water purifier store: Expo mobile app (customer + dealer), React admin panel, Express API on Vercel, Firestore, and a daily AI Instagram automation.

> Full setup steps, live links and test credentials will be added at the end of the build (step 11).

## Live links

| What | URL |
|---|---|
| Admin panel | https://califnco-rho.vercel.app |
| API health | https://api-five-alpha-24.vercel.app/api/health |

## Repo layout

```
/mobile      Expo (React Native, JavaScript), Android
/admin       React + Vite admin panel (Vercel)
/api         Express API as Vercel serverless functions
/automation  n8n daily Instagram workflow + Node/GitHub Actions fallback
/scripts     Firestore seed script (reads ../api/.env)
firestore.rules, firestore.indexes.json, firebase.json
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for how it all fits together.

## Seeding Firestore

```bash
cd scripts
npm install
node seed.js --sample   # 3 products, to check image quality
node seed.js            # all 55 products + admin user (safe to re-run)
```

## Tool substitutions

| Planned | Used instead | Why |
|---|---|---|
| Hugging Face / Cloudflare Workers AI for the 55 seed images | **Pollinations** (`gen.pollinations.ai`, model FLUX.1-schnell) with a free API key | HF free credit is too small for 55 images and no Cloudflare account was set up. Pollinations without a key now only serves a low-quality watermarked model, so a free key from enter.pollinations.ai is required (≈0.002 pollen per image). |
| `jose` v6 (pulled in by `firebase-admin` → `jwks-rsa`) | **`jose` v5** via npm `overrides` in `api/package.json` | v6 is ESM-only; `jwks-rsa` loads it with `require()`, which crashed the function on Vercel (`FUNCTION_INVOCATION_FAILED`). v5 has a CommonJS build with the same API. |
