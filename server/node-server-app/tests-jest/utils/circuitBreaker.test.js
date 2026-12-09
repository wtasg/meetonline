import { describe, expect, it, jest } from "@jest/globals";
import { createCircuitBreaker } from "../../src/utils/circuitBreaker.js";

/**
 * Small helper to build a flaky action that fails N times then succeeds.
 * @param {number} failCount - Number of leading calls that should reject.
 * @returns {{ action: Function, calls: number }} The action and call counter.
 */
function flakyAction(failCount) {
    const state = { calls: 0 };
    const action = async () => {
        state.calls += 1;
        if (state.calls <= failCount) {
            throw new Error("dependency failure");
        }
        return "ok";
    };
    return { action, state };
}

describe("createCircuitBreaker", () => {
    it("should pass through successful results", async () => {
        const breaker = createCircuitBreaker(async () => 42, {
            rollingCountTimeout: 1000,
            resetTimeout: 100
        });

        await expect(breaker.fire()).resolves.toBe(42);
        await breaker.shutdown();
    });

    it("should reject with the original error on failure", async () => {
        const breaker = createCircuitBreaker(async () => {
            throw new Error("boom");
        }, {
            rollingCountTimeout: 1000,
            resetTimeout: 100
        });

        await expect(breaker.fire()).rejects.toThrow("boom");
        await breaker.shutdown();
    });

    it("should open the circuit after repeated failures and fail fast", async () => {
        const { action, state } = flakyAction(Infinity);
        const breaker = createCircuitBreaker(action, {
            // Open after the first failure with a minimal rolling window.
            errorThresholdPercentage: 0,
            rollingCountTimeout: 50,
            rollingCountBuckets: 1,
            volumeThreshold: 1,
            resetTimeout: 10000
        });

        await expect(breaker.fire()).rejects.toThrow("dependency failure");

        // Give the rolling stats a moment to register the failure.
        await new Promise((resolve) => setTimeout(resolve, 60));

        await expect(breaker.fire()).rejects.toThrow(/Breaker is open|circuit is open|CircuitOpenError/);

        // The wrapped action must not have been called again while open.
        expect(state.calls).toBe(1);
        await breaker.shutdown();
    });

    it("should recover after the reset timeout", async () => {
        const { action, state } = flakyAction(1);
        const breaker = createCircuitBreaker(action, {
            errorThresholdPercentage: 0,
            rollingCountTimeout: 50,
            rollingCountBuckets: 1,
            volumeThreshold: 1,
            resetTimeout: 150
        });

        await expect(breaker.fire()).rejects.toThrow("dependency failure");
        await new Promise((resolve) => setTimeout(resolve, 60));
        await expect(breaker.fire()).rejects.toThrow(/Breaker is open|circuit is open|CircuitOpenError/);

        // Wait past the reset timeout; the next call half-opens the circuit
        // and, since the dependency now succeeds, closes it again.
        await new Promise((resolve) => setTimeout(resolve, 200));
        await expect(breaker.fire()).resolves.toBe("ok");
        expect(state.calls).toBe(2);
        await breaker.shutdown();
    });

    it("should read defaults from environment variables", async () => {
        const oldEnv = { ...process.env };
        process.env.CB_TIMEOUT_MS = "1234";
        process.env.CB_RESET_TIMEOUT_MS = "4321";

        let receivedOptions = null;
        jest.unstable_mockModule("opossum", () => ({
            default: class MockBreaker {
                constructor(action, options) {
                    receivedOptions = options;
                    this.action = action;
                }
                async fire() {
                    return this.action();
                }
                async shutdown() {}
            }
        }));

        const { createCircuitBreaker: freshCreate } = await import(
            `../../src/utils/circuitBreaker.js?env-test=${Date.now()}`
        );
        const breaker = freshCreate(async () => "x");
        await breaker.fire();

        expect(receivedOptions.timeout).toBe(1234);
        expect(receivedOptions.resetTimeout).toBe(4321);

        process.env = oldEnv;
        jest.resetModules();
    });
});