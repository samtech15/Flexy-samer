# SAMER FLEXY DZ — Workspace

## Overview

Algerian SaaS platform for telecom services, IPTV subscriptions, game top-ups, mobile shop management, and a wholesale/retail referral commission system. pnpm workspace monorepo using TypeScript.

## Product Features

- **Flexy Recharge** — Top up Mobilis, Djezzy, Ooredoo numbers; auto-detect operator from phone prefix
- **IPTV Subscriptions** — 1-month, 3-month, 12-month plans with code delivery
- **Game Top-ups** — Free Fire diamonds, PUBG UC, Steam wallet cards; player ID support
- **Mobile Shop** — Repair ticket tracking, inventory management, sales recording with invoice generation
- **Wallet System** — Admin-managed wallet balances; spend tracking per user
- **Commission System** — Wholesale sellers earn 2-5% on retail sales by referred users (tiered by monthly volume)
- **Invoice System** — Auto-generated invoices stored in DB with QR data on each sale
- **Notifications** — In-app system/transaction/commission notifications
- **Three Roles** — Admin, Wholesale Seller, Retail Seller
- **Replit Auth** — OpenID Connect with PKCE (full OIDC flow via `openid-client`), session cookies stored in PostgreSQL `sessions` table
- **Dark/Light Mode** — Toggle via sidebar footer
- **RTL Arabic Support** — Layout ready for Arabic locale

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod v3 (catalog:) + `drizzle-zod`; all route handlers validated with Zod `.safeParse()`
- **API codegen**: Orval (from OpenAPI spec → React Query hooks)
- **Build**: esbuild (API server), Vite (frontend)
- **Frontend**: React 19, Tailwind CSS v4, shadcn/ui, Recharts, Framer Motion

## Structure

```text
├── artifacts/
│   ├── api-server/         # Express 5 API (port 8080)
│   └── samer-flexy-dz/    # React + Vite frontend (previewPath "/samer-flexy-dz")
├── lib/
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   ├── db/                 # Drizzle ORM schema + DB connection
│   └── replit-auth-web/    # Browser auth hook (`useAuth`) using /api/auth/user + /api/login
├── pnpm-workspace.yaml
├── tsconfig.base.json
└── tsconfig.json
```

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references.

- **Always typecheck from the root** — `pnpm run typecheck` (runs `tsc --build`)
- Build declarations before running per-package tsc: `pnpm --filter @workspace/api-client-react exec tsc --build`

## Root Scripts

- `pnpm run build` — typecheck then recursive build
- `pnpm run typecheck` — `tsc --build` across all packages

## Key Packages

### `artifacts/api-server` (`@workspace/api-server`)
Express 5 API. Auth uses Replit headers (`x-replit-user-id`, `x-replit-user-name`) trusted within Replit proxy context. User auto-created on first auth request with `profileComplete: false`.
- Routes: `/api/auth`, `/api/users`, `/api/wallet`, `/api/flexy`, `/api/iptv`, `/api/games`, `/api/shop`, `/api/commissions`, `/api/notifications`, `/api/dashboard`
- Commission credit: `creditCommission()` in `routes/flexy.ts`, shared by iptv/games
- Zod validation on all POST/PATCH request bodies
- Seed script: `npx tsx src/seed.ts` (seeds IPTV and game products)
- Dev: `pnpm --filter @workspace/api-server run dev`

### `artifacts/samer-flexy-dz` (`@workspace/samer-flexy-dz`)
React + Vite frontend. Pages:
- `/` → Dashboard with stats charts
- `/auth` → Login page (redirect to `/auth/register` if `!user.profileComplete`)
- `/auth/register` → Profile completion page (set role, referral code; redirects away if `user.profileComplete === true`)
- `/flexy` → Flexy recharge with operator auto-detection
- `/iptv` → IPTV subscription plans
- `/games` → Game top-up products by tab (Free Fire / PUBG / Steam)
- `/shop/repair` → Repair ticket management
- `/shop/inventory` → Stock management
- `/shop/sales` → Sales recording & invoice generation (with QR + print)
- `/wallet` → Balance and transaction history
- `/admin/users` → User management (admin only)
- `/wholesale/commissions` → Commission network view
- `/notifications` → Notification center

### `lib/db` (`@workspace/db`)
Drizzle ORM + PostgreSQL. Schema tables:
- `users` — id, name, email, role, balance, referralCode, referredBy, commissionRate, isActive, **profileComplete**, createdAt, updatedAt
- `transactions` — wallet_topup, flexy_recharge, iptv_purchase, game_topup, shop_sale
- `commissions` — wholesale commission records linked to transactions
- `iptv_products`, `iptv_subscriptions` — IPTV catalog and subscriptions with activation codes
- `game_products`, `game_purchases` — Game catalog and purchases with game codes
- `flexy_recharges` — Flexy recharge history
- `repair_tickets` — Shop repair tickets (status enum: received/diagnosing/repairing/ready/delivered)
- `inventory` — Shop inventory (category enum: phones/accessories/spare_parts)
- `sales` — Shop sales records
- `invoices` — Generated invoices for sales (saleId FK, invoiceNumber unique, qrData, customerName/Phone)
- `notifications` — In-app notifications

Push schema: `pnpm --filter @workspace/db run push`

### `lib/api-spec` (`@workspace/api-spec`)
OpenAPI 3.1 spec + Orval codegen config. Run codegen: `pnpm --filter @workspace/api-spec run codegen`
The `User` type includes `profileComplete: boolean` in the spec and generated schemas.

### `lib/api-client-react` (`@workspace/api-client-react`)
Generated React Query hooks + fetch client. Exports all schemas and hooks from `src/index.ts`. No build step needed (source TypeScript, resolved by Vite).

## Registration Flow

1. User logs in via Replit OIDC → `getOrCreateUser()` creates DB record with `profileComplete: false`, `role: "retail"`
2. `useRequireAuth` hook detects `!user.profileComplete` → redirects to `/auth/register`
3. User selects role (retail/wholesale) and optional referral code → `POST /api/auth/register`
4. Backend sets `profileComplete: true` (and updates `referredBy` if valid referral code given)
5. Frontend `RegisterPage` sees `user.profileComplete === true` → redirects to `/`

## Commission Tiers

Monthly retail transaction volume (DA) → Commission rate:
- < 10,000 → 2%
- 10,000 – 49,999 → 2.5%
- 50,000 – 99,999 → 3%
- 100,000 – 199,999 → 4%
- ≥ 200,000 → 5%

## Currency

Algerian Dinar (DA). All amounts stored as numeric strings in DB.

## Referral System

Referral codes: short slug + 6 hex chars. Links retail users to wholesale sellers. `usersTable.referredBy` is plain text (no FK) to avoid circular reference issues. Wholesale sellers get configurable commission rate (2–5%).
