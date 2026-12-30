import { pool } from "../database/db.js";
import {
    attachCheckoutSession,
    getPaymentBySessionIdForUser,
    getPaymentHistoryForUser,
    getStripeCustomerByUserId,
    markCheckoutAttemptExpired,
    reserveCheckoutPayment,
    upsertStripeCustomer,
} from "../database/payment.js";
import { claimWebhookEvent } from "../database/stripe_webhook_events.js";
import { createNotification } from "../database/notification.js";
import { getEventById } from "../database/event.js";
import { getUserProfileByUserId } from "../database/user_profile.js";
import { PaymentModel, isValidPriceMinor } from "../models/paymentModel.js";
import { hybridAuthMiddleware } from "../middlewares/hybridAuthMiddleware.js";
import { apiRateLimiter, webhookRateLimiter } from "../middlewares/rateLimitMiddleware.js";
import {
    getStripeClient,
    getStripeWebhookSecret,
    isStripeEnabled,
    withStripeCircuitBreaker,
} from "../utils/stripe.js";

const FRONTEND_FALLBACK_URL = "https://meet.online";

function frontendUrl() {
    return (process.env.FRONTEND_URL || FRONTEND_FALLBACK_URL).replace(/\/+$/, "");
}

function isUsableProfile(profile) {
    return profile && !profile.__isNull && !profile.__isDefault && profile.id;
}

async function getCallerProfile(req) {
    const userId = req.user?.userId;
    if (!userId) return null;
    return getUserProfileByUserId(userId);
}

async function getOrCreateStripeCustomer(accountId) {
    const current = await getStripeCustomerByUserId(accountId);
    if (current) return current;

    const stripe = getStripeClient();
    const customer = await withStripeCircuitBreaker(() => stripe.customers.create(
        { metadata: { user_account_id: String(accountId) } },
        { idempotencyKey: `meetonline-customer-${accountId}` }
    ));
    return upsertStripeCustomer(accountId, customer.id);
}

async function reserveOrReuseCheckout(userProfileId, event) {
    const maxAttempts = 3;
    for (let attemptNumber = 0; attemptNumber < maxAttempts; attemptNumber += 1) {
        const attempt = await reserveCheckoutPayment({
            userProfileId,
            eventId: event.id,
            amountMinor: event.priceMinor,
            currency: event.currency,
        });
        if (attempt.alreadyEntitled || !attempt.payment?.stripeCheckoutSessionId) return attempt;

        const stripe = getStripeClient();
        const session = await withStripeCircuitBreaker(() =>
            stripe.checkout.sessions.retrieve(attempt.payment.stripeCheckoutSessionId)
        );
        if (session.status === "open" && session.url) return { ...attempt, session };
        if (session.status === "complete") return { ...attempt, session };

        await markCheckoutAttemptExpired(attempt.payment.id);
    }
    throw new Error("Checkout Session could not be refreshed after multiple attempts.");
}

