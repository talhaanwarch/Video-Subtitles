# Redis Caching Strategy for Video Subtitles Backend

## Overview
This report evaluates the suitability of implementing Redis caching for backend endpoints, considering data volatility, update frequency, performance impact, and frontend usage patterns. The goal is to reduce database load, especially for high-frequency polling (e.g., status checks), while ensuring data freshness for real-time features like progress tracking.

Redis will be used for:
- Short-term caching of volatile data (e.g., status with 1-5s TTL).
- Medium-term caching of lists and aggregates (30s-1min TTL).
- Invalidation on mutations (e.g., upload, completion) to prevent staleness.

Implementation requires:
- Redis client (e.g., node-redis) in backend.
- Cache middleware for Express routes.
- TTL and invalidation logic.

## Endpoint Analysis

### Authentication Endpoints (auth.ts)
- **Endpoints**: POST /auth/register, POST /auth/login, POST /auth/logout, GET /auth/me
- **Volatility**: High for mutations (register/login change user data); low for /me (static until logout).
- **Update Frequency**: On-demand (user actions), not polled.
- **Performance Impact**: Low; quick DB ops.
- **Frontend Usage**: Triggered on login/register; /me on app load.
- **Caching Decision**: No caching. Auth is sensitive; cache /me with 5min TTL if needed, but avoid to ensure security.

### Callback Endpoints (callback.ts)
- **Endpoints**: POST /callback/progress, POST /callback/upload-artifact
- **Volatility**: High; internal updates from Python core.
- **Update Frequency**: During processing (frequent callbacks).
- **Performance Impact**: Internal; low traffic.
- **Frontend Usage**: None direct; updates DB for frontend polls.
- **Caching Decision**: No caching. These are mutations; handled synchronously.

### Quota Endpoints (quota.ts)
- **Endpoints**: GET /quota/usage-limits, GET /quota/tier-features
- **Volatility**: Medium; updated on upload/completion/refund.
- **Update Frequency**: Polled by frontend dashboard (e.g., every 30s-1min).
- **Performance Impact**: Medium; DB query per user.
- **Frontend Usage**: Dashboard displays limits/usage; refreshes on interval.
- **Caching Decision**: Yes, per-user key (e.g., `quota:user:{userId}`). TTL: 30s. Invalidate on quota mutations (upload, refund).

### Video Endpoints (video.ts)
- **POST /video/upload**: Mutation (upload + trigger processing). No cache.
- **PATCH /video/:id/duration**: Internal mutation. No cache.
- **GET /video/status/:videoId**:
  - Volatility: High (progress changes frequently).
  - Update Frequency: Polled every 5s by frontend for active videos.
  - Performance Impact: High; reduces DB hits during polling.
  - Frontend Usage: Real-time progress in dashboard/VideoItem.
  - Caching Decision: Yes, short TTL (1s) with key `status:video:{videoId}`. Invalidate on callback/progress update.
- **GET /video/list**:
  - Volatility: Low-medium (changes on upload/complete).
  - Update Frequency: Polled every 30s-1min.
  - Performance Impact: Medium; list queries can be expensive.
  - Frontend Usage: ProcessingHistory list.
  - Caching Decision: Yes, TTL 30s, key `videos:list:user:{userId}`. Invalidate on upload start/complete.
- **GET /video/artifacts** (paginated):
  - Similar to /list; includes artifacts.
  - Caching Decision: Yes, TTL 30s, key `videos:artifacts:user:{userId}:page:{page}`. Invalidate same as /list.
- **GET /video/:id/url, GET /video/artifact/:id/url**:
  - Volatility: High (signed URLs expire quickly).
  - Update Frequency: On-demand (download clicks).
  - Performance Impact: Low; S3 ops.
  - Frontend Usage: Downloads in VideoItem.
  - Caching Decision: No; generate fresh each time.

### Analytics Endpoints (analytics.ts)
- **GET /analytics, GET /analytics/summary, GET /analytics/range**:
  - Volatility: Low (aggregates update on completion).
  - Update Frequency: Polled every 1-2min by dashboard.
  - Performance Impact: High; complex DB aggregates.
  - Frontend Usage: AnalyticsSummary cards.
  - Caching Decision: Yes, TTL 1min. Keys: `analytics:summary:user:{userId}`, `analytics:full:user:{userId}`, `analytics:range:user:{userId}:{start}:{end}`. Invalidate on video completion/failed.

## Implementation Plan
1. **Redis Setup**:
   - Install: `npm i redis` (dev/prod).
   - Env: Add `REDIS_URL=redis://localhost:6379` (or cloud like Upstash).
   - Client: Initialize in server.ts (connect on startup).

2. **Cache Middleware**:
   - Create `middleware/cache.ts`: Express middleware to check/set cache (async, with error fallback to DB).
   - Usage: Apply to GET routes (e.g., app.use('/api/video/status', cacheMiddleware, handler).

3. **Invalidation**:
   - On mutations (/upload, callbacks): Use Redis pub/sub or direct DEL (e.g., after upload: `redis.del('status:video:' + videoId)`).
   - For lists/analytics: Invalidate user-specific keys on relevant events.

4. **Keys and TTLs**:
   - Prefix: `subtitle:{type}:{userId or videoId}`.
   - TTLs: 5s (status), 30s (lists/quota), 1min (analytics).

5. **Edge Cases**:
   - Cache Miss: Fallback to DB.
   - Errors: Log, don't break; use DB as source of truth.
   - Memory: Monitor Redis usage; evict old keys.

6. **Testing**:
   - Unit: Mock Redis, test hit/miss/invalidation.
   - Integration: Load test polling with/without cache.
   - Monitor: Add metrics (hits/misses) via middleware.

## Benefits and Risks
- **Benefits**: Reduced DB load (e.g., 80% less for status polls), faster responses (sub-10ms cache hits).
- **Risks**: Staleness (mitigated by short TTLs/invalidation); added complexity (handle Redis downtime with DB fallback).

Update backend README with Redis section post-implementation.