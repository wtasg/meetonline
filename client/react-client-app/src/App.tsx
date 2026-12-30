import { useEffect } from "react";
import { Menu } from "./features/Menu";
import { Content } from "./features/Content";
import { navigateTo, syncPathFromBrowser } from "./hooks/useNavigate";
import { applyFontSize, applyFontContrast, settingsStorage } from "./utils/settings";
import { useSession } from "./hooks/useSession";
import { LoadingScreen } from "./components/LoadingScreen";

function App(): React.JSX.Element {
    const { loading } = useSession();

    // Apply stored font settings on app load
    useEffect(() => {
        const storedFontSize = settingsStorage.retrieve("fontSize");
        const storedFontContrast = settingsStorage.retrieve("fontContrast");

        if (storedFontSize) applyFontSize(storedFontSize);
        if (storedFontContrast) applyFontContrast(storedFontContrast);
    }, []);

    // Keep the app in sync with browser history navigation (back/forward
    // buttons, Alt+Arrow, swipe gestures). Without this, the URL changes
    // but the rendered view stays on the previous route.
    useEffect(() => {
        window.addEventListener("popstate", syncPathFromBrowser);
        return () => window.removeEventListener("popstate", syncPathFromBrowser);
    }, []);

    if (loading) {
        return <LoadingScreen />;
    }

    return (
        <div className="vflex min-h-screen bg-background text-foreground">
            <header className="header flex sb vac px-4">
                <div className="flex vac hac clickable font-semibold" onClick={() => navigateTo("/")}>MeetOnline</div>
                <Menu />
            </header>
            <main className="flex-1 p-4">
                <Content />
            </main>
        </div>
    );
}

export default App;
