# AquaPure — Architecture

> Living document. Updated after each build step so it can be used to explain the system in an interview.

## 1. Big picture

```
 ┌──────────────────────┐          ┌──────────────────────┐
 │  Mobile app (Expo)   │          │ Admin panel (Vite)   │
 │  customer / dealer   │          │ role == 'admin'      │
 └───┬──────────┬───────┘          └────┬──────────┬──────┘
     │ reads    │ money actions         │ live     │ status change
     │ (rules)  │ (ID token)            │ onSnapshot│ → notify
     ▼          ▼                       ▼          ▼
 ┌────────────────────┐   Admin SDK  ┌──────────────────────────┐
 │  Cloud Firestore   │◄─────────────│  /api  (Express on Vercel)│
 │  (Spark plan)      │              │  Razorpay, FCM, EmailJS,  │
 └────────────────────┘              │  TextBee, automation      │
          ▲                          └───────────┬──────────────┘
          │ Admin SDK (seed)                     │ x-automation-secret
 ┌────────┴───────────┐              ┌───────────┴──────────────┐
 │ /scripts/seed.js   │              │ /automation (n8n daily)  │
 │ Pollinations →     │              │ Gemini → HF image →      │
 │ Cloudinary         │              │ Cloudinary → Instagram   │
 └────────────────────┘              └──────────────────────────┘
```

**Rule of thumb:** clients read directly from Firestore (fast, real-time, protected by security rules); anything involving **money or trust** (creating orders, verifying payments, sending notifications) goes through `/api`, which uses the Firebase **Admin SDK** and bypasses rules.

## 2. Why each technology

| Choice | Why |
|---|---|
| Firebase Auth + Firestore (Spark) | Free, real-time listeners (`onSnapshot`) give the live admin dashboard for free, and security rules replace a lot of backend code. |
| No Cloud Functions / Storage | Not available on the free Spark plan. Server logic lives in `/api` on Vercel; images live on Cloudinary. |
| Express on Vercel serverless | Familiar MERN-style code, free hosting, one deploy for all endpoints. |
| Cloudinary | Free image hosting + CDN + on-the-fly resizing (`w_400`, `f_auto`) for fast mobile lists. |
| Pollinations (seed images) | Free FLUX.1-schnell image generation with a free key; enough credit for 55 product photos. |
| Expo + Expo Router | Runs in Expo Go during development (no Android Studio), file-based routing like Next.js. |
| Razorpay via WebView | Razorpay's native SDK doesn't run in Expo Go; the web `checkout.js` inside a WebView does. |
| Leaflet/OSM + Geoapify | Free maps and geocoding; no Google Maps billing account needed. |

## 3. Data model (Firestore)

| Collection | Purpose | Who writes |
|---|---|---|
| `users/{uid}` | Profile, `role` (`customer`/`dealer`/`admin`), `dealerStatus`, address, `fcmTokens[]`, `referralCode` | Owner (create/update, but never `role`/`dealerStatus`), admin, seed script |
| `products/{slug}` | Catalog with `customerPrice` and `dealerPrice`, `minDealerQty`, `stock`, `imageUrl` | Seed script / admin |
| `orders/{id}` | Items, totals, address, `payment{}`, `status`, `statusHistory[]` | **Only `/api`** (create); admin (status updates) |
| `serviceRequests/{id}` | Installation / repair / AMC bookings | Owner (create), admin (update) |
| `counters/orders` | Running number for human-friendly `AQ-1042` order numbers | Only `/api` (transaction) |
| `automation/state`, `automationPosts/{id}` | Which product was posted last; log of Instagram posts | Only `/api` |

Product IDs are **slugs** (e.g. `ro-membrane-80-gpd`), which makes the seed script idempotent: re-running updates the same docs instead of creating duplicates.

## 4. Auth and roles

