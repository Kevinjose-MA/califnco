# AquaPure (Califnco Round 1)

AquaPure is a store for water purifiers and spare parts. The repo has four parts:

- an **Android app** (Expo) for customers and dealers;
- a **React admin panel** that shows orders live;
- an **Express API** running on Vercel;
- a **daily Instagram automation** that writes the post with AI.

Everything runs on free tiers: the Firebase Spark plan, Vercel Hobby, and free keys for Razorpay test mode, EmailJS, TextBee, Cloudinary, Gemini and Pollinations.

## Live links

| What | Link |
|---|---|
| Android APK (release build) | https://expo.dev/artifacts/eas/-wPqy2oed2jUfFGTOkzeDCU1UIPM6PNRCaeHflRVUBA.apk |
| Admin panel | https://califnco-rho.vercel.app |
| API health check | https://api-five-alpha-24.vercel.app/api/health |
| Instagram (automated daily posts) | https://www.instagram.com/aquapure.store.in/ |
| Demo recording plan | [DEMO_SCRIPT.md](DEMO_SCRIPT.md) |
| How it all fits together | [ARCHITECTURE.md](ARCHITECTURE.md) |

To install the APK, open the link on an Android phone and allow "Install unknown apps" for your browser when asked. The app talks to the live API, so you don't need to run anything on a computer.

## Test credentials

These are demo accounts made for reviewers. Recreate or reset them with `node scripts/create-demo-accounts.js`.

| Role | Where | Email | Password |
|---|---|---|---|
| Customer | Mobile app | `customer@aquapure.com` | `Customer@123` |
| Dealer (approved) | Mobile app | `dealer@aquapure.com` | `Dealer@123` |
| Admin | Admin panel | `demo.admin@aquapure.com` | `Admin@123` |

**Notes on these accounts:**
- The demo accounts have no phone number, so no SMS is sent for their orders. To see the SMS, add your own number under **Profile → Edit profile**.
- Email notifications go to the account's email address, which doesn't exist for the demo accounts. To see the email, register a new account with your own email.
- **Dealer approval flow:** register a new account in the app with **Register as Dealer** switched on. Until you approve it in the admin panel (**Dealers → Approve**), the dealer sees a "Waiting for approval" screen. The app updates the moment you approve.
- Each phone receives push notifications for the account currently logged in on it. Logging out removes the phone's token.

## Test payment details (Razorpay test mode)

No real money is charged.

| Method | Use this | Result |
|---|---|---|
| Card (recommended) | `4100 2800 0000 1007`, any future expiry, any CVV, OTP of 4–10 digits (e.g. `1234`) | Payment succeeds |
| Card, failure | Same card, OTP below 4 digits | Payment fails |
| Netbanking | Any bank, then **Success** on the test bank page | Payment succeeds |
| UPI | Not testable in the app | NPCI retired UPI Collect ("enter UPI ID") on 28 Feb 2026, so on Android the checkout only opens installed UPI apps, which can't complete a test-mode payment. Use the card or netbanking. In live mode, UPI works through the apps. |

