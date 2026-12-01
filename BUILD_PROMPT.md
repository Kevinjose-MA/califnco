# BUILD_PROMPT.md — Califnco Round 1: full build instructions

You are building my Califnco Round 1 assignment end to end. Read `ASSIGNMENT.md` first, then this file. Re-read this file whenever you're unsure what to do next.

## About me and the constraints

- I'm Kevin, a MERN developer (React, Node/Express, MongoDB, Gemini API, Cloudinary). I'm new to React Native and Firebase.
- Machine: Windows, PowerShell, VS Code. Phone: Android with Expo Go.
- **Deadline: 2 Dec 2026, 11:59 PM IST.** Working, bug-free flows beat extra features ("quality over quantity" in the scoring).
- **Zero cost only.**
  - Firebase is on the free Spark plan: **no Cloud Functions and no Firebase Storage**. Server logic lives in `/api` on Vercel.
  - Images go to Cloudinary.
- I'll be asked to explain the code. Keep it readable, comment non-obvious parts, and maintain `ARCHITECTURE.md` (see the end of this file).
- **Never print, log or commit secrets.**
  - `.env` files already exist in each folder. Read only the variable names, never echo the values.
  - Make sure the root `.gitignore` covers `.env`, `*.env`, `*firebase-adminsdk*.json` and `google-services.json`.
  - Create `.env.example` files with empty values.

## Monorepo layout (folders already exist)

```
/mobile      Expo (React Native, JavaScript), Android; EAS project already linked
/admin       React + Vite admin panel, deployed to Vercel
/api         Node/Express on Vercel serverless functions
/automation  n8n (Docker) daily Instagram workflow + Node fallback
/scripts     Firestore seed script (reads /api/.env)
```

## Environment variable names (use exactly these)

- **/mobile:**
  - `EXPO_PUBLIC_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_STORAGE_BUCKET`, `_MESSAGING_SENDER_ID`, `_APP_ID` (all prefixed `EXPO_PUBLIC_FIREBASE_`)
  - `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_RAZORPAY_KEY_ID`, `EXPO_PUBLIC_GEOAPIFY_API_KEY`, `EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME`, `EXPO_PUBLIC_EAS_PROJECT_ID`
  - `google-services.json` is in `/mobile`.
- **/admin:** the same six Firebase values with the `VITE_FIREBASE_` prefix, plus `VITE_API_URL`.
- **/api:**
  - `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` (with `\n` escapes; convert with `.replace(/\\n/g, '\n')`)
  - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`
  - `EMAILJS_SERVICE_ID`, `EMAILJS_TEMPLATE_ID`, `EMAILJS_PUBLIC_KEY`, `EMAILJS_PRIVATE_KEY`
  - `TEXTBEE_API_KEY`, `TEXTBEE_DEVICE_ID`
  - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
  - `CORS_ORIGIN`
  - **Add and tell me to fill:** `AUTOMATION_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`
- **/automation:**
  - `GEMINI_API_KEY`, `GEMINI_MODEL`, `HF_TOKEN`, `HF_IMAGE_MODEL`
  - `CLOUDINARY_*`, `FIREBASE_*`
  - `IG_USER_ID`, `IG_ACCESS_TOKEN`, `IG_API_VERSION`
  - `WAHA_*` (optional)
  - **Add:** `API_URL`, `AUTOMATION_SECRET`
- **EmailJS template variables:** `to_email`, `customer_name`, `order_id`, `items`, `total`, `payment_status`, `address`

If you need a variable that isn't listed, add it to the right `.env.example` and tell me what it is and where to get it.

## Firestore data model

- **`users/{uid}`**
  - Identity: `name`, `email`, `phone`
  - `role`: `'customer' | 'dealer' | 'admin'`
  - Dealer fields: `dealerStatus` (`'pending' | 'approved' | 'rejected'`, dealers only), `businessName`, `gstin` (optional)
  - `address`: `{ line, city, state, pincode, lat, lng }`
  - Other: `fcmTokens[]`, `referralCode`, `createdAt`
- **`products/{id}`**
  - `name`, `slug`, `category`: `'Water Purifiers' | 'Dispensers' | 'Pumps' | 'Filters' | 'Spares'`
  - `brand`, `description`, `specs{}` (e.g. technology, capacity, stages, warranty)
  - `customerPrice`, `dealerPrice`, `minDealerQty`, `stock`
  - `imageUrl`, `rating`, `active`, `createdAt`
- **`orders/{id}`**
  - `orderNumber` (human-friendly, e.g. `AQ-1042`), `userId`, `userName`, `userRole`
  - `items[{ productId, name, qty, unitPrice, imageUrl }]`, `subtotal`, `total`, `isBulk`
  - `address`
  - `payment{ method: 'razorpay' | 'cod', razorpayOrderId, razorpayPaymentId, status: 'pending' | 'paid' | 'failed' }`
  - `status`: `'placed' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled'`
  - `statusHistory[{ status, at }]`, `createdAt`
