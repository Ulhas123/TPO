# Deploying MITS-DU TPO Portal to Cloudflare

This project is configured as a single **Cloudflare Worker with Static Assets + Cloudflare D1** (`wrangler.jsonc`), so the React frontend (`client/`) and API + resume storage (`worker/`) deploy together under one origin (`tpo-portal.mits-gwalior.workers.dev`) without requiring a credit card or R2 bucket.

## Architecture on Cloudflare
- **Frontend (`client/dist`)**: Served via Cloudflare Workers Static Assets with `single-page-application` fallback.
- **Backend API (`/api/*`)**: Hono Worker (`worker/src/index.ts`) using Web Crypto (`PBKDF2-SHA256` + `HS256` JWT) for Cloudflare Workers Free Tier compatibility.
- **Database (`DB`)**: Cloudflare D1 (`mits-tpo-db`), automatically initialized and seeded with MITS-DU Gwalior demo data on the first request.
- **Resume PDFs (`/uploads/resumes/*`)**: `sample-resume.pdf` is served from static assets; newly uploaded student PDF resumes (up to 5 MB) are stored chunked in D1.

## Quick Deploy via Cloudflare Dashboard (GitHub Integration)
1. Log in to the [Cloudflare Dashboard](https://dash.cloudflare.com/) and go to **Compute (Workers) → Workers & Pages → Create application → Workers → Import a repository**.
2. Connect your GitHub account and select **`Ulhas123/TPO`** (branch: **`main`**).
3. Configure build settings:
   - **Build command:** `npm run build`
   - **Deploy command:** `npx wrangler deploy`
4. Add environment variables / secrets:
   - `JWT_SECRET`: a long random secret string (e.g., 32+ random characters).
5. Click **Save and Deploy**.
   - Wrangler builds `client/dist`, deploys the Worker, and auto-provisions the `mits-tpo-db` D1 database.
   - If your account requires pre-creating the D1 database manually, create `mits-tpo-db` under **Storage & Databases → D1 SQL Database**, add `"database_id": "<your-uuid>"` inside `d1_databases[0]` in `wrangler.jsonc`, and push to `main`.

## Local Development with Wrangler
```bash
npm install
npm run build
npm run dev:worker
```
Open `http://localhost:8787`.