**Notes on test payments:**
- Keep online test orders **under ₹50,000**. Larger single payments can be refused with "limit exceeded" because of the Razorpay account's transaction limit. Use **Cash on delivery** for large dealer bulk orders.
- Cash on delivery is available at checkout. COD orders are created as `pending` payment and become `paid` when the admin marks them **Delivered**.
- More test cards are in [Razorpay's test card list](https://razorpay.com/docs/payments/payments/test-card-details/).

## What to try

1. **Customer (app):** browse the 55 products, add to cart and check out with the Razorpay test card `4100 2800 0000 1007` (OTP `1234`), keeping the total under ₹50,000. After paying, the order appears under **Orders** with a live status timeline.
2. **Admin panel:** the new order appears at the top of **Orders** straight away, with a toast and a highlight. Change its status, and the phone receives a push notification. The status also updates in the app instantly.
3. **Dealer (app):** shows wholesale prices (20–30% lower) with a minimum quantity for bulk orders. Dealer orders are tagged **Bulk / Dealer** in the admin panel.
4. **Service booking:** in the app, go to **Home → Book a service** (installation, repair, filter change and so on). In the admin panel, open **Service desk** to assign the request and move it through each status.
5. **Profile:** set the delivery address by searching (Geoapify), with "Use my location", or by dropping a pin on the OpenStreetMap map. The app also has a referral code with sharing and a theme switch (System/Light/Dark).
6. **Cancelling:** the customer can cancel from the order screen in the app while the order is *Placed* or *Confirmed*. The admin can cancel at any stage. Either way, the stock is returned, a paid Razorpay order is **refunded automatically**, and the customer gets a push, an email and an SMS stating the refund amount and refund ID (or "no payment taken" for COD). The app shows a **Cancellation & refund** card, and the admin drawer shows who cancelled and the refund ID.

## Repo layout

```
/mobile      Expo SDK 58 app (JavaScript, Expo Router), Android
/admin       React 19 + Vite + Tailwind admin panel (Vercel)
/api         Express 5 API as one Vercel serverless function
/automation  n8n workflow (workflow.json) + Node/GitHub Actions fallback
/scripts     Firestore seed (55 products, Cloudinary images) and account helpers
firestore.rules                  security rules (roles from users/{uid}.role)
.github/workflows/daily-post.yml daily cron fallback for the Instagram post
```

## Running it yourself

**You need:**
- Node 22 or newer. Node 24 is used on Vercel and for n8n.
- A Firebase project on the Spark plan, with Email/Password sign-in and Firestore enabled.
- Free accounts for Razorpay (test mode), Cloudinary, EmailJS, TextBee, Geoapify, Gemini (Google AI Studio), Pollinations, and optionally Hugging Face.

Every folder has a `.env.example` listing the keys it needs. Copy it to `.env` and fill in the values. `.env` files, the service-account JSON and `google-services.json` are git-ignored.

### 1. Firebase

1. In the Firebase console, go to **Firestore → Rules** and paste the contents of [`firestore.rules`](firestore.rules), then click **Publish**.
2. Go to **Project settings → Service accounts → Generate new private key**. Put `project_id`, `client_email` and `private_key` into `api/.env`. Put the private key on one line, in double quotes, keeping the `\n` escapes.
3. Go to **Project settings → Your apps**:
   - Add a **Web app**. Its config goes into `admin/.env` and `mobile/.env`.
   - Add an **Android app** with package `com.kevin.aquapure`. Download `google-services.json` into `mobile/`; it's needed for FCM push.

### 2. Seed data

```bash
cd scripts
npm install
node seed.js --sample          # 3 products first, to check image quality
node seed.js                   # all 55 products + the admin user from ADMIN_EMAIL/ADMIN_PASSWORD
node create-demo-accounts.js   # customer / dealer / demo admin from the table above
```

The seed script is safe to re-run: products use fixed IDs, and images are only generated if they're missing (pass `--regen` to force new ones). Images are generated by Pollinations (FLUX) and stored in Cloudinary under `califnco/products/`.

### 3. API (`/api`)

```bash
cd api
npm install
npm run dev        # http://localhost:3000/api/health
```

**Deploying to Vercel:**
1. Create a new project and set **Root Directory** to `api`. The framework and build settings come from `api/vercel.json`.
2. Add every key from `api/.env` under **Settings → Environment Variables**.
3. Set `CORS_ORIGIN` to the admin panel's URL (comma-separated if there's more than one).

**Endpoints:**
- `POST /api/payments/create-order`: Razorpay order. The price is worked out on the server from the user's role.
- `POST /api/payments/verify`: checks the HMAC signature and creates the order in one transaction.
- `POST /api/orders/cod`
- `POST /api/orders/:id/cancel`: the customer cancels their own order (only while placed or confirmed, checked in a transaction), then the order is restocked, refunded and the customer notified.
- `POST /api/notify/order-status` (admin only): sends FCM push, EmailJS email and TextBee SMS, and restocks and refunds when an order is cancelled.
- `GET /api/automation/next-product` and `POST /api/automation/log`: need the `x-automation-secret` header.

### 4. Admin panel (`/admin`)

```bash
cd admin
npm install
npm run dev        # http://localhost:5173
```

