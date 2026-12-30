import { useEffect, useState } from "react";
import { Button, Card, CardContent, CardHeader, CardTitle, Container, Stack, Text } from "@wtasnorg/ui";
import { PaymentStatusAlert } from "@wtasnorg/ui/billing";
import { fetchPaymentStatus } from "../actions/paymentActions.js";
import { navigateTo } from "../hooks/useNavigate.js";

const TERMINAL_STATUSES = new Set(["succeeded", "failed", "expired", "refunded"]);

function statusForAlert(status) {
    if (status === "succeeded") return "succeeded";
    if (status === "failed") return "failed";
    if (status === "expired" || status === "refunded") return "canceled";
    return "processing";
}

function PaymentReturn({ cancelled = false }) {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("session_id");
    const eventId = params.get("eventId");
    const [payment, setPayment] = useState(null);
    const [message, setMessage] = useState("");
    const [polling, setPolling] = useState(!cancelled && Boolean(sessionId));

    useEffect(() => {
        if (cancelled || !sessionId) return undefined;
        let disposed = false;
        let timeoutId;
        let attempts = 0;

        async function poll() {
            const result = await fetchPaymentStatus(sessionId);
            if (disposed) return;
            if (!result.ok || !result.payment) {
                setMessage(result.message || "Could not verify payment status.");
                setPolling(false);
                return;
            }
            setPayment(result.payment);
            if (TERMINAL_STATUSES.has(result.payment.status)) {
                setPolling(false);
                return;
            }
            attempts += 1;
            if (attempts >= 20) {
                setMessage("Payment is still processing. You can return to this page to check again.");
                setPolling(false);
                return;
            }
            timeoutId = window.setTimeout(poll, 1500);
        }

        poll();
        return () => {
            disposed = true;
            if (timeoutId) window.clearTimeout(timeoutId);
        };
    }, [cancelled, sessionId]);

    let status = cancelled ? "canceled" : statusForAlert(payment?.status);
    if (!cancelled && !sessionId) status = "failed";
    const description = cancelled
        ? "Checkout was cancelled. No access was granted by the redirect; payment access follows the server's verified payment status."
        : !sessionId
            ? "The Checkout Session ID is missing, so payment could not be verified."
            : message || (polling
                ? "Checking the payment status with the server…"
                : payment?.status === "succeeded"
                    ? "Your payment is confirmed. Event access is now available."
                    : payment?.status === "refunded"
                        ? "This payment has been refunded."
                        : payment?.status === "expired"
                            ? "This checkout session expired. You can start a new checkout from the event page."
                            : payment
                                ? `Payment status: ${payment.status}.`
                                : "Payment status could not be verified.");

    return (
        <Container className="p-3">
            <Card className="mx-auto max-w-2xl">
                <CardHeader><CardTitle>{cancelled ? "Checkout cancelled" : "Payment status"}</CardTitle></CardHeader>
                <CardContent>
                    <Stack gap="md">
                        <PaymentStatusAlert
                            status={status}
                            description={description}
                            paymentId={sessionId || undefined}
                        />
                        {polling && <Text variant="muted">This page checks the server every 1.5 seconds for up to 30 seconds.</Text>}
                        {payment?.eventId && <Button onClick={() => navigateTo(`/event/${payment.eventId}`)}>Return to event</Button>}
                        {cancelled && eventId && <Button onClick={() => navigateTo(`/event/${eventId}`)}>Return to event</Button>}
                        <Button priority="secondary" onClick={() => navigateTo("/events")}>Browse events</Button>
                    </Stack>
                </CardContent>
            </Card>
        </Container>
    );
}

export { PaymentReturn };