async function checkoutSessionPOST(req, res) {
    if (!isStripeEnabled()) {
        return res.status(503).json({ ok: false, message: "Payments are currently unavailable." });
    }
    const rawEventId = req.body?.eventId;
    if (typeof rawEventId !== "string" && typeof rawEventId !== "number") {
        return res.status(400).json({ ok: false, message: "eventId is required." });
    }
    const eventId = String(rawEventId);
    if (!/^\d+$/.test(eventId) || BigInt(eventId) <= 0n) {
        return res.status(400).json({ ok: false, message: "eventId must be a positive integer." });
    }

    try {
        const profile = await getCallerProfile(req);
        if (!isUsableProfile(profile)) {
            return res.status(404).json({ ok: false, message: "User profile not found." });
        }
        const event = await getEventById(eventId);
        if (!event) {
            return res.status(404).json({ ok: false, message: "Event not found." });
        }
        if (!event.isPaid) {
            return res.status(409).json({ ok: false, message: "This event does not require payment." });
        }
        if (String(event.organiserId) === String(profile.id)) {
            return res.status(409).json({ ok: false, message: "Organisers do not need to purchase their own event." });
        }
        if (!isValidPriceMinor(event.priceMinor, event.currency)) {
            return res.status(409).json({ ok: false, message: "This event has an invalid price configuration." });
        }

        const reserved = await reserveOrReuseCheckout(profile.id, event);
        if (reserved.alreadyEntitled) {
            return res.status(409).json({ ok: false, message: "You already have access to this event." });
        }
        if (reserved.session?.status === "complete") {
            return res.status(409).json({
                ok: false,
                sessionId: reserved.session.id,
                message: "This Checkout Session is complete. Check payment status before starting another session.",
            });
        }
        if (reserved.session?.status === "open" && reserved.session.url) {
            return res.status(200).json({
                ok: true,
                sessionId: reserved.session.id,
                checkoutUrl: reserved.session.url,
            });
        }

        const customer = await getOrCreateStripeCustomer(req.user.userId);
        if (!customer) throw new Error("Unable to save Stripe customer mapping.");

        const stripe = getStripeClient();
        const baseUrl = frontendUrl();
        const session = await withStripeCircuitBreaker(() => stripe.checkout.sessions.create(
            {
                mode: "payment",
                payment_method_types: ["card"],
                customer: customer.stripeCustomerId,
                client_reference_id: reserved.payment.clientReferenceId,
                payment_intent_data: {
                    metadata: {
                        client_reference_id: reserved.payment.clientReferenceId,
                        payment_id: String(reserved.payment.id),
                    },
                },
                line_items: [{
                    quantity: 1,
                    price_data: {
                        currency: reserved.payment.currency,
                        unit_amount: reserved.payment.amountMinor,
                        product_data: { name: event.title },
                    },
                }],
                success_url: `${baseUrl}/payments/success?session_id={CHECKOUT_SESSION_ID}`,
                cancel_url: `${baseUrl}/payments/cancel?eventId=${encodeURIComponent(event.id)}`,
            },
            { idempotencyKey: reserved.payment.clientReferenceId }
        ));

        if (!session?.id || typeof session.url !== "string" || !session.url) {
            throw new Error("Stripe returned a Checkout Session without an ID or URL.");
        }
        const attached = await attachCheckoutSession(
            reserved.payment.id,
            session.id,
            session.expires_at ? new Date(session.expires_at * 1000) : null
        );
        if (!attached) throw new Error("Could not attach Checkout Session to payment.");

        return res.status(201).json({ ok: true, sessionId: session.id, checkoutUrl: session.url });
    } catch (err) {
        console.error("Checkout Session creation failed:", err?.message || err);
        return res.status(502).json({ ok: false, message: "Could not start Checkout. Please retry." });
    }
}

async function paymentStatusGET(req, res) {
    const sessionId = req.params?.sessionId;
    if (typeof sessionId !== "string" || !sessionId.trim()) {
        return res.status(400).json({ ok: false, message: "sessionId is required." });
    }
    try {
        const profile = await getCallerProfile(req);
        if (!isUsableProfile(profile)) {
            return res.status(404).json({ ok: false, message: "Payment not found." });
        }
        const payment = await getPaymentBySessionIdForUser(sessionId, profile.id);
        if (!payment) {
            return res.status(404).json({ ok: false, message: "Payment not found." });
        }
        return res.status(200).json({ ok: true, payment: payment.toClient() });
    } catch (err) {
        console.error("Payment status lookup failed:", err?.message || err);
        return res.status(500).json({ ok: false, message: "Could not retrieve payment status." });
    }
}

async function paymentHistoryGET(req, res) {
    try {
        const profile = await getCallerProfile(req);
        if (!isUsableProfile(profile)) {
            return res.status(404).json({ ok: false, payments: [], message: "User profile not found." });
        }
        const payments = await getPaymentHistoryForUser(profile.id, {
            limit: req.query.limit,
            offset: req.query.offset,
        });
        return res.status(200).json({ ok: true, payments: payments.map((payment) => payment.toClient()) });
    } catch (err) {
        console.error("Payment history lookup failed:", err?.message || err);
        return res.status(500).json({ ok: false, payments: [], message: "Could not retrieve payment history." });
    }
}

