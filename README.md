# GreenBasket Server

Backend API for **GreenBasket – Smart Grocery Marketplace & Delivery System**
(Assignment 10, Category 07).

**Live URL:** https://greenbasket-server-programing-hero1.vercel.app

## Project Links

- Client repository: https://github.com/fuadalmaimun/greenbasket-client
- Server repository: https://github.com/fuadalmaimun/greenbasket-server
- Live client: https://greenbasket-client-programing-hero1.vercel.app
- Live server: https://greenbasket-server-programing-hero1.vercel.app

## Demo Accounts

Demo users are created from the client app (see the client README for the
script and passwords):

- Admin: admin@greenbasket.com
- Store Manager: manager@greenbasket.com (starts pending, Admin approves)
- Customer: customer@greenbasket.com

## Purpose

Express + TypeScript API for the GreenBasket client: products, categories,
stores, orders, Stripe payments, role-based dashboards (Admin / Store
Manager / Customer), MongoDB aggregation analytics, Gemini AI grocery
assistant and ImgBB image upload. Private APIs are protected with JWT
tokens issued by Better Auth in the client app and verified here via JWKS.

## Key Features

- Product search, category/price/availability filters, sorting, server pagination (`page` + `limit`)
- Cart checkout with stock validation, Cash on Delivery and Stripe Checkout
- Transaction records and payment confirmation
- Admin: stats, manage users (search, role change, activate/deactivate, delete), categories CRUD, all orders, transactions, coupons
- Store Manager: own-store products CRUD, own-store orders, status updates, pending-approval flow
- Customer: overview stats, my orders, cancel order, payment history, profile, reviews
- Dashboard analytics with MongoDB aggregation pipelines (revenue, monthly sales, top products)
- AI Grocery Assistant (Gemini, server-side key, real catalogue data only)
- Demo mode: without `MONGODB_URI` the API serves rich seed data from memory

## Tech Stack / NPM Packages

- `express`, `cors`, `dotenv` — API server
- `mongodb` — database driver (Atlas)
- `stripe` — payments
- `jose` — JWT verification (JWKS)
- `typescript`, `tsx`, `@types/*` — TypeScript tooling

## Run Locally

```bash
npm install
cp .env.example .env   # fill in your values
npm run dev            # http://localhost:5000
```

Seed MongoDB (optional, after adding `MONGODB_URI`):

```bash
npm run seed
```

## Environment Variables

See `.env.example`. Names only — never commit real values:

- `PORT`, `CLIENT_URL`
- `MONGODB_URI` — MongoDB Atlas connection string
- `STRIPE_SECRET_KEY` — Stripe test secret key
- `GEMINI_API_KEY`, `GEMINI_MODEL` (default `gemini-3.5-flash-lite`) — Google AI Studio
- `IMGBB_API_KEY` — ImgBB
- `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `MANAGER_EMAIL`, `MANAGER_PASSWORD`, `CUSTOMER_EMAIL`, `CUSTOMER_PASSWORD` — demo account notes for seeding/submission

## Deploy on Vercel

Import this repo in Vercel, add the environment variables above, deploy.
`api/index.ts` + `vercel.json` make Express run as a serverless function.
