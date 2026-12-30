# Stripe Integration — Architecture, Requirements & Threat Model

> **Umbrella issue:** #415 · **Phase:** 1/6 (#416)

## 1. Goals & MVP Scope

### In scope (MVP)
- One-time payments via **Stripe Checkout (hosted)** for paid online events (`event.is_paid = true`).
- Server-side price authority (integer smallest currency unit, `price_cents` + ISO `currency`).
- Idempotent webhook handling with raw-body HMAC signature verification.
- Entitlement gating: `event.online_location` is hidden from unpaid non-organisers when `event.is_paid = true`.
- User payment history and status lookup (owner-only).
- In-app notifications via existing `user_notifications` table.
- Feature flag (`STRIPE_ENABLED`) defaulting to `false` so deployments remain safe without keys.

### Out of scope (future phases)
- Recurring subscriptions / memberships.
- Organiser payouts / marketplace splits (Stripe Connect).
- Tax calculation (Stripe Tax), coupons/promo codes, and multi-quantity ticketing.
- In-app saved card management / custom card inputs (hosted Checkout keeps PCI scope minimal — SAQ A).

---

## 2. Pricing, Currency & Lifecycle Policies

| Policy | Rule |
|---|---|
| Storage format | Integer smallest currency unit (`price_cents >= 0`), ISO-4217 lowercase 3-letter `currency` (default `'usd'`). |
| Paid event constraint | When `is_paid = true`, `price_cents` must be `> 0` and meet Stripe minimum for currency (e.g., `50` cents for USD). |
| Free event | When `is_paid = false`, `price_cents = 0`; no Checkout required and `online_location` behaves as today. |
| Refunds | Organiser or admin triggers refund via Stripe Dashboard (MVP) or future API; `charge.refunded` webhook transitions payment to `refunded` and revokes event access. |
| Failed / abandoned Checkout | `checkout.session.expired` → `expired`; `payment_intent.payment_failed` → `failed`. User may start a new Checkout session. |
| Event edits after purchases | Changing `price_cents` affects only **new** Checkout sessions; existing `payments` retain their immutable `amount_cents` / `currency` snapshot. |

---

## 3. Payment State Machine

```mermaid
stateDiagram-v2
    [*] --> pending : Checkout session created
    pending --> succeeded : checkout.session.completed
    pending --> failed : payment_intent.payment_failed
    pending --> expired : checkout.session.expired
    succeeded --> refunded : charge.refunded
    failed --> [*]
    expired --> [*]
    refunded --> [*]
```

Transitions are **monotonic** and driven **solely by verified Stripe webhooks** (never by client redirect query params).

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
    Nginx->>Server: Forward (auth cookie + CSRF token)
    Server->>DB: Load event (price_cents, currency, is_paid)
    Server->>DB: Get/create stripe_customers mapping
    Server->>Stripe: checkout.sessions.create (server price)
    Stripe-->>Server: session.id, session.url
    Server->>DB: Insert payments (status='pending')
    Server-->>Client: { checkoutUrl, sessionId }
    Client->>Stripe: Redirect to hosted Checkout
    User->>Stripe: Complete payment
    Stripe->>Nginx: POST /api/webhooks/stripe (raw body + Stripe-Signature)
    Nginx->>Server: Forward raw body (dedicated rate-limit zone)
    Server->>Server: Verify HMAC via stripe.webhooks.constructEvent
    Server->>DB: Record stripe_webhook_events.event_id (idempotency)
    Server->>DB: Update payments.status = 'succeeded'
    Server->>DB: Insert user_notifications entry
    Server-->>Stripe: 200 OK
    Stripe-->>Client: Redirect /payments/success?session_id=...
    Client->>Server: GET /api/payments/status/:sessionId (poll)
    Server->>DB: Verify ownership & return status
    Server-->>Client: { status: 'succeeded' }
