import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { PaymentReturn } from "./PaymentReturn.jsx";
import { fetchPaymentStatus } from "../actions/paymentActions.js";

vi.mock("../actions/paymentActions.js", () => ({ fetchPaymentStatus: vi.fn() }));

describe("PaymentReturn", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        window.history.replaceState({}, "", "/payments/success?session_id=cs_test_1");
    });

    it("confirms success using server payment status", async () => {
        vi.mocked(fetchPaymentStatus).mockResolvedValue({
            ok: true,
            payment: { id: "1", eventId: 19, status: "succeeded" },
        });

        render(<PaymentReturn />);

        expect(await screen.findByText("Your payment is confirmed. Event access is now available.")).toBeInTheDocument();
        expect(fetchPaymentStatus).toHaveBeenCalledWith("cs_test_1");
        expect(screen.getByRole("button", { name: "Return to event" })).toBeInTheDocument();
    });

    it("does not query payment status on the cancellation route", async () => {
        window.history.replaceState({}, "", "/payments/cancel?eventId=19");

        render(<PaymentReturn cancelled />);

        expect(screen.getByText(/No access was granted by the redirect/)).toBeInTheDocument();
        expect(fetchPaymentStatus).not.toHaveBeenCalled();
    });
});
