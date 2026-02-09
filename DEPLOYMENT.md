# CountryWizz Deployment Guide

This guide covers running CountryWizz locally for development and deploying to Cloudflare for production.

## Architecture Overview

- **Frontend**: Static HTML/CSS/JS (ES Modules) served via Cloudflare Pages
- **Backend**: Cloudflare Worker with Durable Objects for multiplayer game state
- **API**: Worker handles `/api/*` routes, frontend polls for state updates

---

## Local Development

### Prerequisites

- **Node.js** (v18 or later)
- **npm** (comes with Node.js)
- **Python 3** (for serving static files)

### 1. Install Worker Dependencies

```bash
cd worker
npm install
```

### 2. Run the Worker Locally

The Worker runs on `localhost:8787` by default:

```bash
cd worker
npx wrangler dev --config wrangler.jsonc
```

The Worker will start with:
- API endpoints on `http://localhost:8787/api/*`
- Durable Objects enabled for room state
- CORS configured to allow `localhost:8080`

**Expected output:**
```
⎔ Starting local server...
[wrangler:inf] Ready on http://localhost:8787
```

### 3. Serve the Frontend

In a separate terminal, serve the static files on `localhost:8080`:

```bash
# From the project root
python3 -m http.server 8080
```

**Expected output:**
```
Serving HTTP on :: port 8080 (http://[::]:8080/) ...
```

### 4. Open the App

Open your browser to:
```
http://localhost:8080
```

The frontend will automatically connect to the Worker API at `http://localhost:8787/api`.

### 5. Test Multiplayer

**Option A: Two browser windows**
1. Open `http://localhost:8080` in window 1
2. Click "Multiplayer" → "Create Room" → enter name → create
3. Note the room code (e.g., `ABC123`)
4. Open `http://localhost:8080` in window 2 (or incognito)
5. Click "Multiplayer" → "Join Room" → enter name and room code
6. In window 1, click "Start Game"
7. Answer questions in both windows

**Option B: Browser + curl**
1. Open `http://localhost:8080` in browser, create room, note code
2. Use curl to join and answer as the second player:

```bash
# Join room (replace ABC123 with your room code)
curl -X POST http://localhost:8787/api/rooms/ABC123/join \
  -H 'Content-Type: application/json' \
  -d '{"name":"TestPlayer"}'

# Save the playerToken from response, then answer:
curl -X POST http://localhost:8787/api/rooms/ABC123/answer \
  -H 'Authorization: Bearer YOUR_PLAYER_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{"questionId":0,"selectedOption":"YourAnswer"}'
```

---

## Production Deployment to Cloudflare

### Prerequisites

- **Cloudflare account** (free tier works)
- **Wrangler CLI** installed globally: `npm install -g wrangler@latest`
- **Logged in to Wrangler**: `wrangler login`

### Deploy the Worker

#### 1. Update Worker Configuration (Optional)

Edit [worker/wrangler.jsonc](worker/wrangler.jsonc) if you want to change the Worker name or settings:

```jsonc
{
  "name": "countrywizz-api",  // Change this to your desired Worker name
  "main": "src/index.ts",
  "compatibility_date": "2025-12-01",
  // ... rest of config
}
```

#### 2. Deploy the Worker

```bash
cd worker
npx wrangler deploy --config wrangler.jsonc
```

**Expected output:**
```
Total Upload: XX.XX KiB / gzip: XX.XX KiB
Uploaded countrywizz-api (X.XX sec)
Published countrywizz-api (X.XX sec)
  https://countrywizz-api.YOUR-SUBDOMAIN.workers.dev
```

**Note the Worker URL** — you'll need it for the frontend configuration.

#### 3. Verify the Worker

Test the deployed Worker:

```bash
curl https://countrywizz-api.YOUR-SUBDOMAIN.workers.dev/api/rooms \
  -X POST \
  -H 'Content-Type: application/json' \
  -d '{"name":"Test","questionCount":10,"questions":[]}'
```

You should get a JSON response with a room code.

### Deploy the Frontend to Cloudflare Pages

#### 1. Connect Your Git Repository

