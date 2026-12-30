import { useState } from "react";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, Stack, Text } from "@wtasnorg/ui";

function GroupListItem({ group, isAuthenticated, isMinimal }) {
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
                    <CardTitle className="text-base">{group.groupName}</CardTitle>
                    <CardDescription>Created: {formatDate(group.createdAt)}</CardDescription>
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
                    <CardTitle className="text-base">{group.groupName}</CardTitle>
                </Stack>
                <CardDescription>Created: {formatDate(group.createdAt)}</CardDescription>
            </CardHeader>
            {isExpanded && (
                <CardContent className="px-4 pb-4 pt-0">
                    <Stack gap="xs">
                        {group.description && (
                            <Text><strong>Description:</strong> {group.description}</Text>
                        )}
                        <Text><strong>Public:</strong> {group.isPublic ? "Yes" : "No"}</Text>
                        {group.tags && (
                            <Text><strong>Tags:</strong> {group.tags}</Text>
                        )}
                        {group.categories && (
                            <Text><strong>Categories:</strong> {group.categories}</Text>
                        )}
                        {group.members && (
                            <Text><strong>Members:</strong> {group.members}</Text>
                        )}
                    </Stack>
                </CardContent>
            )}
        </Card>
    );
}

export { GroupListItem };
