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

function getCacheLabel(key: string): string {
  let cleanKey = key;
  if (key.startsWith('subtitle:')) {
    cleanKey = key.slice(9);
  }
  const parts = cleanKey.split(':');
  const type = parts[0];
  switch (type) {
    case 'analytics':
      return `analytics:${parts[1] || 'full'}`;
    case 'quota':
      return 'quota:usage-limits';
    case 'tier':
      return 'quota:tier-features';
    case 'status':
      return 'video:status';
    case 'videos':
      return `video:${parts[1] || 'list'}`;
    default:
      return type || 'unknown';
  }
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

    const middlewareStart = performance.now();
    try {
      // Check cache
      const getStart = performance.now();
      const cached = await redisClient.get(key);
      const getTime = performance.now() - getStart;
      const label = getCacheLabel(key);
      if (cached) {
        // console.log(`${label} hit execution time: ${Math.round(getTime)}ms`);
        // log commented for production:
        res.json(JSON.parse(cached));
        return;
      }

      // Override res.json to cache the response and log handler time
      const originalJson = res.json.bind(res);
      let responseData: any;
      const handlerStart = performance.now();

      res.json = function (data: any) {
        const handlerTime = performance.now() - handlerStart;
        // console.log(`${label} miss execution time: ${Math.round(handlerTime)}ms`);
        // log commented for production:
        responseData = data;
        return originalJson(data);
      };

      // Call next handler
      next();

      // Wait for response to be sent and cache it
      res.on('finish', async () => {
        if (res.statusCode === 200 && responseData) {
          const setStart = performance.now();
          try {
            await redisClient.setEx(key, ttl, JSON.stringify(responseData));
            const setTime = performance.now() - setStart;
            // log commented for production: console.log(`Cached data for key: ${key} with TTL ${ttl}s execution time: ${Math.round(setTime)}ms`);
          } catch (cacheError) {
            console.error(`Redis cache set error for key ${key}:`, cacheError);
          }
        }
      });

    } catch (error) {
      console.error(`Redis cache get error for key ${key}:`, error);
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
  ttl: 60,
});

export const tierFeaturesCacheMiddleware = createCacheMiddleware({
  keyGenerator: (req) => getTierFeaturesKey((req as AuthRequest).user.id),
  ttl: 600, // 10 minutes
});

/**
 * Cache middleware for video status (1s TTL, videoId key).
 */
export const videoStatusCacheMiddleware = createCacheMiddleware({
  keyGenerator: (req) => getVideoStatusKey(req.params.videoId as string),
  ttl: 60,
});

/**
 * Cache middleware for video list (30s TTL, userId key).
 */
export const videoListCacheMiddleware = createCacheMiddleware({
  keyGenerator: (req) => getVideoListKey((req as AuthRequest).user.id),
  ttl: 60,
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
  ttl: 60,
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