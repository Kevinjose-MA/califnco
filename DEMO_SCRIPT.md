# Demo recording script

The demo follows one order from start to finish:
1. Placed on the phone.
2. Shows up live in the admin panel.
3. Visible in the Firestore console.
4. A status change pushes a notification back to the phone.

Target length is **4–6 minutes**.

## Before you record

1. Install the release APK (link in [README.md](README.md#live-links)) on your phone.
2. Log in on the phone with **your own customer account**, so the email and SMS arrive somewhere you can show. Make sure it has a phone number and an address.
   - Or use `customer@aquapure.com` / `Customer@123`. That account still gets push notifications, but no email or SMS.
3. Allow notifications when the app asks.
4. On the laptop, open these three browser tabs:
   - **Tab A:** admin panel at https://califnco-rho.vercel.app, logged in as admin, on the **Orders** page.
   - **Tab B:** Firebase console → **Firestore Database → Data** → the `orders` collection.
   - **Tab C (optional):** your email inbox.
5. Turn the laptop volume on. The admin panel beeps when a new order arrives.
6. **Recording setup:** screen-record the laptop (OBS or Xbox Game Bar with `Win + Alt + R`). Mirror the phone with **scrcpy** (free, over USB), or point a second camera at the phone. Keep both visible side by side if you can.
7. Do one practice order first, and turn on Do Not Disturb for everything except the AquaPure app.

## Scenes

### 1. Intro (15 s)
Show the README's live links. Say:

> "AquaPure: an Expo Android app for customers and dealers, a React admin panel, an Express API on Vercel, and Firestore, all on free tiers."

### 2. App tour (45 s): phone
1. Open the app on the **Home** tab: banner, categories and the **Book a service** shortcut.
2. Go to **Shop**. Filter by a category, search, and open a product. Show the images (pinch to zoom), the specs and the price.
3. Optional: switch dark mode in **Profile**.

### 3. Place an order (60 s): phone
1. On a product, tap **Add to cart**. Add a second product too.
2. Open **Cart**, change a quantity and tap **Checkout**.
3. Show the address: the saved address, or **Pick on map**. Briefly show the OpenStreetMap pin.
4. Choose **Pay online**. The Razorpay test checkout opens.
5. Pay by **Card**: `4100 2800 0000 1007`, any future expiry, any CVV, OTP `1234`. Keep the cart **under ₹50,000**; use COD for big bulk orders.
6. The **Order placed** screen shows the order number (e.g. `AQ-0012`). Say it out loud.

### 4. It's already in the admin panel (30 s): laptop, Tab A
1. Switch to the admin **Orders** page **without refreshing**. Point out the **Live** indicator.
2. The new order is at the top, highlighted, with a toast ("New order AQ-0012") and a beep.
3. Click the row to show the detail drawer: customer, items, total, **Paid** status, the Razorpay payment ID, and the address with **Open in map**.

### 5. It's stored in Firestore (30 s): laptop, Tab B
1. In the Firestore console, open the `orders` collection and the newest document.
2. Show these fields:
   - `orderNumber`, `userId`, `items[]`, `total`;
   - `payment.status: "paid"` and `payment.razorpayPaymentId`;
   - `status: "placed"` and `statusHistory`.
3. Optional: open `products/<id>` to show that `stock` went down, and `paymentIntents/<rzp order id>`, which is where the server checked the payment.

### 6. Status change sends a notification to the phone (60 s): laptop, then phone
1. Back in the admin drawer, change the status to **Confirmed** and click **Save**.
2. Show the admin toast **"Customer notification: push: sent · email: sent · sms: sent"**.
3. **Phone:** the push notification arrives ("Order confirmed: AQ-0012"). Tap it to open the order screen, where the timeline now shows **Confirmed**.
4. Do it once more: set the status to **Shipped**, and the phone updates live with a new notification.
5. Optional, Tab C: show the email that arrived.

### 7. Dealer flow (60 s)
1. **Phone:**
   1. Log out.
   2. Register a new account with **Register as Dealer** (business name and GSTIN).
   3. The app shows the **"Waiting for approval"** screen.
2. **Admin:**
   1. Open **Dealers → Pending** and click **Approve**.
   2. **On the phone**, the app unlocks instantly, with no re-login needed.
3. **Phone:** show the dealer view:
   - **wholesale prices**, with the customer price struck through;
   - a minimum bulk quantity, e.g. a stepper starting at 5.
   - Optionally, place a COD bulk order. It appears in the admin panel tagged **Dealer · Bulk**.

You can use `dealer@aquapure.com` / `Dealer@123` instead to skip registration.

### 8. Service desk (30 s)
1. **Phone:**
   1. Tap **Book a service**.
   2. Pick a type and a preferred date, then submit.
2. **Admin:**
   1. Open **Service desk**. The ticket appears live.
   2. Assign a technician and change the status. The phone shows the new status.

### 9. Automation (30 s)
1. Show n8n with the workflow canvas: Schedule (daily 10:00 IST) → next product → Gemini caption → FLUX image → Cloudinary → Instagram → log.
2. Click **Execute workflow** and show the generated caption and image (dry run).
3. Mention the GitHub Actions cron fallback in `.github/workflows/daily-post.yml`.

### 10. Wrap-up (15 s)
Show the README sections **Test credentials**, **Tool substitutions** and ARCHITECTURE.md. Say:

> "All secrets live in .env files, prices and payments are checked on the server, and Firestore rules enforce the roles."

## If something goes wrong while recording
- **No push notification:** check that notifications are allowed for AquaPure in Android settings, then log out and back in, which re-registers the token. The admin toast tells you whether the push was `sent`.
- **No new order in the admin panel:** check that you're logged in as an admin and on the **Orders** page.
- **Razorpay page is blank:** check the phone's internet connection. Checkout loads `checkout.razorpay.com` inside the app.
- **The first API call takes a few seconds:** this is a Vercel cold start. Make one practice order before recording.
