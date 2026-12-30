import { describe, it, expect, vi, beforeEach } from "vitest";
import { createCheckoutSession, fetchPaymentHistory, fetchPaymentStatus } from "./paymentActions.js";
import * as paymentNet from "../net/payment.js";

vi.mock("../net/payment.js");

describe("payment actions", () => {
    beforeEach(() => vi.clearAllMocks());

    it("forwards checkout creation to the network layer", async () => {
        vi.mocked(paymentNet.createCheckoutSession).mockResolvedValue({ ok: true, checkoutUrl: "https://checkout.test" });

        await expect(createCheckoutSession(42)).resolves.toEqual({ ok: true, checkoutUrl: "https://checkout.test" });
        expect(paymentNet.createCheckoutSession).toHaveBeenCalledWith(42);
    });

    it("forwards status and history reads to the network layer", async () => {
        vi.mocked(paymentNet.fetchPaymentStatus).mockResolvedValue({ ok: true, payment: { status: "succeeded" } });
        vi.mocked(paymentNet.fetchPaymentHistory).mockResolvedValue({ ok: true, payments: [] });

        await fetchPaymentStatus("cs_test_1");
        await fetchPaymentHistory({ limit: 10 });

        expect(paymentNet.fetchPaymentStatus).toHaveBeenCalledWith("cs_test_1");
        expect(paymentNet.fetchPaymentHistory).toHaveBeenCalledWith({ limit: 10 });
    });
});
