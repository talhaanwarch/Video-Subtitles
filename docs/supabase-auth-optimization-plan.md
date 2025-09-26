# Supabase Auth Optimization Plan

## Executive Summary

The backend API endpoints are experiencing response times exceeding 1.5 seconds, primarily due to the Supabase authentication process in the `authMiddleware`. Every protected request triggers a full round-trip to Supabase via `supabase.auth.getUser(token)`, which verifies the JWT token, checks session validity, and retrieves user data. This adds 500-1000ms of latency per request, especially under network variability or during peak loads. Existing Redis caching covers data queries (e.g., video status, quotas) but does not address auth overhead.

**Proposed Solutions**: 
- Primary: Implement local JWT verification using the Supabase JWT secret to eliminate round-trips for token validation, falling back to Supabase for revocation checks if needed.
- Secondary: Cache verified user sessions in Redis (TTL matching token expiry) to skip repeated DB user creation/lookup.
- Tertiary: Optimize Supabase client as a singleton and add connection pooling if applicable.

**Projected Impact**: Reduce auth latency to <100ms per request, bringing overall endpoint times under 1 second. Based on similar Node.js/Supabase optimizations (e.g., case studies from Supabase docs and Vercel edge functions), this could yield 60-80% improvement in auth-related delays without compromising security.

Assumptions: 
- SUPABASE_JWT_SECRET is available in environment variables (or can be added securely).
- No custom token revocation beyond Supabase defaults; if revocation lists are used, hybrid caching applies.
- Backend runs in a single-instance Node.js environment; for scaling, add Redis for shared cache.

## Current State Analysis

### Key Findings from Code Review
The authentication flow is centralized in `backend/middleware/auth.ts`, applied to all protected routes (e.g., `/api/video/*`, `/api/analytics/*`, `/api/quota/*` in `video.ts`, `analytics.ts`, `quota.ts`). Here's the critical path:

1. Extract Bearer token from `Authorization` header.
2. Call `supabase.auth.getUser(token)` – this sends the token to Supabase Auth servers for:
   - JWT signature verification.
   - Expiry and audience checks.
   - Session/revocation validation (if configured).
   - User metadata retrieval.
3. If valid, look up/create user in Prisma DB (`prisma.user.findUnique` or `create`).
4. Attach user to request and proceed.

**Latency Sources**:
- **Network Round-Trip**: `getUser()` involves HTTP call to Supabase (typically 200-800ms, depending on region; e.g., US-East to EU servers adds ~150ms).
- **Supabase Processing**: JWT verification + DB lookup on Supabase side (50-200ms).
- **Prisma Fallback**: Local DB query (10-50ms), but only after Supabase succeeds.
- **No Caching**: Redis (`backend/lib/redis.ts`) is connected but unused for auth. The `docs/redis-caching-report.md` caches query results (e.g., video status with 1s TTL) but explicitly avoids auth due to sensitivity.

**Sample Endpoint Trace** (e.g., GET `/api/video/status/:videoId` in `video.ts`):
```
Request → authMiddleware (extract token) → supabase.auth.getUser(token) [~600ms] → Prisma user lookup [~20ms] → videoStatusCacheMiddleware (Redis check, ~5ms) → Prisma video query [~50ms] → Response.
Total: ~675ms (auth dominates).
```
- Protected routes: All user-facing GET/POST except public health checks.
- Usage: High-frequency (e.g., polling status every 5s), amplifying the issue.
- Supabase Config (`backend/config/supabase.ts`): Uses anon key for auth ops; `persistSession: false` (no local storage); auto-refresh disabled. Admin client unused for auth.

**Auth Flow Diagram** (Current):
```mermaid
sequenceDiagram
    participant Client
    participant Backend
    participant Supabase
    participant Prisma
    Client->>Backend: Request with Bearer Token
    Backend->>Supabase: getUser(token)
    Supabase->>Supabase: Verify JWT + Session
    Supabase-->>Backend: User Data or Error
    alt Valid Token
        Backend->>Prisma: Find/Create User
        Prisma-->>Backend: DB User
        Backend->>Backend: Attach to Req
        Backend->>Client: Proceed to Route
    else Invalid
        Backend->>Client: 401 Error
    end
```

