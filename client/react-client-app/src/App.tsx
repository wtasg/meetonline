import { useEffect } from "react";
import { Menu } from "./features/Menu";
import { Content } from "./features/Content";
import { navigateTo, syncPathFromBrowser } from "./hooks/useNavigate";
import { applyFontSize, applyFontContrast, settingsStorage } from "./utils/settings";
import { useSession } from "./hooks/useSession";
import { LoadingScreen } from "./components/LoadingScreen";

function App(): React.JSX.Element {
    const { loading } = useSession();

    useEffect(() => {
        const storedFontSize = settingsStorage.retrieve("fontSize");
        const storedFontContrast = settingsStorage.retrieve("fontContrast");

        if (storedFontSize) applyFontSize(storedFontSize);
        if (storedFontContrast) applyFontContrast(storedFontContrast);
    }, []);

    // Keep the app in sync with browser history navigation (back/forward
    // buttons, Alt+Arrow, swipe gestures).
    useEffect(() => {
        window.addEventListener("popstate", syncPathFromBrowser);
        return () => window.removeEventListener("popstate", syncPathFromBrowser);
    }, []);

    if (loading) {
        return <LoadingScreen />;
    }

    return (
        <div className="flex min-h-screen flex-col bg-background text-foreground">
            <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur">
                <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-6">
                    <button
                        type="button"
                        onClick={() => navigateTo("/")}
                        className="shrink-0 cursor-pointer text-lg font-bold tracking-tight text-foreground transition-opacity hover:opacity-80"
                    >
                        MeetOnline
                    </button>
                    <Menu />
                </div>
            </header>
            <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">
                <Content />
            </main>
        </div>
    );
}

export default App;
