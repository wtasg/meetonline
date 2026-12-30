import { describe, it, expect } from "@jest/globals";
import { PaymentModel, isValidPriceMinor } from "../../src/models/paymentModel.js";
import { StripeCustomerModel } from "../../src/models/stripeCustomerModel.js";
import { EventModel } from "../../src/models/eventModel.js";

describe("PaymentModel", () => {
    it("maps database row to client-safe object", () => {
        const now = "2026-12-30T10:00:00.000Z";
        const model = PaymentModel.fromDatabaseRow({
            id: "10",
            user_profile_id: "2",
            event_id: "5",
            client_reference_id: "11111111-1111-1111-1111-111111111111",
            stripe_checkout_session_id: "cs_test_123",
            stripe_checkout_session_expires_at: now,
            stripe_payment_intent_id: "pi_test_123",
            amount_minor: 1500,
            amount_refunded_minor: 0,
            currency: "usd",
            status: "succeeded",
            created_at: now,
            modified_at: now,
        });

        const client = model.toClient();
        expect(client.amountMinor).toBe(1500);
        expect(client.amountRefundedMinor).toBe(0);
        expect(client.currency).toBe("usd");
        expect(client.status).toBe("succeeded");
        expect(client.stripeCheckoutSessionId).toBe("cs_test_123");
        expect(client.__isNull).toBeUndefined();
    });

    it("throws on missing row", () => {
        expect(() => PaymentModel.fromDatabaseRow(null)).toThrow("Invalid database row.");
    });
});

describe("isValidPriceMinor", () => {
    it("validates currency allowlist and bounds", () => {
        expect(isValidPriceMinor(50, "usd")).toBe(true);
        expect(isValidPriceMinor(49, "usd")).toBe(false);
        expect(isValidPriceMinor(10000001, "usd")).toBe(false);
        expect(isValidPriceMinor(30, "gbp")).toBe(true);
        expect(isValidPriceMinor(5000, "inr")).toBe(true);
        expect(isValidPriceMinor(100, "jpy")).toBe(false);
        expect(isValidPriceMinor(100.5, "usd")).toBe(false);
    });
});

describe("StripeCustomerModel", () => {
    it("maps database row cleanly", () => {
        const model = StripeCustomerModel.fromDatabaseRow({
            user_id: "1",
            stripe_customer_id: "cus_123",
            created_at: "2026-12-30T10:00:00.000Z",
        });
        expect(model.toClient()).toEqual({
            userId: "1",
            stripeCustomerId: "cus_123",
            createdAt: "2026-12-30T10:00:00.000Z",
        });
    });
});

describe("EventModel pricing & location gating", () => {
    it("hides onlineLocation for paid events when canViewLocation is false", () => {
        const event = EventModel.fromDatabaseRow({
            id: "1",
            organiser_id: "2",
            title: "Paid Workshop",
            online_location: "https://meet.example.com/secret",
            is_paid: true,
            price_minor: 2000,
            currency: "usd",
        });

        expect(event.toClient().onlineLocation).toBe("");
        expect(event.toClient({ canViewLocation: false }).onlineLocation).toBe("");
        expect(event.toClient({ canViewLocation: true }).onlineLocation).toBe("https://meet.example.com/secret");
        expect(event.toClient().priceMinor).toBe(2000);
    });

    it("keeps onlineLocation for free events regardless of canViewLocation", () => {
        const event = EventModel.fromDatabaseRow({
            id: "2",
            organiser_id: "2",
            title: "Free Meetup",
            online_location: "https://meet.example.com/public",
            is_paid: false,
            price_minor: 0,
            currency: "usd",
        });

        expect(event.toClient({ canViewLocation: false }).onlineLocation).toBe("https://meet.example.com/public");
    });
});
