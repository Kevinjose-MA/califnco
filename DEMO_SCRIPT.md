# Demo recording script (one video, ~12 min)

One continuous recording of the laptop screen, with the phone mirrored on it. It covers:

- the mobile app, admin panel and Firestore syncing live (customer, dealer, admin);
- the AI Instagram automation publishing a post live.

Lines in quotes are suggestions for what to **say**. Say them in your own words.

## Setup

### Mirror the phone on the laptop (scrcpy, free)
1. **Phone:**
   1. Go to Settings → About phone and tap **Build number** 7 times. Developer options are now on.
   2. In **Settings → Developer options**, turn on **USB debugging**.
2. **Laptop:**
   1. Download `scrcpy-win64-vX.Y.zip` from https://github.com/Genymobile/scrcpy/releases and unzip it, e.g. to `C:\scrcpy`.
   2. Connect the phone by USB cable. On the phone, accept **"Allow USB debugging?"** and tick **"Always allow"**.
   3. In PowerShell, run:
      ```
      cd C:\scrcpy
      .\scrcpy.exe --show-touches --stay-awake --window-title "AquaPure (phone)"
      ```
   The phone appears in a window. Taps show as dots, and you can also control the phone with the mouse.
3. **Layout:** phone window on the right third of the screen, browser on the left two-thirds.

**If scrcpy fails:** use a webcam or a second phone on a stand to film the phone next to the laptop screen.

### Screen recorder
- **Snipping Tool:** press `Win + Shift + R`, select the **full screen**, turn the **microphone on**, then **Start**.
- **OBS Studio** also works: Display Capture plus your mic.
- **Don't use Game Bar** (`Win + Alt + R`). It records only one window.

### Open before recording
| Where | What |
|---|---|
| Phone | AquaPure, logged in as **your own customer account** (so the email and SMS arrive), on the Home tab |
| Tab 1 | Admin panel https://califnco-rho.vercel.app/orders, logged in |
| Tab 2 | Firebase console → Firestore → `orders` |
| Tab 3 | Gmail inbox |
| Tab 4 | n8n at http://localhost:5678, with the "AquaPure daily Instagram post" workflow open (`.\start-n8n.ps1` running) |
| Tab 5 | GitHub → Actions → **Daily Instagram post** |
| Tab 6 | https://www.instagram.com/aquapure.store.in/ |
| Tab 7 | GitHub repo README |

### Checklist
- **Close anything with secrets:**
  - VS Code;
  - `.env` files;
  - Vercel environment variables;
  - the Razorpay, Meta, EmailJS and TextBee dashboards.
- **Have a second email address ready** for registering a dealer live, or use `dealer@aquapure.com` / `Dealer@123`.
- **Warm the API up:** open the app and place one practice order a minute before recording.
- **Silence notifications:** turn on Do Not Disturb on the phone (allow AquaPure) and on Windows.
- **Browser zoom:** 110–125%.
- **Payments:** use the card `4100 2800 0000 1007`, any future expiry, any CVV, OTP `1234`. Keep orders **under ₹40,000**.

---

## The recording

### 1. Intro (30 s), on the README
> "This is AquaPure, my Round 1 submission. It has an Expo React Native app for customers and dealers, a React admin panel on Vercel, and an Express API running as Vercel serverless functions. Firebase Auth and Firestore are on the free Spark plan, with FCM push. There's also an AI automation that posts a product to Instagram every day. Everything runs on free tiers."

### 2. Customer app tour (1 min), phone
1. **Home:** show the banner, categories and **Book a service**.
2. **Shop:** filter by category, search, and open a product. Pinch-zoom the image, and show the specs and price.
3. **Profile:**
   - the theme toggle: switch to Dark and back;
   - the referral code and **Share**;
   - the address with the map pin.

> "There are 55 products across purifiers, dispensers, pumps, filters and spares. I generated the images with the FLUX model and host them on Cloudinary. Addresses use OpenStreetMap with Leaflet, and Geoapify for search and reverse geocoding. There's no Google Maps, because that needs a credit card."

### 3. Order → admin → Firestore, live (2 min). The required part; don't cut it.
1. **Phone:**
   1. Add a purifier and a filter to the cart and open **Cart**.
   2. Tap **Checkout** and confirm the address.
   3. Choose **Pay online**. Razorpay opens: pay by **Card** with OTP `1234`.
   4. The **Order placed** screen shows the number, e.g. AQ-1010. Read it out.
2. **Admin (tab 1), with no refresh:** the order is at the top, with a toast, a beep and a highlight. Click it to open the drawer: customer, items, total, **Paid**, the Razorpay payment ID, and the address with "Open in map".
3. **Firestore (tab 2):** open the newest `orders` document and point at:
   - `orderNumber`, `items`, `total`;
   - `payment.status: "paid"` and `razorpayPaymentId`;
   - `status: "placed"` and `statusHistory`.

   Optionally, open `products/<id>` to show the stock went down.

> "The app never sends prices. It sends product IDs and quantities, and the API works out the price from the user's role. After payment, the API checks Razorpay's HMAC signature and confirms the payment with Razorpay. Then it creates the order, the AQ order number and the stock decrease in one Firestore transaction. The admin panel uses an onSnapshot listener, which is why the order appeared without a refresh. Security rules don't let the app write orders directly; only the API can."

