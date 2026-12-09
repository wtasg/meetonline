# TODO

## Circuit-Breaker And Rate-Limiting

### Current State

- The backend is an Express/Node service under `server/node-server-app`.
- Rate limiting already exists in `src/middlewares/rateLimitMiddleware.js`.
- Existing limiter types:
  - `authRateLimiter`
  - `apiRateLimiter`
  - `uploadRateLimiter`
- These are already wired into many handlers, including auth, OAuth, upload, event, group, notification, user profile, user settings, and attendance routes.
- `searchHandler.js` currently defines its own local `express-rate-limit` instance instead of using the shared middleware module.
- Nginx forwards `X-Real-IP` and `X-Forwarded-For`, but the Express app should explicitly trust the proxy before relying on client IPs.

### Rate-Limiting Tasks

1. Configure Express for proxy-aware client IPs.

   Add this near the top of `src/server.js`, before route handlers are registered:

   ```js
   app.set("trust proxy", 1);
   ```

2. Centralize search rate limiting.

   Move the local limiter from `src/handlers/searchHandler.js` into `src/middlewares/rateLimitMiddleware.js` as `searchRateLimiter`.

   Add environment variables such as:

   ```text
   RATE_LIMIT_SEARCH_WINDOW_MS=60000
   RATE_LIMIT_SEARCH_MAX=30
   ```

3. Use user-aware keys for authenticated routes.

   Prefer authenticated user IDs when available, with IP fallback:

   ```js
   keyGenerator: (req) => req.user?.userId ? `user:${req.user.userId}` : `ip:${req.ip}`
   ```

   This prevents all traffic from a shared NAT or proxy from being treated as the same authenticated user once authentication has run.

4. Add coarse Nginx edge limits.

   App-level limits protect business workflows. Nginx limits cheaply reject abusive traffic before it reaches Node.

   Example:

   ```nginx
   http {
       limit_req_zone $binary_remote_addr zone=api_limit:10m rate=10r/s;
       limit_req_zone $binary_remote_addr zone=auth_limit:10m rate=2r/s;

       server {
           location /api/auth_token {
               limit_req zone=auth_limit burst=5 nodelay;
               proxy_pass https://server:9443/auth_token;
           }

           location /api/ {
               limit_req zone=api_limit burst=30 nodelay;
               proxy_pass https://server:9443/;
           }
       }
   }
   ```

5. Replace in-memory rate-limit storage before multi-instance deployment.

   `express-rate-limit` memory storage is per Node process. If the server runs with more than one process/container, use a shared store such as Redis with `rate-limit-redis`.

### Circuit-Breaker Tasks

Circuit breakers should wrap dependencies, not normal route handlers.

Good candidates in this project:

- PostgreSQL queries through `src/database/db.js`
- OAuth/provider calls in `src/config/passport.js`, where direct control is possible
- Future outbound HTTP integrations

1. Add a circuit-breaker library.

   Suggested package:

   ```bash
   cd server/node-server-app
   npm install opossum
   ```

2. Add a shared utility.

   ```js
   // src/utils/circuitBreaker.js
   import CircuitBreaker from "opossum";

   function createCircuitBreaker(action, options = {}) {
       return new CircuitBreaker(action, {
           timeout: Number(process.env.CB_TIMEOUT_MS || 3000),
           errorThresholdPercentage: Number(process.env.CB_ERROR_THRESHOLD || 50),
           resetTimeout: Number(process.env.CB_RESET_TIMEOUT_MS || 10000),
           rollingCountTimeout: Number(process.env.CB_ROLLING_WINDOW_MS || 30000),
           ...options,
       });
   }

   export { createCircuitBreaker };
   ```

3. Add a database query wrapper.

   ```js
   // src/database/query.js
   import { pool } from "./db.js";
   import { createCircuitBreaker } from "../utils/circuitBreaker.js";

   const dbQueryBreaker = createCircuitBreaker(
       ({ text, params }) => pool.query(text, params),
       {
           timeout: Number(process.env.DB_QUERY_TIMEOUT_MS || 3000),
           resetTimeout: Number(process.env.DB_CB_RESET_TIMEOUT_MS || 10000),
       }
   );

   async function query(text, params = []) {
       return dbQueryBreaker.fire({ text, params });
   }

   export { query, dbQueryBreaker };
   ```

4. Migrate database modules gradually.

   Replace direct calls like:

   ```js
   await pool.query(sql, params);
   ```

   with:

   ```js
   await query(sql, params);
   ```

5. Add tests.

   Cover:

   - Rate-limit config parsing
   - Search limiter behavior
   - User-aware key generation
   - Circuit opens after repeated failures
   - Circuit recovers after reset timeout
   - Database wrapper returns the original query result on success

### Suggested Implementation Order

1. Add `app.set("trust proxy", 1)`.
2. Move `searchRateLimiter` into `rateLimitMiddleware.js`.
3. Add user-aware `keyGenerator`.
4. Add Nginx `limit_req` rules for `/api/` and auth routes.
5. Add `src/utils/circuitBreaker.js`.
6. Add `src/database/query.js`.
7. Migrate database modules to the shared query wrapper.
8. Add focused Jest coverage.
