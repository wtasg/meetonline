import { CONF } from "./net-conf.js";
import { authenticatedFetch } from "./authenticatedFetch.js";

export interface PaymentRecord {
    id: string;
    eventId?: string | number | null;
    stripeCheckoutSessionId?: string | null;
    amountMinor: number;
    amountRefundedMinor: number;
    currency: string;
    status: "pending" | "succeeded" | "failed" | "expired" | "refunded";
    createdAt: string;
}

export interface PaymentResponse {
    ok: boolean;
    message?: string;
    sessionId?: string;
    checkoutUrl?: string;
    payment?: PaymentRecord;
    payments?: PaymentRecord[];
}

async function readPaymentResponse(response: Response): Promise<PaymentResponse> {
    try {
        return await response.json() as PaymentResponse;
    } catch {
        return { ok: false, message: "The payment service returned an invalid response." };
    }
}

async function createCheckoutSession(eventId: string | number): Promise<PaymentResponse> {
    try {
        const response = await authenticatedFetch(`${CONF.HTTPS_SERVER}/${CONF.URLS.PAYMENTS_CHECKOUT}`, {
            credentials: "include",
            method: "POST",
            headers: { "Accept": "application/json", "Content-Type": "application/json" },
            body: JSON.stringify({ eventId }),
        });
        return await readPaymentResponse(response);
    } catch (err: unknown) {
        return { ok: false, message: (err as Error).message || "Could not start checkout." };
    }
}

async function fetchPaymentStatus(sessionId: string): Promise<PaymentResponse> {
    try {
        const response = await authenticatedFetch(
            `${CONF.HTTPS_SERVER}/${CONF.URLS.PAYMENTS_STATUS}/${encodeURIComponent(sessionId)}`,
            { credentials: "include", method: "GET", headers: { "Accept": "application/json" } }
        );
        return await readPaymentResponse(response);
    } catch (err: unknown) {
        return { ok: false, message: (err as Error).message || "Could not retrieve payment status." };
    }
}

async function fetchPaymentHistory(options: { limit?: number; offset?: number } = {}): Promise<PaymentResponse> {
    try {
        const params = new URLSearchParams();
        if (options.limit !== undefined) params.set("limit", String(options.limit));
        if (options.offset !== undefined) params.set("offset", String(options.offset));
        const query = params.size ? `?${params.toString()}` : "";
        const response = await authenticatedFetch(
            `${CONF.HTTPS_SERVER}/${CONF.URLS.PAYMENTS_HISTORY}${query}`,
            { credentials: "include", method: "GET", headers: { "Accept": "application/json" } }
        );
        return await readPaymentResponse(response);
    } catch (err: unknown) {
        return { ok: false, message: (err as Error).message || "Could not retrieve payment history.", payments: [] };
    }
}

export { createCheckoutSession, fetchPaymentStatus, fetchPaymentHistory };
