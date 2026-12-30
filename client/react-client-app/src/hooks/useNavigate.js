import { useCallback } from "react";
import { location } from "../session";

function navigateTo(path) {
    location.store("path", path);
    document.dispatchEvent(new Event("route_changed"));
    // cosmetic/visual only change in url
    window.history.pushState({}, "", path);
}

/**
 * Syncs the app route state with the current browser URL.
 * Used for browser history navigation (back/forward buttons, Alt+Arrow),
 * where the URL changes without a full page load.
 */
function syncPathFromBrowser() {
    const path = window.location.pathname + (window.location.search || "") + (window.location.hash || "");
    location.store("path", path);
    document.dispatchEvent(new Event("route_changed"));
}

function useNavigate() {
    return useCallback((path) => {
        navigateTo(path);
    }, []);
}

export { useNavigate, navigateTo, syncPathFromBrowser };
