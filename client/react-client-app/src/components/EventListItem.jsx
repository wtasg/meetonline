import { useState } from "react";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, Stack, Text } from "@wtasnorg/ui";

/**
 * EventListItem - Display a single event in a list
 * @param {object} props
 * @param {object} props.event - Event data (minimal or full)
 * @param {boolean} props.isAuthenticated - Whether user is authenticated
 * @param {boolean} props.isMinimal - Whether displaying minimal info only
 */
function EventListItem({ event, isAuthenticated, isMinimal }) {
    const [isExpanded, setIsExpanded] = useState(false);

    const formatDate = (dateString) => {
        if (!dateString) return "";
        try {
            return new Date(dateString).toLocaleString();
        } catch {
            return dateString;
        }
    };

    if (isMinimal || !isAuthenticated) {
        return (
            <Card padding="sm">
                <CardHeader>
                    <CardTitle>{event.title}</CardTitle>
                    <CardDescription>Created: {formatDate(event.createdAt)}</CardDescription>
                </CardHeader>
            </Card>
        );
    }

    return (
        <Card padding="sm">
            <CardHeader
                onClick={() => setIsExpanded(!isExpanded)}
                className="clickable"
            >
                <Stack direction="row" align="center" gap="sm">
                    <Badge variant="outline" size="sm">{isExpanded ? "-" : "+"}</Badge>
                    <CardTitle>{event.title}</CardTitle>
                </Stack>
                <CardDescription>Created: {formatDate(event.createdAt)}</CardDescription>
            </CardHeader>
            {isExpanded && (
                <CardContent>
                    <Stack gap="xs">
                        {event.description && (
                            <Text><strong>Description:</strong> {event.description}</Text>
                        )}
                        {event.startAt && (
                            <Text><strong>Start:</strong> {formatDate(event.startAt)}</Text>
                        )}
                        {event.endAt && (
                            <Text><strong>End:</strong> {formatDate(event.endAt)}</Text>
                        )}
                        {event.onlineLocation && (
                            <Text><strong>Location:</strong> {event.onlineLocation}</Text>
                        )}
                        {event.tags && (
                            <Text><strong>Tags:</strong> {event.tags}</Text>
                        )}
                        {event.categories && (
                            <Text><strong>Categories:</strong> {event.categories}</Text>
                        )}
                    </Stack>
                </CardContent>
            )}
        </Card>
    );
}

export { EventListItem };
