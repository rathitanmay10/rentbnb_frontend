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

## Multi-tenancy

One frontend deployment per tenant: `VITE_TENANT_ID` is baked in at build
time and sent as the `tenant-id` header on every request (login, register,
public property browse). SUPER_ADMIN logs in with the "Super admin login"
checkbox, which clears the tenant header for that session. To serve a
different tenant, deploy another build with its own `VITE_TENANT_ID`.

## Roles & access

| Role | Landing page | Access |
|------|-------------|--------|
| GUEST | `/properties` | Browse, book, pay, chat, cancel, reviews |
| MANAGER | `/dashboard` | Properties, bookings, chat, amenities (read) |
| TENANT_ADMIN | `/dashboard` | Full tenant management + users |
| SUPER_ADMIN | `/super/dashboard` | Platform stats, tenants, all users, amenity CRUD |

## Route map

- `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`
- `/properties`, `/properties/:id` — public browse + detail (reviews shown)
- `/bookings`, `/bookings/:id` — guest bookings; detail has payment poller, chat, cancel, review
- `/dashboard` — tenant stats (admin/manager)
- `/admin/properties` (+ `new`, `:id/edit`), `/admin/bookings`, `/admin/users`, `/admin/amenities`
- `/super/dashboard`, `/super/tenants`, `/super/users`, `/super/amenities`
- `/settings` — profile, change password, delete account (all roles)

## Key flows

- **Payment**: create booking → Razorpay popup → backend reconciles async →
  booking detail polls booking + payment status every 3s until CONFIRMED/PAID
- **Chat**: WebSocket at `ws://<host>/ws/bookings/:id?token=<jwt>` —
  available to guest, manager, and tenant admin on the booking detail page;
  history loads via REST (reversed: API returns latest-first)
- **Cancel**: PENDING and CONFIRMED bookings cancellable from any booking
  view; CONFIRMED cancels refund automatically inside the backend's
  cancellation window
- **Reviews**: guest writes/edits/deletes review on the booking detail page
  once CONFIRMED; property page shows all reviews read-only
- **Auth**: JWT access (15min) + refresh (7 days) — auto-refresh on 401

## UI conventions

- Tailwind, brand `red-600`; shared primitives in `src/components/ui/`
- `Skeleton` for loading lists, `EmptyState` for no-data, `ConfirmDialog`
  for destructive actions (no native `confirm()`)
