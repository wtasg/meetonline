import { describe, it, expect, beforeEach, vi } from "vitest";
import { navigateTo, syncPathFromBrowser } from "./useNavigate";
import { location } from "../session";

describe("useNavigate", () => {
    let routeChangedSpy;

    beforeEach(() => {
        routeChangedSpy = vi.fn();
        document.addEventListener("route_changed", routeChangedSpy);
        // reset to a known URL state
        window.history.replaceState({}, "", "/");
        location.store("path", "/");
    });

    describe("navigateTo", () => {
        it("stores the path and dispatches route_changed", () => {
            navigateTo("/login");

            expect(location.retrieve("path")).toBe("/login");
            expect(routeChangedSpy).toHaveBeenCalledTimes(1);
        });

        it("pushes the new path onto browser history", () => {
            navigateTo("/groups");

            expect(window.location.pathname).toBe("/groups");
        });
    });

    describe("syncPathFromBrowser", () => {
        it("syncs stored path with the current browser URL", () => {
            window.history.replaceState({}, "", "/signup");

            syncPathFromBrowser();

            expect(location.retrieve("path")).toBe("/signup");
            expect(routeChangedSpy).toHaveBeenCalledTimes(1);
        });

        it("includes the hash in the synced path", () => {
            window.history.replaceState({}, "", "/login#signup:true");

            syncPathFromBrowser();

            expect(location.retrieve("path")).toBe("/login#signup:true");
        });

        it("preserves query params needed by payment return routes", () => {
            window.history.replaceState({}, "", "/payments/success?session_id=cs_test_1");

            syncPathFromBrowser();

            expect(location.retrieve("path")).toBe("/payments/success?session_id=cs_test_1");
        });

        it("keeps url and stored route in sync after a browser back navigation", async () => {
            // simulate: navigate to /login, then browser back
            navigateTo("/login");
            await new Promise((resolve) => {
                window.addEventListener("popstate", resolve, { once: true });
                window.history.back();
            });

            // the App's popstate handler (syncPathFromBrowser) runs on back()
            syncPathFromBrowser();

            expect(window.location.pathname).toBe("/");
            expect(location.retrieve("path")).toBe("/");
        });
    });
});