1. Go to [Cloudflare Dashboard](https://dash.cloudflare.com/)
2. Navigate to **Workers & Pages** → **Create application** → **Pages**
3. Click **Connect to Git**
4. Select your repository (e.g., `CountryWizz`)
5. Configure build settings:
   - **Project name**: `countrywizz` (or your choice)
   - **Production branch**: `main`
   - **Build command**: (leave empty — static site, no build needed)
   - **Build output directory**: `/`
   - **Root directory**: `/` (or leave empty)

#### 2. Configure Environment Variable (Optional)

If your Worker is on a different domain or you want to override the API base:

1. In Pages settings, go to **Settings** → **Environment variables**
2. Add a variable (optional, for advanced use):
   - **Name**: `COUNTRYWIZZ_API_BASE`
   - **Value**: `https://countrywizz-api.YOUR-SUBDOMAIN.workers.dev/api`

**However**, for most cases, you'll configure this in the HTML directly (see step 3).

#### 3. Update Frontend API Base URL

The frontend defaults to `/api` (same-origin), which works if the Worker and Pages are on the same domain.

**Option A: Same Domain (Recommended)**

If you want the Worker to handle `/api/*` on the same domain as Pages:

1. In Cloudflare Pages settings, go to **Functions**
2. Enable **Functions** (this allows you to proxy `/api/*` to your Worker)
3. Or, set up a **Route** in your Worker settings to handle `yoursite.pages.dev/api/*`

This is more complex — see Option B for simpler cross-origin setup.

**Option B: Cross-Origin (Simpler for Testing)**

Modify [index.html](index.html) to set the API base before loading scripts:

Add this `<script>` tag in the `<head>` section, **before** any other scripts:

```html
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>CountryWizz - Quiz Game</title>
    <link rel="stylesheet" href="css/style.css">
    <!-- Set API base for production -->
    <script>
        window.COUNTRYWIZZ_API_BASE = 'https://countrywizz-api.YOUR-SUBDOMAIN.workers.dev/api';
    </script>
    <!-- Load libraries -->
    <script src="js/lib/d3.min.js"></script>
    <!-- ... rest of scripts ... -->
```

Replace `YOUR-SUBDOMAIN` with your actual Worker subdomain.

#### 4. Deploy to Pages

Push your changes to Git (if you modified `index.html`):

```bash
git add .
git commit -m "Configure API endpoint for production"
git push origin main
```

Cloudflare Pages will automatically deploy on push.

**Or**, if you didn't modify anything, just trigger a manual deploy from the Pages dashboard.

#### 5. Verify the Deployment

1. Go to your Pages URL (e.g., `https://countrywizz.pages.dev`)
2. Test single-player mode (should work immediately)
3. Test multiplayer mode:
   - Open two browser windows
   - Create and join a room
   - Play through a game

---

## Alternative: Deploy Frontend via Wrangler Pages

If you prefer to deploy Pages via CLI:

```bash
# From project root
npx wrangler pages deploy . --project-name=countrywizz
```

This uploads the current directory to Cloudflare Pages.

---

## Updating After Deployment

### Update the Worker

```bash
cd worker
npx wrangler deploy --config wrangler.jsonc
```

Changes take effect immediately (no downtime).

### Update the Frontend (Pages)

**If using Git integration:**
```bash
git add .
git commit -m "Update frontend"
git push origin main
```

**If using CLI:**
```bash
npx wrangler pages deploy . --project-name=countrywizz
```

---

## Troubleshooting

### Worker Issues

**Issue**: `Missing entry-point to Worker script`

**Fix**: Ensure you're running `wrangler dev` with `--config wrangler.jsonc` from the `worker/` directory.

**Issue**: `Address already in use`

**Fix**: Kill the process using port 8787:
```bash
lsof -ti:8787 | xargs kill -9
```

**Issue**: CORS errors in browser console

**Fix**: Check that the Worker's CORS headers in [worker/src/utils.ts](worker/src/utils.ts) allow your frontend origin. For local dev, it should allow `http://localhost:8080`.

### Frontend Issues

**Issue**: API calls fail with 404 or CORS error

**Fix**: Verify `window.COUNTRYWIZZ_API_BASE` is set correctly:
- Local dev: `http://localhost:8787/api`
- Production: `https://your-worker.workers.dev/api`

**Issue**: Frontend doesn't load scripts (404 errors)

**Fix**: Ensure you're serving from the project root (not inside a subdirectory).

### Multiplayer Issues

**Issue**: Questions don't reveal after both players answer

**Fix**: Check browser console for errors. Ensure both players are submitting answers to the same `questionId`.

**Issue**: Polling stops working

**Fix**: Check Network tab in DevTools. Verify state polling requests (`GET /api/rooms/:code/state`) are succeeding.

---

## Production Checklist

Before deploying to production:

- [ ] Test single-player mode locally
- [ ] Test multiplayer mode locally (two browsers)
- [ ] Deploy Worker to Cloudflare
- [ ] Test Worker API endpoints via curl
- [ ] Update `index.html` with production API base URL
- [ ] Deploy frontend to Cloudflare Pages
- [ ] Test end-to-end on production URLs
- [ ] Test on mobile devices
- [ ] Monitor Cloudflare analytics for errors

---

## Cost Estimates (Cloudflare Free Tier)

- **Worker**: 100,000 requests/day free
- **Durable Objects**: 1M requests/month free, $0.15/million after
- **Pages**: Unlimited static requests free
- **Bandwidth**: 100 GB/month free (more than enough for a quiz game)

For a small/medium traffic app, you'll likely stay within free tier limits.

---

## Advanced: Same-Domain Setup

To serve both frontend and API from the same domain (e.g., `countrywizz.com`):

1. Deploy Pages to `countrywizz.com`
2. Create a custom route in your Worker settings:
   - Pattern: `countrywizz.com/api/*`
   - Worker: `countrywizz-api`
3. Remove the `window.COUNTRYWIZZ_API_BASE` script tag (frontend will use `/api` by default)

This avoids CORS entirely and is the cleanest production setup.

---

## Support

For issues or questions:
1. Check browser console for errors
2. Check Cloudflare Worker logs in the dashboard
3. Review the code in [worker/src/](worker/src/) and [js/multiplayer/](js/multiplayer/)

Happy quizzing! 🌍
