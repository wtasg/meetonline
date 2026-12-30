import { describe, it, expect, jest, beforeEach } from "@jest/globals";

const mockPool = { connect: jest.fn() };
const mockReserveCheckoutPayment = jest.fn();
const mockGetStripeCustomerByUserId = jest.fn();
const mockUpsertStripeCustomer = jest.fn();
const mockAttachCheckoutSession = jest.fn();
const mockGetEventById = jest.fn();
const mockGetUserProfileByUserId = jest.fn();
const mockStripe = {
    customers: { create: jest.fn() },
    checkout: { sessions: { create: jest.fn(), retrieve: jest.fn() } },
};
const mockWithStripeCircuitBreaker = jest.fn((call) => call());
let stripeEnabled = true;

jest.unstable_mockModule("../../src/database/db.js", () => ({ pool: mockPool }));
jest.unstable_mockModule("../../src/database/payment.js", () => ({
    attachCheckoutSession: mockAttachCheckoutSession,
    getPaymentBySessionIdForUser: jest.fn(),
    getPaymentHistoryForUser: jest.fn(),
    getStripeCustomerByUserId: mockGetStripeCustomerByUserId,
    markCheckoutAttemptExpired: jest.fn(),
    reserveCheckoutPayment: mockReserveCheckoutPayment,
    upsertStripeCustomer: mockUpsertStripeCustomer,
}));
jest.unstable_mockModule("../../src/database/stripe_webhook_events.js", () => ({ claimWebhookEvent: jest.fn() }));
jest.unstable_mockModule("../../src/database/notification.js", () => ({ createNotification: jest.fn() }));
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

const { checkoutSessionPOST } = await import("../../src/handlers/paymentHandler.js");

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
});
