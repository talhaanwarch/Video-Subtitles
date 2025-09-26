import * as crypto from 'crypto';

const CACHE_PREFIX = 'subtitle:';

/**
 * Generate cache key for user quota.
 * @param userId - The user's ID
 * @returns Cache key string
 */
export const getQuotaKey = (userId: string): string => {
  return `${CACHE_PREFIX}quota:user:${userId}`;
};

/**
 * Generate cache key for user tier features.
 * @param userId - The user's ID
 * @returns Cache key string
 */
export const getTierFeaturesKey = (userId: string): string => {
  return `${CACHE_PREFIX}tier:features:user:${userId}`;
};

/**
 * Generate cache key for video status.
 * @param videoId - The video's ID
 * @returns Cache key string
 */
export const getVideoStatusKey = (videoId: string): string => {
  return `${CACHE_PREFIX}status:video:${videoId}`;
};

/**
 * Generate cache key for user's video list.
 * @param userId - The user's ID
 * @returns Cache key string
 */
export const getVideoListKey = (userId: string): string => {
  return `${CACHE_PREFIX}videos:list:user:${userId}`;
};

/**
 * Generate cache key for user's paginated video artifacts.
 * @param userId - The user's ID
 * @param page - The page number
 * @returns Cache key string
 */
export const getVideoArtifactsKey = (userId: string, page: number): string => {
  return `${CACHE_PREFIX}videos:artifacts:user:${userId}:page:${page}`;
};

/**
 * Generate cache key for analytics summary.
 * @param userId - The user's ID
 * @returns Cache key string
 */
export const getAnalyticsSummaryKey = (userId: string): string => {
  return `${CACHE_PREFIX}analytics:summary:user:${userId}`;
};

/**
 * Generate cache key for full analytics.
 * @param userId - The user's ID
 * @returns Cache key string
 */
export const getAnalyticsFullKey = (userId: string): string => {
  return `${CACHE_PREFIX}analytics:full:user:${userId}`;
};

/**
 * Generate cache key for analytics range.
 * @param userId - The user's ID
 * @param start - Start date string
 * @param end - End date string
 * @returns Cache key string
 */
export const getAnalyticsRangeKey = (userId: string, start: string, end: string): string => {
  return `${CACHE_PREFIX}analytics:range:user:${userId}:${start}:${end}`;
};

/**
 * Generate cache key for authentication data using hashed token.
 * @param token - The access token (Bearer removed)
 * @returns Cache key string
 */
export const getAuthKey = (token: string): string => {
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  return `${CACHE_PREFIX}auth:token:${tokenHash}`;
};