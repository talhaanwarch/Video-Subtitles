import prisma from '../lib/prisma.js';
import { UserTier } from '@prisma/client';

export interface UserQuotaInfo {
  tier: UserTier;
  maxVideosPerMonth: number;
  maxDurationPerVideo: number;
  maxAudiosPerMonth: number;
  maxDurationPerAudio: number;
  maxVideoSize: number;
  maxAudioSize: number;
  customModel: boolean;
  monthlyVideosUsed: number;
  monthlyAudiosUsed: number;
  remainingVideos: number;
  remainingAudios: number;
}

export interface UserTierFeatures {
  tier: UserTier;
  features: {
    audio?: {
      separation?: {
        enabled: boolean;
      };
    };
    asr?: {
      backends: string[];
      whisper_models: string[];
    };
    llm?: {
      backends: string[];
      models: string[];
      enhancer: {
        enabled: boolean;
      };
      translator: {
        enabled: boolean;
        target_languages?: string[];
      };
    };
    // Extend for other features as needed
  };
}

export class QuotaService {
  /**
   * Get user's current quota information
   */
  static async getUserQuota(userId: string): Promise<UserQuotaInfo | null> {
    const userQuota = await prisma.userQuota.findUnique({
      where: { userId },
      include: {
        user: true,
      },
    });

    if (!userQuota) {
      return null;
    }

    const quota = await prisma.quota.findUnique({
      where: { tier: userQuota.tier },
    });

    if (!quota) {
      throw new Error(`Quota definition not found for tier: ${userQuota.tier}`);
    }

    const remainingVideos = Math.max(0, quota.maxVideosPerMonth - userQuota.monthlyVideosUsed);
    const remainingAudios = Math.max(0, quota.maxAudiosPerMonth - userQuota.monthlyAudiosUsed);

    return {
      tier: userQuota.tier,
      maxVideosPerMonth: quota.maxVideosPerMonth,
      maxDurationPerVideo: quota.maxDurationPerVideo,
      maxAudiosPerMonth: quota.maxAudiosPerMonth,
      maxDurationPerAudio: quota.maxDurationPerAudio,
      maxVideoSize: quota.maxVideoSize,
      maxAudioSize: quota.maxAudioSize,
      customModel: quota.customModel,
      monthlyVideosUsed: userQuota.monthlyVideosUsed,
      monthlyAudiosUsed: userQuota.monthlyAudiosUsed,
      remainingVideos,
      remainingAudios,
    };
  }





  /**
   * Atomically check and increment quota for video or audio to prevent race conditions
   * Returns true if quota was successfully incremented, false if limit exceeded
   */
  static async tryIncrementQuota(
    userId: string,
    type: 'video' | 'audio'
  ): Promise<{ success: boolean; reason?: string }> {
    try {
      // Get user quota info and limits in one query
      const userQuota = await prisma.userQuota.findUnique({
        where: { userId },
        include: {
          user: true,
        },
      });

      if (!userQuota) {
        return { success: false, reason: 'User quota not found' };
      }

      const quota = await prisma.quota.findUnique({
        where: { tier: userQuota.tier },
      });

      if (!quota) {
        return { success: false, reason: `Quota definition not found for tier: ${userQuota.tier}` };
      }

      const isVideo = type === 'video';
      const currentUsage = isVideo ? userQuota.monthlyVideosUsed : userQuota.monthlyAudiosUsed;
      const maxLimit = isVideo ? quota.maxVideosPerMonth : quota.maxAudiosPerMonth;
      const usageField = isVideo ? 'monthlyVideosUsed' : 'monthlyAudiosUsed';

      // Atomic update with condition - only increment if under limit
      const result = await prisma.userQuota.updateMany({
        where: {
          userId,
          [usageField]: {
            lt: maxLimit
          }
        },
        data: {
          [usageField]: {
            increment: 1,
          },
        },
      });

      if (result.count === 0) {
        // Update failed - user has reached quota limit
        return {
          success: false,
          reason: `Monthly ${type} limit reached (${maxLimit}). Upgrade your plan to continue.`
        };
      }

      console.log(`[Quota] Incremented ${type} count for user ${userId}`);
      return { success: true };

    } catch (error) {
      console.error(`Error in tryIncrementQuota (${type}):`, error);
      return { success: false, reason: 'Database error occurred' };
    }
  }

