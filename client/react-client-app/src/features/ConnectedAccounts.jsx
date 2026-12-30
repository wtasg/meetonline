import { useState, useEffect } from "react";
import { Button, Card, CardContent, EmptyState, Heading, Spinner, Stack, Text } from "@wtasnorg/ui";
import { SocialLoginButtons } from "../components/SocialLoginButtons";
import { loadOAuthConnectionsAction, disconnectOAuthAction } from "../actions/oauthActions";

function ConnectedAccounts() {
    const [connections, setConnections] = useState([]);
    const [loading, setLoading] = useState(true);

    const loadConnections = async () => {
        try {
            const data = await loadOAuthConnectionsAction();
            setConnections(data);
        } catch (error) {
            console.error("Error loading connections:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadConnections();
    }, []);

    const handleDisconnect = async (provider) => {
        if (!confirm(`Are you sure you want to disconnect your ${provider} account?`)) return;
        try {
            const success = await disconnectOAuthAction(provider);
            if (success) {
                loadConnections();
            }
        } catch (error) {
            console.error("Error disconnecting:", error);
        }
    };

    if (loading) {
        return <Spinner label="Loading connections..." />;
    }

    return (
        <Stack gap="md" className="mt-4">
            <Stack gap="xs">
                <Heading level={3}>Social Connections</Heading>
                <Text size="sm" variant="muted">Connect your social accounts to log in faster.</Text>
            </Stack>

            <Stack gap="sm">
                {connections.length > 0 ? (
                    connections.map(c => (
                        <Card key={c.provider} padding="sm">
                            <CardContent>
                                <Stack direction="row" justify="between" align="center">
                                    <Stack gap="xs">
                                        <Text weight="bold" className="capitalize">{c.provider}</Text>
                                        <Text size="sm" variant="muted">{c.email}</Text>
                                    </Stack>
                                    <Button
                                        priority="secondary"
                                        size="sm"
                                        onClick={() => handleDisconnect(c.provider)}
                                    >
                                        Disconnect
                                    </Button>
                                </Stack>
                            </CardContent>
                        </Card>
                    ))
                ) : (
                    <EmptyState size="sm" title="No social accounts connected." />
                )}
            </Stack>

            <SocialLoginButtons mode="connect" />
        </Stack>
    );
}

export { ConnectedAccounts };
