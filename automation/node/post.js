#!/usr/bin/env node
/**
 * Daily Instagram post: Node fallback for the n8n workflow (same steps).
 * Runs locally (reads ../.env) or on GitHub Actions (reads repo secrets).
 *
 *   node post.js            full run (skips publishing if IG_* is empty)
 *   node post.js --dry-run  everything except the Instagram publish
 *
 * Steps:
 *   1. GET  {API_URL}/api/automation/next-product         which product today
 *   2. Gemini: caption + 10-15 hashtags + an image prompt (JSON)
 *   3. Image: Hugging Face (HF_IMAGE_MODEL); on 402/429 fall back to Pollinations
 *   4. Upload to Cloudinary (califnco/instagram/) -> public HTTPS URL
 *   5. Instagram: create media container -> wait until FINISHED -> media_publish
 *   6. POST {API_URL}/api/automation/log                   record result
 *
 * No dependencies: Node 22+ has fetch, FormData, Blob and process.loadEnvFile.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const envFile = path.join(__dirname, '..', '.env');
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

const DRY_RUN = process.argv.includes('--dry-run');
const env = (k, fallback = '') => (process.env[k] || fallback).trim();
const API = env('API_URL').replace(/\/+$/, '');
const RUNNER = process.env.GITHUB_ACTIONS ? 'github-actions' : 'node-local';

const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function http(url, options = {}, label = url) {
  const res = await fetch(url, options);
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  if (!res.ok) {
    const err = new Error(`${label} -> HTTP ${res.status}: ${text.slice(0, 300)}`);
    err.status = res.status;
    throw err;
  }
  return json ?? text;
}

// ---------- 1. product ----------
async function getNextProduct() {
  return http(`${API}/api/automation/next-product`, { headers: { 'x-automation-secret': env('AUTOMATION_SECRET') } }, 'next-product');
}

// ---------- 2. Gemini ----------
async function writeCaption(product) {
  const prompt = `You are the social media manager for AquaPure, an Indian water purifier and spares brand.
Write an Instagram post for this product.

Product: ${product.name}
Category: ${product.category}
Brand: ${product.brand}
Price: Rs. ${product.customerPrice}
Description: ${product.description}
Specs: ${JSON.stringify(product.specs)}

Rules:
- caption: 2-4 short engaging lines for Indian families, 1-3 emojis, mention one concrete benefit
  from the specs, end with a call to action ("Order on the AquaPure app" or "DM us").
  Do NOT include hashtags in the caption. Max 600 characters.
- hashtags: 10 to 15 relevant hashtags, each starting with #, no spaces, mix of broad
  (#WaterPurifier) and specific (#ROWaterPurifier, #KochiHomes) tags.
- imagePrompt: one sentence describing a clean, realistic, square product photo of this exact
  product for Instagram (lifestyle or studio), no text or logos in the image.`;

  const res = await http(
    `https://generativelanguage.googleapis.com/v1beta/models/${env('GEMINI_MODEL', 'gemini-2.5-flash')}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env('GEMINI_API_KEY') },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.9,
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            properties: {
              caption: { type: 'STRING' },
              hashtags: { type: 'ARRAY', items: { type: 'STRING' } },
              imagePrompt: { type: 'STRING' },
            },
            required: ['caption', 'hashtags', 'imagePrompt'],
          },
        },
      }),
    },
    'gemini'
  );
  const out = JSON.parse(res.candidates[0].content.parts[0].text);
  const hashtags = [...new Set(out.hashtags.map((h) => `#${String(h).replace(/^#+/, '').replace(/\s+/g, '')}`))].slice(0, 15);
  return { caption: out.caption.trim(), hashtags, imagePrompt: out.imagePrompt.trim() };
}

// ---------- 3. image ----------
/** Hugging Face Inference Providers: find a live provider for the model and call it. */
async function imageFromHuggingFace(prompt) {
  const model = env('HF_IMAGE_MODEL', 'black-forest-labs/FLUX.1-schnell');
  const headers = { Authorization: `Bearer ${env('HF_TOKEN')}`, 'Content-Type': 'application/json' };
  const meta = await http(`https://huggingface.co/api/models/${model}?expand[]=inferenceProviderMapping`, { headers }, 'hf-mapping');
  const mapping = meta.inferenceProviderMapping || {};

  if (mapping['fal-ai']?.status === 'live') {
    const res = await http(
      `https://router.huggingface.co/fal-ai/${mapping['fal-ai'].providerId}`,
      { method: 'POST', headers, body: JSON.stringify({ prompt, image_size: 'square_hd', num_inference_steps: 4, sync_mode: true }) },
      'huggingface'
    );
    const url = res.images?.[0]?.url;
    if (!url) throw new Error('huggingface: no image in response');
    // sync_mode returns a data: URI; otherwise a temporary URL. Cloudinary accepts both.
    return { file: url, source: 'huggingface/fal-ai' };
  }
  if (mapping['hf-inference']?.status === 'live') {
    const res = await fetch(`https://router.huggingface.co/hf-inference/models/${model}`, {
      method: 'POST',
      headers: { ...headers, Accept: 'image/png' },
      body: JSON.stringify({ inputs: prompt }),
    });
    if (!res.ok) {
      const err = new Error(`huggingface -> HTTP ${res.status}`);
      err.status = res.status;
      throw err;
    }
    const buf = Buffer.from(await res.arrayBuffer());
    return { file: `data:image/png;base64,${buf.toString('base64')}`, source: 'huggingface/hf-inference' };
  }
  throw new Error(`huggingface: no live provider for ${model}`);
}

