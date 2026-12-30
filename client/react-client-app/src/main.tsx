import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "@wtasnorg/ui/styles.css";
import "./index.css";
import { ThemeProvider } from "@wtasnorg/ui";
import App from "./App";
import { SessionProvider } from "./context/SessionContext.jsx";

const rootElement = document.getElementById("root");
if (rootElement) {
    createRoot(rootElement).render(
        <StrictMode>
            <ThemeProvider>
                <SessionProvider>
                    <App />
                </SessionProvider>
            </ThemeProvider>
        </StrictMode>
    );
}