**Gaps in Existing Redis Caching**:
- Report focuses on data (e.g., `status:video:{id}` TTL 1s, `quota:user:{id}` TTL 30s).
- No auth caching: `/auth/me` could be cached (5min TTL), but middleware runs on all routes.
- Invalidation logic exists for data but not auth.

**Supabase-Specific Factors**:
- Auth Method: JWT-based (PKCE possible on frontend, but server verifies raw token).
- Handling: Server-side only; no client-side sessions.
- Potential Issues: Cold starts (if on edge), regional latency (check Supabase project region vs. backend deploy), no connection pooling (Supabase JS client is singleton but HTTP-based).

## Recommended Solutions

Prioritized by effort/impact (low-effort first). All maintain security: JWTs are short-lived (~1h), no plain-text storage, revocation via Supabase.

### 1. Local JWT Verification (High Impact, Low Effort)
   - **Description**: Use `jsonwebtoken` library to verify JWT signature locally with `SUPABASE_JWT_SECRET`. Extract user ID/email from payload, then query Prisma directly. Bypass `getUser()` for 90% of requests; fallback to Supabase for revocation checks (rare).
   - **Pros**: Eliminates round-trips; <50ms verification. Scalable.
   - **Cons**: Requires JWT secret (service role level); misses Supabase-side revocations (mitigate with periodic cache invalidation or hybrid check).
   - **Implementation Steps**:
     1. Install: `npm i jsonwebtoken`.
     2. In `authMiddleware`: 
        ```typescript
        import jwt from 'jsonwebtoken';
        // ...
        try {
          const payload = jwt.verify(token, env.SUPABASE_JWT_SECRET) as any;
          if (payload.sub !== undefined && Date.now() < payload.exp * 1000) {
            // Valid: Extract user ID
            const supabaseUserId = payload.sub;
            // Proceed to Prisma lookup with supabaseUserId
            let dbUser = await prisma.user.findUnique({ where: { id: supabaseUserId } });
            // ... (create if missing)
          } else {
            throw new Error('Invalid token');
          }
        } catch (err) {
          // Fallback to supabase.auth.getUser(token) for full check
          const { data: { user }, error } = await supabase.auth.getUser(token);
          // ...
        }
        ```
     3. Add env: `SUPABASE_JWT_SECRET` (from Supabase dashboard).
   - **Dependencies**: jsonwebtoken (^9.0.0).
   - **Testing Criteria**: Unit test JWT decode/verify; integration test with valid/expired tokens; measure latency pre/post.
   - **Expected Improvement**: Auth time <100ms (from benchmarks: local verify ~5ms vs. 600ms round-trip).

### 2. Redis-Cached User Sessions (Medium Impact, Medium Effort)
   - **Description**: After verification (local or Supabase), cache the DB user object in Redis keyed by `user:{userId}` with TTL = token expiry (extract from JWT payload, e.g., 1h). Skip Prisma lookup on cache hit.
   - **Pros**: Reduces DB hits; integrates with existing Redis (`backend/lib/redis.ts`).
   - **Cons**: Cache staleness if user data changes (invalidate on profile updates); added Redis load.
   - **Implementation Steps**:
     1. In `authMiddleware`, after user fetch:
        ```typescript
        import redisClient from '../lib/redis.js';
        // ...
        const cacheKey = `user:${dbUser.id}`;
        const ttl = payload.exp * 1000 - Date.now(); // ms to expiry
        await redisClient.set(cacheKey, JSON.stringify(dbUser), { EX: Math.floor(ttl / 1000) });
        (req as AuthRequest).user = dbUser;
        ```
     2. Before Prisma: Check cache `await redisClient.get(cacheKey)`, parse if hit.
     3. Invalidation: On user mutations (e.g., in auth routes), `redisClient.del(cacheKey)`.
   - **Dependencies**: None (uses existing Redis).
   - **Testing Criteria**: Cache hit/miss scenarios; TTL expiry; invalidation on logout.
   - **Expected Improvement**: Additional 20-50ms savings on repeated requests.

