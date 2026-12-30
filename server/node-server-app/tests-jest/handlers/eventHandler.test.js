import { describe, it, expect, jest, beforeEach } from "@jest/globals";

const mockGetEventById = jest.fn();
const mockListEventsByOrganiserId = jest.fn();
const mockGetUserProfileByUsername = jest.fn();
const mockGetUserProfileByUserId = jest.fn();
const mockHasSucceededPayment = jest.fn();
const mockGetSucceededEventIdsForUser = jest.fn();

jest.unstable_mockModule("../../src/database/event.js", () => ({
    getEventById: mockGetEventById,
    listEventsByOrganiserId: mockListEventsByOrganiserId,
    createEvent: jest.fn(),
    updateEvent: jest.fn(),
    deleteEvent: jest.fn(),
    getLatestEvents: jest.fn(),
    getLatestEventsForUser: jest.fn(),
}));
jest.unstable_mockModule("../../src/database/payment.js", () => ({
    hasSucceededPayment: mockHasSucceededPayment,
    getSucceededEventIdsForUser: mockGetSucceededEventIdsForUser,
}));
jest.unstable_mockModule("../../src/database/user_profile.js", () => ({
    getUserProfileByUsername: mockGetUserProfileByUsername,
    getUserProfileByUserId: mockGetUserProfileByUserId,
}));
jest.unstable_mockModule("../../src/middlewares/hybridAuthMiddleware.js", () => ({ hybridAuthMiddleware: jest.fn() }));
jest.unstable_mockModule("../../src/middlewares/rateLimitMiddleware.js", () => ({ apiRateLimiter: jest.fn() }));
jest.unstable_mockModule("../../src/database/pending_deletions.js", () => ({ createPendingDeletion: jest.fn() }));
jest.unstable_mockModule("../../src/database/notification.js", () => ({ createNotification: jest.fn() }));

const { setupEventHandler } = await import("../../src/handlers/eventHandler.js");

function makeEvent({ id = 9, organiserId = 20, isPaid = true, onlineLocation = "https://private.example/room" } = {}) {
    return {
        id,
        organiserId,
        isPaid,
        onlineLocation,
        toClient: ({ canViewLocation = false } = {}) => ({
            id,
            isPaid,
            onlineLocation: isPaid && !canViewLocation ? "" : onlineLocation,
        }),
    };
}

function makeResponse() {
    return {
        statusCode: null,
        body: null,
        status(code) { this.statusCode = code; return this; },
        json(body) { this.body = body; return this; },
    };
}

function getRouteHandler(app, path) {
    const route = app.get.mock.calls.find(([registeredPath]) => registeredPath === path);
    return route.at(-1);
}

describe("event paid-location access", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockGetUserProfileByUsername.mockResolvedValue({ id: 5 });
        mockGetUserProfileByUserId.mockResolvedValue({ id: 5 });
        mockHasSucceededPayment.mockResolvedValue(false);
        mockGetSucceededEventIdsForUser.mockResolvedValue(new Set());
    });

    it("hides a paid event location from a viewer without succeeded entitlement", async () => {
        mockGetEventById.mockResolvedValue(makeEvent());
        const app = { post: jest.fn(), get: jest.fn(), patch: jest.fn(), delete: jest.fn() };
        setupEventHandler(app);
        const res = makeResponse();

        await getRouteHandler(app, "/event/:id")({ params: { id: "9" }, user: { userId: 3 } }, res);

        expect(res.statusCode).toBe(200);
        expect(res.body.event.onlineLocation).toBe("");
        expect(res.body.event.canViewLocation).toBe(false);
    });

    it("returns the paid event location only after succeeded entitlement", async () => {
        mockGetEventById.mockResolvedValue(makeEvent());
        mockHasSucceededPayment.mockResolvedValue(true);
        const app = { post: jest.fn(), get: jest.fn(), patch: jest.fn(), delete: jest.fn() };
        setupEventHandler(app);
        const res = makeResponse();

        await getRouteHandler(app, "/event/:id")({ params: { id: "9" }, user: { userId: 3 } }, res);

        expect(res.body.event.onlineLocation).toBe("https://private.example/room");
        expect(res.body.event.canViewLocation).toBe(true);
    });

    it("fails closed if the organiser events query ever returns a foreign event", async () => {
        mockListEventsByOrganiserId.mockResolvedValue([makeEvent({ organiserId: 99 })]);
        const app = { post: jest.fn(), get: jest.fn(), patch: jest.fn(), delete: jest.fn() };
        setupEventHandler(app);
        const res = makeResponse();

        await getRouteHandler(app, "/events")({ query: {}, user: { username: "viewer" } }, res);

        expect(res.body.events[0].onlineLocation).toBe("");
    });
});