- **`serviceRequests/{id}`**
  - `userId`, `userName`, `phone`
  - `type`: `'Installation' | 'Repair' | 'Filter Replacement' | 'AMC'`
  - `productName`, `preferredDate`, `slot`, `address`, `notes`
  - `status`: `'open' | 'assigned' | 'in_progress' | 'resolved' | 'closed'`
  - `technicianName`, `adminNotes`, `createdAt`
- **`automation/state`:** `{ lastPostedProductIndex }`
- **`automationPosts/{id}`:** a log of each Instagram post.

### Security rules

Write `firestore.rules` and tell me how to deploy them, or paste them into the console.

- **Products:** readable by signed-in users; writable only by admins.
- **Users:**
  - Users read and update their own doc, but can't change `role` or `dealerStatus`.
  - On create, role must be `customer`, or `dealer` with `dealerStatus: 'pending'`.
- **Orders:** readable by their owner or an admin. Created only by `/api` (the Admin SDK bypasses rules). Updated only by admins.
- **serviceRequests:** the owner can create and read their own; admins can read and update all.
- **Admin check:** `get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin'`.

## Features

### Mobile app (`/mobile`), the most important part

Use Expo Router, the Firebase JS SDK (auth persisted with AsyncStorage), and React Context for auth and cart. Keep the visual style clean and modern: a water/blue theme, consistent spacing, skeleton loaders and empty states.

- **Auth:** email/password login and register, with a toggle for "Register as Dealer" (business name, GSTIN optional).
  - Dealers with `dealerStatus` `pending` or `rejected` see a "waiting for approval" or "rejected" screen and can't shop.
- **Customer flows:**
  - Home with category chips, search and featured products.
  - Product list and product detail, with an image lightbox and pinch-zoom.
  - Cart, persisted with AsyncStorage.
  - Checkout: pick or confirm the address → pay with Razorpay, or COD.
  - Order history with status timeline.
  - Service booking: form plus a list of my bookings with status.
  - Profile: edit details, address with map, referral code, dark-mode toggle, logout.
- **Dealer flows:**
  - Same catalog, but shows `dealerPrice` with the customer price struck through, and a "Wholesale" badge.
  - Quantity steppers that respect `minDealerQty`; a bulk-order cart; order history.
- **Razorpay** (works in Expo Go, no native module):
  1. The app calls `POST /api/payments/create-order` with a Firebase ID token in the `Authorization` header.
  2. The API **recalculates the total from Firestore prices based on the user's role** (never trust client prices), then creates a Razorpay order.
  3. The app opens a `react-native-webview` page that loads `checkout.js`. Success or failure comes back via `postMessage`.
  4. The app calls `POST /api/payments/verify`. The API verifies the HMAC signature, then writes the order to Firestore (`payment.status: 'paid'`, `status: 'placed'`), then triggers notifications.
  5. COD uses `POST /api/orders/cod`.
- **Address and map:**
  - `expo-location` for current position, plus Geoapify reverse geocoding and autocomplete.
  - Show an OpenStreetMap/Leaflet map in a WebView with a draggable pin. No Google Maps.
- **Push (FCM):**
  - Use `expo-notifications`. Get the **native device push token** (`getDevicePushTokenAsync`, which is the FCM token), save it to `users.fcmTokens`, and handle notification taps.
  - Push doesn't work in Expo Go. Guard it so the app doesn't crash there.
  - Set up `eas.json` with `development` and `preview` (APK) profiles, and `app.json` with `android.package: "com.kevin.aquapure"` and `googleServicesFile`.
- **Polish (bonus):** subtle animations (Reanimated or LayoutAnimation), image zoom, dark mode, referral code on the profile.

### API (`/api`)

Express app exported for Vercel, with `vercel.json`. Verify Firebase ID tokens with middleware.

- **Endpoints:**
  - `POST /payments/create-order`
  - `POST /payments/verify`
  - `POST /orders/cod`
  - `POST /notify/order-status`: admin only. Called when the admin changes an order status; sends FCM, email and SMS to the customer.
  - `GET /automation/next-product` and `POST /automation/log`: protected by the `x-automation-secret` header.
  - `GET /health`
- **Notifications helper:**
  - FCM via `firebase-admin` messaging.
  - EmailJS REST API (`https://api.emailjs.com/api/v1.0/email/send`, with `accessToken` = private key).
  - TextBee SMS API.
  - Each one fails gracefully: log and continue, so a notification failure never breaks order placement.

### Admin panel (`/admin`)

React + Vite + React Router. Use a clean dashboard look (Tailwind is fine). Admin login uses Firebase Auth and checks `role == 'admin'`.

- **Dashboard:** live counts (orders today, revenue, pending dealers, open service tickets).
- **Orders:** a live table using `onSnapshot`. New orders appear **without refreshing**, highlighted with a toast. This is the key part of the demo recording. Include filters, an order detail drawer, and a status dropdown that updates Firestore and calls `/notify/order-status`.
- **Dealers:** pending, approved and rejected tabs, with Approve and Reject buttons.
- **Service desk:** a live list of tickets; assign a technician, change status, add notes.
- **Products:** a read-only list is enough; editing is optional.
- **Deploy:** add `vercel.json` with the SPA rewrite.

