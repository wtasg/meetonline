import { useState } from "react";
import { LogOut } from "lucide-react";
import { Button } from "@wtasnorg/ui";
import { useSession } from "../hooks/useSession";
import { navigateTo } from "../hooks/useNavigate";
import { logoutAction } from "../actions/authActions";

function Logout() {
    const { logout } = useSession();
    const [loggingOut, setLoggingOut] = useState(false);

    async function handleLogout() {
        setLoggingOut(true);
        try {
            await logoutAction();
            logout();
            navigateTo("/");
        } catch (err) {
            console.error(err);
            setLoggingOut(false);
        }
    }

    return (
        <Button
            type="button"
            priority="ghost"
            size="sm"
            loading={loggingOut}
            leftIcon={<LogOut size={16} />}
            onClick={handleLogout}
            className="logout-text"
        >
            {loggingOut ? "Logging out..." : "Logout"}
        </Button>
    );
}

export { Logout };