- Sign-in is Firebase Auth (email/password). The **role lives in `users/{uid}.role`**, not in custom claims, so it can be read by both clients and rules.
- Security rules (`firestore.rules`) enforce:
  - On sign-up a user can only create themselves as `customer`, or `dealer` with `dealerStatus: 'pending'`. Nobody can self-register as admin.
  - Owners can edit their profile but the rule `diff().affectedKeys().hasAny(['role','dealerStatus'])` blocks self-promotion or self-approval.
  - `isAdmin()` does a `get()` on the caller's user doc and checks `role == 'admin'`.
  - Orders cannot be created by clients at all — only via `/api`.
- The admin account is created by `scripts/seed.js` from `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
- Dealers: register → `pending` → admin approves in the panel → `approved` → the app unlocks wholesale prices.

## 4b. Mobile app structure

```
mobile/src/
  app/                    Expo Router: every file is a screen
    _layout.jsx           providers + Stack.Protected guards (who may see which screens)
    (auth)/login, register
    pending.jsx           dealer waiting for / rejected from approval
    (tabs)/index, shop, cart, profile
    product/[id].jsx      detail + zoomable lightbox
  context/
    AuthContext           Firebase Auth + live users/{uid} profile (onSnapshot)
    ProductsContext       loads the 55 active products once, filters in memory
    CartContext           { productId, qty } per user+role in AsyncStorage
    ThemeContext          system / light / dark, remembered
  lib/firebase.js         initializeAuth with AsyncStorage persistence
  lib/format.js           pricing rules (unitPriceFor, minQtyFor, maxQtyFor), INR formatting
```

- **Routing by role:** `_layout.jsx` computes `signedOut / dealerBlocked / canShop` and wraps screens in `<Stack.Protected guard={...}>`. When the guard flips (login, logout, admin approves a dealer) Expo Router redirects by itself, so screens contain no redirect logic.
- **Live dealer approval:** the profile is an `onSnapshot` listener, so when the admin sets `dealerStatus: 'approved'` the dealer's "Waiting for approval" screen turns into the shop without re-login.
- **Pricing:** one function, `unitPriceFor(product, profile)`, decides customer vs dealer price everywhere (cards, detail, cart). The cart stores only IDs and quantities, never prices, and `/api` recalculates totals from Firestore at checkout.
- **Dealer quantities:** `minQtyFor` = `minDealerQty`, steppers clamp to it, and dealers get a `+10` bulk button.
- **Images:** Cloudinary URLs get `w_400,c_limit,q_auto,f_auto` inserted for lists, so phones download ~20 KB thumbnails instead of full images.
- **Lightbox:** Gesture Handler v3 hooks (`usePinchGesture`, `usePanGesture`, `useTapGesture`) drive Reanimated shared values on the UI thread.

## 4c. Admin panel and deployment

- **Admin panel** (`/admin`, Vite + React + Tailwind) signs in with Firebase Auth and only proceeds if `users/{uid}.role == 'admin'`; anyone else is signed straight out. Security rules enforce the same thing server-side, so hiding UI is not the protection.
- **Live data:** `LiveData.jsx` opens three `onSnapshot` listeners once (orders, dealers, service tickets). Firestore pushes changes over a websocket, so a phone order shows up in about a second. The first snapshot is skipped for toasts; later `docChanges()` of type `added` trigger the toast, beep and row highlight.
- **Status change:** the drawer writes `status` + `arrayUnion({status, at: Timestamp.now()})` to `statusHistory` directly to Firestore (allowed by the admin rule), then calls `POST /api/notify/order-status` so the server can send push/email/SMS with its secrets. A notification failure only shows a warning toast; the status change already succeeded.
- **Deployment:** two Vercel projects from the same repo. `api` (Root Directory `api`, no build, Express in `api/api/index.js`, all paths rewritten to it) and `admin` (Root Directory `admin`, Vite build to `dist`, SPA rewrite to `index.html`). `vercel.json` in each folder pins the build so dashboard presets can't break it.
- **CORS:** only origins listed in `CORS_ORIGIN` get `Access-Control-Allow-Origin`; the mobile app sends no Origin header, so it's unaffected.

## 5. Payment verification (Razorpay)

```
App                              API (/api)                        Razorpay        Firestore
 │ items[{productId,qty}],address │                                    │               │
 ├──POST /payments/create-order──►│ verify ID token, load role         │               │
 │                                │ priceCart(): read prices ──────────┼──────────────►│
 │                                │ (dealerPrice or customerPrice)     │               │
 │                                ├── orders.create(amount) ──────────►│               │
 │                                │ save paymentIntents/{rzpOrderId} ──┼──────────────►│
 │◄── razorpayOrderId, amount ────┤                                    │               │
 │ WebView: checkout.js ─────────────────────────────────────────────►│ user pays     │
 │◄── postMessage {order_id, payment_id, signature} ──────────────────┤               │
 ├──POST /payments/verify────────►│ HMAC-SHA256(order_id|payment_id,   │               │
 │                                │   KEY_SECRET) == signature ?       │               │
 │                                ├── payments.fetch(payment_id) ─────►│ amount/status │
 │                                │ transaction: counter++, stock--,   │               │
 │                                │   write order from the INTENT ─────┼──────────────►│
 │◄── { orderId, orderNumber } ───┤                                    │               │
