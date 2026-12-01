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
| Hugging Face `hf-inference` for FLUX.1-schnell (automation image) | **HF router → fal-ai provider**, falling back to **Pollinations** FLUX.1-schnell | HF retired FLUX.1-schnell from its own `hf-inference` provider (HTTP 410); it's served through partner providers on the same router/token. HF's free monthly credit is tiny (HTTP 402 during testing), so the required 402/429 fallback to Pollinations is what currently produces the images. |
| n8n in Docker (Docker Desktop) | **n8n run directly with Node 24** via `automation/start-n8n.ps1` (Docker setup kept in `docker-compose.yml`) | Docker Desktop failed to install on the dev laptop (WSL 2/virtualization). Same n8n version, same env and settings, same `workflow.json`. |

## Known limitations

- The mobile app targets **Android** (Expo Go / EAS builds). Its web build is not a supported target: Razorpay checkout uses a WebView (not available in browsers) and the API's CORS allows only the admin panel's origins.
