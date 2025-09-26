# Authentication Caching Implementation

## Overview
This document describes the Redis caching added to the authentication middleware to optimize Supabase auth calls, reducing latency from ~2s per endpoint to sub-100ms on cache hits. The implementation caches the Supabase user verification and Prisma user lookup results, set on login/register and invalidated on logout.

## Key Components
- **Cache Key Generation**: Uses `getAuthKey(token)` in [`cacheKeys.ts`](backend/utils/cacheKeys.ts), which hashes the access token with SHA-256 and prefixes with `subtitle:auth:token:` for consistency with existing cache patterns.
- **Cache Structure**: JSON object `{ supabaseUser, dbUser }` stored in Redis, containing only necessary user data (no sensitive fields like passwords).
- **TTL**: 3600 seconds (1 hour), aligned with Supabase's default access token expiry to ensure automatic invalidation on token expiration.
- **Integration Points**:
  - **Middleware** ([`auth.ts`](backend/middleware/auth.ts)): Checks cache first; on miss, verifies with Supabase, fetches/creates DB user, caches result if successful.
  - **Login** ([`auth.ts`](backend/routes/auth.ts)): Caches after successful login and DB user fetch.
  - **Register** (if session created, no email confirmation): Caches after user creation.
  - **Logout**: Deletes cache key before Supabase signOut.

## Flow
1. Endpoint receives Bearer token in header.
2. Extract token and generate cache key via hash.
3. Redis GET: If hit, extract `dbUser`, attach to request, log hit time, proceed to next middleware.
4. Cache miss: Log miss time, call Supabase `getUser(token)` (log time), then Prisma `findUnique`/`create` (with quota for new users), cache `{supabaseUser, dbUser}` with TTL, log set time, attach `dbUser` to request, proceed.
5. On Redis error (e.g., connection issue): Fallback to full Supabase/Prisma flow without caching.
6. Logout: Generate key from token, Redis DEL (log time), then Supabase signOut.

## Best Practices
- **Security**: Access tokens are never stored plainly; keys use SHA-256 hashes to prevent exposure and collisions. Store minimal data (user IDs, email, name). Ensure Redis is secured with TLS and authentication in production. Avoid caching refresh tokens.
- **Fallback and Reliability**: All cache operations are wrapped in try-catch; failures (misses, errors) gracefully fallback to Supabase/Prisma, preventing auth downtime. Cache only on successful auth (200-equivalent).
- **Performance Monitoring**: Extended logging for cache operations (hit/miss/check/set/del times) mirrors existing auth timing. Track hit rates in logs or integrate tools like Redis Insight/Prometheus; aim for >80% hits. Monitor Redis memory usage as user base grows.
- **Invalidation**: Explicit deletion on logout; TTL handles token expiry and abandoned sessions. No background invalidation needed due to short TTL.
- **Modularity and Maintainability**: Builds on existing Redis client and cache key utils. Inline comments explain cache logic. No new dependencies beyond Node's `crypto`.
- **Edge Cases Handled**:
  - New users: Cached post-creation.
  - Invalid tokens: Cache miss + Supabase error → 401.
  - Concurrent logins: Last cache set wins (acceptable for user sessions).
  - Redis downtime: Full fallback, no auth impact.

## Testing Recommendations
- **Unit Tests**: Verify `getAuthKey` produces consistent hashes; mock Redis for set/get/del.
- **Integration Tests**: 
  - Login → Protected endpoint (check logs for miss → set → hit on subsequent calls).
  - Logout → Endpoint (should miss and fail auth).
  - New user register → Endpoint (cache set and hit).
- **Load Testing**: Use tools like Artillery to simulate concurrent requests; verify hit rates and latency reduction.
- **Error Scenarios**: Disconnect Redis, test fallback; expire TTL and verify re-verification.

## Future Enhancements
- **Token Refresh**: Add `/refresh` endpoint; update cache with new access_token on success.
- **Local JWT Verification**: Integrate `jwks-rsa` to fetch Supabase JWKS and verify tokens locally, eliminating Supabase calls entirely after initial cache.
- **Advanced Caching**: Cache user quotas in auth flow if needed; add cache warming for active users.
- **Metrics**: Expose cache stats via `/metrics` endpoint for monitoring.

This implementation keeps the code clean, modular, and aligned with existing patterns in [`cache.ts`](backend/middleware/cache.ts).