### 3. Supabase Client Optimizations & Alternatives (Low Impact, Low Effort)
   - **Singleton + Env Config**: Already a singleton; ensure `SUPABASE_URL` uses closest region.
   - **Hybrid with Edge Functions**: Offload auth to Supabase Edge Functions (Deno) for faster execution, but adds complexity.
   - **In-Memory Cache for Hot Paths**: Use Node's Map for ultra-short cache (e.g., 30s) on single instance.
   - **Pros/Cons**: Quick wins; limited if network is bottleneck.
   - **Implementation**: Update env for regional URL; add Map in middleware for 1-5s cache.
   - **Testing**: Benchmark client init time.
   - **Expected Improvement**: 10-20% reduction.

### 4. Advanced: Session Store with Redis (Medium Impact, High Effort)
   - Use `express-session` with `connect-redis` for persistent sessions across requests.
   - **Pros**: Handles multi-request flows; built-in expiry.
   - **Cons**: Changes auth model (cookie-based?); overkill for API-only.
   - Defer unless local verify insufficient.

## Implementation Roadmap

- **Phase 1: Setup & Local Verify (1 Day)**:
  - Add JWT lib and secret to env.
  - Refactor `authMiddleware` for local verify + fallback.
  - Test on dev: Run endpoints, measure with `console.time('auth')`.
  - Tools: Postman for load testing; Node `--inspect` for profiling.

- **Phase 2: Redis Caching Integration (1 Day)**:
  - Add cache logic to middleware.
  - Update invalidation in auth routes (e.g., logout).
  - Integration tests: Simulate concurrent requests.

- **Phase 3: Optimizations & Testing (2 Days)**:
  - Apply client tweaks.
  - Load test: 100 req/s with Artillery or similar; verify <1s p95.
  - Edge cases: Expired tokens, new users, Redis downtime (fallback to DB).
  - Rollback: Toggle via env flag (e.g., `USE_LOCAL_AUTH=true`); revert middleware.

- **Total Timeline**: 4 days for small team (1-2 devs).
- **Dependencies**: npm packages; env updates; no DB schema changes.

## Metrics and Monitoring

- **Success Metrics**:
  - Auth latency: <200ms (log `console.timeEnd('auth')` in middleware).
  - Endpoint p95: <1s (track via route wrappers).
  - Cache hit rate: >80% for user lookups (Redis `INFO` stats).
  - Error rate: No increase in 401s.

- **Monitoring**:
  - Add logging: Winston or console for auth duration, cache hits/misses.
  - Integrate Supabase Analytics for auth API calls (pre/post comparison).
  - Tools: New Relic/Prometheus for traces; Redis monitor for memory/ops.
  - Alerts: If auth >500ms, notify via Slack.

## Risks and Next Steps

- **Risks**:
  - Security: JWT secret exposure (use env secrets manager like AWS SSM).
  - Revocation Misses: Rare, but add cron job to sync Supabase revocations to Redis (if enabled).
  - Compatibility: Ensure payload structure matches Supabase (e.g., `sub` as user ID).
  - Scalability: In multi-instance deploys, Redis ensures consistency.
  - Pitfalls: Token expiry miscalculation; fallback overload if local verify fails often.

- **Next Steps**:
  - Review/approve this plan.
  - Switch to Code mode for implementation.
  - Post-implementation: Load test in staging; create `docs/redis-supabase-caching-report.md` with auth section.
  - Follow-up: Profile full stack (frontend polls); consider WebSockets for real-time status to reduce API calls.