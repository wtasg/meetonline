import { lazy, Suspense } from "react";
import { Spinner } from "@wtasnorg/ui";
import { Welcome } from "../components/Welcome";
import { Login } from "./Login";
import { Signup } from "./Signup";
import { authTokenAction, signupAction } from "../actions/authActions";
import { useRoute } from "../hooks/useRoute";
import { useNavigate } from "../hooks/useNavigate";
import { useSession } from "../hooks/useSession";

const UserAccount = lazy(() => import("./UserAccount").then((m) => ({ default: m.UserAccount })));
const UserProfile = lazy(() => import("./UserProfile").then((m) => ({ default: m.UserProfile })));
const Group = lazy(() => import("./Group"));
const Event = lazy(() => import("./Event"));
const Search = lazy(() => import("./Search"));
const ThemePlayground = lazy(() => import("./ThemePlayground"));
const OAuthCallback = lazy(() => import("./OAuthCallback").then((m) => ({ default: m.OAuthCallback })));
const EventDetail = lazy(() => import("./EventDetail").then((m) => ({ default: m.EventDetail })));
const PaymentReturn = lazy(() => import("./PaymentReturn").then((m) => ({ default: m.PaymentReturn })));

function RouteFallback() {
    return (
        <div className="flex min-h-[40vh] items-center justify-center">
            <Spinner size="lg" label="Loading..." />
        </div>
    );
}

function Content() {
    const { hasSession, login } = useSession();
    const navigate = useNavigate();

    async function onLogin({ username, password }) {
        const result = await authTokenAction({ username, password });
        if (result) {
            login(); // Update global session state
            navigate("/");
        } else {
            throw new Error("Login failed. Please check your credentials.");
        }
    }

    async function onSignup({ username, password }) {
        const { ok, signup } = await signupAction({ username, password });
        if (ok && signup) {
            navigate("/login#signup:true");
        }
    }

    const pathname = useRoute();
    const eventDetailMatch = pathname.match(/^\/event\/(\d+)/);

    let view;
    if (pathname.startsWith("/payments/success")) {
        view = hasSession && <PaymentReturn />;
    } else if (pathname.startsWith("/payments/cancel")) {
        view = <PaymentReturn cancelled />;
    } else if (eventDetailMatch) {
        view = hasSession && <EventDetail eventId={eventDetailMatch[1]} />;
    } else if (pathname.startsWith("/login")) {
        view = !hasSession && <Login onLogin={onLogin} />;
    } else if (pathname.startsWith("/signup")) {
        view = !hasSession && <Signup onSignup={onSignup} />;
    } else if (pathname.startsWith("/oauth/callback")) {
        view = <OAuthCallback />;
    } else if (pathname.startsWith("/account")) {
        view = hasSession && <UserAccount />;
    } else if (pathname.startsWith("/profile")) {
        view = hasSession && <UserProfile />;
    } else if (pathname.startsWith("/groups")) {
        view = hasSession && <Group />;
    } else if (pathname.startsWith("/events")) {
        view = hasSession && <Event />;
    } else if (pathname.startsWith("/search")) {
        view = hasSession && <Search />;
    } else if (pathname.startsWith("/theme-playground")) {
        view = <ThemePlayground />;
    } else if (pathname.startsWith("/")) {
        view = <Welcome />;
    } else {
        view = <>ERROR</>;
    }

    return <Suspense fallback={<RouteFallback />}>{view}</Suspense>;
}

export { Content };
