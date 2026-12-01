Read ASSIGNMENT.md. I'm Kevin, a MERN developer (React, Node/Express, MongoDB, Gemini API, Cloudinary), new to mobile. Deadline: 2 Dec 2026, 11:59 PM IST. Build it as a monorepo with this stack:

- /mobile: React Native + Expo (JavaScript), Android. Customer role: catalog, cart, Razorpay test checkout via WebView, order history, service booking, profile with OpenStreetMap/Leaflet + Geoapify address, push via expo-notifications (FCM). Dealer role: same products at wholesale price, bulk orders, order history; dealer login works only after admin approval.
- /admin: React (Vite) + Firebase web SDK, deployed on Vercel. Live orders via onSnapshot, approve/reject dealers, service desk, order status updates.
- /api: Node/Express as Vercel serverless functions. Razorpay order creation + signature verification, FCM push via firebase-admin, EmailJS/TextBee notifications.
- /automation: n8n workflow JSON (Docker) that runs daily: pick next product from Firestore → Gemini caption + hashtags → Hugging Face image → Cloudinary upload → Instagram Graph API post. Include a Node + GitHub Actions cron fallback.
- /scripts: Firestore seed with 50+ products (purifiers, dispensers, pumps, filters, spares), customerPrice + dealerPrice, clean realistic images on Cloudinary.
- Firebase free Spark plan only (no Cloud Functions, no Storage). Roles stored in users/{uid}.role. Write Firestore security rules.

Start with the Firestore schema and the plan, then build /mobile first. After each part, tell me exactly which keys I need and where to put them. Keep secrets in .env files, never hardcoded. Prioritize working flows over extra features.