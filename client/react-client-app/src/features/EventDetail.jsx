import { useEffect, useState } from "react";
import { Alert, AlertDescription, Badge, Button, Card, CardContent, CardHeader, CardTitle, Container, Heading, Spinner, Stack, Text } from "@wtasnorg/ui";
import { CheckoutSummary, formatStripeAmount, getStripeCurrencyMultiplier } from "@wtasnorg/ui/billing";
import { fetchEvent } from "../actions/eventActions.js";
import { createCheckoutSession } from "../actions/paymentActions.js";
import { navigateTo } from "../hooks/useNavigate.js";

function EventDetail({ eventId }) {
    const [event, setEvent] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;
        async function loadEvent() {
            setLoading(true);
            setError("");
            const result = await fetchEvent(eventId);
            if (cancelled) return;
            if (!result.ok || !result.event) {
                setError(result.message || "Could not load this event.");
                setEvent(null);
            } else {
                setEvent(result.event);
            }
            setLoading(false);
        }
        loadEvent();
        return () => { cancelled = true; };
    }, [eventId]);

    async function startCheckout() {
        const result = await createCheckoutSession(eventId);
        if (!result.ok || !result.checkoutUrl) {
            throw new Error(result.message || "Could not start secure checkout.");
        }
        let parsedUrl;
        try {
            parsedUrl = new URL(result.checkoutUrl);
        } catch {
            throw new Error("Received an invalid checkout URL.");
        }
        if (parsedUrl.protocol !== "https:") {
            throw new Error("Checkout redirect must use HTTPS.");
        }
        window.location.assign(parsedUrl.toString());
    }

    if (loading) {
        return <div className="flex min-h-[40vh] items-center justify-center"><Spinner size="lg" label="Loading event..." /></div>;
    }

    if (error || !event) {
        return (
            <Container className="p-3">
                <Stack gap="md">
                    <Alert variant="destructive"><AlertDescription>{error || "Event not found."}</AlertDescription></Alert>
                    <Button priority="secondary" onClick={() => navigateTo("/events")}>Back to events</Button>
                </Stack>
            </Container>
        );
    }

    const currency = String(event.currency || "usd").toUpperCase();
    const hasAccess = !event.isPaid || event.canViewLocation === true;
    const amountMajor = Number(event.priceMinor || 0) / getStripeCurrencyMultiplier(currency);

    return (
        <Container className="p-3">
            <Stack gap="md">
                <Button priority="ghost" onClick={() => navigateTo("/events")}>Back to events</Button>
                <Card>
                    <CardHeader>
                        <Stack direction="row" align="center" gap="sm" className="wrap">
                            <CardTitle>{event.title}</CardTitle>
                            {event.isPaid && (
                                <Badge variant={hasAccess ? "success" : "warning"} size="sm">
                                    {hasAccess ? (event.isOrganiser ? "Paid · Organiser" : "Paid · Enrolled") : "Paid event"}
                                </Badge>
                            )}
                        </Stack>
                    </CardHeader>
                    <CardContent>
                        <Stack gap="sm">
                            {event.description && <Text>{event.description}</Text>}
                            {event.startAt && <Text variant="muted">Starts {new Date(event.startAt).toLocaleString()}</Text>}
                            {event.endAt && <Text variant="muted">Ends {new Date(event.endAt).toLocaleString()}</Text>}
                            {event.isPaid && (
                                <Heading level={3}>{formatStripeAmount(event.priceMinor, { currency })}</Heading>
                            )}
                            {hasAccess && event.onlineLocation && (
                                <Text><strong>Online location:</strong> {event.onlineLocation}</Text>
                            )}
                            {event.isPaid && !hasAccess && (
                                <Stack gap="sm" className="max-w-xl">
                                    <CheckoutSummary
                                        lineItems={[{ label: event.title, amount: amountMajor, quantity: 1 }]}
                                        currency={currency}
                                        title="Event checkout"
                                        planName="One-time event access"
                                        onCheckout={startCheckout}
                                        secureNotice="Payment is processed securely by Stripe."
                                    />
                                </Stack>
                            )}
                        </Stack>
                    </CardContent>
                </Card>
            </Stack>
        </Container>
    );
}

export { EventDetail };
