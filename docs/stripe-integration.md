# Stripe Integration — Architecture, Requirements & Threat Model

> **Umbrella issue:** #415 · **Phase:** 1/6 (#416)

## 1. Goals & MVP Scope

### In scope (MVP)
- One-time payments via **Stripe Checkout (hosted, card-only)** for paid online events (`event.is_paid = true`).
- Server-side price authority using integer smallest currency unit (`price_minor` / `amount_minor` + ISO-4217 lowercase `currency`).
- Idempotent webhook handling with raw-body HMAC signature verification and retry-safe error semantics.
- **Centralized entitlement gating:** `onlineLocation` is omitted by `EventModel.toClient({ canViewLocation })` across **all** event-returning endpoints (`GET /event/:id`, `GET /events`, `GET /new_events`, `GET /user_new_events`, and `GET /search`) unless the caller is the organiser or has a `succeeded` payment.
- User payment history and status lookup (owner-only).
- In-app notifications via `user_notifications` (extending `user_notifications_type_check` in #418).
- Feature flag (`STRIPE_ENABLED`) defaulting to `false` so deployments remain safe without keys.

### Out of scope (future phases)
- Delayed / asynchronous payment methods (if enabled later, handle `checkout.session.async_payment_succeeded` and `checkout.session.async_payment_failed`).
- Recurring subscriptions / memberships.
- Organiser payouts / marketplace splits (Stripe Connect).
- Tax calculation (Stripe Tax), coupons/promo codes, and multi-quantity ticketing.
- In-app saved card management / custom card inputs (hosted Checkout keeps PCI scope minimal — SAQ A).

---

## 2. Pricing, Currency & Lifecycle Policies

### Supported currencies (MVP allowlist)
All amounts are stored as **integers in the currency's smallest unit** (`price_minor` / `amount_minor`, avoiding `*_cents` so future zero-decimal currencies such as JPY stay accurate). DB enforces `currency ~ '^[a-z]{3}$'`.

| Currency | Smallest unit | Min (`price_minor`) | Max (`price_minor`) |
|---|---|---|---|
| `usd` (default) | cent | `50` ($0.50) | `10000000` ($100,000.00) |
| `eur` | cent | `50` (€0.50) | `10000000` (€100,000.00) |
| `gbp` | penny | `30` (£0.30) | `10000000` (£100,000.00) |
| `inr` | paisa | `5000` (₹50.00) | `100000000` (₹1,000,000.00) |

### Lifecycle rules

| Policy | Rule |
|---|---|
| Paid event constraint | When `is_paid = true`, `price_minor` must satisfy the currency's min/max bounds. |
| Free event | When `is_paid = false`, `price_minor = 0`; no Checkout required and `onlineLocation` is returned per normal auth rules. |
| Free → Paid transition | Existing `interested` / RSVP entries remain recorded, but unpaid non-organisers immediately lose access to `onlineLocation` until they complete Checkout. |
| Paid → Free transition | Existing `payments` rows are preserved immutably for history/audit; access opens to all authenticated users. **No automatic refunds** are triggered (organisers handle refunds manually via Stripe). |
| Event price edits after purchases | Changing `price_minor` affects only **new** Checkout sessions; existing `payments` retain their immutable `amount_minor` / `currency` snapshot. |
| Refunds (full vs partial) | `payments` tracks monotonic cumulative `amount_refunded_minor = GREATEST(amount_refunded_minor, $incoming)`. **Full refund** (`GREATEST(...) >= amount_minor`) transitions status to `refunded` and revokes event access. **Partial refund** updates `amount_refunded_minor` only, keeping status `succeeded` and retaining access. |
| Failed / abandoned Checkout | **Retry-in-session is allowed** for card Checkout: `payment_intent.payment_failed` transitions `pending` → `failed`, and a subsequent card retry in the same session can transition `failed` → `succeeded` (or `failed` → `expired` on timeout). A failed but still-unexpired Checkout session remains reusable; do not create another session until the existing session expires. A new row is created only after the prior session is expired or the prior payment was refunded. |
| Async / unpaid `completed` | MVP restricts Checkout to `payment_method_types: ['card']`. Webhook handler still checks `session.payment_status === 'paid'` before transitioning to `succeeded`. |

When a full refund arrives before the completion webhook, the verified refund is authoritative: transition `pending` or `failed` directly to `refunded`. A later completion event must preserve `refunded`. For a partial refund received first, record the cumulative refund amount and keep the current nonterminal status; completion can set `succeeded` only if the recorded cumulative refund is still less than the payment amount.

---

## 3. Payment State Machine

```mermaid
stateDiagram-v2
    [*] --> pending : Payment row inserted (pre-Stripe)
    pending --> succeeded : checkout.session.completed (payment_status='paid')
    pending --> failed : payment_intent.payment_failed
    pending --> expired : checkout.session.expired
    pending --> refunded : Full charge.refunded arrives first
    failed --> succeeded : Retry succeeds in same session
    failed --> expired : Session expires after failure
    failed --> refunded : Full charge.refunded arrives first
    succeeded --> refunded : charge.refunded (full refund only)
    expired --> [*]
    refunded --> [*]
```

- All webhook transitions check the **current** `payments.status` inside the DB transaction (`SELECT ... FOR UPDATE`). The refund amount is monotonic, and a full refund can move `pending` or `failed` directly to `refunded`; duplicate or out-of-order deliveries can never change `refunded` back to `succeeded` or `failed`. Emit a payment notification only when the transaction actually applies a state transition, so a late completion event cannot notify success after a full refund was already recorded.
- State transitions are driven **solely by verified Stripe webhooks** — never by client redirect query params.

---

## 4. Architecture & Flows

### Checkout & Webhook Sequence

```mermaid
sequenceDiagram
    actor User
    participant Client as React Client (@wtasnorg/ui)
    participant Nginx as Proxy (nginx)
    participant Server as Node Server (Express)
    participant DB as PostgreSQL
    participant Stripe as Stripe API

    User->>Client: Click "Pay & Join" (StripeCheckoutButton)
    Client->>Nginx: POST /api/payments/checkout-session { eventId }
    Nginx->>Server: Forward (Authorization: Bearer JWT + x-csrf-token)
    Server->>DB: Load event (price_minor, currency, is_paid)
    Server->>DB: Resolve user_profile.id & user_account.id -> stripe_customers
    Server->>DB: BEGIN and acquire per-user/event pg_advisory_xact_lock
    Server->>DB: Reject 409 if caller is organiser or already has status='succeeded'
    Server->>DB: Reuse active pending/failed row OR insert payments (status='pending', client_ref UUID), then COMMIT
    Server->>Stripe: checkout.sessions.create (idempotencyKey=client_ref, card-only, server price, client_reference_id, payment_intent_data.metadata)
    Stripe-->>Server: session.id, session.url
    Server->>DB: Update payments SET stripe_checkout_session_id = session.id, stripe_checkout_session_expires_at = session.expires_at
    Server-->>Client: { checkoutUrl, sessionId }
    Client->>Stripe: Redirect to hosted Checkout
    User->>Stripe: Complete payment
    Stripe->>Nginx: POST /api/webhooks/stripe (raw body + Stripe-Signature)
    Nginx->>Server: rewrite /api/... -> /webhooks/stripe (dedicated rate-limit zone)
    Server->>Server: Verify HMAC via stripe.webhooks.constructEvent
    Server->>DB: BEGIN: INSERT stripe_webhook_events ON CONFLICT DO NOTHING RETURNING event_id
    alt Duplicate event
        Server-->>Stripe: 200 OK (no-op)
    else New event
        Server->>DB: Lock payments row & apply valid monotonic transition
        Server->>DB: Insert notification only if payment state changed
        Server->>DB: COMMIT
        Server-->>Stripe: 200 OK
    end
    Note over Server,Stripe: On missing session or DB error -> ROLLBACK (removes event_id claim), log externally & return 500 so Stripe retries
    Stripe-->>Client: Redirect /payments/success?session_id=...
    Client->>Server: GET /api/payments/status/:sessionId (Bearer JWT, poll)
    Server->>DB: Verify ownership (user_profile_id) & return status
    Server-->>Client: { status: 'succeeded' }
```

### Key Middleware & Proxy Requirements
1. **`server/node-server-app/src/server.js`**
   - Mount `app.use("/webhooks/stripe", express.raw({ type: "application/json" }))` **immediately before** global `app.use(express.json())`. Express skips `express.json()` once a body parser has run, so `helmet`, CORS, `compression`, and `morgan` all still apply.
   - Add `"/webhooks/stripe"` to `csrfExemptRoutes` (authenticated strictly via `Stripe-Signature`).
   - Register the `POST /webhooks/stripe` handler in the normal handlers section.
2. **`proxy/nginx.conf`**
   - Public webhook URL: **`POST /api/webhooks/stripe`** → internal Node route: **`POST /webhooks/stripe`**.
   - Add a dedicated regex location (overriding the general `location /api/` rate limit) with `rewrite ^/api(/.*)$ $1 break;` (matching the auth location pattern) and generous burst headroom so Stripe retries are not dropped with `429`.
3. **Reuse existing infrastructure**
   - DB queries wrapped with `opossum` circuit breaker (`src/database/query.js`).
   - User-facing payment endpoints protected by `hybridAuthMiddleware` (**strictly `Authorization: Bearer <JWT>`**), `doubleCsrfProtection`, and `apiRateLimiter`.
   - Frontend reuses `@wtasnorg/ui` billing exports: `StripeCheckoutButton`, `CheckoutSummary`, `PaymentStatusAlert`, `InvoiceList`, `formatStripeAmount`, `formatCurrency`.

---

## 5. Planned Data Model (Phase 2 — #418)

### ID mapping convention
- `user_account.id` is the authentication identity → used as PK/FK in `stripe_customers.user_id`.
- `user_profile.id` is the domain/social identity → used in `event.organiser_id` and `payments.user_profile_id`.
- Always resolve `user_profile.id` from `req.user.userId` (`JOIN user_profile ON user_profile.user_id = user_account.id`) so the two IDs are never mixed.

### Tables & constraints
- **`event` (alter):**
  - `price_minor integer not null default 0` (check `>= 0`)
  - `currency varchar(3) not null default 'usd'` (check `currency ~ '^[a-z]{3}$'`)
  - optional `stripe_product_id varchar(128)`, `stripe_price_id varchar(128)`
  - check constraint: `(is_paid AND price_minor > 0) OR (NOT is_paid AND price_minor = 0)`
- **`stripe_customers`:**
  - `user_id bigint primary key references user_account(id)`
  - `stripe_customer_id varchar(128) not null unique`
  - `created_at timestamp not null default CURRENT_TIMESTAMP`
- **`payments`:**
  - `id bigserial primary key`
  - `user_profile_id bigint not null references user_profile(id)`
  - `event_id bigint not null references event(id)`
  - `client_reference_id uuid not null unique` (created before calling Stripe to prevent webhook races)
  - `stripe_checkout_session_id varchar(256) unique` (populated after `checkout.sessions.create`)
  - `stripe_checkout_session_expires_at timestamptz` (persist `session.expires_at` so stale pending attempts can be retired before creating a new one)
  - `stripe_payment_intent_id varchar(256)`
  - `amount_minor integer not null` (check `> 0`)
  - `amount_refunded_minor integer not null default 0` (check `>= 0 and amount_refunded_minor <= amount_minor`)
  - `currency varchar(3) not null` (check `currency ~ '^[a-z]{3}$'`)
  - `status varchar(32) not null` (check `status in ('pending', 'succeeded', 'failed', 'expired', 'refunded')`)
  - `created_at timestamp not null default CURRENT_TIMESTAMP`
  - `modified_at timestamp not null default CURRENT_TIMESTAMP`
  - Indexes: `(user_profile_id, created_at desc)` for history; `(event_id, user_profile_id, status)` for entitlement lookups
  - Partial unique index: `unique (event_id, user_profile_id) where status = 'succeeded'` (prevents duplicate active entitlements)
- **`stripe_webhook_events`** (atomic commit-on-success model — errors roll back the claim and are logged externally):
  - `event_id varchar(256) primary key` (Stripe event ID)
  - `type varchar(128) not null`
  - `processed_at timestamp not null default CURRENT_TIMESTAMP`
- **`user_notifications` (alter check constraint):**
  - Extend `user_notifications_type_check` to include `'payment_succeeded'`, `'payment_failed'`, and `'payment_refunded'`. Update `notificationModel.js` / UI if notification types are enumerated.

---

## 6. Planned API Contracts (Phase 3 — #421)

| Method & Public Path (Internal) | Auth / CSRF | Purpose |
|---|---|---|
| `POST /api/payments/checkout-session` (`/payments/checkout-session`) | Bearer JWT + CSRF | Create Checkout Session from DB price for `{ eventId }`; returns `{ sessionId, checkoutUrl }`. |
| `GET /api/payments/status/:sessionId` (`/payments/status/:sessionId`) | Bearer JWT (owner-only) | Return current payment status for the caller's session. |
| `GET /api/payments/history` (`/payments/history`) | Bearer JWT (owner-only) | Paginated list of caller's payment records. |
| `POST /api/webhooks/stripe` (`/webhooks/stripe`) | `Stripe-Signature` (CSRF-exempt, raw body) | Process `checkout.session.completed`, `checkout.session.expired`, `payment_intent.payment_failed`, `charge.refunded` using event-specific correlation below. |

### Webhook Correlation Rules
Checkout creation is serialized per `(user_profile_id, event_id)` with a PostgreSQL transaction-scoped advisory lock around the succeeded-entitlement check and active-row find-or-create. Every concurrent request then reuses the same pending or failed-but-unexpired row and its `client_reference_id`; a row whose persisted Checkout `expires_at` has passed is marked expired before a new row is created. Reusing a failed-but-unexpired session preserves its in-session retry path and avoids two payable sessions for one event. The Stripe call uses that stable `client_reference_id` as its `idempotencyKey`, so overlapping or retried Stripe calls return the same Checkout Session.

When calling `stripe.checkout.sessions.create`, always set both `client_reference_id` **and** `payment_intent_data.metadata.client_reference_id` (plus `payment_id`) so correlation exists immediately before any PaymentIntent failure can arrive:

| Webhook event | Primary lookup | Fallback lookup | Side effect |
|---|---|---|---|
| `checkout.session.completed` / `checkout.session.expired` | `stripe_checkout_session_id` (`session.id`) | `session.client_reference_id` | Persist `stripe_payment_intent_id` when present |
| `payment_intent.payment_failed` | `stripe_payment_intent_id` (`pi.id`) | `pi.metadata.client_reference_id` | Persist `stripe_payment_intent_id` (`pi.id`) |
| `charge.refunded` | `stripe_payment_intent_id` (`charge.payment_intent`) | Retrieve `stripe.paymentIntents.retrieve(charge.payment_intent)` and match `pi.metadata.client_reference_id` | Persist `stripe_payment_intent_id` if missing; set `amount_refunded_minor = GREATEST(amount_refunded_minor, $incoming)`; transition pending/failed/succeeded to `refunded` when that monotonic value `>= amount_minor` |

---

## 7. Threat Model & Mitigations

| Threat | Risk | Mitigation |
|---|---|---|
| **Price tampering** (client sends amount/currency) | Critical | Client sends only `eventId`. Server reads `price_minor` and `currency` from PostgreSQL and validates against currency allowlist bounds. |
| **Forged webhook / spoofed payment** | Critical | Verify `Stripe-Signature` using `stripe.webhooks.constructEvent(rawBody, sig, STRIPE_WEBHOOK_SECRET)`; reject invalid/missing signatures with `400`. |
| **Webhook replay / duplicate / out-of-order delivery** | High | Atomic single-transaction model: claim `event_id` with `INSERT INTO stripe_webhook_events (event_id, type) VALUES ($1, $2) ON CONFLICT (event_id) DO NOTHING RETURNING event_id`. Validate transitions under `SELECT ... FOR UPDATE`, keep `amount_refunded_minor` monotonic with `GREATEST(...)`, and let a full refund move pending/failed directly to refunded. On any error or missing payment row, `ROLLBACK` (releasing the claim), log externally, and return `500` so Stripe retries. |
| **Checkout → webhook race & duplicate charges** | High | Return `409 Conflict` if caller is organiser or already has a `succeeded` entitlement. Serialize active-row find-or-create under a per-user/event advisory lock, reusing pending or failed-but-unexpired sessions; persist the Checkout session expiry and pass the row's stable `client_reference_id` as Stripe's `idempotencyKey`. Propagate it to both Session and `payment_intent_data.metadata`. |
| **Fake redirect (`?status=paid`)** | High | Return page always polls `GET /payments/status/:sessionId` backed by DB state updated only by verified webhooks. |
| **`onlineLocation` leakage across endpoints** | High | Centralize gating in `EventModel.toClient({ canViewLocation })` with batched entitlement lookup across `GET /event/:id`, `GET /events`, `GET /new_events`, `GET /user_new_events`, and `GET /search`. Add tests specifically asserting `GET /search` omits `onlineLocation` for unpaid paid events. |
| **IDOR on payment status/history** | High | Scope all reads with `WHERE user_profile_id = $callerProfileId`; return `404` for non-owned records. Keep `user_account.id` vs `user_profile.id` explicit. |
| **Secret / PCI data exposure** | Critical | Use hosted Checkout (no card PAN/CVV touches our server). Keep `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` in gitignored `.env` only; never log secrets or full payloads. |
| **Checkout spam / DoS** | Medium | Apply `apiRateLimiter` on `POST /payments/checkout-session`; give `/api/webhooks/stripe` a dedicated nginx zone so legitimate retries succeed. |
| **Partial failure / Stripe outage** | Medium | Wrap outbound Stripe API calls with timeouts and `opossum` circuit breaker; disable cleanly when `STRIPE_ENABLED=false`. |

---

## 8. Rollout & Verification Plan

1. **#418 (DB):** Add schema, constraints, indexes, models, DB helpers, unit tests, pass `sql-lint.sh --execute`.
2. **#421 (Server):** Install `stripe`, wire `app.use("/webhooks/stripe", express.raw(...))` before `express.json()`, implement endpoints, idempotent transactional webhooks, centralized `onlineLocation` gating, and Jest tests (including `GET /search` non-leakage).
3. **#419 (Client):** Wire `@wtasnorg/ui` billing components, pricing fields in `Event.jsx`, return routes, and payment history in `UserAccount.jsx`.
4. **#417 (QA/Security):** Full unit tests + Stripe test-mode E2E using Stripe CLI (`stripe listen --forward-to`).
5. **#420 (Ops):** Env templates, startup validation, `proxy/nginx.conf` regex rewrite, test-mode → live-mode rollout runbook.

---

## 9. Operations Runbook (#420)

### Environment variables and safe defaults

`server/node-server-app/local.env` and `docker.env` are templates only. Both keep
`STRIPE_ENABLED=false` and blank credentials by default. The server logs that
Stripe is disabled at startup unless the flag is exactly `true` and both
`STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` are present. Missing keys while
enabled produce a warning and leave payment endpoints returning `503` in
development; they do not prevent local startup. In production, the same
misconfiguration fails startup so a rollout cannot silently serve unavailable
payment routes. `FRONTEND_URL` controls the Checkout success and cancel
redirects. Never put real credentials in either tracked template; put
development credentials in the gitignored `.env` and production credentials in
the deployment secret store.

| Variable | Default | Purpose |
|---|---|---|
| `STRIPE_ENABLED` | `false` | Explicit feature switch for payment routes. |
| `STRIPE_SECRET_KEY` | empty | Server-side Stripe API key; use `sk_test_...` in test environments. |
| `STRIPE_WEBHOOK_SECRET` | empty | Signing secret for the configured endpoint or Stripe CLI listener (`whsec_...`). |
| `FRONTEND_URL` | `https://meet.online` in Docker | Checkout success and cancel redirect origin. |
| `RATE_LIMIT_WEBHOOK_WINDOW_MS` | `60000` | Webhook application rate-limit window. |
| `RATE_LIMIT_WEBHOOK_MAX` | `600` | Webhook requests allowed per application window. |

### Local development with Stripe CLI

1. Copy `server/node-server-app/local.env` to the ignored
   `server/node-server-app/.env`. Keep `STRIPE_ENABLED=false` until a test-mode
   Stripe account is ready. Set `STRIPE_ENABLED=true`, `STRIPE_SECRET_KEY` to
   an `sk_test_...` key, and `FRONTEND_URL` to the local client origin.
2. Authenticate the [Stripe CLI](https://docs.stripe.com/stripe-cli) with the
   test account, then start the backend.
3. Forward only the webhook types handled by this MVP. The CLI prints a
   `whsec_...` signing secret; put that value in the ignored `.env` and restart
   the backend so startup validation sees it.

   ```sh
   stripe listen \
     --events checkout.session.completed,checkout.session.expired,payment_intent.payment_failed,charge.refunded \
     --forward-to http://localhost:9006/webhooks/stripe
   ```

4. Create a paid test event and complete a hosted Checkout with a Stripe test
   card. Confirm the webhook delivery is `200`, the payment status changes only
   after the webhook, the event location becomes visible to the buyer, and the
   payment appears in `/payments/history`. Confirm organiser and unpaid-user
   access remains gated.
5. To exercise the receiver without a full purchase, use Stripe CLI test
   fixtures such as `stripe trigger checkout.session.completed`. A synthetic
   fixture might not correlate to a local payment, so a `500` for an unmatched
   event is expected; use a real test Checkout for end-to-end entitlement
   verification.

### Staging and production rollout

1. Deploy with `STRIPE_ENABLED=false`; verify normal startup, health checks,
   event browsing, and the `503` response from payment endpoints.
2. In the Stripe test-mode Dashboard, register
   `https://<staging-host>/api/webhooks/stripe` with these events:
   `checkout.session.completed`, `checkout.session.expired`,
   `payment_intent.payment_failed`, and `charge.refunded`. Store the endpoint's
   signing secret separately from the API key.
3. Set test-mode secrets in the staging secret store, `FRONTEND_URL` to the
   staging client, and `STRIPE_ENABLED=true`. Restart and confirm the startup
   log reports payments enabled. Run successful checkout, failed/expired
   checkout, full refund, and replayed-event checks before rollout approval.
4. For production, create a production-mode webhook endpoint first, then store
   its `whsec_...` together with the production `sk_live_...` key. Update
   `FRONTEND_URL` to the production origin, confirm the four event types and
   HTTPS endpoint, deploy with the flag still false, and enable it only after
   the release is healthy. Never reuse a test-mode signing secret in live mode.
5. To roll back, set `STRIPE_ENABLED=false` and restart the server. This disables
   checkout and webhook processing without changing existing payment records;
   review any in-flight Stripe deliveries before re-enabling.

### Webhook monitoring and replay

Monitor application logs and edge/backend metrics for non-`2xx` responses on
`/api/webhooks/stripe`, especially sustained `5xx` and `429` responses, and
compare them with Stripe Dashboard webhook delivery failures. A webhook event
claim and its payment side effects commit in the same transaction, so a `500`
does not leave a processed claim behind. `stripe_webhook_events` is a dedupe
record, not a payload queue or a dead-letter store. If delivery keeps failing,
first fix the underlying configuration or database problem, then replay the
event from the Stripe Dashboard's delivery view or with
`stripe events resend evt_... --webhook-endpoint=we_...` for a registered
endpoint. For local forwarding, use `stripe events resend evt_...` while
`stripe listen` is running. Check the retried delivery and resulting payment
row before considering recovery complete. Events that cannot be recovered from
Stripe's available event history require manual reconciliation against the
Stripe payment/refund record; do not insert a success state based on a browser
redirect.

### Key rotation and refunds

For key rotation, create or roll the replacement key in the Stripe Dashboard,
update the secret store, restart the backend, and verify a test transaction and
webhook before revoking the old key. Rotate the webhook signing secret by
updating the endpoint secret and deployment secret together; during Stripe's
overlap window, use the Stripe endpoint's supported multiple active secrets if
available, then remove the old secret after successful deliveries. Never print
keys or signing secrets in deployment logs.

Issue refunds from Stripe Dashboard or an authorized Stripe workflow. The
`charge.refunded` webhook is authoritative for local state: partial refunds
record the cumulative amount and keep access; a full refund changes status to
`refunded` and revokes access. Verify the webhook delivery, local payment
history, and entitlement after each refund. If a refund succeeded in Stripe but
its webhook delivery failed, replay the event and reconcile the Stripe refund
object with `amount_refunded_minor` before closing the incident.

---

## 10. QA and Security Checklist (#417)

### Automated checks

Run the repository test targets from the root:

```sh
./scripts/test.sh server --execute
./scripts/test.sh client --execute
```

The Jest/Vitest coverage verifies that Checkout uses the event's server-side
price, invalid or missing webhook signatures are rejected before DB access,
duplicate webhook IDs do not repeat side effects, webhook state transitions
are monotonic, refund correlation performs Stripe I/O before opening its DB
transaction, payment routes enforce ownership, and event/search responses hide
paid locations until entitlement. Client tests cover payment actions, polling
the owner-scoped status endpoint, event gating, and account payment history.

### Security review points

- The browser sends only an event ID for Checkout. It never chooses the amount,
  currency, payment status, or entitlement.
- Payment status/history are read through the authenticated, owner-scoped
  endpoints. Redirect query parameters never grant access.
- Checkout uses Stripe-hosted card entry. The application does not receive or
  store card numbers or security codes.
- Never log API keys, webhook signing secrets, raw card data, or full webhook
  payloads. Treat the Stripe event ID and payment row ID as support references.
- Webhooks require a valid `Stripe-Signature`, use the raw body, and commit the
  event claim with its DB side effects in one transaction.
- Checkout endpoints are authenticated and rate-limited. The public webhook
  has a dedicated application and nginx rate limit.
- Run `npm audit --audit-level=high` in both `server/node-server-app` and
  `client/react-client-app`; investigate any high or critical result before
  enabling live payments.

### Stripe test-mode end-to-end sign-off

This is a manual staging check because a real Stripe test account, endpoint
secret, and Stripe CLI login are required. Keep it in test mode and do not use
production credentials. Start the listener and configure the printed signing
secret as described in §9, then verify each case against the Stripe Dashboard
and application DB/API:

1. Complete a hosted Checkout with a Stripe test card. Confirm the payment is
   pending until the verified webhook arrives, then succeeded, and only then
   can the buyer see the event location.
2. Cancel Checkout. Confirm the cancel page does not claim success and the
   buyer still cannot see the paid location.
3. Use Stripe's documented declined test card. Confirm the payment becomes
   failed, a failure notification is recorded, and retry remains possible.
4. Resend the same successful event with Stripe CLI. Confirm the duplicate is
   acknowledged without a second payment transition or notification.
5. Refund a test payment in Stripe. Confirm a partial refund preserves access
   and a full refund changes the payment to refunded and revokes access.
6. Attempt payment status/history lookup as a different account. Confirm the
   foreign payment is not returned.

Record the Stripe test event IDs and outcome in the issue or deployment
checklist. The checklist remains unsigned until those live test-mode steps have
been performed; unit tests are not a substitute for a real Stripe delivery.
