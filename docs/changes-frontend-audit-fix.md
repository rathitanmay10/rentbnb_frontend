# Frontend Audit Fixes

Fixes from a full frontend audit (routing/auth, API/data layer, pages/forms). 22 issues across 23 files. `tsc -b` clean, `vite build` green.

Scope: correctness bugs + UX polish + type safety. Security hardening (httpOnly cookie tokens) and backend contract gaps (`?role=` filter, booking↔property join) are out of scope — flagged below.

## Shared helpers (`src/api/client.ts`, `src/lib/utils.ts`, `src/components/ui/button.tsx`)

- **401-refresh race** — replaced the `isRefreshing` boolean with a shared in-flight `refreshPromise`. Concurrent 401s now await the same refresh and retry with the new token instead of the losers returning a bare 401.
- **`unwrap()` / `ApiError`** — `openapi-fetch` resolves `{ data, error }` without throwing. New `unwrap(res)` returns `data` or throws `ApiError` with the server message, so `onError` fires on API rejection. Adopted across all mutations.
- **`formatDate` day-shift** — bare `YYYY-MM-DD` strings were parsed as UTC midnight then localized, shifting a day for users west of UTC. Now parsed with `parseISO` (local midnight). Full ISO datetimes unchanged.
- **`buttonVariants` exported** — needed to style a `Link` as a button without the fake `asChild` prop.

## Correctness

- **SuperUsers activate/deactivate was a no-op** — `mutationFn(id, next)` used two params, but TanStack passes only one variables object, so `is_active` was always `undefined` and dropped by `JSON.stringify`. Now a single `{ id, nextValue }` variable.
- **Booking screens never showed property name/city** — code read a nested `booking.property` the API never returns (`BookingResponse` has only `property_id`). Now fetched: `BookingDetailPage` via `useQuery`, list pages (`MyBookingsPage`, `AdminBookingsPage`) via batched `useQueries`, all on the shared `['property', id]` key.
- **Mutations swallowed server errors** — create/toggle/delete across `AdminUsersPage`, `AdminPropertiesPage`, `AdminAmenitiesPage`, `AdminBookingsPage`, `MyBookingsPage`, `TenantsPage`, `BookingDetailPage` treated non-2xx as success (closing modals, clearing forms). Now wrapped in `unwrap()`; review mutations in `BookingDetailPage` now throw instead of silently returning.
- **ConfirmDialog closed before the mutation resolved** (`BookingDetailPage` cancel + delete-review) — dialog close moved into `onSuccess`, so it stays open on failure and the `loading` state is visible.
- **Money float artifacts** — multi-night total rounded to 2dp (`PropertyDetailPage`); rupees→paise hardened with `toFixed(2)` before the `*100` (`razorpay.ts`).
- **UTC "today"** — check-in `min` date used `toISOString()` (UTC); now `format(new Date(), 'yyyy-MM-dd')` (local).
- **Image upload bypassed auth/refresh** — `PropertyFormPage.uploadImage` did a raw `fetch` with a hand-parsed `localStorage` token and swallowed failures. Now routed through `apiClient` (gets auth header + refresh) and surfaces errors.
- **Stale property detail after edit** — `PropertyFormPage` now invalidates `['property', id]` on edit.
- **Availability check conflated error with unavailable** — `PropertyDetailPage` failed request showed "Not available"; now a separate `availError` state.

## UX

- **Deep-link return after login** — `ProtectedRoute` passes `state={{ from: location }}`; `LoginPage.afterLogin` returns the user there, else role default.
- **SUPER_ADMIN landing** — post-login now `/super/dashboard` (was `/super/tenants`), matching `HomeRedirect` and the README.
- **WebSocket reconnect** — `useBookingChat` reconnects with exponential backoff (1s→15s, 5 attempts) instead of going permanently offline on a transient drop.
- **Dashboard/browse error states** — `DashboardPage`, `PlatformDashboardPage`, `PropertyBrowsePage` render an error Alert instead of silent `—`/empty on load failure.
- **Cleanups** — `SettingsPage` clears its redirect timer on unmount; `VerifyEmailPage` guards setState after unmount.
- **PublicLayout logout** — guarded with `if (refresh)` (also fixed a type error).

## Type safety

- Removed `as never` path casts on dashboard endpoints — the responses are fully typed (`TenantDashboardResponse`, `PlatformDashboardResponse`).
- Removed the dead `role === 'SUPER_ADMIN'` branch in `SuperUsersPage` (enum excludes it).
- Replaced `<Button asChild><Link/></Button>` (nested `<a>` in `<button>`, unsupported prop) with `<Link className={buttonVariants(...)}>`.

## SuperUsers form/filter

- `tenant_id` now required (`z.string().min(1)`) — the label said "Tenant *" but the schema was optional.
- Role filter now works client-side. `GET /api/v1/users/` has no `role` query param, so the dropdown had no effect. Fetches up to 200 rows when a filter is active and hides pagination in that mode. `TODO` left in code to add a backend `?role=` param for correct pagination.

## Known limitations

- `TenantsPage` and `AdminAmenitiesPage` create modals have no Alert element, so create failures surface via `console.error` + the modal staying open (no visible message). Adding inline error text is a small follow-up.
- **Out of scope (backend work):** tokens in `localStorage` + WS query-string token (proper fix = httpOnly cookies / WS auth message); backend `?role=` filter; booking↔property join to avoid N per-property fetches on list pages.