```

**Why each step matters (interview talking points):**
- **Client never sends prices.** `priceCart()` reads every product from Firestore and picks `dealerPrice` only if the *verified* token's user doc says `role: 'dealer'`. Editing the app or the request can't change what's charged. (Tested: sending `unitPrice: 1` is ignored.)
- **Payment intent snapshot.** The priced cart and address are saved server-side under the Razorpay order ID at create time. At verify time the order is built from that snapshot, not from anything the client sends later.
- **Signature check.** Razorpay signs `order_id|payment_id` with our secret. Only Razorpay and our server know the secret, so a valid HMAC proves the success message really came from Razorpay. `crypto.timingSafeEqual` avoids timing attacks.
- **Double-check with Razorpay's API.** `payments.fetch` confirms the payment belongs to that order, the amount matches, and the status is authorized/captured.
- **Transaction.** Order number counter (`AQ-1001`...), stock re-check plus decrement, and the order write happen atomically, so there are no duplicate numbers and no overselling.
- **Idempotent.** The intent stores the resulting `orderId`; if the app retries verify, the same order is returned instead of a second one.
- **Out of stock after paying.** The transaction throws 409 and the API refunds the payment via Razorpay.
- **COD** (`POST /orders/cod`) uses the same pricing and transaction, with `payment: { method: 'cod', status: 'pending' }`.
- **Why a WebView?** Razorpay's React Native SDK is a native module that Expo Go can't load. `checkout.js` in a WebView works in Expo Go and in builds; results come back through `window.ReactNativeWebView.postMessage`. UPI app links (`upi://`, `intent://`) are handed to Android with `Linking.openURL`.

`paymentIntents/{razorpayOrderId}` and `counters/orders` are server-only; the security rules deny all client access to them.

### Cancellation and refunds

- **Who can cancel.** The customer can cancel through `POST /orders/:id/cancel` while the order is `placed` or `confirmed`. The status check and the write happen in one Firestore transaction, so a customer cancel can't race the admin marking the order shipped. The admin can cancel at any stage from the panel, which then calls `/notify/order-status`. Each cancel records `cancelledBy` (`customer` or `admin`), `cancelledAt` and `cancelReason`.
- **What a cancel does.** Both paths run `handleCancellation`:
  1. **Restock** in a transaction, guarded by `restockedAt` so it happens exactly once.
  2. **Refund** paid Razorpay orders through `payments.refund`, guarded by `payment.status`. On success it stores `refundId`, `refundAmount`, `refundStatus` and `refundedAt`. On failure it stores `refundError`, the customer sees "refund processing", and the admin sees the error.
- **Notifications.** Push, email and SMS state what happens to the money: the refund amount and ID, or "no payment was taken" for COD. The email template also gets a `refund_status` field.

## 6. Notifications

```
order placed (verify / cod)  ─┐
admin changes status ────────┼─► API notifyForOrder(orderId, status)
                              │      ├─ FCM push  → users/{uid}.fcmTokens (firebase-admin messaging)
                              │      ├─ Email     → EmailJS REST API (template vars: to_email, customer_name,
                              │      │                order_id, items, total, payment_status, address)
                              │      └─ SMS       → TextBee (sends via your own Android phone's SIM)
                              └─ each channel: own try/catch + 8 s timeout, run in parallel (Promise.allSettled)
```

