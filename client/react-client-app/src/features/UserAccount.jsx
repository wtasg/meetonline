import { useState, useEffect } from "react";
import { Alert, AlertDescription, Card, CardContent, CardHeader, CardTitle, Container, Label, Stack, Text } from "@wtasnorg/ui";
import { InvoiceList, formatStripeAmount, getStripeCurrencyMultiplier } from "@wtasnorg/ui/billing";
import { fetchUserAccount } from "../actions/userAccountActions.js";
import { fetchPaymentHistory } from "../actions/paymentActions.js";
import { ConnectedAccounts } from "./ConnectedAccounts";

function UserAccount() {
    const [account, setAccount] = useState({ username: "", createdAt: "", modifiedAt: "" });
    const [payments, setPayments] = useState([]);
    const [paymentError, setPaymentError] = useState("");
    useEffect(() => {
        (async function () {
            const [accountResult, paymentResult] = await Promise.all([
                fetchUserAccount(),
                fetchPaymentHistory(),
            ]);
            setAccount(accountResult);
            if (paymentResult.ok) setPayments(paymentResult.payments || []);
            else setPaymentError(paymentResult.message || "Could not load payment history.");
        })();
    }, []);

    const invoices = payments.map((payment) => {
        const currency = String(payment.currency || "usd").toUpperCase();
        const status = {
            pending: "open",
            succeeded: "paid",
            failed: "uncollectible",
            expired: "void",
            refunded: "void",
        }[payment.status] || "open";
        return {
            id: String(payment.id),
            number: `Event ${payment.eventId ?? "payment"}`,
            date: payment.createdAt,
            amount: Number(payment.amountMinor || 0) / getStripeCurrencyMultiplier(currency),
            currency,
            status,
            description: payment.status === "refunded"
                ? "Refunded"
                : payment.status === "succeeded" && Number(payment.amountRefundedMinor) > 0
                    ? `Partially refunded (${formatStripeAmount(payment.amountRefundedMinor, { currency })})`
                    : `Payment status: ${payment.status}`,
        };
    });

    return (
        <Container className="p-3">
            <Card className="max-w-lg">
                <CardHeader>
                    <CardTitle>User Account</CardTitle>
                </CardHeader>
                <CardContent>
                    <Stack gap="md">
                        <Stack gap="xs">
                            <Label>Username</Label>
                            <Text>{account.username}</Text>
                        </Stack>

                        <Stack gap="xs">
                            <Label>Created At</Label>
                            <Stack direction="row" gap="sm" className="wrap">
                                <Text>{new Date(account.createdAt).toLocaleDateString()}</Text>
                                <Text variant="muted">({new Date(account.createdAt).toDateString()})</Text>
                            </Stack>
                        </Stack>

                        <Stack gap="xs">
                            <Label>Last Modified At</Label>
                            <Stack direction="row" gap="sm" className="wrap">
                                <Text>{new Date(account.modifiedAt).toLocaleDateString()}</Text>
                                <Text variant="muted">({new Date(account.modifiedAt).toDateString()})</Text>
                            </Stack>
                        </Stack>

                        <ConnectedAccounts />
                    </Stack>
                </CardContent>
            </Card>

            <Card className="mt-6">
                <CardHeader><CardTitle>Payment history</CardTitle></CardHeader>
                <CardContent>
                    <Stack gap="sm">
                        {paymentError && <Alert variant="destructive"><AlertDescription>{paymentError}</AlertDescription></Alert>}
                        <InvoiceList invoices={invoices} emptyMessage="No payments yet." />
                    </Stack>
                </CardContent>
            </Card>
        </Container>
    );
}

export { UserAccount };
