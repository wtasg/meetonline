import { query as dbQuery } from "./query.js";
import { pool } from "./db.js";
import { PaymentModel } from "../models/paymentModel.js";
import { StripeCustomerModel } from "../models/stripeCustomerModel.js";
import { v4 as uuidv4 } from "uuid";

/**
 * Checks whether a user profile has an active succeeded payment for an event.
 * @param {string|number} eventId - Event ID.
 * @param {string|number} userProfileId - User profile ID.
 * @returns {Promise<boolean>} True if entitled.
 */
async function hasSucceededPayment(eventId, userProfileId) {
    const query = `
        SELECT 1
        FROM public.payments
        WHERE event_id = $1
          AND user_profile_id = $2
          AND status = 'succeeded'
        LIMIT 1
    `;
    const res = await dbQuery(query, [eventId, userProfileId]);
    return res.rowCount > 0;
}

/**
 * Returns the subset of event IDs for which the user profile has a succeeded payment.
 * @param {Array<string|number>} eventIds - Event IDs to check.
 * @param {string|number} userProfileId - User profile ID.
 * @returns {Promise<Set<string>>} Set of entitled event ID strings.
 */
async function getSucceededEventIdsForUser(eventIds, userProfileId) {
    if (!eventIds.length || !userProfileId) {
        return new Set();
    }
    const query = `
        SELECT DISTINCT event_id
        FROM public.payments
        WHERE event_id = ANY($1::bigint[])
          AND user_profile_id = $2
          AND status = 'succeeded'
    `;
    const res = await dbQuery(query, [eventIds, userProfileId]);
    return new Set(res.rows.map((r) => String(r.event_id)));
}

/**
 * Fetches a payment by Stripe Checkout session ID scoped to a user profile.
 * @param {string} sessionId - Stripe Checkout session ID.
 * @param {string|number} userProfileId - Owner user profile ID.
 * @returns {Promise<PaymentModel|null>} Payment model or null.
 */
async function getPaymentBySessionIdForUser(sessionId, userProfileId) {
    const query = `
        SELECT *
        FROM public.payments
        WHERE stripe_checkout_session_id = $1
          AND user_profile_id = $2
        LIMIT 1
    `;
    const res = await dbQuery(query, [sessionId, userProfileId]);
    if (res.rowCount === 0) return null;
    return PaymentModel.fromDatabaseRow(res.rows[0]);
}

/**
 * Fetches payment history for a user profile ordered newest first.
 * @param {string|number} userProfileId - Owner user profile ID.
 * @param {{ limit?: number, offset?: number }} [options] - Pagination options.
 * @returns {Promise<PaymentModel[]>} List of payment models.
 */
async function getPaymentHistoryForUser(userProfileId, options = {}) {
    const { limit = 20, offset = 0 } = options;
    const safeLimit = Math.max(1, Math.min(100, Number(limit) || 20));
    const safeOffset = Math.max(0, Number(offset) || 0);

    const query = `
        SELECT *
        FROM public.payments
        WHERE user_profile_id = $1
        ORDER BY created_at DESC
        LIMIT $2 OFFSET $3
    `;
    const res = await dbQuery(query, [userProfileId, safeLimit, safeOffset]);
    return res.rows.map((row) => PaymentModel.fromDatabaseRow(row));
}

/**
 * Gets the Stripe customer mapping for a user account ID.
 * @param {string|number} userId - user_account.id.
 * @returns {Promise<StripeCustomerModel|null>} Customer mapping or null.
 */
async function getStripeCustomerByUserId(userId) {
    const query = `
        SELECT *
        FROM public.stripe_customers
        WHERE user_id = $1
        LIMIT 1
    `;
    const res = await dbQuery(query, [userId]);
    if (res.rowCount === 0) return null;
    return StripeCustomerModel.fromDatabaseRow(res.rows[0]);
}

/**
 * Inserts a Stripe customer mapping if one does not already exist.
 * @param {string|number} userId - user_account.id.
 * @param {string} stripeCustomerId - Stripe customer ID.
 * @returns {Promise<StripeCustomerModel>} Stored customer mapping.
 */
async function upsertStripeCustomer(userId, stripeCustomerId) {
    const query = `
        INSERT INTO public.stripe_customers (user_id, stripe_customer_id)
        VALUES ($1, $2)
        ON CONFLICT (user_id) DO NOTHING
        RETURNING *
    `;
    const res = await dbQuery(query, [userId, stripeCustomerId]);
    if (res.rowCount > 0) {
        return StripeCustomerModel.fromDatabaseRow(res.rows[0]);
    }
    return getStripeCustomerByUserId(userId);
}

/**
 * Inserts a pending payment row before calling Stripe Checkout.
 * @param {object} payload - Payment fields.
 * @param {string|number} payload.userProfileId - user_profile.id.
 * @param {string|number} payload.eventId - event.id.
 * @param {string} payload.clientReferenceId - Stable UUID key.
 * @param {number} payload.amountMinor - Amount in smallest currency unit.
 * @param {string} payload.currency - Lowercase ISO-4217 currency code.
 * @returns {Promise<PaymentModel>} Created payment row.
 */
