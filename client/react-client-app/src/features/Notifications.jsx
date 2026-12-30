import { useState, useEffect } from "react";
import { Badge, Button, Card, CardContent, CardFooter, Dialog, DialogContent, DialogHeader, DialogTitle, EmptyState, Spinner, Stack, Text } from "@wtasnorg/ui";
import {
    fetchNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    deleteNotification,
} from "../actions/notificationActions.js";
import { ServiceError } from "../components/Error.jsx";
import { resetLocation, resetUserSession } from "../session.js";

function Notifications({ isOpen, onClose }) {
    const [serviceError, setServiceError] = useState({ hasError: false, message: "" });
    const [notifications, setNotifications] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [filter, setFilter] = useState("unread"); // "unread", "read", "all"
    const [loadingMore, setLoadingMore] = useState(false);
    const [offset, setOffset] = useState(0);
    const [hasMore, setHasMore] = useState(true);

    const LIMIT = 20;

    useEffect(() => {
        if (!isOpen) return;

        let isMounted = true;

        (async function () {
            try {
                setIsLoading(true);
                setNotifications([]);
                setOffset(0);
                setHasMore(true);

                const options = {
                    limit: LIMIT,
                    offset: 0,
                    days: 3,
                };

                if (filter === "unread") {
                    options.isRead = false;
                } else if (filter === "read") {
                    options.isRead = true;
                }

                const result = await fetchNotifications(options);
                if (!isMounted) return;

                if (!result.ok) {
                    const sessionErrorMessages = [
                        "Missing Cookie Headers.",
                        "Missing Session.",
                        "Invalid Session.",
                        "Authentication required."
                    ];

                    if (sessionErrorMessages.includes(result.message)) {
                        resetUserSession();
                        resetLocation();
                    }
                    setServiceError({ hasError: true, message: result.message });
                    return;
                }

                setNotifications(result.notifications || []);
                setHasMore(result.notifications?.length === LIMIT);

            } catch (error) {
                console.log({ error });
                if (isMounted) {
                    setServiceError({ hasError: true, message: "Unexpected Error" });
                }
            } finally {
                if (isMounted) {
                    setIsLoading(false);
                }
            }
        })();

        return () => { isMounted = false; };
    }, [isOpen, filter]);

    async function loadMore() {
        if (loadingMore || !hasMore) return;

        try {
            setLoadingMore(true);
            const newOffset = offset + LIMIT;

            const options = {
                limit: LIMIT,
                offset: newOffset,
                days: 3,
            };

            if (filter === "unread") {
                options.isRead = false;
            } else if (filter === "read") {
                options.isRead = true;
            }

            const result = await fetchNotifications(options);

            if (result.ok) {
                setNotifications([...notifications, ...(result.notifications || [])]);
                setOffset(newOffset);
                setHasMore(result.notifications?.length === LIMIT);
            } else {
                setServiceError({ hasError: true, message: result.message });
            }
        } catch (error) {
            console.log({ error });
            setServiceError({ hasError: true, message: "Error loading more notifications" });
        } finally {
            setLoadingMore(false);
        }
    }

    async function handleMarkAsRead(notificationId) {
        try {
            const result = await markNotificationAsRead(notificationId);
            if (result.ok) {
                setNotifications(notifications.map(n =>
                    n.id === notificationId ? { ...n, isRead: true, readAt: new Date().toISOString() } : n
                ));
            } else {
                setServiceError({ hasError: true, message: result.message });
            }
        } catch (error) {
            console.log({ error });
            setServiceError({ hasError: true, message: "Error marking notification as read" });
        }
    }

    async function handleMarkAllAsRead() {
        try {
            const result = await markAllNotificationsAsRead();
            if (result.ok) {
                setNotifications(notifications.map(n => ({ ...n, isRead: true, readAt: new Date().toISOString() })));
            } else {
                setServiceError({ hasError: true, message: result.message });
            }
        } catch (error) {
            console.log({ error });
            setServiceError({ hasError: true, message: "Error marking all as read" });
        }
    }

    async function handleDelete(notificationId) {
        try {
            const result = await deleteNotification(notificationId);
            if (result.ok) {
                setNotifications(notifications.filter(n => n.id !== notificationId));
            } else {
                setServiceError({ hasError: true, message: result.message });
            }
        } catch (error) {
            console.log({ error });
            setServiceError({ hasError: true, message: "Error deleting notification" });
        }
    }

    return (
        <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
            <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Notifications</DialogTitle>
                </DialogHeader>

                <Stack gap="md">
                    {serviceError.hasError && <ServiceError hasError={true} message={serviceError.message} />}

                    <Stack direction="row" gap="xs">
                        <Button
                            priority={filter === "unread" ? "primary" : "secondary"}
                            size="sm"
                            onClick={() => setFilter("unread")}
                        >
                            Unread
                        </Button>
                        <Button
                            priority={filter === "read" ? "primary" : "secondary"}
                            size="sm"
                            onClick={() => setFilter("read")}
                        >
                            Read
                        </Button>
                        <Button
                            priority={filter === "all" ? "primary" : "secondary"}
                            size="sm"
                            onClick={() => setFilter("all")}
                        >
                            All
                        </Button>
                    </Stack>

                    {filter === "unread" && notifications.some(n => !n.isRead) && (
                        <div>
                            <Button priority="secondary" size="sm" onClick={handleMarkAllAsRead}>
                                Mark All as Read
                            </Button>
                        </div>
                    )}

                    <Stack gap="sm">
                        {isLoading ? (
                            <Spinner label="Loading notifications..." />
                        ) : notifications.length === 0 ? (
                            <EmptyState size="sm" title="No notifications to display." />
                        ) : (
                            notifications.map((notification) => (
                                <Card key={notification.id} padding="sm">
                                    <CardContent>
                                        <Stack gap="xs">
                                            <Badge variant={notification.isRead ? "secondary" : "default"} size="sm">
                                                {notification.type.replace(/_/g, " ")}
                                            </Badge>
                                            <Text>{notification.message}</Text>
                                            <Text size="sm" variant="muted">
                                                {new Date(notification.createdAt).toLocaleString()}
                                            </Text>
                                        </Stack>
                                    </CardContent>
                                    <CardFooter>
                                        <Stack direction="row" gap="xs">
                                            {!notification.isRead && (
                                                <Button
                                                    priority="secondary"
                                                    size="sm"
                                                    onClick={() => handleMarkAsRead(notification.id)}
                                                >
                                                    Mark as read
                                                </Button>
                                            )}
                                            <Button
                                                priority="danger"
                                                size="sm"
                                                onClick={() => handleDelete(notification.id)}
                                            >
                                                Delete
                                            </Button>
                                        </Stack>
                                    </CardFooter>
                                </Card>
                            ))
                        )}
                    </Stack>

                    {hasMore && !isLoading && (
                        <Button priority="secondary" loading={loadingMore} onClick={loadMore}>
                            {loadingMore ? "Loading..." : "Load More"}
                        </Button>
                    )}
                </Stack>
            </DialogContent>
        </Dialog>
    );
}

export { Notifications };
