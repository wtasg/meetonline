import { describe, it, expect, jest } from "@jest/globals";
import { claimWebhookEvent } from "../../src/database/stripe_webhook_events.js";

describe("claimWebhookEvent", () => {
    it("returns true when a new event is inserted using transaction client", async () => {
        const mockClient = {
            query: jest.fn().mockResolvedValue({ rowCount: 1, rows: [{ event_id: "evt_1" }] }),
        };
        const claimed = await claimWebhookEvent("evt_1", "checkout.session.completed", mockClient);
        expect(claimed).toBe(true);
        expect(mockClient.query).toHaveBeenCalledWith(expect.stringContaining("ON CONFLICT (event_id) DO NOTHING"), [
            "evt_1",
            "checkout.session.completed",
        ]);
    });

    it("returns false when event was already claimed", async () => {
        const mockClient = {
            query: jest.fn().mockResolvedValue({ rowCount: 0, rows: [] }),
        };
        const claimed = await claimWebhookEvent("evt_dup", "checkout.session.completed", mockClient);
        expect(claimed).toBe(false);
    });

    it("throws when called without a transaction client", async () => {
        await expect(claimWebhookEvent("evt_no_tx", "checkout.session.completed")).rejects.toThrow(TypeError);
    });
});
