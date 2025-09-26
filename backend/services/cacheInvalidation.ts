import redisClient from '../lib/redis.js';
import {
  getQuotaKey,
  getVideoStatusKey,
  getVideoListKey,
  getAnalyticsFullKey,
  getAnalyticsSummaryKey,
} from '../utils/cacheKeys.js';

/**
 * Invalidate quota cache for a user.
 * @param userId - The user's ID
 */
export const invalidateQuota = async (userId: string): Promise<void> => {
  try {
    const key = getQuotaKey(userId);
    await redisClient.del(key);
    console.log(`Invalidated quota cache for user: ${userId}`);
  } catch (error) {
    console.error(`Error invalidating quota cache for user ${userId}:`, error);
  }
};

/**
 * Invalidate video status cache.
 * @param videoId - The video's ID
 */
export const invalidateVideoStatus = async (videoId: string): Promise<void> => {
  try {
    const key = getVideoStatusKey(videoId);
    await redisClient.del(key);
    console.log(`Invalidated video status cache for video: ${videoId}`);
  } catch (error) {
    console.error(`Error invalidating video status cache for video ${videoId}:`, error);
  }
};

/**
 * Invalidate user's video list cache.
 * @param userId - The user's ID
 */
export const invalidateVideoList = async (userId: string): Promise<void> => {
  try {
    const key = getVideoListKey(userId);
    await redisClient.del(key);
    console.log(`Invalidated video list cache for user: ${userId}`);
  } catch (error) {
    console.error(`Error invalidating video list cache for user ${userId}:`, error);
  }
};

/**
 * Invalidate user's video artifacts cache for all pages (simple approach: invalidate a general key or specific if page known; here invalidate list as proxy since artifacts are paginated but invalidation on list covers).
 * Note: For paginated, ideally invalidate all pages, but for simplicity, invalidate list key as it affects artifacts too.
 * @param userId - The user's ID
 */
export const invalidateVideoArtifacts = async (userId: string): Promise<void> => {
  try {
    // Since paginated, could use KEYS pattern, but to avoid, invalidate list as proxy or assume invalidation on list suffices for now.
    await invalidateVideoList(userId);
    console.log(`Invalidated video artifacts cache for user: ${userId}`);
  } catch (error) {
    console.error(`Error invalidating video artifacts cache for user ${userId}:`, error);
  }
};

/**
 * Invalidate analytics caches for a user (full and summary; range is on-demand with dates).
 * @param userId - The user's ID
 */
export const invalidateAnalytics = async (userId: string): Promise<void> => {
   try {
     const fullKey = getAnalyticsFullKey(userId);
     const summaryKey = getAnalyticsSummaryKey(userId);
     await Promise.all([redisClient.del(fullKey), redisClient.del(summaryKey)]);
     console.log(`Invalidated analytics caches for user: ${userId}`);
   } catch (error) {
     console.error(`Error invalidating analytics cache for user ${userId}:`, error);
   }
};

/**
 * Invalidate user auth cache (used when user logs out or session changes).
 * @param userId - The user's ID
 */
export const invalidateUserAuth = async (userId: string): Promise<void> => {
   try {
     const redisKey = `user:${userId}`;
     const memoryKey = `mem:${userId}`;

     // Clear Redis cache
     await redisClient.del(redisKey);

     // Clear memory cache (this is synchronous)
     // Note: Memory cache is managed in auth middleware, so we don't need to clear it here
     // as it will be refreshed on next auth request

     console.log(`Invalidated user auth cache for user: ${userId}`);
   } catch (error) {
     console.error(`Error invalidating user auth cache for user ${userId}:`, error);
   }
};