**Deploying to Vercel:** create a new project, set **Root Directory** to `admin` and the framework to Vite, add the `VITE_*` variables (with `VITE_API_URL` set to the API's URL), then deploy. Only users with `role: "admin"` can sign in.

### 5. Mobile app (`/mobile`)

```bash
cd mobile
npm install
npx expo start                 # Expo Go: everything except push notifications
```

**Push notifications** need a real build, because Expo Go doesn't support FCM:

```bash
npx eas-cli@latest login
npx eas-cli@latest build --profile development --platform android   # dev client
npx eas-cli@latest build --profile preview --platform android       # release APK
```

`google-services.json` must be in `mobile/` before building (EAS uploads it even though git ignores it). The API sends push notifications straight to FCM with `firebase-admin`, so no Expo push credentials are needed. Set `EXPO_PUBLIC_API_URL` to the deployed API. When testing locally, use your PC's LAN IP instead.

**EmailJS template:** set the "To email" field to `{{to_email}}`. The template can use `customer_name`, `order_id`, `items`, `total`, `payment_status`, `address`, `status` and `status_line`. Also turn on **Account → Security → Allow EmailJS API for non-browser applications**.

### 6. Daily Instagram automation (`/automation`)

The steps run in this order:
1. Pick the next product (round-robin across categories).
2. Write a caption and hashtags with Gemini.
3. Generate the image with Hugging Face FLUX, falling back to Pollinations.
4. Upload the image to Cloudinary.
5. Post to Instagram through the Graph API.
6. Log the post to Firestore.

[automation/README.md](automation/README.md) explains how to:
- import `workflow.json` into n8n (with Docker or the no-Docker `start-n8n.ps1`);
- set the credentials;
- test with **Execute workflow** (dry run by default);
- turn on the daily 10:00 IST schedule;
- get `IG_USER_ID` and `IG_ACCESS_TOKEN`.

The **GitHub Actions fallback** (`.github/workflows/daily-post.yml`) runs the same steps with Node:
1. Add the keys from `automation/.env` as repository secrets.
2. Run it by hand from **Actions → Daily Instagram post** (dry run by default).
3. Set the repository variable `ENABLE_DAILY_POST=true` to turn on the daily cron.

## Security

- **Secrets:** everything is in `.env` files or the Vercel/GitHub secret stores, never in code. The mobile app and admin panel only hold public keys: the Firebase web config, the Razorpay key ID and the Geoapify key.
- **Firestore rules:**
  - Users can't change their own `role` or `dealerStatus`.
  - Orders can only be created by the API (Admin SDK), never directly by a client.
  - Customers only see their own orders and tickets.
  - Only admins can change product, dealer and order status.
- **Payment checks:**
  - Prices and stock are worked out on the server.
  - The Razorpay signature is checked with HMAC-SHA256 and a constant-time comparison, and the payment is then fetched from Razorpay to confirm it.
  - Order creation is idempotent, and a payment that can't be fulfilled (out of stock) is refunded automatically.

## Tool substitutions

| Planned | Used instead | Why |
|---|---|---|
| Hugging Face / Cloudflare Workers AI for the 55 seed images | **Pollinations** (`gen.pollinations.ai`, model FLUX.1-schnell) with a free API key | HF's free credit is too small for 55 images and no Cloudflare account was set up. Without a key, Pollinations now only serves a low-quality watermarked model, so a free key from enter.pollinations.ai is required (about 0.002 pollen per image). |
| `jose` v6 (pulled in by `firebase-admin` → `jwks-rsa`) | **`jose` v5** via npm `overrides` in `api/package.json` | v6 is ESM-only. `jwks-rsa` loads it with `require()`, which crashed the function on Vercel (`FUNCTION_INVOCATION_FAILED`). v5 has a CommonJS build with the same API. |
| Hugging Face `hf-inference` for FLUX.1-schnell (automation image) | **HF router → fal-ai provider**, falling back to **Pollinations** FLUX.1-schnell | HF retired FLUX.1-schnell from its own `hf-inference` provider (HTTP 410). It's served through partner providers on the same router and token. HF's free monthly credit is tiny (HTTP 402 during testing), so the required 402/429 fallback to Pollinations is what currently produces the images. |
| n8n in Docker (Docker Desktop) | **n8n run directly with Node 24** via `automation/start-n8n.ps1` (Docker setup kept in `docker-compose.yml`) | Docker Desktop failed to install on the dev laptop (WSL 2/virtualization). Same n8n version, same env and settings, same `workflow.json`. |

## Known limitations

- The mobile app targets **Android** only (the APK or Expo Go). Its web build isn't supported: Razorpay checkout uses a WebView, which doesn't exist in browsers, and the API's CORS only allows the admin panel's origins.
- Instagram publishing uses the **Instagram API with Facebook Login** (`graph.facebook.com`, v27.0) with a long-lived Page token. If `IG_USER_ID` or `IG_ACCESS_TOKEN` is empty, the workflow still runs end to end in dry-run mode (caption, image and Cloudinary upload) but publishes nothing.
- Push notifications don't work in Expo Go (it no longer supports remote push on Android). Use the APK.