```

### Key Middleware & Proxy Requirements
1. **`server/node-server-app/src/server.js`**
   - Mount `POST /webhooks/stripe` with `express.raw({ type: "application/json" })` **before** global `app.use(express.json())`.
   - Add `"/webhooks/stripe"` to `csrfExemptRoutes` (authenticated strictly via `Stripe-Signature`).
2. **`proxy/nginx.conf`**
   - Add a dedicated location for `/api/webhooks/stripe` with generous rate-limit burst so Stripe retry bursts are not dropped with `429`.
3. **Reuse existing infrastructure**
   - DB queries wrapped with `opossum` circuit breaker (`src/database/query.js`).
   - User-facing payment endpoints protected by `hybridAuthMiddleware`, `doubleCsrfProtection`, and `apiRateLimiter`.
   - Frontend reuses `@wtasnorg/ui` billing exports: `StripeCheckoutButton`, `CheckoutSummary`, `PaymentStatusAlert`, `InvoiceList`, `formatStripeAmount`, `formatCurrency`.

---

## 5. Planned Data Model (Phase 2 — #418)

- **`event` (alter):** add `price_cents integer not null default 0`, `currency varchar(3) not null default 'usd'`, optional `stripe_product_id`, `stripe_price_id`, check `(not is_paid or price_cents > 0)`.
- **`stripe_customers`:** `user_id` (PK/FK → `user_account.id`), `stripe_customer_id` (unique), `created_at`.
- **`payments`:** `id` (PK), `user_profile_id` (FK), `event_id` (FK), `stripe_checkout_session_id` (unique), `stripe_payment_intent_id`, `amount_cents`, `currency`, `status`, `created_at`, `modified_at`.
- **`stripe_webhook_events`:** `event_id` (PK — Stripe event ID), `type`, `processed_at`.

---

## 6. Planned API Contracts (Phase 3 — #421)

| Method & Path | Auth / CSRF | Purpose |
|---|---|---|
| `POST /payments/checkout-session` | JWT + CSRF | Create Checkout Session from DB price for `{ eventId }`; returns `{ sessionId, checkoutUrl }`. |
| `GET /payments/status/:sessionId` | JWT (owner-only) | Return current payment status for the caller's session. |
| `GET /payments/history` | JWT (owner-only) | Paginated list of caller's payment records. |
| `POST /webhooks/stripe` | `Stripe-Signature` (CSRF-exempt, raw body) | Process `checkout.session.completed`, `checkout.session.expired`, `payment_intent.payment_failed`, `charge.refunded`. |

---

## 7. Threat Model & Mitigations

| Threat | Risk | Mitigation |
|---|---|---|
| **Price tampering** (client sends amount/currency) | Critical | Client sends only `eventId`. Server reads `price_cents` and `currency` from PostgreSQL and passes them to Stripe. |
| **Forged webhook / spoofed payment** | Critical | Verify `Stripe-Signature` using `stripe.webhooks.constructEvent(rawBody, sig, STRIPE_WEBHOOK_SECRET)`; reject invalid/missing signatures with `400`. |
| **Webhook replay / duplicate delivery** | High | Insert `stripe_webhook_events.event_id` (primary key) inside a transaction; duplicates return `200 OK` without double-processing. |
| **Fake redirect (`?status=paid`)** | High | Return page always polls `GET /payments/status/:sessionId` backed by DB state updated only by verified webhooks. |
| **`onlineLocation` leakage on paid events** | High | `eventHandler.js` omits `onlineLocation` unless caller is `organiser_id` or has a `succeeded` payment for `event_id`. |
| **IDOR on payment status/history** | High | Scope all reads with `WHERE user_profile_id = $callerProfileId`; return `404` for non-owned records. |
| **Secret / PCI data exposure** | Critical | Use hosted Checkout (no card PAN/CVV ever touches our server). Keep `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` in gitignored `.env` only; never log secrets or full payloads. |
| **Checkout spam / DoS** | Medium | Apply `apiRateLimiter` on `POST /payments/checkout-session`; give `/webhooks/stripe` a dedicated nginx zone so legitimate retries succeed. |
| **Partial failure / Stripe outage** | Medium | Wrap outbound Stripe API calls with timeouts and `opossum` circuit breaker; disable cleanly when `STRIPE_ENABLED=false`. |

---

## 8. Rollout & Verification Plan

1. **#418 (DB):** Add schema, models, DB helpers, unit tests, pass `sql-lint.sh --execute`.
2. **#421 (Server):** Install `stripe`, wire raw-body webhook before `express.json()`, implement endpoints & `onlineLocation` gating, add Jest tests.
3. **#419 (Client):** Wire `@wtasnorg/ui` billing components, pricing fields in `Event.jsx`, return routes, and payment history in `UserAccount.jsx`.
4. **#417 (QA/Security):** Full unit tests + Stripe test-mode E2E using Stripe CLI (`stripe listen --forward-to`).
5. **#420 (Ops):** Env templates, startup validation, `proxy/nginx.conf`, test-mode → live-mode rollout runbook.
