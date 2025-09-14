import prisma from '../lib/prisma.js';
import { UserTier } from '@prisma/client';

export interface UserQuotaInfo {
  tier: UserTier;
  maxVideosPerMonth: number;
  maxDurationPerVideo: number;
  maxAudiosPerMonth: number;
  maxDurationPerAudio: number;
  customModel: boolean;
  monthlyVideosUsed: number;
  monthlyAudiosUsed: number;
  remainingVideos: number;
  remainingAudios: number;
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
      customModel: quota.customModel,
      monthlyVideosUsed: userQuota.monthlyVideosUsed,
      monthlyAudiosUsed: userQuota.monthlyAudiosUsed,
      remainingVideos,
      remainingAudios,
    };
  }





  /**
   * Atomically check and increment quota to prevent race conditions
   * Returns true if quota was successfully incremented, false if limit exceeded
   */
  static async tryIncrementQuota(userId: string): Promise<{ success: boolean; reason?: string }> {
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

      // Atomic update with condition - only increment if under limit
      const result = await prisma.userQuota.updateMany({
        where: {
          userId,
          monthlyVideosUsed: {
            lt: quota.maxVideosPerMonth // Only update if current usage is less than limit
          }
        },
        data: {
          monthlyVideosUsed: {
            increment: 1,
          },
        },
      });

      if (result.count === 0) {
        // Update failed - user has reached quota limit
        return {
          success: false,
          reason: `Monthly video limit reached (${quota.maxVideosPerMonth}). Upgrade your plan to continue.`
        };
      }

      console.log(`[Quota] Incremented video count for user ${userId}`);
      return { success: true };

    } catch (error) {
      console.error('Error in tryIncrementQuota:', error);
      return { success: false, reason: 'Database error occurred' };
    }
  }

  /**
   * Validate if video duration is within user's tier limit
   * Returns { valid: boolean; reason?: string } for user-friendly errors
   */
  static async validateDuration(userId: string, durationSeconds: number): Promise<{ valid: boolean; reason?: string }> {
    try {
      const quotaInfo = await this.getUserQuota(userId);
      if (!quotaInfo) {
        return { valid: false, reason: 'User quota not found' };
      }

      if (durationSeconds > quotaInfo.maxDurationPerVideo) {
        const maxMinutes = Math.floor(quotaInfo.maxDurationPerVideo / 60);
        const durationMinutes = Math.floor(durationSeconds / 60);
        return {
          valid: false,
          reason: `Video duration (${durationMinutes} min) exceeds ${quotaInfo.tier} tier limit (${maxMinutes} min). Upgrade your plan to continue.`
        };
      }

      return { valid: true };
    } catch (error) {
      console.error('Error in validateDuration:', error);
      return { valid: false, reason: 'Database error occurred during duration validation' };
    }
  }

  /**
   * Atomically check and increment audio quota to prevent race conditions
   * Returns true if quota was successfully incremented, false if limit exceeded
   */
  static async tryIncrementAudioQuota(userId: string): Promise<{ success: boolean; reason?: string }> {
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

      // Atomic update with condition - only increment if under limit
      const result = await prisma.userQuota.updateMany({
        where: {
          userId,
          monthlyAudiosUsed: {
            lt: quota.maxAudiosPerMonth // Only update if current usage is less than limit
          }
        },
        data: {
          monthlyAudiosUsed: {
            increment: 1,
          },
        },
      });

      if (result.count === 0) {
        // Update failed - user has reached quota limit
        return {
          success: false,
          reason: `Monthly audio limit reached (${quota.maxAudiosPerMonth}). Upgrade your plan to continue.`
        };
      }

      console.log(`[Quota] Incremented audio count for user ${userId}`);
      return { success: true };

    } catch (error) {
      console.error('Error in tryIncrementAudioQuota:', error);
      return { success: false, reason: 'Database error occurred' };
    }
  }

  /**
   * Validate if audio duration is within user's tier limit
   * Returns { valid: boolean; reason?: string } for user-friendly errors
   */
  static async validateAudioDuration(userId: string, durationSeconds: number): Promise<{ valid: boolean; reason?: string }> {
    try {
      const quotaInfo = await this.getUserQuota(userId);
      if (!quotaInfo) {
        return { valid: false, reason: 'User quota not found' };
      }

      if (durationSeconds > quotaInfo.maxDurationPerAudio) {
        const maxMinutes = Math.floor(quotaInfo.maxDurationPerAudio / 60);
        const durationMinutes = Math.floor(durationSeconds / 60);
        return {
          valid: false,
          reason: `Audio duration (${durationMinutes} min) exceeds ${quotaInfo.tier} tier limit (${maxMinutes} min). Upgrade your plan to continue.`
        };
      }

      return { valid: true };
    } catch (error) {
      console.error('Error in validateAudioDuration:', error);
      return { valid: false, reason: 'Database error occurred during audio duration validation' };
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
      customModel: quota.customModel,
    };
  }
}