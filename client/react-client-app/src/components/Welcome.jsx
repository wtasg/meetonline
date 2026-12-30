import { useState, useEffect } from "react";
import { Alert, AlertDescription, Container, EmptyState, Grid, Heading, Section, Spinner, Stack } from "@wtasnorg/ui";
import { useSession } from "../hooks/useSession";
import { fetchNewEvents, fetchUserNewEvents } from "../actions/eventActions";
import { fetchNewGroups, fetchUserNewGroups } from "../actions/groupActions";
import { EventListItem } from "../components/EventListItem";
import { GroupListItem } from "../components/GroupListItem";

function Welcome() {
    const { hasSession } = useSession();
    const [events, setEvents] = useState([]);
    const [groups, setGroups] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        async function loadData() {
            setLoading(true);
            setError(null);

            try {
                if (hasSession) {
                    // Fetch full details for authenticated users
                    const [eventsResult, groupsResult] = await Promise.all([
                        fetchUserNewEvents(),
                        fetchUserNewGroups()
                    ]);

                    if (eventsResult.ok) {
                        setEvents(eventsResult.user_new_events || []);
                    } else {
                        console.error("Failed to fetch events:", eventsResult.message);
                    }

                    if (groupsResult.ok) {
                        setGroups(groupsResult.user_new_groups || []);
                    } else {
                        console.error("Failed to fetch groups:", groupsResult.message);
                    }
                } else {
                    // Fetch minimal info for unauthenticated users
                    const [eventsResult, groupsResult] = await Promise.all([
                        fetchNewEvents(),
                        fetchNewGroups()
                    ]);

                    if (eventsResult.ok) {
                        setEvents(eventsResult.new_events || []);
                    } else {
                        console.error("Failed to fetch events:", eventsResult.message);
                    }

                    if (groupsResult.ok) {
                        setGroups(groupsResult.new_groups || []);
                    } else {
                        console.error("Failed to fetch groups:", groupsResult.message);
                    }
                }
            } catch (err) {
                console.error("Error loading data:", err);
                setError("Failed to load latest events and groups");
            } finally {
                setLoading(false);
            }
        }

        loadData();
    }, [hasSession]);

    if (loading) {
        return (
            <Container className="p-3">
                <Stack align="center" gap="sm">
                    <Spinner label="Loading..." />
                </Stack>
            </Container>
        );
    }

    if (error) {
        return (
            <Container className="p-3">
                <Alert variant="destructive">
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
            </Container>
        );
    }

    return (
        <Container className="p-3">
            <Grid cols={2} gap="lg">
                <Section>
                    <Heading level={3}>Events</Heading>
                    <Stack gap="sm">
                        {events.length === 0 ? (
                            <EmptyState size="sm" title="No events yet." />
                        ) : (
                            events.map((event) => (
                                <EventListItem
                                    key={event.id}
                                    event={event}
                                    isAuthenticated={hasSession}
                                    isMinimal={!hasSession}
                                />
                            ))
                        )}
                    </Stack>
                </Section>

                <Section>
                    <Heading level={3}>Groups</Heading>
                    <Stack gap="sm">
                        {groups.length === 0 ? (
                            <EmptyState size="sm" title="No groups yet." />
                        ) : (
                            groups.map((group) => (
                                <GroupListItem
                                    key={group.id}
                                    group={group}
                                    isAuthenticated={hasSession}
                                    isMinimal={!hasSession}
                                />
                            ))
                        )}
                    </Stack>
                </Section>
            </Grid>
        </Container>
    );
}

export { Welcome };
