import { config as dotenvConfig } from "dotenv";
import { dirname, resolve } from "node:path";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { exit } from "node:process";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

/**
 * Loads docker.env file
 * @returns {{envRel: string, envPath: string}}
 */
function loadEnv() {
    const envRel = "../../docker.env";

    try {
        // Load gitignored .env first; dotenv does not override already-defined
        // variables, so .env values take precedence over docker.env defaults.
        dotenvConfig({ path: resolve(__dirname, "../../.env"), quiet: true });

        const envPath = resolve(__dirname, envRel);

        if (!existsSync(envPath)) {
            console.error(`Environment file not found at path: ${envPath}`, { envRel, envPath });
        }

        dotenvConfig({ path: envPath, quiet: true });
        return { envRel, envPath };
    } catch (e) {
        console.error(`EXITING: ${e}`);
        exit(1);
    }
}

export { loadEnv };
