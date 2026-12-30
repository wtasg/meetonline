import { pojo } from "@wtasnorg/node-lib";
import { toISOStringOrEmpty } from "../utils/dateUtils.js";

/**
 * Model mapping user_account.id to a Stripe customer ID.
 */
class StripeCustomerModel {
    constructor() {
        this.userId = null;
        this.stripeCustomerId = null;
        this.createdAt = null;
        this.__isNull = true;
    }

    /**
     * Creates a StripeCustomerModel from a PostgreSQL row.
     * @param {Object} row - Database row.
     * @returns {StripeCustomerModel} Model instance.
     */
    static fromDatabaseRow(row) {
        if (!row) {
            throw new Error("Invalid database row.");
        }
        const instance = new StripeCustomerModel();
        instance.userId = row.user_id ?? null;
        instance.stripeCustomerId = row.stripe_customer_id ?? null;
        instance.createdAt = toISOStringOrEmpty(row.created_at);
        instance.__isNull = false;
        return instance;
    }

    /**
     * Converts the model to a plain object.
     * @returns {Object} Plain object without internal properties.
     */
    toClient() {
        const obj = pojo(this);
        delete obj.__isNull;
        return obj;
    }
}

export { StripeCustomerModel };
