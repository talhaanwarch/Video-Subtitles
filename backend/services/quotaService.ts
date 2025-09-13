import prisma from '../lib/prisma.js';
import { UserTier } from '@prisma/client';

export interface UserQuotaInfo {
  tier: UserTier;
  maxVideosPerMonth: number;
  maxDurationPerVideo: number;
  customModel: boolean;
  monthlyVideosUsed: number;
  remainingVideos: number;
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

    return {
      tier: userQuota.tier,
      maxVideosPerMonth: quota.maxVideosPerMonth,
      maxDurationPerVideo: quota.maxDurationPerVideo,
      customModel: quota.customModel,
      monthlyVideosUsed: userQuota.monthlyVideosUsed,
      remainingVideos,
    };
  }

  /**
   * Check if user can upload another video
   */
  static async canUploadVideo(userId: string): Promise<{ allowed: boolean; reason?: string }> {
    const quotaInfo = await this.getUserQuota(userId);

    if (!quotaInfo) {
      return { allowed: false, reason: 'User quota not found' };
    }

    if (quotaInfo.monthlyVideosUsed >= quotaInfo.maxVideosPerMonth) {
      return {
        allowed: false,
        reason: `Monthly video limit reached (${quotaInfo.maxVideosPerMonth}). Upgrade your plan to continue.`
      };
    }

    return { allowed: true };
  }

  /**
   * Check if video duration is within limits
   */
  static async canUploadVideoDuration(userId: string, durationSeconds: number): Promise<{ allowed: boolean; reason?: string }> {
    const quotaInfo = await this.getUserQuota(userId);

    if (!quotaInfo) {
      return { allowed: false, reason: 'User quota not found' };
    }

    if (durationSeconds > quotaInfo.maxDurationPerVideo) {
      const maxMinutes = Math.floor(quotaInfo.maxDurationPerVideo / 60);
      const durationMinutes = Math.floor(durationSeconds / 60);
      return {
        allowed: false,
        reason: `Video duration (${durationMinutes} min) exceeds ${quotaInfo.tier} tier limit (${maxMinutes} min). Upgrade your plan to continue.`
      };
    }

    return { allowed: true };
  }

  /**
   * Increment monthly videos used counter
   */
  static async incrementMonthlyVideos(userId: string): Promise<void> {
    await prisma.userQuota.update({
      where: { userId },
      data: {
        monthlyVideosUsed: {
          increment: 1,
        },
      },
    });
  }

  /**
   * Reset monthly usage counters (to be called by cron job)
   */
  static async resetMonthlyUsage(): Promise<void> {
    await prisma.userQuota.updateMany({
      data: {
        monthlyVideosUsed: 0,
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
      customModel: quota.customModel,
    };
  }
}