### Seed script (`/scripts/seed.js`)

- Create **55 products**: about 12 purifiers (RO / UV / UF / RO+UV+UF, Copper/Alkaline variants), 8 dispensers, 8 pumps (booster/RO pumps), 12 filters (sediment, carbon, membrane, post-carbon, alkaline cartridges), and 15 spares (SMPS adaptor, solenoid valve, float valve, tap, tubing, flow restrictor, etc.).
- Each product gets a realistic name, description and specs. Prices are in INR, with `dealerPrice` about 20–30% below `customerPrice`.
- **Images must match the product name and look like clean, realistic product photos.** Use a consistent style: a studio product shot on a plain white background.
  - Generate them with a zero-cost image generator that works without a card. Hugging Face's free credit is too small for 55 images, so check what's actually free now (e.g. Cloudflare Workers AI free tier, or Pollinations), then upload to Cloudinary under `califnco/products/`.
  - Make the script resumable, skipping products that already have an `imageUrl`.
  - **Before I run it on all 55, generate 3 samples for me to check.**
- Also create the admin user from `ADMIN_EMAIL` / `ADMIN_PASSWORD` with `role: 'admin'`.
- The script must be idempotent (safe to re-run).

### AI automation (`/automation`)

- **`docker-compose.yml` for n8n:** timezone `Asia/Kolkata`, persistent volume, reads `.env`. Add a commented-out WAHA service for the WhatsApp bonus.
- **`workflow.json`** (importable into n8n):
  1. **Schedule:** daily at 10:00 IST.
  2. **Pick the product:** HTTP `GET {API_URL}/automation/next-product`.
  3. **Caption:** Gemini writes an engaging caption plus 10–15 relevant hashtags. Return JSON.
  4. **Image:** Gemini writes an image prompt; the image comes from Hugging Face (`HF_IMAGE_MODEL`), **falling back to a free alternative on a 402/429 error**.
  5. **Upload** the image to Cloudinary to get a public URL.
  6. **Create the Instagram media container:** `POST graph.instagram.com/{IG_API_VERSION}/{IG_USER_ID}/media` with `image_url` + `caption`.
  7. **Wait for the container**, polling `status_code` until `FINISHED`.
  8. **Publish:** `POST /{IG_USER_ID}/media_publish`.
  9. **Log:** `POST {API_URL}/automation/log`.
- **Fallback, in case Docker or n8n gives trouble:** `/automation/node` with a Node script doing the same steps, plus `.github/workflows/daily-post.yml` running it on cron (`30 4 * * *` = 10:00 IST) with secrets from GitHub Actions secrets.
- **README section** covering how to import the workflow, set credentials, test with "Execute workflow", and switch the schedule on.

## Build order and checkpoints

Work in this order. **At every checkpoint, stop and tell me exactly what to run and what I should see.** Wait for me to confirm before moving on. Commit after each working checkpoint with a clear message.

1. **Plan:** confirm the plan in 10 lines max, set up the root `.gitignore`, and create the `.env.example` files.
2. **Firestore:** `firestore.rules`, plus the seed script on 3 sample products. → *Checkpoint: I review the images.* Then seed all products and the admin.
3. **Mobile basics:** auth, catalog, product detail, cart (customer + dealer pricing) in Expo Go. → *Checkpoint*
4. **API + Razorpay:** API running locally, then the Razorpay checkout (test mode) → order written to Firestore. Use UPI `success@razorpay` for testing. → *Checkpoint*
5. **Admin panel:** live orders, dealers and service desk, then deploy admin and API to Vercel and point `EXPO_PUBLIC_API_URL` at it. → *Checkpoint: place an order on the phone and see it appear live in the admin panel.*
6. **More mobile:** order history, service booking, profile, map/address.
7. **Notifications:** email + SMS on order placed and on status change. Then the EAS development build plus FCM push. → *Checkpoint*
8. **Automation:** the n8n workflow, tested once by hand. Instagram values may still be empty: build everything up to the publish step first.
9. **Polish:** animations, dark mode, lightbox, referral. Fix any bugs.
10. **Release:** `eas build -p android --profile preview` for the final APK.
11. **Docs:** a `README.md` with setup steps, live links, test credentials (customer, dealer, admin), and the test UPI/card details. Also a `DEMO_SCRIPT.md`: a step-by-step screen-recording plan showing the order on the phone, then live in the admin panel, then in the Firestore console, with a status change pushing a notification back to the phone.

## Working rules

- Before installing any Expo package, use `npx expo install` so versions match the SDK.
- When something fails, read the actual error, fix the root cause, and re-run. Don't stack workarounds.
- When I need to do something manually (console clicks, scanning a QR code, filling a key), give me numbered steps.
- Keep `ARCHITECTURE.md` updated: data flow diagram (text), why each tech was chosen, how auth/roles work, how payment verification works, and how the automation works. Write it so I can explain it in an interview.
- If a suggested tool turns out not to be free or not to work, switch to a zero-cost alternative and add a line to `README.md` under "Tool substitutions": what you used and why.

Start with step 1.