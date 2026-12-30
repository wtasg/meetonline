import { useState, useEffect } from "react";
import { Calendar, Users } from "lucide-react";
import { Alert, AlertDescription, Badge, Button, Card, CardContent, EmptyState, Grid, Heading, Spinner, Stack, Text } from "@wtasnorg/ui";
import { useSession } from "../hooks/useSession";
import { useNavigate } from "../hooks/useNavigate";
import { fetchNewEvents, fetchUserNewEvents } from "../actions/eventActions";
import { fetchNewGroups, fetchUserNewGroups } from "../actions/groupActions";
import { EventListItem } from "../components/EventListItem";
import { GroupListItem } from "../components/GroupListItem";

function Welcome() {
    const { hasSession } = useSession();
    const navigate = useNavigate();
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
            <div className="flex min-h-[40vh] items-center justify-center">
                <Spinner size="lg" label="Loading..." />
            </div>
        );
    }

    if (error) {
        return (
            <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
            </Alert>
        );
    }

    return (
        <Stack gap="lg">
            {/* Hero */}
            <Card variant="elevated" padding="lg">
                <CardContent className="p-0">
                    <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
                        <Stack gap="xs">
                            <Heading level={1}>Meet online, effortlessly.</Heading>
                            <Text variant="muted">
                                Discover upcoming sessions, host live events, and connect with people who share your interests.
                            </Text>
                        </Stack>
                        <div className="flex shrink-0 items-center gap-3">
                            {hasSession ? (
                                <Button priority="primary" onClick={() => navigate("/events")}>
                                    Browse Events
                                </Button>
                            ) : (
                                <>
                                    <Button priority="primary" onClick={() => navigate("/signup")}>
                                        Get started
                                    </Button>
                                    <Button priority="secondary" onClick={() => navigate("/login")}>
                                        Login
                                    </Button>
                                </>
                            )}
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Feeds */}
            <Grid cols={2} gap="lg" className="grid-cols-1 md:grid-cols-2">
                <section className="flex flex-col gap-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Calendar size={20} className="text-primary" />
                            <Heading level={2}>Events</Heading>
                        </div>
                        <Badge variant="secondary" size="sm">{events.length}</Badge>
                    </div>
                    <Stack gap="sm">
                        {events.length === 0 ? (
                            <EmptyState size="sm" title="No events yet." />
                        ) : (
                            events.map((event) => (
                                <div key={event.id} className="space-y-2">
                                    <EventListItem
                                        event={event}
                                        isAuthenticated={hasSession}
                                        isMinimal={!hasSession}
                                    />
                                    {hasSession && (
                                        <Button priority="secondary" size="sm" onClick={() => navigate(`/event/${event.id}`)}>
                                            View event
                                        </Button>
                                    )}
                                </div>
                            ))
                        )}
                    </Stack>
                </section>

                <section className="flex flex-col gap-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Users size={20} className="text-primary" />
                            <Heading level={2}>Groups</Heading>
                        </div>
                        <Badge variant="secondary" size="sm">{groups.length}</Badge>
                    </div>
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
                </section>
            </Grid>
        </Stack>
    );
}

export { Welcome };
