import { Alert, AlertDescription, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Container, EmptyState, Heading, Input, Spinner, Stack, Text } from "@wtasnorg/ui";
import { formatStripeAmount } from "@wtasnorg/ui/billing";
import { useSearch } from "../hooks/useSearch.js";
import { navigateTo } from "../hooks/useNavigate.js";

/**
 * Search component with client-side throttling
 */
function Search() {
    const { searchTerm, results, loading, error, handleSearch, setSearchTerm } = useSearch();

    const handleInputChange = (e) => {
        const value = e.target.value;
        setSearchTerm(value);
        handleSearch(value);
    };

    return (
        <Container className="p-3">
            <Stack gap="md">
                <Heading level={2}>Search</Heading>
                <Stack gap="xs">
                    <Input
                        type="text"
                        placeholder="Search for users, events, or groups..."
                        value={searchTerm}
                        onChange={handleInputChange}
                    />
                    {loading && <Spinner size="sm" label="Searching..." />}
                </Stack>

                {error && (
                    <Alert variant="destructive">
                        <AlertDescription>{error}</AlertDescription>
                    </Alert>
                )}

                {searchTerm && (
                    <Stack gap="lg">
                        {/* Users Results */}
                        {results.users.length > 0 && (
                            <Stack gap="sm">
                                <Heading level={3}>Users ({results.users.length})</Heading>
                                <Stack gap="sm">
                                    {results.users.map((user) => (
                                        <Card key={user.id} padding="sm">
                                            <CardHeader>
                                                <CardTitle>{user.profileName || user.displayName}</CardTitle>
                                                <CardDescription>
                                                    Display Name: {user.displayName}
                                                    {user.email && ` • ${user.email}`}
                                                </CardDescription>
                                            </CardHeader>
                                        </Card>
                                    ))}
                                </Stack>
                            </Stack>
                        )}

                        {/* Events Results */}
                        {results.events.length > 0 && (
                            <Stack gap="sm">
                                <Heading level={3}>Events ({results.events.length})</Heading>
                                <Stack gap="sm">
                                    {results.events.map((event) => (
                                        <Card key={event.id} padding="sm">
                                            <CardHeader>
                                                <CardTitle>{event.title}</CardTitle>
                                                <CardDescription>
                                                    {new Date(event.startAt).toLocaleDateString()}
                                                </CardDescription>
                                            </CardHeader>
                                            {event.description && (
                                                <CardContent>
                                                    <Text variant="muted">
                                                        {event.description.substring(0, 150)}
                                                        {event.description.length > 150 ? "..." : ""}
                                                    </Text>
                                                </CardContent>
                                            )}
                                            {event.isPaid && (
                                                <CardContent>
                                                    <Text variant="muted">
                                                        {formatStripeAmount(event.priceMinor, { currency: String(event.currency || "usd").toUpperCase() })}
                                                    </Text>
                                                </CardContent>
                                            )}
                                            <CardContent>
                                                <Button priority="secondary" onClick={() => navigateTo(`/event/${event.id}`)}>
                                                    View event
                                                </Button>
                                            </CardContent>
                                        </Card>
                                    ))}
                                </Stack>
                            </Stack>
                        )}

                        {/* Groups Results */}
                        {results.groups.length > 0 && (
                            <Stack gap="sm">
                                <Heading level={3}>Groups ({results.groups.length})</Heading>
                                <Stack gap="sm">
                                    {results.groups.map((group) => (
                                        <Card key={group.id} padding="sm">
                                            <CardHeader>
                                                <CardTitle>{group.groupName}</CardTitle>
                                            </CardHeader>
                                            {group.description && (
                                                <CardContent>
                                                    <Text variant="muted">
                                                        {group.description.substring(0, 150)}
                                                        {group.description.length > 150 ? "..." : ""}
                                                    </Text>
                                                </CardContent>
                                            )}
                                        </Card>
                                    ))}
                                </Stack>
                            </Stack>
                        )}

                        {/* No Results */}
                        {results.users.length === 0 &&
                            results.events.length === 0 &&
                            results.groups.length === 0 &&
                            !loading &&
                            !error && (
                            <EmptyState title={`No results found for "${searchTerm}"`} />
                        )}
                    </Stack>
                )}
            </Stack>
        </Container>
    );
}

export default Search;
