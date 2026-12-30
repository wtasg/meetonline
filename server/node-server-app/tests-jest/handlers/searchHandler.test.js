import { describe, it, expect, jest, beforeEach } from "@jest/globals";

const mockSearchAll = jest.fn();
const mockLogSearchQuery = jest.fn().mockResolvedValue(undefined);
const mockGetSucceededEventIdsForUser = jest.fn();
const mockGetUserProfileByUserId = jest.fn();

jest.unstable_mockModule("../../src/database/search.js", () => ({ searchAll: mockSearchAll }));
jest.unstable_mockModule("../../src/database/search_queries.js", () => ({ logSearchQuery: mockLogSearchQuery }));
jest.unstable_mockModule("../../src/database/payment.js", () => ({ getSucceededEventIdsForUser: mockGetSucceededEventIdsForUser }));
jest.unstable_mockModule("../../src/database/user_profile.js", () => ({ getUserProfileByUserId: mockGetUserProfileByUserId }));
jest.unstable_mockModule("../../src/middlewares/hybridAuthMiddleware.js", () => ({ hybridAuthMiddleware: jest.fn() }));
jest.unstable_mockModule("../../src/middlewares/rateLimitMiddleware.js", () => ({ searchRateLimiter: jest.fn() }));

const { setupSearchHandler } = await import("../../src/handlers/searchHandler.js");

function makeResponse() {
    return {
        statusCode: null,
        body: null,
        status(code) { this.statusCode = code; return this; },
        json(body) { this.body = body; return this; },
    };
}

describe("search paid-event access", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockGetUserProfileByUserId.mockResolvedValue({ id: 41 });
        mockGetSucceededEventIdsForUser.mockResolvedValue(new Set());
        mockSearchAll.mockResolvedValue({ users: [], groups: [], events: [{
            id: 19,
            organiserId: 9,
            toClient: ({ canViewLocation = false } = {}) => ({
                id: 19,
                onlineLocation: canViewLocation ? "https://private.example/room" : "",
            }),
        }] });
    });

    it("omits onlineLocation for a paid event without entitlement", async () => {
        const app = { get: jest.fn() };
        setupSearchHandler(app);
        const handler = app.get.mock.calls[0].at(-1);
        const res = makeResponse();

        await handler({ query: { q: "workshop" }, user: { userId: 5 } }, res);

        expect(res.statusCode).toBe(200);
        expect(res.body.results.events[0].onlineLocation).toBe("");
    });

    it("returns onlineLocation to a viewer with succeeded payment", async () => {
        mockGetSucceededEventIdsForUser.mockResolvedValue(new Set(["19"]));
        const app = { get: jest.fn() };
        setupSearchHandler(app);
        const handler = app.get.mock.calls[0].at(-1);
        const res = makeResponse();

        await handler({ query: { q: "workshop" }, user: { userId: 5 } }, res);

        expect(res.body.results.events[0].onlineLocation).toBe("https://private.example/room");
    });
});
