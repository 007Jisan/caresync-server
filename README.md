# CareSync — Server API

Backend REST API for **CareSync — Next-Gen Telehealth & Specialist Care Booking Platform**, built with Node.js, Express.js, TypeScript, and MongoDB Atlas using a modular architecture.

## Live Deployment
- **API Base URL:** _TBD_
- **Client URL:** _TBD_

## Key Features
- JWT authentication + Google OAuth token verification + role-based middleware (`user`, `operator`, `admin`)
- Compound doctor search with filtering, sorting, and server-side `.skip()` / `.limit()` pagination
- Session-injected consultation slot management with time-range overlap protection
- Double-booking / slot collision prevention with partial unique index
- SSLCommerz sandbox payment initialization, verification, and `/success`, `/fail`, `/cancel`, `/ipn` handlers
- MongoDB aggregation analytics pipeline (`GET /api/analytics/operator`)
- PDF invoice/receipt generation & ImgBB avatar upload proxy

> Note: Per the Gemini Chatbot implementation guide, the Gemini AI endpoint (`src/app/api/chat/route.ts`) and `GEMINI_API_KEY` live in `caresync-client` (Next.js server-side route), not in this Express backend.

## Local Setup
1. Copy `.env.example` to `.env` and fill in your credentials.
2. Install dependencies: `npm install`
3. Seed initial data: `npm run seed`
4. Run development server: `npm run dev`
