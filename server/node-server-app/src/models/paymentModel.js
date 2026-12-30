import { pojo } from "@wtasnorg/node-lib";
import { toISOStringOrEmpty } from "../utils/dateUtils.js";

const VALID_PAYMENT_STATUSES = ["pending", "succeeded", "failed", "expired", "refunded"];
const SUPPORTED_CURRENCIES = {
    usd: { min: 50, max: 10000000 },
    eur: { min: 50, max: 10000000 },
    gbp: { min: 30, max: 10000000 },
    inr: { min: 5000, max: 100000000 },
};

/**
 * Validates price_minor against the currency allowlist and bounds.
 * @param {number} amountMinor - Amount in smallest currency unit.
 * @param {string} currency - Lowercase ISO-4217 currency code.
 * @returns {boolean} True when valid.
 */
function isValidPriceMinor(amountMinor, currency) {
    const limits = SUPPORTED_CURRENCIES[currency];
    if (!limits) return false;
    return Number.isInteger(amountMinor) && amountMinor >= limits.min && amountMinor <= limits.max;
}

/**
 * Model representing a one-time Stripe Checkout payment.
 */
class PaymentModel {
    constructor() {
        this.id = null;
        this.userProfileId = null;
        this.eventId = null;
        this.clientReferenceId = null;
        this.stripeCheckoutSessionId = null;
        this.stripeCheckoutSessionExpiresAt = null;
        this.stripePaymentIntentId = null;
        this.amountMinor = 0;
        this.amountRefundedMinor = 0;
        this.currency = "usd";
        this.status = "pending";
        this.createdAt = null;
        this.modifiedAt = null;
        this.__isNull = true;
    }

    /**
     * Creates a PaymentModel from a PostgreSQL row.
     * @param {Object} row - Database row.
     * @returns {PaymentModel} Model instance.
     */
    static fromDatabaseRow(row) {
        if (!row) {
            throw new Error("Invalid database row.");
        }
        const instance = new PaymentModel();
        instance.id = row.id ?? null;
        instance.userProfileId = row.user_profile_id ?? null;
        instance.eventId = row.event_id ?? null;
        instance.clientReferenceId = row.client_reference_id ?? null;
        instance.stripeCheckoutSessionId = row.stripe_checkout_session_id ?? null;
        instance.stripeCheckoutSessionExpiresAt = toISOStringOrEmpty(row.stripe_checkout_session_expires_at);
        instance.stripePaymentIntentId = row.stripe_payment_intent_id ?? null;
        instance.amountMinor = Number(row.amount_minor ?? 0);
        instance.amountRefundedMinor = Number(row.amount_refunded_minor ?? 0);
        instance.currency = row.currency ?? "usd";
        instance.status = row.status ?? "pending";
        instance.createdAt = toISOStringOrEmpty(row.created_at);
        instance.modifiedAt = toISOStringOrEmpty(row.modified_at);
        instance.__isNull = false;
        return instance;
    }

    /**
     * Converts the model to a client-safe plain object.
     * @returns {Object} Plain object without internal properties.
     */
    toClient() {
        const obj = pojo(this);
        delete obj.__isNull;
        return obj;
    }
}

export { PaymentModel, VALID_PAYMENT_STATUSES, SUPPORTED_CURRENCIES, isValidPriceMinor };
