import { pool } from "./db.js";
import { createCircuitBreaker } from "../utils/circuitBreaker.js";

const parseEnvInt = (envValue, defaultValue) => {
    const parsed = parseInt(envValue, 10);
    return !isNaN(parsed) && parsed > 0 ? parsed : defaultValue;
};

/**
 * Circuit breaker guarding PostgreSQL queries.
 * Opens when queries repeatedly fail or time out, so callers fail fast
 * instead of piling onto an unhealthy database.
 */
const dbQueryBreaker = createCircuitBreaker(
    // Preserve the original call shape: single-arg queries stay
    // single-arg so existing pool.query call sites/tests are unaffected.
    ({ text, params }) => (params === undefined ? pool.query(text) : pool.query(text, params)),
    {
        timeout: parseEnvInt(process.env.DB_QUERY_TIMEOUT_MS, 3000),
        errorThresholdPercentage: parseEnvInt(process.env.DB_CB_ERROR_THRESHOLD, 50),
        resetTimeout: parseEnvInt(process.env.DB_CB_RESET_TIMEOUT_MS, 10000),
        rollingCountTimeout: parseEnvInt(process.env.DB_CB_ROLLING_WINDOW_MS, 30000)
    }
);

/**
 * Drop-in replacement for pool.query guarded by the circuit breaker.
 * Returns the original pg QueryResult on success; rejects with the
 * original error (or CircuitOpenError while the circuit is open).
 *
 * @param {string} text - SQL query text.
 * @param {Array} [params] - Query parameters.
 * @returns {Promise<import('pg').QueryResult>} The query result.
 */
async function query(text, params) {
    return dbQueryBreaker.fire({ text, params });
}

export { query, dbQueryBreaker };