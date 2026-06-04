# RentBnB — Backend Integration Guide

Reference for frontend developers integrating against the RentBnB backend.

This document covers **how the API fits together** — auth handshake, multi-tenancy,
the Razorpay payment flow, WebSocket chat, and the error envelope. For the exact
shape of every endpoint (paths, params, request/response bodies), use the machine
reference:

- **`docs/openapi.json`** — full OpenAPI 3.1 schema (import into Postman, Swagger,
  or a codegen client).
- **`/docs`** — interactive Swagger UI (live server).
- **`/openapi.json`** — same schema, served live.

> Regenerate `docs/openapi.json` after backend changes:
> ```bash
> uv run python -c "import json; from app.main import app; \
> open('docs/openapi.json','w').write(json.dumps(app.openapi(), indent=2))"
> ```

---

## 1. Base URL & conventions

| Thing | Value |
|-------|-------|
| REST base | `/api/v1` (e.g. `/api/v1/bookings/`) |
| WebSocket | `/ws/...` (**no** `/api/v1` prefix) |
| Uploaded images | `/uploads/...` (static) |
| Static assets | `/static/...` |
| Content type | `application/json` (except file upload = `multipart/form-data`) |
| Auth header | `Authorization: Bearer <access_token>` |

**CORS:** controlled by `settings.CORS_ORIGINS` (default `["*"]`), credentials allowed.
Set real origins in production.

**Pagination:** list endpoints take `skip` (≥0) and `limit` (1–100, default 10) as query
params and return:
```json
{ "total": 42, "skip": 0, "limit": 10, "data": [ ... ] }
```

---

## 2. Multi-tenancy — the `tenant-id` header

The backend is multi-tenant. Most data belongs to a tenant. There are **two access modes**:

### Authenticated requests
The tenant is derived from the user's JWT. **Do not send a `tenant-id` header** — it's ignored.
`SUPER_ADMIN` has no tenant and is blocked (403) from tenant-scoped endpoints.

### Public / pre-login requests
No JWT yet, so the tenant must be named explicitly via header:
```
tenant-id: <tenant-uuid>
```
Required by: `register`, `verify-email`, `resend-verification-email`, both logins,
`forgot-password`, `reset-password`, and public property browsing.

| Header value | Result |
|--------------|--------|
| valid active tenant uuid | OK |
| malformed uuid | `400 Invalid tenant-id header format` |
| unknown / deleted / inactive tenant | `404` |
| missing (where required) | endpoint errors (`400 Tenant ID is required`) |

> **Gotcha:** cross-tenant access to a known resource id returns **404, not 403** (existence
> hiding). Treat a 404 on an id you believe exists as "not yours," not necessarily "deleted."

---

## 3. Authentication

JWT access + refresh. Send the access token as `Authorization: Bearer <access>`.

| Token | TTL | Notes |
|-------|-----|-------|
| access | 15 min | sent on every request |
| refresh | 7 days | used only to mint a new pair |

Token response shape (`POST /auth/login`, `/auth/verify-otp`, `/auth/refresh`):
```json
{ "access": "<jwt>", "refresh": "<jwt>" }
```

### Flows

**Register → verify → login**
1. `POST /auth/register` (needs `tenant-id` header) → `{message}`. Sends verification email.
2. User clicks email link → frontend calls `POST /auth/verify-email` `{token}`.
3. Login. **Cannot log in before email is verified.**

**Password login**
`POST /auth/login` `{email, password}` (+ `tenant-id`) → token pair.

**Passwordless (OTP) login** — two steps:
1. `POST /auth/login-otp` `{email}` (+ `tenant-id`) → `{message}`, emails a 6-digit OTP.
2. `POST /auth/verify-otp` `{email, otp}` (+ `tenant-id`) → token pair.
   OTP has a capped attempt count → `429` when exceeded.

**Refresh (token rotation)**
`POST /auth/refresh` `{refresh}` → **new** access AND refresh. The old refresh is blacklisted.
→ Always replace **both** stored tokens on refresh.

**Logout**
`POST /auth/logout` `{refresh}` (auth required) — blacklists the refresh token; the access
token dies naturally within 15 min.

**Password change / reset → global logout**
`change-password`, `reset-password` bump the user's `token_version`. **Every** existing token
(including open WebSockets) becomes invalid immediately → force re-login.

