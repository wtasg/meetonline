import { useState } from "react";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, Stack, Text } from "@wtasnorg/ui";

/**
 * GroupListItem - Display a single group in a list
 * @param {object} props
 * @param {object} props.group - Group data (minimal or full)
 * @param {boolean} props.isAuthenticated - Whether user is authenticated
 * @param {boolean} props.isMinimal - Whether displaying minimal info only
 */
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
            <Card padding="sm">
                <CardHeader>
                    <CardTitle>{group.groupName}</CardTitle>
                    <CardDescription>Created: {formatDate(group.createdAt)}</CardDescription>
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
                    <CardTitle>{group.groupName}</CardTitle>
                </Stack>
                <CardDescription>Created: {formatDate(group.createdAt)}</CardDescription>
            </CardHeader>
            {isExpanded && (
                <CardContent>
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
