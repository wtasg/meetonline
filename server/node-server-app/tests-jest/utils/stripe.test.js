import { afterEach, describe, it, expect, jest } from "@jest/globals";
import { isStripeEnabled, validateStripeEnvironment } from "../../src/utils/stripe.js";

const originalEnv = {
    STRIPE_ENABLED: process.env.STRIPE_ENABLED,
    STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
    STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,
    NODE_ENV: process.env.NODE_ENV,
};

function restoreEnvValue(key, value) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
}

afterEach(() => {
    restoreEnvValue("STRIPE_ENABLED", originalEnv.STRIPE_ENABLED);
    restoreEnvValue("STRIPE_SECRET_KEY", originalEnv.STRIPE_SECRET_KEY);
    restoreEnvValue("STRIPE_WEBHOOK_SECRET", originalEnv.STRIPE_WEBHOOK_SECRET);
    restoreEnvValue("NODE_ENV", originalEnv.NODE_ENV);
});

describe("Stripe startup configuration", () => {
    it("keeps payments disabled by default", () => {
        delete process.env.STRIPE_ENABLED;
        delete process.env.STRIPE_SECRET_KEY;
        delete process.env.STRIPE_WEBHOOK_SECRET;
        const logger = { info: jest.fn(), warn: jest.fn() };

        expect(validateStripeEnvironment(logger)).toBe(false);
        expect(isStripeEnabled()).toBe(false);
        expect(logger.info).toHaveBeenCalled();
    });

    it("disables routes and warns when enabled without required secrets", () => {
        process.env.STRIPE_ENABLED = "true";
        process.env.NODE_ENV = "development";
        delete process.env.STRIPE_SECRET_KEY;
        process.env.STRIPE_WEBHOOK_SECRET = "whsec_test";
        const logger = { info: jest.fn(), warn: jest.fn() };

        expect(validateStripeEnvironment(logger)).toBe(false);
        expect(isStripeEnabled()).toBe(false);
        expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining("STRIPE_SECRET_KEY"));
    });

    it("fails startup in production when enabled without required secrets", () => {
        process.env.STRIPE_ENABLED = "true";
        process.env.NODE_ENV = "production";
        delete process.env.STRIPE_SECRET_KEY;
        delete process.env.STRIPE_WEBHOOK_SECRET;
        const logger = { info: jest.fn(), warn: jest.fn() };

        expect(() => validateStripeEnvironment(logger)).toThrow("Invalid production Stripe configuration");
        expect(isStripeEnabled()).toBe(false);
    });

    it("enables routes when the flag and both secrets are configured", () => {
        process.env.STRIPE_ENABLED = "true";
        process.env.STRIPE_SECRET_KEY = "sk_test_example";
        process.env.STRIPE_WEBHOOK_SECRET = "whsec_example";
        const logger = { info: jest.fn(), warn: jest.fn() };

        expect(validateStripeEnvironment(logger)).toBe(true);
        expect(isStripeEnabled()).toBe(true);
        expect(logger.info).toHaveBeenCalledWith("Stripe payments are enabled.");
    });
});
