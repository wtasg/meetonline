import CircuitBreaker from "opossum";

/**
 * Creates a configured circuit breaker wrapping an async action.
 *
 * Circuit breakers should wrap dependencies (database, outbound HTTP,
 * OAuth providers), not normal route handlers. When the failure rate
 * exceeds the configured threshold the circuit opens and calls fail
 * fast until the reset timeout elapses and the circuit half-opens to
 * probe recovery.
 *
 * @param {Function} action - Async function to wrap.
 * @param {Object} [options] - Overrides merged over environment defaults.
 * @returns {import('opossum').CircuitBreaker} The circuit breaker.
 */
function createCircuitBreaker(action, options = {}) {
    const parseEnvInt = (envValue, defaultValue) => {
        const parsed = parseInt(envValue, 10);
        return !isNaN(parsed) && parsed > 0 ? parsed : defaultValue;
    };

    const breaker = new CircuitBreaker(action, {
        timeout: parseEnvInt(process.env.CB_TIMEOUT_MS, 3000),
        errorThresholdPercentage: parseEnvInt(process.env.CB_ERROR_THRESHOLD, 50),
        resetTimeout: parseEnvInt(process.env.CB_RESET_TIMEOUT_MS, 10000),
        rollingCountTimeout: parseEnvInt(process.env.CB_ROLLING_WINDOW_MS, 30000),
        ...options
    });

    return breaker;
}

export { createCircuitBreaker };