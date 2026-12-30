import { useState, useEffect } from "react";
import { Home, User, UserCircle, Users, Calendar, Search, Bell, Settings, ChevronDown } from "lucide-react";
import { Badge, Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@wtasnorg/ui";
import { useSession } from "../hooks/useSession";
import { navigateTo } from "../hooks/useNavigate";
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
        const interval = setInterval(loadUnreadCount, 30000);

        return () => {
            isMounted = false;
            clearInterval(interval);
        };
    }, [hasSession]);

    return (
        <>
            <nav className="flex flex-1 items-center justify-between gap-4">
                {/* Main navigation */}
                <div className="flex items-center gap-1">
                    <Button
                        type="button"
                        priority="ghost"
                        size="sm"
                        leftIcon={<Home size={16} />}
                        onClick={() => navigateTo("/")}
                    >
                        Home
                    </Button>
                    {hasSession && (
                        <>
                            <Button
                                type="button"
                                priority="ghost"
                                size="sm"
                                leftIcon={<Users size={16} />}
                                onClick={() => navigateTo("/groups")}
                            >
                                Groups
                            </Button>
                            <Button
                                type="button"
                                priority="ghost"
                                size="sm"
                                leftIcon={<Calendar size={16} />}
                                onClick={() => navigateTo("/events")}
                            >
                                Events
                            </Button>
                            <Button
                                type="button"
                                priority="ghost"
                                size="sm"
                                leftIcon={<Search size={16} />}
                                onClick={() => navigateTo("/search")}
                            >
                                Search
                            </Button>
                        </>
                    )}
                </div>

                {/* Right actions */}
                <div className="flex items-center gap-2">
                    {!hasSession && (
                        <>
                            <Button
                                type="button"
                                priority="ghost"
                                size="sm"
                                onClick={() => navigateTo("/login")}
                            >
                                Login
                            </Button>
                            <Button
                                type="button"
                                priority="primary"
                                size="sm"
                                onClick={() => navigateTo("/signup")}
                            >
                                Sign up
                            </Button>
                        </>
                    )}
                    {hasSession && (
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button priority="secondary" size="sm" ariaLabel="User menu">
                                    <span className="flex items-center gap-2">
                                        <UserCircle size={16} />
                                        <span>{displayName()}</span>
                                        {unreadCount > 0 && (
                                            <Badge variant="destructive" size="sm">{unreadCount}</Badge>
                                        )}
                                        <ChevronDown size={14} />
                                    </span>
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuItem onSelect={() => navigateTo("/profile")}>
                                    <span className="flex items-center gap-2">
                                        <UserCircle size={16} />
                                        <span>Profile</span>
                                    </span>
                                </DropdownMenuItem>
                                <DropdownMenuItem onSelect={() => navigateTo("/account")}>
                                    <span className="flex items-center gap-2">
                                        <User size={16} />
                                        <span>Account</span>
                                    </span>
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onSelect={() => setIsNotificationsOpen(true)}>
                                    <span className="flex items-center gap-2">
                                        <Bell size={16} />
                                        <span>Notifications</span>
                                        {unreadCount > 0 && (
                                            <Badge variant="destructive" size="sm">{unreadCount}</Badge>
                                        )}
                                    </span>
                                </DropdownMenuItem>
                                <DropdownMenuItem onSelect={() => setIsSettingsOpen(true)}>
                                    <span className="flex items-center gap-2">
                                        <Settings size={16} />
                                        <span>Settings</span>
                                    </span>
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem>
                                    <Logout />
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}
                </div>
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
