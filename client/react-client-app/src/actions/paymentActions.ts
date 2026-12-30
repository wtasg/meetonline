import {
    createCheckoutSession as netCreateCheckoutSession,
    fetchPaymentHistory as netFetchPaymentHistory,
    fetchPaymentStatus as netFetchPaymentStatus,
    PaymentResponse,
} from "../net/payment.js";

function createCheckoutSession(eventId: string | number): Promise<PaymentResponse> {
    return netCreateCheckoutSession(eventId);
}

function fetchPaymentStatus(sessionId: string): Promise<PaymentResponse> {
    return netFetchPaymentStatus(sessionId);
}

function fetchPaymentHistory(options: { limit?: number; offset?: number } = {}): Promise<PaymentResponse> {
    return netFetchPaymentHistory(options);
}

export { createCheckoutSession, fetchPaymentStatus, fetchPaymentHistory };
