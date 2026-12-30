import Stripe from "stripe";
import { createCircuitBreaker } from "./circuitBreaker.js";

const STRIPE_API_VERSION = "2026-12-16.endive";
let stripeClient = null;
let initializedWithKey = null;

const stripeRequestBreaker = createCircuitBreaker(
    ({ call }) => call(),
    {
        timeout: Number.parseInt(process.env.STRIPE_CB_TIMEOUT_MS, 10) || 10000,
        errorThresholdPercentage: Number.parseInt(process.env.STRIPE_CB_ERROR_THRESHOLD, 10) || 50,
        resetTimeout: Number.parseInt(process.env.STRIPE_CB_RESET_TIMEOUT_MS, 10) || 10000,
    }
);

function isStripeEnabled() {
    return process.env.STRIPE_ENABLED === "true" &&
        Boolean(process.env.STRIPE_SECRET_KEY) &&
        Boolean(process.env.STRIPE_WEBHOOK_SECRET);
}

/**
 * Validates the Stripe environment once during startup and reports whether
 * payment routes can safely be enabled.
 * @param {{ info?: Function, warn?: Function }} [logger] - Startup logger.
 * @returns {boolean} True when Stripe is enabled and fully configured.
 */
function validateStripeEnvironment(logger = console) {
    if (process.env.STRIPE_ENABLED !== "true") {
        logger.info("Stripe payments are disabled (STRIPE_ENABLED is not true).");
        return false;
    }

    const missing = ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"]
        .filter((name) => !process.env[name]);
    if (missing.length > 0) {
        const message = `Stripe payments disabled: missing ${missing.join(", ")}.`;
        logger.warn(message);
        if (process.env.NODE_ENV === "production") {
            throw new Error(`Invalid production Stripe configuration. ${message}`);
        }
        return false;
    }

    logger.info("Stripe payments are enabled.");
    return true;
}

function getStripeClient() {
    if (!isStripeEnabled()) {
        throw new Error("Stripe payments are disabled.");
    }
    const secretKey = process.env.STRIPE_SECRET_KEY;
    if (!secretKey) {
        throw new Error("STRIPE_SECRET_KEY is required when Stripe is enabled.");
    }
    if (!stripeClient || initializedWithKey !== secretKey) {
        stripeClient = new Stripe(secretKey, { apiVersion: STRIPE_API_VERSION });
        initializedWithKey = secretKey;
    }
    return stripeClient;
}

function getStripeWebhookSecret() {
    if (!isStripeEnabled()) {
        throw new Error("Stripe payments are disabled.");
    }
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!secret) {
        throw new Error("STRIPE_WEBHOOK_SECRET is required when Stripe is enabled.");
    }
    return secret;
}

async function withStripeCircuitBreaker(call) {
    if (typeof call !== "function") {
        throw new TypeError("Stripe operation must be a function.");
    }
    return stripeRequestBreaker.fire({ call });
}

export {
    STRIPE_API_VERSION,
    getStripeClient,
    getStripeWebhookSecret,
    isStripeEnabled,
    validateStripeEnvironment,
    withStripeCircuitBreaker,
};
