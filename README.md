# RentBnB Frontend

React + Vite + TypeScript SPA for the RentBnB multi-tenant property rental platform.

## Prerequisites

- Node.js 18+
- pnpm (`npm i -g pnpm`)
- Backend running (see backend repo)

## Setup

```bash
# 1. Install dependencies
pnpm install

# 2. Create env file
cp .env.example .env.local
# Edit .env.local and set:
#   VITE_API_BASE_URL=http://localhost:8000
#   VITE_TENANT_ID=<your-tenant-uuid>
```

## Run

```bash
pnpm dev
```

App starts at http://localhost:5173

## Build

```bash
pnpm build
pnpm preview   # preview production build
```

## Regenerate API types (after backend changes)

```bash
pnpm codegen
```

Reads `docs/openapi.json` → writes `src/api/generated.ts`.

## Roles & access

| Role | Landing page | Access |
|------|-------------|--------|
| GUEST | `/properties` | Browse, book, chat, reviews |
| MANAGER | `/dashboard` | Assigned properties, bookings |
| TENANT_ADMIN | `/dashboard` | Full tenant management |
| SUPER_ADMIN | `/super/tenants` | Platform-wide management |

## Key flows

- **Payment**: create booking → Razorpay modal opens → poll `/payments/booking/:id` until PAID
- **Chat**: WebSocket at `ws://<host>/ws/bookings/:id?token=<jwt>` — auto-reconnects on token change
- **Auth**: JWT access (15min) + refresh (7 days) — auto-refresh on 401
