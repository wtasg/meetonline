import { useState, useEffect } from "react";
import { Home, User, UserCircle, Users, Calendar, Search, Bell, Settings, LogOut, ChevronDown } from "lucide-react";
import { Badge, Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger, Stack } from "@wtasnorg/ui";
import { useSession } from "../hooks/useSession";
import { Link } from "../components/Link.jsx";
import { UserSettings } from "./UserSettings";
import { Logout } from "./Logout";
import { Notifications } from "./Notifications";
import { fetchUnreadNotificationCount } from "../actions/notificationActions";

function Menu() {
    const { hasSession, displayName } = useSession();
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
    const [unreadCount, setUnreadCount] = useState(0);

    useEffect(() => {
        if (!hasSession) {
            setUnreadCount(0);
            return;
        }

        let isMounted = true;

        async function loadUnreadCount() {
            try {
                const result = await fetchUnreadNotificationCount();
                if (isMounted && result.ok) {
                    setUnreadCount(result.count || 0);
                }
            } catch (error) {
                console.error("Error loading unread count:", error);
            }
        }

        loadUnreadCount();
        const interval = setInterval(loadUnreadCount, 30000); // Poll every 30 seconds

        return () => {
            isMounted = false;
            clearInterval(interval);
        };
    }, [hasSession]);

    return (
        <>
            <nav className="flex flex-1 sb vac">
                {/* Left section - Main navigation */}
                <Stack direction="row" align="center" gap="sm">
                    <Link to={"/"}>
                        <Stack direction="row" align="center" gap="xs">
                            <Home size={16} />
                            <span>Home</span>
                        </Stack>
                    </Link>
                    {hasSession && (
                        <>
                            <Link to={"/groups"}>
                                <Stack direction="row" align="center" gap="xs">
                                    <Users size={16} />
                                    <span>Groups</span>
                                </Stack>
                            </Link>
                            <Link to={"/events"}>
                                <Stack direction="row" align="center" gap="xs">
                                    <Calendar size={16} />
                                    <span>Events</span>
                                </Stack>
                            </Link>
                        </>
                    )}
                </Stack>

                {/* Center section - Search */}
                {hasSession && (
                    <Stack direction="row" align="center">
                        <Link to={"/search"}>
                            <Stack direction="row" align="center" gap="xs">
                                <Search size={16} />
                                <span>Search</span>
                            </Stack>
                        </Link>
                    </Stack>
                )}

                {/* Right section - User actions */}
                <Stack direction="row" align="center" gap="sm">
                    {!hasSession && (
                        <>
                            <Link to={"/login"}>
                                <Stack direction="row" align="center" gap="xs">
                                    <LogOut size={16} />
                                    <span>Login</span>
                                </Stack>
                            </Link>
                            <Link to={"/signup"}>
                                <Stack direction="row" align="center" gap="xs">
                                    <UserCircle size={16} />
                                    <span>Signup</span>
                                </Stack>
                            </Link>
                        </>
                    )}
                    {hasSession && (
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button priority="ghost" size="sm" ariaLabel="User menu">
                                    <Stack direction="row" align="center" gap="xs">
                                        <UserCircle size={16} />
                                        <span>{displayName()}</span>
                                        {unreadCount > 0 && (
                                            <Badge variant="destructive" size="sm">{unreadCount}</Badge>
                                        )}
                                        <ChevronDown size={14} />
                                    </Stack>
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuItem asChild>
                                    <Link to={"/profile"}>
                                        <Stack direction="row" align="center" gap="xs">
                                            <UserCircle size={16} />
                                            <span>Profile</span>
                                        </Stack>
                                    </Link>
                                </DropdownMenuItem>
                                <DropdownMenuItem asChild>
                                    <Link to={"/account"}>
                                        <Stack direction="row" align="center" gap="xs">
                                            <User size={16} />
                                            <span>Account</span>
                                        </Stack>
                                    </Link>
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onSelect={() => setIsNotificationsOpen(true)}>
                                    <Stack direction="row" align="center" gap="xs">
                                        <Bell size={16} />
                                        <span>Notifications</span>
                                        {unreadCount > 0 && (
                                            <Badge variant="destructive" size="sm">{unreadCount}</Badge>
                                        )}
                                    </Stack>
                                </DropdownMenuItem>
                                <DropdownMenuItem onSelect={() => setIsSettingsOpen(true)}>
                                    <Stack direction="row" align="center" gap="xs">
                                        <Settings size={16} />
                                        <span>Settings</span>
                                    </Stack>
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem>
                                    <Logout />
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}
                </Stack>
            </nav>
            <UserSettings isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
            <Notifications
                isOpen={isNotificationsOpen}
                onClose={() => {
                    setIsNotificationsOpen(false);
                    if (hasSession) {
                        fetchUnreadNotificationCount().then(result => {
                            if (result.ok) setUnreadCount(result.count || 0);
                        });
                    }
                }}
            />
        </>
    );
}

export { Menu };
