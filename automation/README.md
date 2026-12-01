# Daily Instagram automation

Every day at **10:00 IST** one AquaPure product is posted to Instagram with an AI caption and an AI image.

```
Schedule 10:00 IST
  → GET  {API_URL}/api/automation/next-product      (round-robin across categories, from Firestore)
  → Gemini (GEMINI_MODEL)                           caption + 10–15 hashtags + image prompt, as JSON
  → Hugging Face (HF_IMAGE_MODEL = FLUX.1-schnell)  image
      └─ on 402/429 (or any error) → Pollinations FLUX.1-schnell (free key)
  → Cloudinary signed upload                       califnco/instagram/<product>-<date>.jpg
  → Instagram Graph API  POST /{IG_USER_ID}/media  (image_url + caption)  → container id
  → poll  GET /{container}?fields=status_code      until FINISHED (5 s × max 12)
  → POST /{IG_USER_ID}/media_publish               (creation_id)
  → POST {API_URL}/api/automation/log              → Firestore automationPosts/{id}
```

- The rotation only advances when a post is actually **published**, so a failed day retries the same product.
- If `IG_USER_ID` / `IG_ACCESS_TOKEN` are empty, everything up to the Cloudinary upload runs and the run is logged as `dry_run`.
- `/api/automation/*` is protected by the `x-automation-secret` header (`AUTOMATION_SECRET`, same value in `api/.env`, Vercel and here).

Two runners, same steps:

| | Where | When to use |
|---|---|---|
| **n8n** (`workflow.json`) | Docker on your PC | Main option: visual workflow for the demo |
| **Node fallback** (`node/post.js` + `.github/workflows/daily-post.yml`) | GitHub Actions (or `node post.js` locally) | Runs even when your PC is off |

## Option A: n8n in Docker

1. Install **Docker Desktop** for Windows and start it.
2. Start n8n:
   ```
   cd automation
   docker compose up -d
   ```
3. Open http://localhost:5678 and create the owner account (local only).
4. **Import the workflow:** top-right **⋯** → **Import from File** → `automation/workflow.json`.
5. **Credentials:** none to create. Every node reads its keys from `automation/.env` through `{{ $env.NAME }}` (enabled by `N8N_BLOCK_ENV_ACCESS_IN_NODE=false` in `docker-compose.yml`). After editing `.env`, run `docker compose up -d` again to reload it.
6. **Test:** click **Execute workflow**. With Instagram keys empty it ends at **Log: dry run**; click any node to see its input/output (caption, image URL, etc.).
7. **Switch the schedule on:** toggle **Active** (top-right). n8n now runs it daily at 10:00 IST while the container is running.

### Option A2: n8n without Docker

If Docker Desktop won't install (WSL 2 / virtualization issues), run the same n8n directly with Node:
```
cd automation
.\start-n8n.ps1
```
It uses Node 24 (n8n supports Node 20–24; it picks fnm's Node 24 if your default is newer), installs n8n into `automation/n8n-local/` on first run, loads `automation/.env`, applies the same settings as `docker-compose.yml`, and keeps data in `automation/n8n_data/`. Then follow steps 3–7 above. Keep the window open; the schedule runs while n8n is running.

## Option B: Node fallback / GitHub Actions

Local test (Node 22+, no `npm install` needed):
```
cd automation/node
node post.js --dry-run     # everything except the Instagram publish
node post.js               # full run
```

GitHub Actions (runs even when your PC is off):
1. GitHub repo → **Settings → Secrets and variables → Actions → New repository secret**: add every key listed at the top of `.github/workflows/daily-post.yml` (values from `automation/.env`).
2. **Actions → Daily Instagram post → Run workflow** (dry run ticked by default) to test.
3. To switch the daily schedule on, add a **Variable** `ENABLE_DAILY_POST` = `true`. Leave it off while n8n is active so the same day isn't posted twice.

## Instagram keys (`IG_USER_ID`, `IG_ACCESS_TOKEN`)

Uses the **Instagram API with Instagram Login** (`graph.instagram.com`), so no Facebook Page is needed.
1. Switch the Instagram account to **Professional** (Business or Creator): Instagram app → Settings → Account type and tools.
2. https://developers.facebook.com → **My Apps → Create app** → use case **"Manage messaging & content on Instagram"**.
3. In the app: **Instagram → API setup with Instagram login** → **Add account** (log in with the Instagram account) → **Generate token**. Copy the token into `IG_ACCESS_TOKEN`.
4. Get the user ID:
   `https://graph.instagram.com/v23.0/me?fields=user_id,username&access_token=<token>` → copy `user_id` into `IG_USER_ID`.
5. The app can stay in development mode for your own account. Tokens last 60 days.

## Results

Every run is stored in Firestore `automationPosts` (status `posted` / `dry_run` / `failed`, caption, hashtags, image URL, Instagram media ID, runner), and `automation/state.lastPostedProductIndex` tracks the rotation.
