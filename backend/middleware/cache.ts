import { Request, Response, NextFunction } from 'express';
import redisClient from '../lib/redis.js';
import { AuthRequest } from '../types/auth.js';
import {
  getQuotaKey,
  getVideoStatusKey,
  getVideoListKey,
  getVideoArtifactsKey,
  getAnalyticsSummaryKey,
  getAnalyticsFullKey,
  getAnalyticsRangeKey,
  getTierFeaturesKey,
} from '../utils/cacheKeys.js';

// Auth info interface for request timing data
interface AuthInfo {
  duration: number;
  cacheStatus: string;
}

interface CacheMiddlewareOptions {
  keyGenerator: (req: Request) => string;
  ttl: number;
}

/**
 * Factory to create caching middleware for a specific route.
 * @param options - Key generator and TTL
 * @returns Express middleware
 */
export const createCacheMiddleware = (options: CacheMiddlewareOptions) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    const key = options.keyGenerator(req);
    const ttl = options.ttl;
    const cacheStart = performance.now();

    try {
      // Check cache first
      const cached = await redisClient.get(key);
      const cacheDuration = performance.now() - cacheStart;
      const cacheStatus = cached ? "hit" : "miss";
      const cacheDurationMs = Math.round(cacheDuration * 100) / 100;

      const authInfo = (req as Request & { authInfo?: AuthInfo }).authInfo;
      const total = authInfo ? authInfo.duration + cacheDurationMs : cacheDurationMs;

      console.log(`[${req.originalUrl}] Endpoint: ${cacheDurationMs}ms (${cacheStatus}) Total: ${Math.round(total * 100) / 100}ms`);

      if (cached) {
        // Cache hit - return immediately
        res.json(JSON.parse(cached));
        return;
      }

      // Cache miss - set up response interception for caching
      let responseData: unknown;
      let responseSent = false;

      // Store original json method
      const originalJson = res.json.bind(res);

      // Override res.json to capture response data and cache it
      const originalSend = res.send.bind(res);

      res.json = function (data: unknown) {
        responseData = data;
        responseSent = true;

        // Only send response if not already sent
        if (!res.headersSent) {
          return originalJson(data);
        } else {
          console.warn('Headers already sent, cannot intercept response for caching');
          return res;
        }
      };

      // Also override res.send to catch any non-JSON responses
      res.send = function (data: unknown) {
        if (!responseSent) {
          responseData = data;
          responseSent = true;
        }

        // Only send response if not already sent
        if (!res.headersSent) {
          return originalSend(data);
        } else {
          console.warn('Headers already sent, cannot intercept response for caching');
          return res;
        }
      };

      // Call next handler to process the request
      next();

      // Wait for response to be sent and cache it
      res.on('finish', async () => {
        // Only cache if we got a successful response and captured the data
        if (res.statusCode === 200 && responseData !== undefined && responseSent) {
          try {
            const cacheSetStart = performance.now();
            const dataToCache = typeof responseData === 'string' ? responseData : JSON.stringify(responseData);
            await redisClient.setEx(key, ttl, dataToCache);
            const cacheSetDuration = performance.now() - cacheSetStart;
            console.log(`[${req.originalUrl}] Response cached in ${Math.round(cacheSetDuration * 100) / 100}ms`);
          } catch (cacheError) {
            console.error(`Redis cache set error for key ${key}:`, cacheError);
          }
        }
      });

    } catch (error) {
      const cacheDuration = performance.now() - cacheStart;
      const cacheDurationMs = Math.round(cacheDuration * 100) / 100;
      const authInfo = (req as Request & { authInfo?: AuthInfo }).authInfo;
      const total = authInfo ? authInfo.duration + cacheDurationMs : cacheDurationMs;
      console.log(`[${req.originalUrl}] Endpoint: ${cacheDurationMs}ms (error) Total: ${Math.round(total * 100) / 100}ms`);
      // Fallback to DB - just call next
      next();
    }
  };
};

// Pre-configured middleware for specific routes

/**
 * Cache middleware for quota endpoints (30s TTL, userId key).
 */
export const quotaCacheMiddleware = createCacheMiddleware({
  keyGenerator: (req) => getQuotaKey((req as AuthRequest).user.id),
  ttl: 120,
});

export const tierFeaturesCacheMiddleware = createCacheMiddleware({
  keyGenerator: (req) => getTierFeaturesKey((req as AuthRequest).user.id),
  ttl: 600, // 10 minutes
});

/**
 * Cache middleware for video status (5s TTL, videoId key).
 */
export const videoStatusCacheMiddleware = createCacheMiddleware({
  keyGenerator: (req) => getVideoStatusKey(req.params.videoId as string),
  ttl: 15,
});

/**
 * Cache middleware for video list (30s TTL, userId key).
 */
export const videoListCacheMiddleware = createCacheMiddleware({
  keyGenerator: (req) => getVideoListKey((req as AuthRequest).user.id),
  ttl: 30,
});

/**
 * Cache middleware for video artifacts (30s TTL, userId + page key).
 */
export const videoArtifactsCacheMiddleware = createCacheMiddleware({
  keyGenerator: (req) => {
    const userId = (req as AuthRequest).user.id;
    const page = parseInt(req.query.page as string) || 1;
    return getVideoArtifactsKey(userId, page);
  },
  ttl: 30,
});

/**
 * Cache middleware for analytics summary (60s TTL, userId key).
 */
export const analyticsSummaryCacheMiddleware = createCacheMiddleware({
  keyGenerator: (req) => getAnalyticsSummaryKey((req as AuthRequest).user.id),
  ttl: 60,
});

/**
 * Cache middleware for full analytics (60s TTL, userId key).
 */
export const analyticsFullCacheMiddleware = createCacheMiddleware({
  keyGenerator: (req) => getAnalyticsFullKey((req as AuthRequest).user.id),
  ttl: 60,
});

/**
 * Cache middleware for analytics range (60s TTL, userId + dates key).
 */
export const analyticsRangeCacheMiddleware = createCacheMiddleware({
  keyGenerator: (req) => {
    const userId = (req as AuthRequest).user.id;
    const start = req.query.startDate as string;
    const end = req.query.endDate as string;
    return getAnalyticsRangeKey(userId, start || '', end || '');
  },
  ttl: 60,
});