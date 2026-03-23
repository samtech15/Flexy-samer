# SAMER FLEXY DZ — Workspace

## Overview

Algerian SaaS platform for telecom services, IPTV subscriptions, game top-ups, mobile shop management, and a wholesale/retail referral commission system. pnpm workspace monorepo using TypeScript.

## Product Features

- **Flexy Recharge** — Top up Mobilis, Djezzy, Ooredoo numbers; auto-detect operator from phone prefix
- **IPTV Subscriptions** — 1-month, 3-month, 12-month plans with code delivery
- **Game Top-ups** — Free Fire diamonds, PUBG UC, Steam wallet cards; player ID support
- **Mobile Shop** — Repair ticket tracking, inventory management, sales recording
- **Wallet System** — Admin-managed wallet balances; spend tracking per user
- **Commission System** — Wholesale sellers earn 2-5% on retail sales by referred users
- **Notifications** — In-app system/transaction/commission notifications
- **Three Roles** — Admin, Wholesale Seller, Retail Seller
- **Replit Auth** — OpenID Connect authentication
- **Dark/Light Mode** — Toggle via sidebar footer

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec → React Query hooks)
- **Build**: esbuild (API server), Vite (frontend)
- **Frontend**: React 18, Tailwind CSS, shadcn/ui, Recharts, Framer Motion

## Structure

```text
├── artifacts/
│   ├── api-server/         # Express 5 API (port 8080)
│   └── samer-flexy-dz/    # React + Vite frontend (previewPath "/")
├── lib/
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── pnpm-workspace.yaml
├── tsconfig.base.json
└── tsconfig.json
```

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references.

- **Always typecheck from the root** — `pnpm run typecheck` (runs `tsc --build --emitDeclarationOnly`)
- **`emitDeclarationOnly`** — only `.d.ts` files emitted; bundling by esbuild/Vite
- Build declarations before running per-package tsc: `pnpm --filter @workspace/api-client-react exec tsc --build`

## Root Scripts

- `pnpm run build` — typecheck then recursive build
- `pnpm run typecheck` — `tsc --build --emitDeclarationOnly`

## Key Packages

### `artifacts/api-server` (`@workspace/api-server`)
Express 5 API. Auth uses Replit headers (`x-replit-user-id`, `x-replit-user-name`). User auto-created on first auth request.
- Routes: `/api/auth`, `/api/users`, `/api/wallet`, `/api/flexy`, `/api/iptv`, `/api/games`, `/api/shop`, `/api/commissions`, `/api/notifications`, `/api/dashboard`
- Commission credit: `creditCommission()` in `routes/flexy.ts`, shared by iptv/games
- Seed script: `npx tsx src/seed.ts` (seeds IPTV and game products)
- Dev: `pnpm --filter @workspace/api-server run dev`

### `artifacts/samer-flexy-dz` (`@workspace/samer-flexy-dz`)
React + Vite frontend. Pages:
- `/` → Dashboard with stats charts
- `/flexy` → Flexy recharge with operator auto-detection
- `/iptv` → IPTV subscription plans
- `/games` → Game top-up products by tab (Free Fire / PUBG / Steam)
- `/shop/repair` → Repair ticket management
- `/shop/inventory` → Stock management
- `/shop/sales` → Sales recording & history
- `/wallet` → Balance and transaction history
- `/admin/users` → User management (admin only)
- `/wholesale/commissions` → Commission network view
- `/notifications` → Notification center

### `lib/db` (`@workspace/db`)
Drizzle ORM + PostgreSQL. Schema tables: `users`, `transactions`, `commissions`, `iptv_products`, `iptv_subscriptions`, `game_products`, `game_purchases`, `flexy_recharges`, `repair_tickets`, `inventory`, `sales`, `notifications`.

- Push schema: `pnpm --filter @workspace/db run push`

### `lib/api-spec` (`@workspace/api-spec`)
OpenAPI 3.1 spec + Orval codegen config. Run codegen: `pnpm --filter @workspace/api-spec run codegen`

### `lib/api-client-react` (`@workspace/api-client-react`)
Generated React Query hooks + fetch client. Exports all schemas and hooks from `src/index.ts`. No build step needed (source TypeScript, resolved by Vite).

## Currency

Algerian Dinar (DA). All amounts stored as numeric strings in DB.

## Referral System

Referral codes: short slug + 6 hex chars. Links retail users to wholesale sellers. `usersTable.referredBy` is plain text (no FK) to avoid circular reference issues. Wholesale sellers get configurable commission rate (2–5%).
