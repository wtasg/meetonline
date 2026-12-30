import { query as dbQuery } from "./query.js";

/**
 * Claims a Stripe webhook event ID inside the current transaction/connection.
 * Returns true if claimed (new event), false if already processed.
 * @param {string} eventId - Stripe event ID.
 * @param {string} type - Stripe event type.
 * @param {import('pg').PoolClient} [client] - Optional transaction client.
 * @returns {Promise<boolean>} True if newly claimed.
 */
async function claimWebhookEvent(eventId, type, client = null) {
    const sql = `
        INSERT INTO public.stripe_webhook_events (event_id, type)
        VALUES ($1, $2)
        ON CONFLICT (event_id) DO NOTHING
        RETURNING event_id
    `;
    const res = client ? await client.query(sql, [eventId, type]) : await dbQuery(sql, [eventId, type]);
    return res.rowCount > 0;
}

export { claimWebhookEvent };