### Recommended client behavior
- Store tokens; attach `Authorization` on every call.
- On `401`: attempt `/auth/refresh` once. On refresh failure → clear tokens, redirect to login.
- Rate limit: public auth endpoints allow **5 requests / 60 s** → `429` with `{error}`.

---

## 4. Roles

`SUPER_ADMIN > TENANT_ADMIN > MANAGER > GUEST` (string enum on the user's `role` field).

| Role | Scope |
|------|-------|
| `SUPER_ADMIN` | platform-wide, no tenant; **blocked** from tenant data endpoints |
| `TENANT_ADMIN` | full control within their tenant; manages users & all properties |
| `MANAGER` | manages only properties assigned to them |
| `GUEST` | browses properties, makes bookings, posts reviews, chats |

Gate UI on the `role` field returned in the user object. The backend enforces it regardless.

---

## 5. Booking + Payment (Razorpay)

A booking is created in `PENDING` and **held with an expiry**; it is confirmed only after
server-side payment confirmation. The HTTP callback is **not** proof of payment.

```
Frontend                      Backend                         Razorpay
   │                             │                                │
   │ POST /api/v1/bookings/      │                                │
   ├────────────────────────────▶  create PENDING booking         │
   │                             │  + create order ───────────────▶
   │  BookingCreateResponse      ◀──────────── order_id            │
   ◀─────────────────────────────                                 │
   │ (razorpay_key_id, order_id, │                                │
   │  total_amount, expires_at)  │                                │
   │                                                              │
   │ open Razorpay Checkout (key_id, order_id, amount in paise)───▶
   │ user pays ───────────────────────────────────────────────────▶
   │                                                              │
   │   ◀── redirect POST /payments/callback/ (303 → status page) ──
   │       (NOT confirmation — show "processing")                 │
   │                                                              │
   │                          webhook POST /payments/webhook/ ◀────
   │                          (signature-verified)                 │
   │                          OR reconcile poller (every 2 min)    │
   │                          → PENDING→PAID, confirm booking      │
   │                            (idempotent, exactly once)         │
   │                                                              │
   │ poll GET /api/v1/payments/booking/{id}  until status=PAID    │
   ◀──────────────────────────────                                │
```

### Step 1 — create booking
`POST /api/v1/bookings/` (GUEST, auth) body `{property_id, check_in, check_out}` (dates
`YYYY-MM-DD`, check-in in the future, check-out after). Returns `BookingCreateResponse`:
```json
{ "booking_id": "uuid",
  "payment_id": "uuid",
  "status": "PENDING",
  "total_amount": "1250.00",
  "expires_at": "2026-06-04T10:15:00Z",
  "razorpay_order_id": "order_xxx",
  "razorpay_key_id": "rzp_xxx" }
```
If the dates aren't available → `409`. The booking auto-expires at `expires_at` if unpaid.

### Step 2 — pay
Open Razorpay Checkout with `razorpay_key_id` + `razorpay_order_id`. **Amount is in paise**
server-side (`total_amount × 100`, integer). Display `total_amount` (a decimal string) to users.

### Step 3 — callback (display only)
Razorpay redirects to `POST /payments/callback/` → `303` to `/static/html/payment-status.html`.
Use this only to render a "processing" screen.

### Step 4 — confirmation (authoritative)
Confirmation happens server-side via webhook **or** the reconcile poller — whichever first,
exactly once. Frontend confirms by polling:
- `GET /api/v1/payments/booking/{booking_id}` → `PaymentListResponse`; wait for a payment
  with `status: "PAID"`, or
- `GET /api/v1/bookings/{booking_id}` → wait for `status: "CONFIRMED"`.

> All money is integer paise internally; JSON amounts are decimal strings (e.g. `"1250.00"`).
> `/payments/webhook/` and `/payments/callback/` are **machine endpoints** — not for frontend use.

---

## 6. WebSocket — per-booking chat

Real-time messaging between a booking's guest, the property manager, and the tenant admin.

**Connect:**
```
ws://<host>/ws/bookings/{booking_id}?token=<access_jwt>
```
The access JWT goes in the **query string** (browsers can't set headers on WS).

**Authorization on connect** (else socket closes with code `1008`):
valid access token + matching `token_version` + active & verified user + active tenant +
caller is a participant of that booking (guest, manager, or tenant admin).

**Send** — plain text, 1–2000 chars:
- empty/whitespace → server replies `{"error": "Empty message"}`, socket stays open.
- >2000 chars → `{"error": "Message too long"}`, socket stays open.

**Receive** — server broadcasts to all participants of the booking:
```json
{ "message": {
    "id": "uuid",
    "content": "see you at check-in",
    "sender_id": "uuid",          // null for system notifications
    "created_at": "2026-06-04T10:00:00+00:00",
    "type": "USER_MESSAGE"        // or "SYSTEM_NOTIFICATION"
} }
```

**Notes:**
- Token invalidation (password change / logout-all) does **not** proactively kick a live
  socket — but reconnection will fail. Reconnect on any auth change.
- Message history is available over REST (paginated `MessageListResponse`) alongside the socket.

---

## 7. Error envelope

All non-validation errors:
```json
{ "error": "Human-readable message" }
```

Validation errors only (**422**):
```json
{ "error": "Validation failed",
  "fields": [ { "field": "email", "message": "value is not a valid email address" } ] }
```
`field` is a dotted path into the offending input (e.g. `password`, `body`, `query.limit`).

| Status | Meaning |
|--------|---------|
| 400 | bad request / DB constraint violation (parsed message) |
| 401 | missing/invalid/expired token |
| 403 | authenticated but not permitted |
| 404 | not found — **also** returned for cross-tenant access (existence hiding) |
| 409 | conflict (dates unavailable, duplicate amenity, already reviewed, …) |
| 422 | request body/params failed validation (shape above) |
| 429 | rate limited |
| 500 | unexpected server error |

---

## 8. Enum reference

Verified values (send/expect these exact strings):

| Enum | Values |
|------|--------|
| `UserRole` | `SUPER_ADMIN`, `TENANT_ADMIN`, `MANAGER`, `GUEST` |
| `BookingStatus` | `PENDING`, `CONFIRMED`, `FAILED`, `CANCELLED` |
| `PaymentStatus` | `PENDING`, `PAID`, `FAILED`, `REFUNDED` |
| `PropertyCategory` | `APARTMENT`, `VILLA`, `HOTEL_ROOM`, `DORM` |
| `MessageType` | `USER_MESSAGE`, `SYSTEM_NOTIFICATION` |
| `TenantStatus` | `ACTIVE`, `INACTIVE` |

---

## 9. Resource map

Shapes live in `openapi.json` / `/docs`. Quick orientation:

| Area | Key endpoints | Notes |
|------|---------------|-------|
| **Auth** | `/auth/*` | section 3 |
| **Properties** | `GET /properties` (public browse), CRUD, image upload | public list filters: `min_price`, `max_price`, `category`, `city`, `guests` + pagination. Upload JPEG/PNG only, size-capped. Create/edit = TENANT_ADMIN/MANAGER |
| **Amenities** | `/amenities` | unique by name (`409` on dup) |
| **Bookings** | `POST /bookings/`, `GET /bookings/my`, `GET /bookings/{id}`, `POST /bookings/{id}/cancel` | section 5 |
| **Payments** | `GET /payments/booking/{id}` | callback/webhook are machine-only |
| **Reviews** | per-property reviews | one review per completed + confirmed booking; drives property `rating` / `review_count` |
| **Messages** | history for a booking | live channel = WebSocket (section 6) |
| **Dashboard** | tenant + platform stats | role-scoped |
| **Users / Tenants** | management | role-scoped (TENANT_ADMIN / SUPER_ADMIN) |

---

## 10. Quick start checklist

1. Get the tenant's UUID → send as `tenant-id` header on all public/auth calls.
2. Register → verify email → login → store `{access, refresh}`.
3. Attach `Authorization: Bearer <access>` to every authenticated call; refresh on 401.
4. Browse properties → create booking → drive Razorpay Checkout with the returned
   `razorpay_key_id` + `razorpay_order_id` → poll until `PAID`/`CONFIRMED`.
5. Open the booking WebSocket with `?token=<access>` for live chat.
6. Render errors from `{error}` (and `fields[]` on 422).
7. Pull exact request/response shapes from `openapi.json`.