async function findPaymentForWebhook(client, { sessionId = null, paymentIntentId = null, clientReferenceId = null }) {
    const conditions = [];
    const values = [];
    if (sessionId) {
        values.push(sessionId);
        conditions.push(`stripe_checkout_session_id = $${values.length}`);
    }
    if (paymentIntentId) {
        values.push(paymentIntentId);
        conditions.push(`stripe_payment_intent_id = $${values.length}`);
    }
    if (clientReferenceId) {
        values.push(clientReferenceId);
        conditions.push(`client_reference_id = $${values.length}`);
    }
    if (conditions.length === 0) return null;

    const result = await client.query(
        `SELECT * FROM public.payments
         WHERE ${conditions.join(" OR ")}
         ORDER BY created_at DESC
         LIMIT 1
         FOR UPDATE`,
        values
    );
    return result.rowCount ? PaymentModel.fromDatabaseRow(result.rows[0]) : null;
}

async function updatePaymentFromWebhook(client, payment, { status, paymentIntentId = null, amountRefundedMinor = 0 }) {
    const result = await client.query(
        `UPDATE public.payments
         SET status = $2,
             stripe_payment_intent_id = COALESCE($3, stripe_payment_intent_id),
             amount_refunded_minor = GREATEST(amount_refunded_minor, $4),
             modified_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING *`,
        [payment.id, status, paymentIntentId, amountRefundedMinor]
    );
    return PaymentModel.fromDatabaseRow(result.rows[0]);
}

async function notifyPaymentStateChange(client, before, after, stripeEventId) {
    if (before.status === after.status || !after.userProfileId) return;
    const messages = {
        succeeded: "Your payment was successful.",
        failed: "Your payment attempt failed. You can retry Checkout.",
        refunded: "Your payment was fully refunded.",
    };
    const typeByStatus = {
        succeeded: "payment_succeeded",
        failed: "payment_failed",
        refunded: "payment_refunded",
    };
    const type = typeByStatus[after.status];
    if (!type) return;
    const notification = await createNotification({
        userProfileId: after.userProfileId,
        type,
        source: after.eventId ?? after.id,
        message: messages[after.status],
    }, client);
    if (!notification) throw new Error(`Failed to create notification for Stripe event ${stripeEventId}.`);
}

async function processStripeWebhookEvent(client, event, refundClientReferenceId = null) {
    const claimed = await claimWebhookEvent(event.id, event.type, client);
    if (!claimed) return;

    const object = event.data?.object;
    if (!object) throw new Error("Stripe webhook event has no data object.");

    if (event.type === "checkout.session.completed" || event.type === "checkout.session.expired") {
        const payment = await findPaymentForWebhook(client, {
            sessionId: object.id,
            clientReferenceId: object.client_reference_id,
        });
        if (!payment) throw new Error("Checkout Session does not match a local payment.");
        const paymentIntentId = typeof object.payment_intent === "string"
            ? object.payment_intent
            : object.payment_intent?.id ?? null;
        let nextStatus = payment.status;

        if (event.type === "checkout.session.expired") {
            if (["pending", "failed"].includes(payment.status)) nextStatus = "expired";
        } else if (object.payment_status === "paid") {
            if (Number(object.amount_total) !== payment.amountMinor || String(object.currency).toLowerCase() !== payment.currency) {
                throw new Error("Checkout Session amount or currency does not match the payment row.");
            }
            if (payment.amountRefundedMinor >= payment.amountMinor) nextStatus = "refunded";
            else if (["pending", "failed"].includes(payment.status)) nextStatus = "succeeded";
        }

        const updated = await updatePaymentFromWebhook(client, payment, {
            status: nextStatus,
            paymentIntentId,
        });
        await notifyPaymentStateChange(client, payment, updated, event.id);
        return;
    }

    if (event.type === "payment_intent.payment_failed") {
        const payment = await findPaymentForWebhook(client, {
            paymentIntentId: object.id,
            clientReferenceId: object.metadata?.client_reference_id,
        });
        if (!payment) throw new Error("PaymentIntent does not match a local payment.");
        const nextStatus = payment.status === "pending" ? "failed" : payment.status;
        const updated = await updatePaymentFromWebhook(client, payment, {
            status: nextStatus,
            paymentIntentId: object.id,
        });
        await notifyPaymentStateChange(client, payment, updated, event.id);
        return;
    }

    if (event.type === "charge.refunded") {
        const chargePaymentIntentId = typeof object.payment_intent === "string"
            ? object.payment_intent
            : object.payment_intent?.id ?? null;
        let payment = await findPaymentForWebhook(client, { paymentIntentId: chargePaymentIntentId });
        const clientReferenceId = refundClientReferenceId ?? object.metadata?.client_reference_id ?? null;
        if (!payment && chargePaymentIntentId && clientReferenceId) {
            payment = await findPaymentForWebhook(client, {
                paymentIntentId: chargePaymentIntentId,
                clientReferenceId,
            });
        }
        if (!payment) throw new Error("Refunded Charge does not match a local payment.");

        const amountRefundedMinor = Math.max(payment.amountRefundedMinor, Number(object.amount_refunded) || 0);
        const nextStatus = amountRefundedMinor >= payment.amountMinor ? "refunded" : payment.status;
        const updated = await updatePaymentFromWebhook(client, payment, {
            status: nextStatus,
            paymentIntentId: chargePaymentIntentId,
            amountRefundedMinor,
        });
        await notifyPaymentStateChange(client, payment, updated, event.id);
    }
}

