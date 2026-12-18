# Dumont Creamery & Café — Sugar Land (Next.js 16 + Clover Hosted Checkout)

Production-ready Next.js 16.5.3 App Router website with Tailwind CSS, static menu catalog (`data/menu.json`), local Owner Studio customizer, and server-side Clover Hosted Checkout integration.

## 1. Local Development Setup
```bash
npm install
cp .env.example .env.local
npm run dev
```
Open `http://localhost:3000`.

Without Clover keys set in `.env.local`, clicking **Pay with Clover Hosted Checkout** runs in **Local Test Mode** and displays the exact validated JSON payload that will be sent to Clover.

## 2. Testing with Clover Sandbox
1. Create a Sandbox Merchant account at `https://sandbox.dev.clover.com`.
2. In the Sandbox Merchant Dashboard, go to **Account & Setup → Ecommerce API Tokens** and create a token with Integration Type **Hosted Checkout**.
3. Copy your `CLOVER_MERCHANT_ID` and `CLOVER_PRIVATE_TOKEN` into `.env.local`.
4. Restart `npm run dev` and test a full checkout using Clover's sandbox test cards.

## 3. Deploying to Production (Vercel)
1. Push this folder to a GitHub repository.
2. Import the repository at `https://vercel.com/new`.
3. Add Production Environment Variables in Vercel:
   - `CLOVER_API_BASE_URL=https://api.clover.com`
   - `CLOVER_MERCHANT_ID=<production_merchant_id>`
   - `CLOVER_PRIVATE_TOKEN=<production_hosted_checkout_private_token>`
   - `CLOVER_TAX_RATE_ID=<your_tx_tax_rate_id>` (optional)
   - `NEXT_PUBLIC_SITE_URL=https://yourdomain.com`
4. Click **Deploy**, then attach your custom domain under **Project Settings → Domains**.
