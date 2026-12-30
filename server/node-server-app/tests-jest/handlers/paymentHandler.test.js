import { describe, it, expect, jest, beforeEach } from "@jest/globals";

const mockPool = { connect: jest.fn(), query: jest.fn() };
const mockReserveCheckoutPayment = jest.fn();
const mockMarkCheckoutAttemptExpired = jest.fn();
const mockGetStripeCustomerByUserId = jest.fn();
const mockUpsertStripeCustomer = jest.fn();
const mockAttachCheckoutSession = jest.fn();
const mockGetPaymentBySessionIdForUser = jest.fn();
const mockGetEventById = jest.fn();
const mockGetUserProfileByUserId = jest.fn();
const mockClaimWebhookEvent = jest.fn();
const mockCreateNotification = jest.fn();
const mockConstructEvent = jest.fn();
const mockStripePaymentIntentRetrieve = jest.fn();
const mockStripe = {
    customers: { create: jest.fn() },
    checkout: { sessions: { create: jest.fn(), retrieve: jest.fn() } },
    webhooks: { constructEvent: mockConstructEvent },
    paymentIntents: { retrieve: mockStripePaymentIntentRetrieve },
};
const mockWithStripeCircuitBreaker = jest.fn((call) => call());
let stripeEnabled = true;

jest.unstable_mockModule("../../src/database/db.js", () => ({ pool: mockPool }));
jest.unstable_mockModule("../../src/database/payment.js", () => ({
    attachCheckoutSession: mockAttachCheckoutSession,
    getPaymentBySessionIdForUser: mockGetPaymentBySessionIdForUser,
    getPaymentHistoryForUser: jest.fn(),
    getStripeCustomerByUserId: mockGetStripeCustomerByUserId,
    markCheckoutAttemptExpired: mockMarkCheckoutAttemptExpired,
    reserveCheckoutPayment: mockReserveCheckoutPayment,
    upsertStripeCustomer: mockUpsertStripeCustomer,
}));
jest.unstable_mockModule("../../src/database/stripe_webhook_events.js", () => ({ claimWebhookEvent: mockClaimWebhookEvent }));
jest.unstable_mockModule("../../src/database/notification.js", () => ({ createNotification: mockCreateNotification }));
jest.unstable_mockModule("../../src/database/event.js", () => ({ getEventById: mockGetEventById }));
jest.unstable_mockModule("../../src/database/user_profile.js", () => ({ getUserProfileByUserId: mockGetUserProfileByUserId }));
jest.unstable_mockModule("../../src/middlewares/hybridAuthMiddleware.js", () => ({ hybridAuthMiddleware: jest.fn() }));
jest.unstable_mockModule("../../src/middlewares/rateLimitMiddleware.js", () => ({
    apiRateLimiter: jest.fn(),
    webhookRateLimiter: jest.fn(),
}));
jest.unstable_mockModule("../../src/utils/stripe.js", () => ({
    getStripeClient: () => mockStripe,
    getStripeWebhookSecret: () => "whsec_test",
    isStripeEnabled: () => stripeEnabled,
    withStripeCircuitBreaker: mockWithStripeCircuitBreaker,
}));

const { checkoutSessionPOST, paymentStatusGET, stripeWebhookPOST } = await import("../../src/handlers/paymentHandler.js");

function responseRecorder() {
    return {
        statusCode: null,
        body: null,
        status(code) { this.statusCode = code; return this; },
        json(body) { this.body = body; return this; },
    };
}