- **Never blocks orders:** every channel catches its own errors; the order is already written before notifications start. The admin panel shows a toast with the per-channel result (`push: sent · email: sent · sms: sent`).
- **Awaited before responding:** on Vercel a function can be frozen right after it sends the response, so notifications are awaited (in parallel, with timeouts) instead of fire-and-forget.
- **Push tokens:** the app calls `getDevicePushTokenAsync()`, which on Android *is* the FCM registration token, and saves it with `arrayUnion` (no duplicates). Logout removes it with `arrayRemove`. When FCM reports a token as unregistered, the API deletes it.
- **Expo Go:** Android remote push isn't available in Expo Go (SDK 53+), so `lib/push.js` loads `expo-notifications` lazily and skips everything there. Push works in the EAS **development** and **preview** builds, which include `google-services.json`.
- **Tap handling:** notifications carry `data.orderId`; tapping one opens `/order/{id}` (also when the app was closed: `getLastNotificationResponseAsync`).
- **Android channel:** the app creates channel `orders` (high importance) and the API sends with `channelId: 'orders'`.

## 7. Instagram automation

Same pipeline in two runners: **n8n** (`automation/workflow.json`, Docker) and a **Node script** (`automation/node/post.js`) that GitHub Actions runs on cron as a fallback.

```
10:00 IST ─► GET /api/automation/next-product   (x-automation-secret; round-robin, categories alternate)
          ─► Gemini generateContent              responseSchema → { caption, hashtags[], imagePrompt }
          ─► Hugging Face router (FLUX.1-schnell via fal-ai provider)
                └─ error output (402 no credits / 429 / other) ─► Pollinations FLUX.1-schnell
          ─► Cloudinary signed upload            signature = sha1(params + API secret)  (n8n: Crypto node)
          ─► IG Graph: POST /{ig-user}/media → poll status_code until FINISHED → POST /media_publish
          ─► POST /api/automation/log            → automationPosts/{id}; advances automation/state only if posted
```

- **Why the API owns "which product":** n8n doesn't need Firestore credentials; the API (already holding the Admin SDK) exposes two small endpoints protected by a shared secret compared with `timingSafeEqual`.
- **Retry-friendly rotation:** `lastPostedProductIndex` moves only on `status: 'posted'`, so a failed day retries the same product.
- **Structured AI output:** Gemini's `responseMimeType: application/json` + `responseSchema` guarantees parseable caption/hashtags/prompt instead of scraping free text.
- **Fallback image provider:** HF free credits run out quickly (we hit HTTP 402 during testing), so the HTTP node's error output routes to Pollinations; the Node script does the same in `generateImage()`.
- **Instagram API with Facebook Login:** calls go to `graph.facebook.com/v27.0`. `IG_USER_ID` is the Page's `instagram_business_account` id and `IG_ACCESS_TOKEN` a long-lived Page token, which doesn't expire the way a 60-day user token does, so the daily schedule keeps working. After publishing, the post's `permalink` is fetched and logged.
- **Instagram container flow:** Instagram fetches the image from the public Cloudinary URL asynchronously, so the workflow polls the container every 5 s (max 12 times) before publishing.
- **No double posting:** the GitHub Actions schedule only runs when the repo variable `ENABLE_DAILY_POST` is `true`; keep it off while n8n is active.

## 8. Seed script

`scripts/seed.js` (reads `api/.env`):
1. For each product in `scripts/products.js`, derive `slug`, `dealerPrice` (20–30% below customer price), `minDealerQty`, `stock`, `rating`.
2. If the product has no `imageUrl` yet: build a studio-photo prompt from the product's `subject`, generate with Pollinations (FLUX.1-schnell, fixed seed per product), upload to Cloudinary `califnco/products/<slug>`.
3. `set(..., { merge: true })` so re-runs are safe and keep `createdAt` and `stock`.
4. Create/update the admin Auth user and `users/{uid}.role = 'admin'`.
