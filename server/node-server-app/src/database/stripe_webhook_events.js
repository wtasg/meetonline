/**
 * Claims a Stripe webhook event ID inside the caller's database transaction.
 * Requires a transaction-bound pg client so that if payment or notification
 * updates fail and roll back, the event claim rolls back with them and Stripe
 * can safely retry.
 * @param {string} eventId - Stripe event ID.
 * @param {string} type - Stripe event type.
 * @param {import('pg').PoolClient} client - Active transaction client (required).
 * @returns {Promise<boolean>} True if newly claimed, false if already committed.
 */
async function claimWebhookEvent(eventId, type, client) {
    if (!client || typeof client.query !== "function") {
        throw new TypeError("claimWebhookEvent requires a transaction-bound pg client.");
    }
    const sql = `
        INSERT INTO public.stripe_webhook_events (event_id, type)
        VALUES ($1, $2)
        ON CONFLICT (event_id) DO NOTHING
        RETURNING event_id
    `;
    const res = await client.query(sql, [eventId, type]);
    return res.rowCount > 0;
}

export { claimWebhookEvent };
