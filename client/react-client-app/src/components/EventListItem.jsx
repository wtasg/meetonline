import { useState } from "react";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, Stack, Text } from "@wtasnorg/ui";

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
            <Card variant="outlined" className="transition-colors hover:bg-surface-muted/50">
                <CardHeader className="p-4">
                    <CardTitle className="text-base">{event.title}</CardTitle>
                    <CardDescription>Created: {formatDate(event.createdAt)}</CardDescription>
                </CardHeader>
            </Card>
        );
    }

    return (
        <Card variant="outlined" className="transition-colors hover:bg-surface-muted/50">
            <CardHeader
                onClick={() => setIsExpanded(!isExpanded)}
                className="cursor-pointer p-4"
            >
                <Stack direction="row" align="center" gap="sm">
                    <Badge variant="outline" size="sm">{isExpanded ? "-" : "+"}</Badge>
                    <CardTitle className="text-base">{event.title}</CardTitle>
                </Stack>
                <CardDescription>Created: {formatDate(event.createdAt)}</CardDescription>
            </CardHeader>
            {isExpanded && (
                <CardContent className="px-4 pb-4 pt-0">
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
