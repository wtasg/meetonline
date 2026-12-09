import express from "express";
import request from "supertest";
import {
    createAuthRateLimiter,
    createApiRateLimiter,
    createUploadRateLimiter,
    createSearchRateLimiter,
    getRateLimitConfig,
    userAwareKeyGenerator
} from "../../src/middlewares/rateLimitMiddleware.js";

describe("Rate Limit Middleware", () => {
    describe("getRateLimitConfig", () => {
        it("should return default configuration when env vars are not set", () => {
            const config = getRateLimitConfig();
            expect(config.auth.windowMs).toBe(60000);
            expect(config.auth.max).toBe(12);
            expect(config.api.windowMs).toBe(60000);
            expect(config.api.max).toBe(60);
            expect(config.upload.windowMs).toBe(60000);
            expect(config.upload.max).toBe(10);
        });

        it("should use environment variables when set", () => {
            const oldEnv = { ...process.env };
            process.env.RATE_LIMIT_AUTH_WINDOW_MS = "30000";
            process.env.RATE_LIMIT_AUTH_MAX = "5";
            process.env.RATE_LIMIT_API_WINDOW_MS = "120000";
            process.env.RATE_LIMIT_API_MAX = "100";
            process.env.RATE_LIMIT_UPLOAD_WINDOW_MS = "90000";
            process.env.RATE_LIMIT_UPLOAD_MAX = "15";

            const config = getRateLimitConfig();
            expect(config.auth.windowMs).toBe(30000);
            expect(config.auth.max).toBe(5);
            expect(config.api.windowMs).toBe(120000);
            expect(config.api.max).toBe(100);
            expect(config.upload.windowMs).toBe(90000);
            expect(config.upload.max).toBe(15);

            // Restore environment
            process.env = oldEnv;
        });
    });

    describe("Auth Rate Limiter", () => {
        let app;

        beforeEach(() => {
            app = express();
            app.use(express.json());

            // Override environment for testing
            process.env.RATE_LIMIT_AUTH_WINDOW_MS = "60000";
            process.env.RATE_LIMIT_AUTH_MAX = "3";

            const authRateLimiter = createAuthRateLimiter();
            app.post("/auth/test", authRateLimiter, (req, res) => {
                res.json({ ok: true, message: "Success" });
            });
        });

        afterEach(() => {
            // Clean up environment
            delete process.env.RATE_LIMIT_AUTH_WINDOW_MS;
            delete process.env.RATE_LIMIT_AUTH_MAX;
        });

        it("should allow requests within the limit", async () => {
            const response1 = await request(app).post("/auth/test");
            expect(response1.status).toBe(200);
            expect(response1.body.ok).toBe(true);

            const response2 = await request(app).post("/auth/test");
            expect(response2.status).toBe(200);
            expect(response2.body.ok).toBe(true);
        });

        it("should block requests exceeding the limit", async () => {
            // Make requests up to the limit
            await request(app).post("/auth/test");
            await request(app).post("/auth/test");
            await request(app).post("/auth/test");

            // This one should be blocked
            const response = await request(app).post("/auth/test");
            expect(response.status).toBe(429);
            expect(response.body.ok).toBe(false);
            expect(response.body.message).toBe("Too many requests, please try again later.");
        });

        it("should include standard rate limit headers", async () => {
            const response = await request(app).post("/auth/test");
            expect(response.headers["ratelimit-limit"]).toBeDefined();
            expect(response.headers["ratelimit-remaining"]).toBeDefined();
            expect(response.headers["ratelimit-reset"]).toBeDefined();
        });

        it("should not expose internal implementation details in error", async () => {
            // Exceed the limit
            await request(app).post("/auth/test");
            await request(app).post("/auth/test");
            await request(app).post("/auth/test");
            const response = await request(app).post("/auth/test");

            expect(response.status).toBe(429);
            expect(response.body.message).not.toContain("rate");
            expect(response.body.message).not.toContain("limit");
            expect(response.body.message).not.toContain("IP");
            expect(response.body).not.toHaveProperty("error");
            expect(response.body).not.toHaveProperty("stack");
        });
    });

    describe("API Rate Limiter", () => {
        let app;

        beforeEach(() => {
            app = express();
            app.use(express.json());

            process.env.RATE_LIMIT_API_WINDOW_MS = "60000";
            process.env.RATE_LIMIT_API_MAX = "5";

            const apiRateLimiter = createApiRateLimiter();
            app.get("/api/test", apiRateLimiter, (req, res) => {
                res.json({ ok: true, data: "test" });
            });
        });

        afterEach(() => {
            delete process.env.RATE_LIMIT_API_WINDOW_MS;
            delete process.env.RATE_LIMIT_API_MAX;
        });

        it("should allow requests within the limit", async () => {
            const response = await request(app).get("/api/test");
            expect(response.status).toBe(200);
            expect(response.body.ok).toBe(true);
        });

        it("should block requests exceeding the limit", async () => {
            // Make requests up to the limit
            for (let i = 0; i < 5; i++) {
                await request(app).get("/api/test");
            }

            // This one should be blocked
            const response = await request(app).get("/api/test");
            expect(response.status).toBe(429);
            expect(response.body.ok).toBe(false);
        });

        it("should return consistent error format", async () => {
            // Exceed limit
            for (let i = 0; i < 5; i++) {
                await request(app).get("/api/test");
            }

            const response = await request(app).get("/api/test");
            expect(response.status).toBe(429);
            expect(response.body).toHaveProperty("ok");
            expect(response.body).toHaveProperty("message");
            expect(response.body.ok).toBe(false);
        });
    });

    describe("Upload Rate Limiter", () => {
        let app;

        beforeEach(() => {
            app = express();
            app.use(express.json());

            process.env.RATE_LIMIT_UPLOAD_WINDOW_MS = "60000";
            process.env.RATE_LIMIT_UPLOAD_MAX = "2";

            const uploadRateLimiter = createUploadRateLimiter();
            app.post("/upload/test", uploadRateLimiter, (req, res) => {
                res.json({ ok: true, uploaded: true });
            });
        });

        afterEach(() => {
            delete process.env.RATE_LIMIT_UPLOAD_WINDOW_MS;
            delete process.env.RATE_LIMIT_UPLOAD_MAX;
        });

        it("should allow requests within the limit", async () => {
            const response = await request(app).post("/upload/test");
            expect(response.status).toBe(200);
            expect(response.body.ok).toBe(true);
        });

        it("should block requests exceeding the limit", async () => {
            // Make requests up to the limit
            await request(app).post("/upload/test");
            await request(app).post("/upload/test");

            // This one should be blocked
            const response = await request(app).post("/upload/test");
            expect(response.status).toBe(429);
            expect(response.body.ok).toBe(false);
        });

        it("should have stricter limits than general API", () => {
            const config = getRateLimitConfig();
            expect(config.upload.max).toBeLessThan(config.api.max);
        });
    });

    describe("Security Validation", () => {
        let app;

        beforeEach(() => {
            app = express();
            app.use(express.json());

            process.env.RATE_LIMIT_AUTH_WINDOW_MS = "60000";
            process.env.RATE_LIMIT_AUTH_MAX = "2";

            const authRateLimiter = createAuthRateLimiter();
            app.post("/test", authRateLimiter, (req, res) => {
                res.json({ ok: true });
            });
        });

        afterEach(() => {
            delete process.env.RATE_LIMIT_AUTH_WINDOW_MS;
            delete process.env.RATE_LIMIT_AUTH_MAX;
        });

        it("should not leak sensitive information in rate limit response", async () => {
            // Exceed limit
            await request(app).post("/test");
            await request(app).post("/test");
            const response = await request(app).post("/test");

            expect(response.body).not.toHaveProperty("ip");
            expect(response.body).not.toHaveProperty("endpoint");
            expect(response.body).not.toHaveProperty("windowMs");
            expect(response.body).not.toHaveProperty("max");
            expect(response.body).not.toHaveProperty("current");
        });

        it("should return standardized JSON response format", async () => {
            // Exceed limit
            await request(app).post("/test");
            await request(app).post("/test");
            const response = await request(app).post("/test");

            expect(response.status).toBe(429);
            expect(response.body).toEqual({
                ok: false,
                message: "Too many requests, please try again later."
            });
        });
    });

    describe("Search Rate Limiter", () => {
        let app;

        beforeEach(() => {
            app = express();
            app.use(express.json());

            process.env.RATE_LIMIT_SEARCH_WINDOW_MS = "60000";
            process.env.RATE_LIMIT_SEARCH_MAX = "2";

            const searchRateLimiter = createSearchRateLimiter();
            app.get("/search", searchRateLimiter, (req, res) => {
                res.json({ ok: true });
            });
        });

        afterEach(() => {
            delete process.env.RATE_LIMIT_SEARCH_WINDOW_MS;
            delete process.env.RATE_LIMIT_SEARCH_MAX;
        });

        it("should allow requests under the limit", async () => {
            const first = await request(app).get("/search");
            const second = await request(app).get("/search");
            expect(first.status).toBe(200);
            expect(second.status).toBe(200);
        });

        it("should reject requests over the limit with 429", async () => {
            await request(app).get("/search");
            await request(app).get("/search");
            const response = await request(app).get("/search");
            expect(response.status).toBe(429);
            expect(response.body).toEqual({
                ok: false,
                message: "Too many requests, please try again later."
            });
        });

        it("should use separate buckets per authenticated user", async () => {
            // Simulate auth middleware populating req.user before the limiter.
            const userApp = express();
            userApp.use(express.json());
            const limiter = createSearchRateLimiter();
            const stubAuth = (userId) => (req, res, next) => {
                req.user = { userId };
                next();
            };
            // Each user gets their own express app instance below is not needed:
            // the limiter store is per-limiter, so use one limiter for both users.
            userApp.get("/search", (req, res, next) => stubAuth(req.headers["x-user"])(req, res, next), limiter, (req, res) => {
                res.json({ ok: true });
            });

            // Exhaust user "alice" quota (max=2 from env above)
            expect((await request(userApp).get("/search").set("x-user", "alice")).status).toBe(200);
            expect((await request(userApp).get("/search").set("x-user", "alice")).status).toBe(200);
            expect((await request(userApp).get("/search").set("x-user", "alice")).status).toBe(429);

            // A different authenticated user must not be affected
            expect((await request(userApp).get("/search").set("x-user", "bob")).status).toBe(200);
        });
    });

    describe("userAwareKeyGenerator", () => {
        it("should return a user key when req.user is set", () => {
            const key = userAwareKeyGenerator({ user: { userId: "abc123" }, ip: "1.2.3.4" });
            expect(key).toBe("user:abc123");
        });

        it("should fall back to IP when req.user is missing", () => {
            const key = userAwareKeyGenerator({ ip: "1.2.3.4" });
            expect(key).toBe("ip:1.2.3.4");
        });

        it("should fall back to IP when req.user has no userId", () => {
            const key = userAwareKeyGenerator({ user: {}, ip: "1.2.3.4" });
            expect(key).toBe("ip:1.2.3.4");
        });
    });

    describe("Search config in getRateLimitConfig", () => {
        it("should include search defaults", () => {
            const config = getRateLimitConfig();
            expect(config.search.windowMs).toBe(60000);
            expect(config.search.max).toBe(30);
        });

        it("should read search env vars", () => {
            const oldEnv = { ...process.env };
            process.env.RATE_LIMIT_SEARCH_WINDOW_MS = "45000";
            process.env.RATE_LIMIT_SEARCH_MAX = "7";
            const config = getRateLimitConfig();
            expect(config.search.windowMs).toBe(45000);
            expect(config.search.max).toBe(7);
            process.env = oldEnv;
        });
    });

    describe("Environment Variable Validation", () => {
        it("should handle invalid environment values gracefully", () => {
            const oldEnv = { ...process.env };
            process.env.RATE_LIMIT_AUTH_WINDOW_MS = "invalid";
            process.env.RATE_LIMIT_AUTH_MAX = "not-a-number";

            const config = getRateLimitConfig();
            // parseInt returns NaN for invalid values, but we should get defaults or valid numbers
            expect(typeof config.auth.windowMs).toBe("number");
            expect(typeof config.auth.max).toBe("number");

            process.env = oldEnv;
        });

        it("should handle empty string environment values", () => {
            const oldEnv = { ...process.env };
            process.env.RATE_LIMIT_AUTH_WINDOW_MS = "";
            process.env.RATE_LIMIT_AUTH_MAX = "";

            const config = getRateLimitConfig();
            expect(typeof config.auth.windowMs).toBe("number");
            expect(typeof config.auth.max).toBe("number");

            process.env = oldEnv;
        });
    });
});
