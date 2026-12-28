# CareSync — Server API

Backend REST API for **CareSync — Next-Gen Telehealth & Specialist Care Booking Platform**, built with Node.js, Express.js, TypeScript, and MongoDB Atlas using a modular architecture.

## Live Deployment
- **API Base URL:** https://caresync-server-847g.vercel.app/api
- **Client URL:** https://caresync-client-nine.vercel.app
- **Server Repository:** https://github.com/007Jisan/caresync-server
- **Client Repository:** https://github.com/007Jisan/caresync-client

## Key Features
- JWT authentication + Google OAuth token verification + role-based middleware (`user`, `operator`, `admin`)
- Compound doctor search with filtering, sorting, and server-side `.skip()` / `.limit()` pagination
- Session-injected consultation slot management with time-range overlap protection
- Double-booking / slot collision prevention with partial unique index
- Stripe Checkout (Test Mode) with raw-body webhook signature verification, `stripeSessionId` deduplication, server-determined pricing, and strict fail-closed handling (no demo bypass)
- Optional SSLCommerz sandbox payment initialization & server-side `val_id` validation
- MongoDB aggregation analytics pipeline (`GET /api/analytics/operator`)
- PDF invoice/receipt generation & ImgBB avatar upload proxy

> Note: Per the Gemini Chatbot implementation guide, the Gemini AI endpoint (`src/app/api/chat/route.ts`) and `GEMINI_API_KEY` live in `caresync-client` (Next.js server-side route), not in this Express backend.

## Local Setup
1. Copy `.env.example` to `.env` and fill in your credentials.
2. Install dependencies: `npm install`
3. Seed initial data: `npm run seed`
4. Run development server: `npm run dev`
