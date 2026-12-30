import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { UserAccount } from "./UserAccount.jsx";
import { fetchUserAccount } from "../actions/userAccountActions.js";
import { fetchPaymentHistory } from "../actions/paymentActions.js";

vi.mock("../actions/userAccountActions.js", () => ({ fetchUserAccount: vi.fn() }));
vi.mock("../actions/paymentActions.js", () => ({ fetchPaymentHistory: vi.fn() }));
vi.mock("./ConnectedAccounts", () => ({ ConnectedAccounts: () => null }));

describe("UserAccount payment history", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(fetchUserAccount).mockResolvedValue({
            username: "buyer",
            createdAt: "2026-01-01T00:00:00.000Z",
            modifiedAt: "2026-01-01T00:00:00.000Z",
        });
    });

    it("renders payment records from the owner-scoped history endpoint", async () => {
        vi.mocked(fetchPaymentHistory).mockResolvedValue({
            ok: true,
            payments: [{
                id: "71",
                eventId: 19,
                amountMinor: 2500,
                amountRefundedMinor: 0,
                currency: "usd",
                status: "succeeded",
                createdAt: "2026-02-03T10:00:00.000Z",
            }],
        });

        render(<UserAccount />);

        expect(await screen.findByText("Payment history")).toBeInTheDocument();
        expect(await screen.findByText("Event 19")).toBeInTheDocument();
        expect(screen.getByText("$25.00")).toBeInTheDocument();
        expect(screen.getByText("paid", { exact: false })).toBeInTheDocument();
    });
});