/** Free fallback (FLUX.1-schnell on Pollinations, free API key). */
async function imageFromPollinations(prompt) {
  const url = `https://gen.pollinations.ai/image/${encodeURIComponent(prompt)}?model=flux&width=1080&height=1080&nologo=true&seed=${Date.now() % 100000}`;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${env('POLLINATIONS_API_KEY')}` } });
    const type = res.headers.get('content-type') || '';
    if (res.ok && type.startsWith('image/')) {
      const buf = Buffer.from(await res.arrayBuffer());
      return { file: `data:${type};base64,${buf.toString('base64')}`, source: 'pollinations' };
    }
    log(`pollinations attempt ${attempt}: HTTP ${res.status}`);
    await sleep(4000 * attempt);
  }
  throw new Error('pollinations: failed after 3 attempts');
}

async function generateImage(prompt) {
  try {
    return await imageFromHuggingFace(prompt);
  } catch (err) {
    // Required fallback: out of credits (402) or rate limited (429).
    // Other HF errors (provider down, model retired) also fall back, so the daily post still goes out.
    log(`Hugging Face failed (${err.status || 'error'}): ${String(err.message).slice(0, 120)} -> using Pollinations`);
    return imageFromPollinations(prompt);
  }
}

// ---------- 4. Cloudinary ----------
async function uploadToCloudinary(file, publicId) {
  const timestamp = Math.floor(Date.now() / 1000);
  const params = { folder: 'califnco/instagram', public_id: publicId, timestamp };
  // Signed upload: sha1 of sorted "key=value&..." + API secret.
  const toSign = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&');
  const signature = crypto.createHash('sha1').update(toSign + env('CLOUDINARY_API_SECRET')).digest('hex');

  const form = new FormData();
  form.append('file', file);
  for (const [k, v] of Object.entries(params)) form.append(k, String(v));
  form.append('api_key', env('CLOUDINARY_API_KEY'));
  form.append('signature', signature);

  const res = await http(`https://api.cloudinary.com/v1_1/${env('CLOUDINARY_CLOUD_NAME')}/image/upload`, { method: 'POST', body: form }, 'cloudinary');
  // Instagram wants a JPEG; f_jpg delivers one whatever the source format was.
  return res.secure_url.replace('/image/upload/', '/image/upload/f_jpg,q_90/');
}

