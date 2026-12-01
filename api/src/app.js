// Express app shared by local dev (server.js) and Vercel (api/index.js).
// All routes live under /api so the same URLs work in both places.
require('dotenv').config({ quiet: true });
const cors = require('cors');
const express = require('express');

const { firebaseStatus } = require('./lib/firebaseAdmin');
const automationRouter = require('./routes/automation');
const notifyRouter = require('./routes/notify');
const ordersRouter = require('./routes/orders');
const paymentsRouter = require('./routes/payments');

const app = express();
app.disable('x-powered-by');

// CORS only matters for browsers (the admin panel). The mobile app sends no
// Origin header, so it's always allowed.
const allowed = (process.env.CORS_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean);
app.use(
  cors({
    origin: (origin, cb) => cb(null, !origin || allowed.includes(origin)),
  })
);
app.use(express.json({ limit: '100kb' }));

const api = express.Router();
// Health check: reports which required settings are missing (names only, never values)
// and whether Firebase Admin could start. Handy right after a Vercel deploy.
const REQUIRED_ENV = ['FIREBASE_PROJECT_ID', 'FIREBASE_CLIENT_EMAIL', 'FIREBASE_PRIVATE_KEY', 'RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET'];
api.get('/health', (_req, res) => {
  const missingEnv = REQUIRED_ENV.filter((k) => !process.env[k]);
  const firebase = firebaseStatus();
  const ok = missingEnv.length === 0 && firebase === 'ok';
  res.status(ok ? 200 : 500).json({ ok, service: 'aquapure-api', firebase, missingEnv, time: new Date().toISOString() });
});
api.use('/payments', paymentsRouter);
api.use('/orders', ordersRouter);
api.use('/notify', notifyRouter);
api.use('/automation', automationRouter);
app.use('/api', api);

app.use((_req, res) => res.status(404).json({ error: 'Not found' }));

// Express 5 forwards errors from async handlers here automatically.
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error('[api]', err?.error?.description || err.message);
  // Razorpay SDK errors look like { statusCode, error: { description } }
  const message = status >= 500 ? 'Something went wrong on our side. Please try again.' : err.message;
  res.status(status).json({ error: message });
});

module.exports = app;
