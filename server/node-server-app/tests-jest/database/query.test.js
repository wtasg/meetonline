import { beforeEach, describe, expect, it, jest } from "@jest/globals";

// Mock the pg pool before importing the module under test.
const queryMock = jest.fn(async () => ({ rows: [{ n: 1 }], rowCount: 1 }));
jest.unstable_mockModule("../../src/database/db.js", () => ({
    pool: { query: queryMock }
}));

const { query, dbQueryBreaker } = await import("../../src/database/query.js");

beforeEach(() => {
    queryMock.mockClear();
});

describe("database query wrapper", () => {
    it("should return the original query result on success", async () => {
        const result = await query("SELECT $1::int AS n", [1]);

        expect(result.rows).toEqual([{ n: 1 }]);
        expect(queryMock).toHaveBeenCalledWith("SELECT $1::int AS n", [1]);
    });

    it("should call pool.query with a single argument when params are omitted", async () => {
        await query("SELECT 1");
        expect(queryMock).toHaveBeenCalledWith("SELECT 1");
        expect(queryMock.mock.calls[0]).toHaveLength(1);
    });

    it("should reject with the original error when the pool fails", async () => {
        queryMock.mockRejectedValueOnce(new Error("db down"));

        await expect(query("SELECT 1")).rejects.toThrow("db down");
    });

    it("should expose the underlying circuit breaker", () => {
        expect(dbQueryBreaker).toBeDefined();
        expect(typeof dbQueryBreaker.fire).toBe("function");
    });
});