async function createPendingPayment({ userProfileId, eventId, clientReferenceId, amountMinor, currency }) {
    const query = `
        INSERT INTO public.payments
            (user_profile_id, event_id, client_reference_id, amount_minor, currency, status)
        VALUES
            ($1, $2, $3, $4, $5, 'pending')
        RETURNING *
    `;
    const res = await dbQuery(query, [userProfileId, eventId, clientReferenceId, amountMinor, currency]);
    return PaymentModel.fromDatabaseRow(res.rows[0]);
}

/**
 * Saves Stripe Checkout session ID and expiry timestamp on an existing payment row.
 * @param {string|number} paymentId - payments.id.
 * @param {string} sessionId - Stripe Checkout session ID.
 * @param {string|Date|null} expiresAt - Session expiration timestamp.
 * @returns {Promise<PaymentModel|null>} Updated payment model or null.
 */
async function attachCheckoutSession(paymentId, sessionId, expiresAt) {
    const query = `
        UPDATE public.payments
        SET stripe_checkout_session_id = $2,
            stripe_checkout_session_expires_at = $3,
            modified_at = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING *
    `;
    const res = await dbQuery(query, [paymentId, sessionId, expiresAt]);
    if (res.rowCount === 0) return null;
    return PaymentModel.fromDatabaseRow(res.rows[0]);
}

/**
 * Reserves or reuses one active checkout attempt for a user/event pair.
 * The transaction-scoped advisory lock serializes concurrent requests before
 * a row exists; Stripe idempotency uses the returned row's stable reference.
 * @param {{ userProfileId: string|number, eventId: string|number, amountMinor: number, currency: string }} params
 * @returns {Promise<{ payment: PaymentModel|null, alreadyEntitled: boolean }>}
 */
async function reserveCheckoutPayment({ userProfileId, eventId, amountMinor, currency }) {
    if (!pool) throw new Error("Database pool is not initialized.");
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        await client.query(
            "SELECT pg_advisory_xact_lock(hashtextextended($1::text || ':' || $2::text, 0))",
            [userProfileId, eventId]
        );

        const succeeded = await client.query(
            `SELECT id FROM public.payments
             WHERE user_profile_id = $1 AND event_id = $2 AND status = 'succeeded'
             LIMIT 1`,
            [userProfileId, eventId]
        );
        if (succeeded.rowCount > 0) {
            await client.query("COMMIT");
            return { payment: null, alreadyEntitled: true };
        }

        await client.query(
            `UPDATE public.payments
             SET status = 'expired', modified_at = CURRENT_TIMESTAMP
             WHERE user_profile_id = $1 AND event_id = $2
               AND status IN ('pending', 'failed')
               AND stripe_checkout_session_expires_at <= CURRENT_TIMESTAMP`,
            [userProfileId, eventId]
        );

        const active = await client.query(
            `SELECT * FROM public.payments
             WHERE user_profile_id = $1 AND event_id = $2
               AND status IN ('pending', 'failed')
               AND (stripe_checkout_session_expires_at IS NULL
                    OR stripe_checkout_session_expires_at > CURRENT_TIMESTAMP)
             ORDER BY created_at DESC
             LIMIT 1
             FOR UPDATE`,
            [userProfileId, eventId]
        );
        if (active.rowCount > 0) {
            await client.query("COMMIT");
            return { payment: PaymentModel.fromDatabaseRow(active.rows[0]), alreadyEntitled: false };
        }

        const inserted = await client.query(
            `INSERT INTO public.payments
                (user_profile_id, event_id, client_reference_id, amount_minor, currency, status)
             VALUES ($1, $2, $3, $4, $5, 'pending')
             RETURNING *`,
            [userProfileId, eventId, uuidv4(), amountMinor, currency]
        );
        await client.query("COMMIT");
        return { payment: PaymentModel.fromDatabaseRow(inserted.rows[0]), alreadyEntitled: false };
    } catch (err) {
        try {
            await client.query("ROLLBACK");
        } catch (rollbackError) {
            console.error("Failed to roll back checkout reservation", rollbackError);
        }
        throw err;
    } finally {
        client.release();
    }
}

/**
 * Marks an unpaid Checkout session as expired if it is still active locally.
 * @param {string|number} paymentId - payments.id.
 * @returns {Promise<void>}
 */
async function markCheckoutAttemptExpired(paymentId) {
    await dbQuery(
        `UPDATE public.payments
         SET status = 'expired', modified_at = CURRENT_TIMESTAMP
         WHERE id = $1 AND status IN ('pending', 'failed')`,
        [paymentId]
    );
}

export {
    hasSucceededPayment,
    getSucceededEventIdsForUser,
    getPaymentBySessionIdForUser,
    getPaymentHistoryForUser,
    getStripeCustomerByUserId,
    upsertStripeCustomer,
    createPendingPayment,
    attachCheckoutSession,
    reserveCheckoutPayment,
    markCheckoutAttemptExpired,
};