### 4. Status update → notifications (1 min)
1. **Admin drawer:** set the status to **Confirmed** and click **Save**. The toast reads: `push: sent · email: sent · sms: sent`.
2. **Phone:** the push notification arrives. Tap it to open the order, where the timeline shows **Confirmed**.
3. **Gmail (tab 3):** open the order email.

> "Changing the status in the admin panel writes to Firestore, and the API then notifies the customer three ways in parallel: FCM push through firebase-admin, email through EmailJS, and SMS through TextBee. A failed notification never blocks the order itself."

### 5. Customer cancels → automatic refund (1 min)
1. **Phone:** on that order, tap **Cancel order** and confirm.
2. **The app updates live:**
   - **Cancelled**;
   - the **Cancellation & refund** card, with the refund amount, Refund ID and **Refunded** badge.
3. **Admin:** the drawer shows "Cancelled by the customer (in the app)" and the refund ID.
4. **Gmail:** the cancellation email shows the refund amount and Refund ID.
5. **Firestore:** `payment.status: "refunded"` and `refundId`.

> "Customers can cancel until the order ships. The check runs inside a transaction, so it can't clash with the admin shipping the order. Cancelling puts the stock back exactly once and refunds the payment automatically through Razorpay. The customer gets the refund details by push, email and SMS. COD orders just say no payment was taken."

### 6. Dealer flow (1.5 min)
1. **Phone:**
   1. **Log out**, then **Register**.
   2. Turn on **Register as Dealer** and fill in the business name and GSTIN.
   3. The app shows the **"Waiting for approval"** screen.
2. **Admin → Dealers → Pending:** click **Approve**. **The phone unlocks instantly**, with no re-login.
3. **Phone:**
   1. Open the **same product** as before. It shows the **wholesale price**, with the customer price struck through, and the stepper starts at the dealer minimum quantity.
   2. Place a **bulk COD order**.
4. **Admin Orders:** the order appears tagged **Dealer · business name** and **bulk**.

> "Roles are stored in users/{uid}.role. Security rules stop users from changing their own role or approval status, and only an admin can approve a dealer. The app listens to the profile live, so approval unlocks it immediately. Dealer prices are 20 to 30 percent lower, with a minimum quantity, and they're checked on the server too."

### 7. Service desk (45 s)
1. **Phone:** tap **Book a service**, choose a type, a preferred date and a note, then submit.
2. **Admin → Service desk:** the ticket appears live. Assign a technician and set it to **In progress**.
3. **Phone:** the service request shows the new status.

### 8. Admin overview (30 s)
Show the **Dashboard**, with live numbers, and **Products**, with both prices and stock. On **Orders**, show the filters: status, payment, and customer or dealer.

### 9. AI Instagram automation (2.5 min)
1. **n8n (tab 4):** walk through the canvas from left to right.
   1. **The trigger:** open the **"Every day 10:00 IST"** node and show the cron `0 10 * * *`.
   2. **Get next product:** a round-robin across categories.
   3. **Gemini:** writes the caption and hashtags.
   4. **Image:** **Hugging Face FLUX**, falling back to **Pollinations** if Hugging Face returns 402 or 429.
   5. **Cloudinary:** a signed upload.
   6. **Instagram Graph API:** create a container, wait until FINISHED, then publish.
   7. **Log:** written to Firestore.

   > "This runs every day at 10 AM with no manual input. Gemini writes the caption and hashtags from the product's details. The image is AI-generated from the product name: Hugging Face first, and if its free credit is used up, Pollinations. Cloudinary hosts the image publicly, because Instagram has to download it."
2. **GitHub Actions (tab 5):** show the workflow, with its `cron: 30 4 * * *` (10:00 IST) and the green runs.
   > "The same pipeline also runs on GitHub Actions on a daily cron, so it posts even when my laptop is off."
3. **Back in n8n:** click **Execute workflow**. Nodes turn green one by one, which takes about a minute. Click **Parse caption** to show the caption and hashtags, then the image node or the Cloudinary URL to show the image.
4. **Instagram (tab 6):** refresh. **The new post is live**, with the AI image and caption.
5. **Firestore:** show `automationPosts`, where the newest entry has `status: "posted"` and its permalink.

### 10. Wrap-up (30 s), on the README
Show **Test credentials**, **Tool substitutions** and ARCHITECTURE.md.

> "Secrets live only in .env files and in Vercel and GitHub secrets. Prices, payments and stock are handled on the server, and Firestore rules enforce the roles. I substituted Pollinations for bulk image generation and ran n8n without Docker; the README explains why. Thanks for watching."

---

## After recording
1. Upload to Google Drive (or YouTube as **Unlisted**) and set sharing to **Anyone with the link can view**.
2. The form asks for **two links**: question 6 (app) and question 8 (automation). Paste the same video link into both, and add the start time of the automation part, e.g. "Automation section starts at 9:40". On YouTube you can link straight to that time with `&t=580`.

## If something goes wrong while recording
- **No push notification:** check that AquaPure notifications are allowed in Android settings. Log out and back in to re-register the phone. The admin toast shows whether the push was `sent`.
- **Payment "limit exceeded":** keep the cart under ₹40,000.
- **UPI only opens UPI apps:** use the card instead. NPCI retired "enter UPI ID" payments in Feb 2026.
- **The first API call takes a few seconds:** that's a Vercel cold start. Place one order before recording.
- **The n8n run fails at Instagram:** make sure n8n was restarted after the token was updated.