describe("payment checkout handler", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        stripeEnabled = true;
        mockPool.query.mockResolvedValue({ rowCount: 0, rows: [] });
        mockPool.connect.mockResolvedValue({
            query: jest.fn().mockResolvedValue({ rowCount: 0, rows: [] }),
            release: jest.fn(),
        });
        mockClaimWebhookEvent.mockResolvedValue(true);
        mockCreateNotification.mockResolvedValue({ id: 1 });
        mockConstructEvent.mockReset();
        mockStripePaymentIntentRetrieve.mockReset();
        mockGetUserProfileByUserId.mockResolvedValue({ id: 41 });
        mockGetEventById.mockResolvedValue({
            id: 8,
            title: "Paid event",
            organiserId: 9,
            isPaid: true,
            priceMinor: 2500,
            currency: "usd",
        });
        mockReserveCheckoutPayment.mockResolvedValue({
            alreadyEntitled: false,
            payment: {
                id: 71,
                clientReferenceId: "ref-stable-71",
                amountMinor: 2500,
                currency: "usd",
            },
        });
        mockGetStripeCustomerByUserId.mockResolvedValue({ stripeCustomerId: "cus_1" });
        mockStripe.checkout.sessions.create.mockResolvedValue({
            id: "cs_1",
            url: "https://checkout.stripe.test/cs_1",
            expires_at: 1900000000,
        });
        mockAttachCheckoutSession.mockResolvedValue({ id: 71 });
    });

    it("uses the event price and stable payment reference for Stripe Checkout", async () => {
        const req = { body: { eventId: 8 }, user: { userId: 12 } };
        const res = responseRecorder();

        await checkoutSessionPOST(req, res);

        expect(res.statusCode).toBe(201);
        expect(mockStripe.checkout.sessions.create).toHaveBeenCalledWith(
            expect.objectContaining({
                mode: "payment",
                payment_method_types: ["card"],
                client_reference_id: "ref-stable-71",
                line_items: [{
                    quantity: 1,
                    price_data: expect.objectContaining({ unit_amount: 2500, currency: "usd" }),
                }],
            }),
            { idempotencyKey: "ref-stable-71" }
        );
        expect(mockAttachCheckoutSession).toHaveBeenCalledWith(71, "cs_1", new Date(1900000000 * 1000));
        expect(res.body.checkoutUrl).toBe("https://checkout.stripe.test/cs_1");
    });

    it("rejects invalid event identifiers before reserving a payment", async () => {
        const res = responseRecorder();

        await checkoutSessionPOST({ body: { eventId: "8;DROP TABLE" }, user: { userId: 12 } }, res);

        expect(res.statusCode).toBe(400);
        expect(mockReserveCheckoutPayment).not.toHaveBeenCalled();
    });

    it("fails closed while Stripe payments are disabled", async () => {
        stripeEnabled = false;
        const res = responseRecorder();

        await checkoutSessionPOST({ body: { eventId: 8 }, user: { userId: 12 } }, res);

        expect(res.statusCode).toBe(503);
        expect(mockReserveCheckoutPayment).not.toHaveBeenCalled();
    });

    it("does not return a successful response when Stripe omits the Checkout URL", async () => {
        mockStripe.checkout.sessions.create.mockResolvedValue({ id: "cs_without_url" });
        const res = responseRecorder();

        await checkoutSessionPOST({ body: { eventId: 8 }, user: { userId: 12 } }, res);

        expect(res.statusCode).toBe(502);
        expect(mockAttachCheckoutSession).not.toHaveBeenCalled();
    });

    it("bounds stale Checkout Session refresh attempts", async () => {
        mockReserveCheckoutPayment.mockResolvedValue({
            alreadyEntitled: false,
            payment: {
                id: 71,
                clientReferenceId: "ref-stable-71",
                stripeCheckoutSessionId: "cs_expired",
                amountMinor: 2500,
                currency: "usd",
            },
        });
        mockStripe.checkout.sessions.retrieve.mockResolvedValue({ status: "expired" });
        const res = responseRecorder();

        await checkoutSessionPOST({ body: { eventId: 8 }, user: { userId: 12 } }, res);

        expect(res.statusCode).toBe(502);
        expect(mockReserveCheckoutPayment).toHaveBeenCalledTimes(3);
        expect(mockMarkCheckoutAttemptExpired).toHaveBeenCalledTimes(3);
        expect(mockStripe.checkout.sessions.create).not.toHaveBeenCalled();
    });

    it("rejects an empty payment session ID before querying the database", async () => {
        const res = responseRecorder();

        await paymentStatusGET({ params: { sessionId: "  " }, user: { userId: 12 } }, res);

        expect(res.statusCode).toBe(400);
        expect(mockGetPaymentBySessionIdForUser).not.toHaveBeenCalled();
    });

    it("returns 404 for a session that is not owned by the caller", async () => {
        mockGetPaymentBySessionIdForUser.mockResolvedValue(null);
        const res = responseRecorder();

        await paymentStatusGET({ params: { sessionId: "cs_foreign" }, user: { userId: 12 } }, res);

        expect(res.statusCode).toBe(404);
        expect(mockGetPaymentBySessionIdForUser).toHaveBeenCalledWith("cs_foreign", 41);
    });

    it("retrieves refund metadata before opening the webhook transaction", async () => {
        const order = [];
        const paymentRow = {
            id: 71,
            user_profile_id: 41,
            event_id: 8,
            client_reference_id: "ref-stable-71",
            amount_minor: 2500,
            amount_refunded_minor: 0,
            currency: "usd",
            status: "pending",
        };
        mockPool.query.mockImplementation(async () => {
            order.push("preflight-db");
            return { rowCount: 0, rows: [] };
        });
        mockStripePaymentIntentRetrieve.mockImplementation(async () => {
            order.push("stripe-retrieve");
            return { metadata: { client_reference_id: "ref-stable-71" } };
        });
        const client = {
            query: jest.fn(async (query) => {
                if (query.includes("SELECT * FROM public.payments")) {
                    if (query.includes("client_reference_id")) return { rowCount: 1, rows: [paymentRow] };
                    return { rowCount: 0, rows: [] };
                }
                if (query.includes("UPDATE public.payments")) {
                    return { rowCount: 1, rows: [{
                        ...paymentRow,
                        stripe_payment_intent_id: "pi_1",
                        amount_refunded_minor: 2500,
                        status: "refunded",
                    }] };
                }
                return { rowCount: 0, rows: [] };
            }),
            release: jest.fn(),
        };
        mockPool.connect.mockImplementation(async () => {
            order.push("connect");
            return client;
        });
        mockConstructEvent.mockReturnValue({
            id: "evt_refund_1",
            type: "charge.refunded",
            data: { object: { payment_intent: "pi_1", amount_refunded: 2500 } },
        });
        const res = responseRecorder();

        await stripeWebhookPOST({
            body: Buffer.from("{}"),
            headers: { "stripe-signature": "sig_test" },
        }, res);

        expect(res.statusCode).toBe(200);
        expect(order).toEqual(["preflight-db", "stripe-retrieve", "connect"]);
    });

    it("rejects an invalid webhook signature before opening a database connection", async () => {
        mockConstructEvent.mockImplementation(() => { throw new Error("signature verification failed"); });
        const res = responseRecorder();

        await stripeWebhookPOST({ body: Buffer.from("{}"), headers: { "stripe-signature": "invalid" } }, res);

        expect(res.statusCode).toBe(400);
        expect(mockPool.connect).not.toHaveBeenCalled();
    });

    it("rejects a missing webhook signature before opening a database connection", async () => {
        mockConstructEvent.mockImplementation(() => { throw new Error("signature header is missing"); });
        const res = responseRecorder();

        await stripeWebhookPOST({ body: Buffer.from("{}"), headers: {} }, res);

        expect(res.statusCode).toBe(400);
        expect(mockConstructEvent).toHaveBeenCalledWith(Buffer.from("{}"), undefined, "whsec_test");
        expect(mockPool.connect).not.toHaveBeenCalled();
    });

    it("commits duplicate webhook IDs without reapplying payment updates", async () => {
        mockClaimWebhookEvent.mockResolvedValue(false);
        mockConstructEvent.mockReturnValue({
            id: "evt_duplicate",
            type: "checkout.session.completed",
            data: { object: { id: "cs_1", client_reference_id: "ref-stable-71", payment_status: "paid" } },
        });
        const client = {
            query: jest.fn().mockResolvedValue({ rowCount: 0, rows: [] }),
            release: jest.fn(),
        };
        mockPool.connect.mockResolvedValue(client);
        const res = responseRecorder();

        await stripeWebhookPOST({ body: Buffer.from("{}"), headers: { "stripe-signature": "sig_test" } }, res);

        expect(res.statusCode).toBe(200);
        expect(client.query.mock.calls.map(([query]) => query)).toEqual(["BEGIN", "COMMIT"]);
        expect(mockCreateNotification).not.toHaveBeenCalled();
    });

    it("applies a paid Checkout completion as a succeeded payment", async () => {
        const paymentRow = {
            id: 71,
            user_profile_id: 41,
            event_id: 8,
            client_reference_id: "ref-stable-71",
            stripe_checkout_session_id: "cs_1",
            amount_minor: 2500,
            amount_refunded_minor: 0,
            currency: "usd",
            status: "pending",
            created_at: "2026-01-01T00:00:00Z",
            modified_at: "2026-01-01T00:00:00Z",
        };
        const client = {
            query: jest.fn(async (query, values) => {
                if (query.includes("SELECT * FROM public.payments")) return { rowCount: 1, rows: [paymentRow] };
                if (query.includes("UPDATE public.payments")) {
                    expect(values[1]).toBe("succeeded");
                    return { rowCount: 1, rows: [{ ...paymentRow, status: "succeeded", stripe_payment_intent_id: "pi_1" }] };
                }
                return { rowCount: 0, rows: [] };
            }),
            release: jest.fn(),
        };
        mockPool.connect.mockResolvedValue(client);
        mockConstructEvent.mockReturnValue({
            id: "evt_completed",
            type: "checkout.session.completed",
            data: {
                object: {
                    id: "cs_1",
                    client_reference_id: "ref-stable-71",
                    payment_intent: "pi_1",
                    payment_status: "paid",
                    amount_total: 2500,
                    currency: "usd",
                },
            },
        });
        const res = responseRecorder();

        await stripeWebhookPOST({ body: Buffer.from("{}"), headers: { "stripe-signature": "sig_test" } }, res);

        expect(res.statusCode).toBe(200);
        expect(mockCreateNotification).toHaveBeenCalledWith(expect.objectContaining({ type: "payment_succeeded" }), client);
    });

    it("applies a PaymentIntent failure as a failed payment", async () => {
        const paymentRow = {
            id: 71,
            user_profile_id: 41,
            event_id: 8,
            client_reference_id: "ref-stable-71",
            amount_minor: 2500,
            amount_refunded_minor: 0,
            currency: "usd",
            status: "pending",
            created_at: "2026-01-01T00:00:00Z",
            modified_at: "2026-01-01T00:00:00Z",
        };
        const client = {
            query: jest.fn(async (query, values) => {
                if (query.includes("SELECT * FROM public.payments")) return { rowCount: 1, rows: [paymentRow] };
                if (query.includes("UPDATE public.payments")) {
                    expect(values[1]).toBe("failed");
                    return { rowCount: 1, rows: [{ ...paymentRow, status: "failed", stripe_payment_intent_id: "pi_1" }] };
                }
                return { rowCount: 0, rows: [] };
            }),
            release: jest.fn(),
        };
        mockPool.connect.mockResolvedValue(client);
        mockConstructEvent.mockReturnValue({
            id: "evt_failed",
            type: "payment_intent.payment_failed",
            data: { object: { id: "pi_1", metadata: { client_reference_id: "ref-stable-71" } } },
        });
        const res = responseRecorder();

        await stripeWebhookPOST({ body: Buffer.from("{}"), headers: { "stripe-signature": "sig_test" } }, res);

        expect(res.statusCode).toBe(200);
        expect(mockCreateNotification).toHaveBeenCalledWith(expect.objectContaining({ type: "payment_failed" }), client);
    });

    it("expires a pending payment when Stripe expires its Checkout Session", async () => {
        const paymentRow = {
            id: 71,
            user_profile_id: 41,
            event_id: 8,
            client_reference_id: "ref-stable-71",
            stripe_checkout_session_id: "cs_1",
            amount_minor: 2500,
            amount_refunded_minor: 0,
            currency: "usd",
            status: "pending",
            created_at: "2026-01-01T00:00:00Z",
            modified_at: "2026-01-01T00:00:00Z",
        };
        const client = {
            query: jest.fn(async (query, values) => {
                if (query.includes("SELECT * FROM public.payments")) return { rowCount: 1, rows: [paymentRow] };
                if (query.includes("UPDATE public.payments")) {
                    expect(values[1]).toBe("expired");
                    return { rowCount: 1, rows: [{ ...paymentRow, status: "expired" }] };
                }
                return { rowCount: 0, rows: [] };
            }),
            release: jest.fn(),
        };
        mockPool.connect.mockResolvedValue(client);
        mockConstructEvent.mockReturnValue({
            id: "evt_expired",
            type: "checkout.session.expired",
            data: { object: { id: "cs_1", client_reference_id: "ref-stable-71" } },
        });
        const res = responseRecorder();

        await stripeWebhookPOST({ body: Buffer.from("{}"), headers: { "stripe-signature": "sig_test" } }, res);

        expect(res.statusCode).toBe(200);
    });
});