async function stripeWebhookPOST(req, res) {
    if (!isStripeEnabled()) {
        return res.status(503).json({ ok: false, message: "Stripe webhooks are currently unavailable." });
    }
    if (!Buffer.isBuffer(req.body)) {
        return res.status(400).json({ ok: false, message: "Expected a raw JSON webhook body." });
    }

    let stripe;
    let stripeEvent;
    try {
        stripe = getStripeClient();
        stripeEvent = stripe.webhooks.constructEvent(
            req.body,
            req.headers["stripe-signature"],
            getStripeWebhookSecret()
        );
    } catch (err) {
        const message = String(err?.message || "");
        if (message.includes("required when Stripe is enabled")) {
            console.error("Stripe webhook configuration error:", message);
            return res.status(503).json({ ok: false, message: "Stripe webhook is not configured." });
        }
        return res.status(400).json({ ok: false, message: "Invalid Stripe webhook signature." });
    }

    if (!pool) {
        return res.status(503).json({ ok: false, message: "Database is unavailable." });
    }

    let refundClientReferenceId = null;
    const charge = stripeEvent.type === "charge.refunded" ? stripeEvent.data?.object : null;
    const paymentIntentId = typeof charge?.payment_intent === "string"
        ? charge.payment_intent
        : charge?.payment_intent?.id ?? null;
    if (paymentIntentId) {
        try {
            const existingPayment = await pool.query(
                "SELECT 1 FROM public.payments WHERE stripe_payment_intent_id = $1 LIMIT 1",
                [paymentIntentId]
            );
            if (existingPayment.rowCount === 0) {
                const paymentIntent = await withStripeCircuitBreaker(() =>
                    stripe.paymentIntents.retrieve(paymentIntentId)
                );
                refundClientReferenceId = paymentIntent.metadata?.client_reference_id ?? null;
            }
        } catch (err) {
            console.error("Stripe refund correlation lookup failed:", err?.message || err);
            return res.status(500).json({ ok: false, message: "Webhook processing failed. Stripe should retry." });
        }
    }

    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        await processStripeWebhookEvent(client, stripeEvent, refundClientReferenceId);
        await client.query("COMMIT");
        return res.status(200).json({ received: true });
    } catch (err) {
        try {
            await client.query("ROLLBACK");
        } catch (rollbackError) {
            console.error("Stripe webhook rollback failed:", rollbackError?.message || rollbackError);
        }
        console.error("Stripe webhook processing failed:", {
            eventId: stripeEvent.id,
            eventType: stripeEvent.type,
            message: err?.message || "Unknown processing error",
        });
        return res.status(500).json({ ok: false, message: "Webhook processing failed. Stripe should retry." });
    } finally {
        client.release();
    }
}

function setupPaymentHandler(app) {
    app.post("/payments/checkout-session", hybridAuthMiddleware, apiRateLimiter, checkoutSessionPOST);
    app.get("/payments/status/:sessionId", hybridAuthMiddleware, apiRateLimiter, paymentStatusGET);
    app.get("/payments/history", hybridAuthMiddleware, apiRateLimiter, paymentHistoryGET);
    app.post("/webhooks/stripe", webhookRateLimiter, stripeWebhookPOST);
}

export {
    setupPaymentHandler,
    checkoutSessionPOST,
    paymentStatusGET,
    paymentHistoryGET,
    stripeWebhookPOST,
    processStripeWebhookEvent,
};
