import {
    searchAll,
} from "../database/search.js";
import { logSearchQuery } from "../database/search_queries.js";
import { getSucceededEventIdsForUser } from "../database/payment.js";
import { getUserProfileByUserId } from "../database/user_profile.js";
import { hybridAuthMiddleware } from "../middlewares/hybridAuthMiddleware.js";
import { searchRateLimiter } from "../middlewares/rateLimitMiddleware.js";

/**
 * Sets up search-related route handlers.
 * @param {import('express').Application} app - The Express application instance.
 * @returns {void}
 */
function setupSearchHandler(app) {
    // Auth first, then the rate limiter: the shared limiter uses a
    // user-aware key (per-user buckets for authenticated callers, IP
    // fallback otherwise), which requires req.user to be populated.
    app.get("/search", hybridAuthMiddleware, searchRateLimiter, searchGET);
}

/**
 * GET /search - Unified search endpoint.
 * Searches across users, events, and groups.
 * @param {import('express').Request} req - Express request object.
 * @param {import('express').Response} res - Express response object.
 * @returns {Promise<void>}
 */
async function searchGET(req, res) {
    try {
        const { q, types, limit, offset } = req.query;

        // Validate search term
        if (!q || !q.trim()) {
            return res.status(400).json({
                ok: false,
                results: {
                    users: [],
                    events: [],
                    groups: [],
                },
                message: "Search term is required."
            });
        }

        // Parse types parameter
        let typesArray = ["users", "events", "groups"];
        if (types) {
            typesArray = types.split(",").map(t => t.trim().toLowerCase());
            // Validate types
            const validTypes = ["users", "events", "groups"];
            typesArray = typesArray.filter(t => validTypes.includes(t));
            if (typesArray.length === 0) {
                typesArray = validTypes;
            }
        }

        // Perform search
        const results = await searchAll(q.trim(), {
            types: typesArray,
            limit: limit ? parseInt(limit, 10) : 20,
            offset: offset ? parseInt(offset, 10) : 0,
        });

        // Convert to client format
        const viewer = await getUserProfileByUserId(req.user?.userId);
        const eventIds = results.events.map((event) => event.id);
        const entitledEventIds = viewer?.id
            ? await getSucceededEventIdsForUser(eventIds, viewer.id)
            : new Set();
        const clientResults = {
            users: results.users.map(u => u.toClient()),
            events: results.events.map((event) => event.toClient({
                canViewLocation: Boolean(
                    viewer?.id && (
                        String(event.organiserId) === String(viewer.id) ||
                        entitledEventIds.has(String(event.id))
                    )
                ),
            })),
            groups: results.groups.map(g => g.toClient()),
        };

        // Calculate total results count
        const totalResults = clientResults.users.length +
            clientResults.events.length +
            clientResults.groups.length;

        // Log search query (async, don't wait for completion)
        if (req.user?.userId) {
            logSearchQuery(
                req.user.userId,
                q.trim(),
                typesArray,
                totalResults
            ).catch(err => console.error("Failed to log search query:", err));
        }

        return res.status(200).json({
            ok: true,
            results: clientResults,
            message: "Success."
        });
    } catch (err) {
        console.error(err);
        return res.status(500).json({
            ok: false,
            results: {
                users: [],
                events: [],
                groups: [],
            },
            message: "CAUGHT ERROR."
        });
    }
}

export { setupSearchHandler };