// ---------- 5. Instagram ----------
async function publishToInstagram(imageUrl, caption) {
  // Instagram API with Facebook Login: IG_USER_ID is the Page's instagram_business_account id,
  // IG_ACCESS_TOKEN a long-lived Page access token.
  const base = `https://graph.facebook.com/${env('IG_API_VERSION', 'v27.0')}`;
  const token = env('IG_ACCESS_TOKEN');
  const igUser = env('IG_USER_ID');

  const container = await http(
    `${base}/${igUser}/media`,
    { method: 'POST', body: new URLSearchParams({ image_url: imageUrl, caption, access_token: token }) },
    'ig-create-container'
  );
  log(`container ${container.id} created, waiting for FINISHED`);

  // Instagram downloads and processes the image asynchronously.
  for (let i = 1; i <= 12; i++) {
    await sleep(5000);
    const s = await http(`${base}/${container.id}?fields=status_code,status&access_token=${encodeURIComponent(token)}`, {}, 'ig-status');
    log(`  status check ${i}: ${s.status_code}`);
    if (s.status_code === 'FINISHED') break;
    if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED') throw new Error(`Instagram container ${s.status_code}: ${s.status || ''}`);
    if (i === 12) throw new Error('Instagram container not ready after 60s');
  }

  const published = await http(
    `${base}/${igUser}/media_publish`,
    { method: 'POST', body: new URLSearchParams({ creation_id: container.id, access_token: token }) },
    'ig-publish'
  );
  const info = await http(`${base}/${published.id}?fields=permalink&access_token=${encodeURIComponent(token)}`, {}, 'ig-permalink').catch(() => ({}));
  return { igMediaId: published.id, permalink: info.permalink || null };
}

// ---------- 6. log ----------
async function logResult(payload) {
  try {
    await http(
      `${API}/api/automation/log`,
      { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-automation-secret': env('AUTOMATION_SECRET') }, body: JSON.stringify({ runner: RUNNER, ...payload }) },
      'log'
    );
  } catch (e) {
    log(`could not write log: ${e.message}`);
  }
}

// ---------- main ----------
(async () => {
  const missing = ['API_URL', 'AUTOMATION_SECRET', 'GEMINI_API_KEY', 'CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'].filter((k) => !env(k));
  if (missing.length) {
    console.error(`Missing configuration: ${missing.join(', ')}`);
    process.exit(1);
  }

  let product;
  let index;
  const result = {};
  try {
    ({ product, index } = await getNextProduct());
    log(`1. product #${index}: ${product.name}`);

    const { caption, hashtags, imagePrompt } = await writeCaption(product);
    Object.assign(result, { caption, hashtags });
    log(`2. caption (${caption.length} chars) + ${hashtags.length} hashtags`);

    const image = await generateImage(imagePrompt);
    log(`3. image from ${image.source}`);

    const day = new Date().toISOString().slice(0, 10);
    const imageUrl = await uploadToCloudinary(image.file, `${product.id}-${day}`);
    Object.assign(result, { imageUrl, imageSource: image.source });
    log(`4. uploaded: ${imageUrl}`);

    const fullCaption = `${caption}\n\n${hashtags.join(' ')}`;
    const canPublish = env('IG_USER_ID') && env('IG_ACCESS_TOKEN') && !DRY_RUN;
    if (!canPublish) {
      log(`5. Instagram skipped (${DRY_RUN ? '--dry-run' : 'IG_USER_ID / IG_ACCESS_TOKEN not set'})`);
      log(`---- caption preview ----\n${fullCaption}\n-------------------------`);
      await logResult({ status: 'dry_run', productId: product.id, productName: product.name, index, ...result });
      log('6. logged as dry_run');
      return;
    }

    const ig = await publishToInstagram(imageUrl, fullCaption);
    log(`5. published: ${ig.permalink || ig.igMediaId}`);
    await logResult({ status: 'posted', productId: product.id, productName: product.name, index, ...result, ...ig });
    log('6. logged as posted (rotation advanced)');
  } catch (err) {
    log(`FAILED: ${err.message}`);
    if (product) await logResult({ status: 'failed', productId: product.id, productName: product.name, index, ...result, error: err.message });
    process.exit(1);
  }
})();