  /**
   * Validate if duration is within user's tier limit for video or audio
   * Returns { valid: boolean; reason?: string } for user-friendly errors
   */
  static async validateDuration(
    userId: string,
    durationSeconds: number,
    type: 'video' | 'audio'
  ): Promise<{ valid: boolean; reason?: string }> {
    try {
      const quotaInfo = await this.getUserQuota(userId);
      if (!quotaInfo) {
        return { valid: false, reason: 'User quota not found' };
      }

      const isVideo = type === 'video';
      const maxDuration = isVideo ? quotaInfo.maxDurationPerVideo : quotaInfo.maxDurationPerAudio;

      if (durationSeconds > maxDuration) {
        const maxMinutes = Math.floor(maxDuration / 60);
        const durationMinutes = Math.floor(durationSeconds / 60);
        return {
          valid: false,
          reason: `${type.charAt(0).toUpperCase() + type.slice(1)} duration (${durationMinutes} min) exceeds ${quotaInfo.tier} tier limit (${maxMinutes} min). Upgrade your plan to continue.`
        };
      }

      return { valid: true };
    } catch (error) {
      console.error(`Error in validateDuration (${type}):`, error);
      return { valid: false, reason: 'Database error occurred during duration validation' };
    }
  }



  /**
   * Atomically refunds a video quota slot for a user
   *
   * **Purpose**: When a video upload consumes a monthly quota slot during the initial upload phase
   * (via `tryIncrementQuota()`), but later fails duration validation in the Python processing pipeline,
   * this method refunds the quota slot to ensure fairness. The user shouldn't lose a monthly allocation
   * for a video that ultimately violates tier limits.
   *
   * **Atomic Safety**: Uses Prisma `updateMany` with a conditional `where` clause (`monthlyVideosUsed >= 1`)
   * to prevent race conditions and underflow. If multiple concurrent refunds occur, only one will succeed,
   * and others will safely return `success: false` without affecting the counter.
   *
   * **Usage Context**: Called from the duration validation route (`PATCH /api/video/:id/duration`) when
   * `duration > maxDurationPerVideo`. The refund happens immediately after marking the video as FAILED,
   * restoring the user's available video slots.
   *
   * **Returns**:
   * - `{ success: true }`: Quota successfully decremented (slot refunded)
   * - `{ success: false, reason: string }`: No refund needed (already at 0) or DB error
   *
   * **Example Flow**:
   * 1. User uploads video #25/25 (quota incremented to 25)
   * 2. Python downloads from S3, extracts duration = 1000s (16.67min)
   * 3. Node validates: 1000s > 900s limit → Calls `refundVideoQuota()` → Counter back to 24
   * 4. Video marked FAILED with "exceeds 15min limit" message
   *
   * @param userId - The user's ID (from video.userId)
   * @returns Promise<{ success: boolean; reason?: string }>
   */
  static async refundVideoQuota(userId: string): Promise<{ success: boolean; reason?: string }> {
    try {
      const result = await prisma.userQuota.updateMany({
        where: {
          userId,
          monthlyVideosUsed: {
            gte: 1  // Only decrement if count > 0 (race condition safe)
          }
        },
        data: {
          monthlyVideosUsed: {
            decrement: 1,
          },
        },
      });

      if (result.count === 0) {
        return {
          success: false,
          reason: 'No video quota to refund (already at minimum or concurrent operation)'
        };
      }

      console.log(`[Quota] Refunded video count for user ${userId}`);
      return { success: true };
    } catch (error) {
      console.error('Error in refundVideoQuota:', error);
      return { success: false, reason: 'Database error occurred during quota refund' };
    }
  }

