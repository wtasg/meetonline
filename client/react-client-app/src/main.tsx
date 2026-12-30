import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "@wtasnorg/ui/styles.css";
import "@wtasnorg/ui/colors.css";
import "./app.css";
import { ThemeProvider } from "@wtasnorg/ui";
import App from "./App";
import { SessionProvider } from "./context/SessionContext.jsx";
import { getStoredThemeConfig } from "./utils/theme";

const storedScheme = getStoredThemeConfig().scheme;
const defaultTheme = storedScheme === "dark" ? "dark" : "light";
const defaultContrast = storedScheme === "high-contrast" ? "high" : "normal";

const rootElement = document.getElementById("root");
if (rootElement) {
    createRoot(rootElement).render(
        <StrictMode>
            <ThemeProvider defaultTheme={defaultTheme} defaultContrast={defaultContrast}>
                <SessionProvider>
                    <App />
                </SessionProvider>
            </ThemeProvider>
        </StrictMode>
    );
}
