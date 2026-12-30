import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, Container, Label, Stack, Text } from "@wtasnorg/ui";
import { fetchUserAccount } from "../actions/userAccountActions.js";
import { ConnectedAccounts } from "./ConnectedAccounts";

function UserAccount() {
    const [account, setAccount] = useState({ username: "", createdAt: "", modifiedAt: "" });
    useEffect(() => {
        (async function () {
            setAccount(await fetchUserAccount());
        })();
    }, []);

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
        </Container>
    );
}

export { UserAccount };