  /**
   * Atomically refunds an audio quota slot for a user
   *
   * **Purpose**: When an audio upload consumes a monthly quota slot during the initial upload phase
   * (via `tryIncrementAudioQuota()`), but later fails duration validation in the Python processing pipeline,
   * this method refunds the quota slot to ensure fairness. The user shouldn't lose a monthly allocation
   * for an audio that ultimately violates tier limits.
   *
   * **Atomic Safety**: Uses Prisma `updateMany` with a conditional `where` clause (`monthlyAudiosUsed >= 1`)
   * to prevent race conditions and underflow. If multiple concurrent refunds occur, only one will succeed,
   * and others will safely return `success: false` without affecting the counter.
   *
   * **Usage Context**: Called from the duration validation route (`PATCH /api/video/:id/duration`) when
   * `duration > maxDurationPerAudio`. The refund happens immediately after marking the video as FAILED,
   * restoring the user's available audio slots.
   *
   * **Returns**:
   * - `{ success: true }`: Quota successfully decremented (slot refunded)
   * - `{ success: false, reason: string }`: No refund needed (already at 0) or DB error
   *
   * @param userId - The user's ID (from video.userId)
   * @returns Promise<{ success: boolean; reason?: string }>
   */
  static async refundAudioQuota(userId: string): Promise<{ success: boolean; reason?: string }> {
    try {
      const result = await prisma.userQuota.updateMany({
        where: {
          userId,
          monthlyAudiosUsed: {
            gte: 1  // Only decrement if count > 0 (race condition safe)
          }
        },
        data: {
          monthlyAudiosUsed: {
            decrement: 1,
          },
        },
      });

      if (result.count === 0) {
        return {
          success: false,
          reason: 'No audio quota to refund (already at minimum or concurrent operation)'
        };
      }

      console.log(`[Quota] Refunded audio count for user ${userId}`);
      return { success: true };
    } catch (error) {
      console.error('Error in refundAudioQuota:', error);
      return { success: false, reason: 'Database error occurred during audio quota refund' };
    }
  }

  /**
   * Reset monthly usage counters (to be called by cron job)
   */
  static async resetMonthlyUsage(): Promise<void> {
    await prisma.userQuota.updateMany({
      data: {
        monthlyVideosUsed: 0,
        monthlyAudiosUsed: 0,
        lastReset: new Date(),
      },
    });
  }

  /**
   * Get quota limits for a specific tier
   */
  static async getTierLimits(tier: UserTier) {
    const quota = await prisma.quota.findUnique({
      where: { tier },
    });

    if (!quota) {
      throw new Error(`Quota definition not found for tier: ${tier}`);
    }

    return {
      maxVideosPerMonth: quota.maxVideosPerMonth,
      maxDurationPerVideo: quota.maxDurationPerVideo,
      maxAudiosPerMonth: quota.maxAudiosPerMonth,
      maxDurationPerAudio: quota.maxDurationPerAudio,
      maxVideoSize: quota.maxVideoSize,
      maxAudioSize: quota.maxAudioSize,
      customModel: quota.customModel,
    };
  }

  /**
   * Get user's tier features configuration
   */
  static async getUserTierFeatures(userId: string): Promise<UserTierFeatures | null> {
    const userQuota = await prisma.userQuota.findUnique({
      where: { userId },
    });

    if (!userQuota) {
      return null;
    }

    const quota = await prisma.quota.findUnique({
      where: { tier: userQuota.tier },
    });

    if (!quota) {
      throw new Error(`Quota definition not found for tier: ${userQuota.tier}`);
    }

    // Extract the nested features object from tierFeatures
    const tierFeaturesData = (quota.tierFeatures as any) || {};
    const features = tierFeaturesData.features || {};

    return {
      tier: userQuota.tier,
      features,
    };
  }

  /**
   * Validate if a specific feature is allowed for the user's tier
   */
  static async validateFeatureAccess(
    userId: string,
    featurePath: string,
    value: any
  ): Promise<{ valid: boolean; reason?: string }> {
    try {
      const tierFeatures = await this.getUserTierFeatures(userId);
      if (!tierFeatures) {
        return { valid: false, reason: 'User tier features not found' };
      }

      const features = tierFeatures.features;

      // Parse feature path (e.g., "audio.separation.enabled")
      const pathParts = featurePath.split('.');
      let current: any = features;

      for (const part of pathParts) {
        if (current && typeof current === 'object' && part in current) {
          current = current[part];
        } else {
          return { valid: false, reason: `Feature '${featurePath}' not available for your tier` };
        }
      }

      // Check if the value is allowed
      if (Array.isArray(current)) {
        if (!current.includes(value)) {
          return { valid: false, reason: `'${value}' is not available for your tier` };
        }
      } else if (typeof current === 'boolean') {
        if (current !== value) {
          return { valid: false, reason: `Feature '${featurePath}' is not enabled for your tier` };
        }
      }

      return { valid: true };
    } catch (error) {
      console.error('Error in validateFeatureAccess:', error);
      return { valid: false, reason: 'Error validating feature access' };
    }
  }
}