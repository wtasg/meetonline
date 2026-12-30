import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { EventDetail } from "./EventDetail.jsx";
import { fetchEvent } from "../actions/eventActions.js";
import { createCheckoutSession } from "../actions/paymentActions.js";

vi.mock("../actions/eventActions.js", () => ({ fetchEvent: vi.fn() }));
vi.mock("../actions/paymentActions.js", () => ({ createCheckoutSession: vi.fn() }));

describe("EventDetail paid access", () => {
    beforeEach(() => vi.clearAllMocks());

    it("hides the online location and offers Checkout to an unpaid viewer", async () => {
        vi.mocked(fetchEvent).mockResolvedValue({
            ok: true,
            event: {
                id: 19,
                title: "Private workshop",
                description: "Join us online",
                onlineLocation: "https://secret.example/room",
                startAt: "2026-01-02T12:00:00Z",
                isPaid: true,
                canViewLocation: false,
                priceMinor: 2500,
                currency: "usd",
            },
        });

        render(<EventDetail eventId="19" />);

        await screen.findByRole("heading", { name: "Private workshop" });
        expect(screen.queryByText(/secret\.example/)).not.toBeInTheDocument();
        expect(screen.getAllByText("$25.00").length).toBeGreaterThan(0);
        expect(screen.getByRole("button", { name: /continue to secure checkout/i })).toBeInTheDocument();
    });

    it("shows the location and enrolled badge after server entitlement", async () => {
        vi.mocked(fetchEvent).mockResolvedValue({
            ok: true,
            event: {
                id: 19,
                title: "Private workshop",
                onlineLocation: "https://secret.example/room",
                isPaid: true,
                canViewLocation: true,
                isOrganiser: false,
                priceMinor: 2500,
                currency: "usd",
            },
        });

        render(<EventDetail eventId="19" />);

        await waitFor(() => expect(screen.getByText(/secret\.example/)).toBeInTheDocument());
        expect(screen.getByText("Paid · Enrolled")).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /continue to secure checkout/i })).not.toBeInTheDocument();
        expect(createCheckoutSession).not.toHaveBeenCalled();
    });
});
