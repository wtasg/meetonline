import { describe, it, expect, beforeEach, vi } from "vitest";
import { authenticatedFetch } from "./authenticatedFetch.js";
import { createCheckoutSession, fetchPaymentHistory, fetchPaymentStatus } from "./payment.js";

vi.mock("./authenticatedFetch.js", () => ({ authenticatedFetch: vi.fn() }));

function response(body: unknown) {
    return { json: vi.fn().mockResolvedValue(body) } as unknown as Response;
}

describe("payment network functions", () => {
    beforeEach(() => vi.clearAllMocks());

    it("creates checkout with only the event ID", async () => {
        vi.mocked(authenticatedFetch).mockResolvedValue(response({
            ok: true,
            sessionId: "cs_test_1",
            checkoutUrl: "https://checkout.stripe.test/cs_test_1",
        }));

        const result = await createCheckoutSession(19);

        expect(result.ok).toBe(true);
        expect(authenticatedFetch).toHaveBeenCalledWith(
            expect.stringContaining("/payments/checkout-session"),
            expect.objectContaining({ method: "POST", body: JSON.stringify({ eventId: 19 }) })
        );
    });

    it("encodes a Checkout Session ID when fetching status", async () => {
        vi.mocked(authenticatedFetch).mockResolvedValue(response({ ok: true, payment: { status: "succeeded" } }));

        const result = await fetchPaymentStatus("cs_test/a");

        expect(result.payment?.status).toBe("succeeded");
        expect(authenticatedFetch).toHaveBeenCalledWith(
            expect.stringContaining("/payments/status/cs_test%2Fa"),
            expect.objectContaining({ method: "GET" })
        );
    });

    it("passes bounded history pagination to the server", async () => {
        vi.mocked(authenticatedFetch).mockResolvedValue(response({ ok: true, payments: [] }));

        await fetchPaymentHistory({ limit: 15, offset: 30 });

        expect(authenticatedFetch).toHaveBeenCalledWith(
            expect.stringContaining("/payments/history?limit=15&offset=30"),
            expect.objectContaining({ method: "GET" })
        );
    });
});
