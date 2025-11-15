import { QuotaService } from "../services/quotaService.js";
import { authMiddleware } from "../middleware/auth.js";
  import { AuthRequest } from "../types/auth.js";
  import { quotaCacheMiddleware, tierFeaturesCacheMiddleware } from "../middleware/cache.js";
import { Request, Response } from "express";
import { Router } from "express";


const router = Router();

router.get('/usage-limits', authMiddleware, quotaCacheMiddleware, async (req: Request, res: Response) => {
    try {
      const { user } = req as AuthRequest;
      const quotaInfo = await QuotaService.getUserQuota(user.id);
  
      if (!quotaInfo) {
        return res.status(404).json({ error: 'User quota not found' });
      }
  
      const response = {
        tier: quotaInfo.tier,
        limits: {
          maxVideosPerMonth: quotaInfo.maxVideosPerMonth,
          maxDurationPerVideo: quotaInfo.maxDurationPerVideo,
          maxAudiosPerMonth: quotaInfo.maxAudiosPerMonth,
          maxDurationPerAudio: quotaInfo.maxDurationPerAudio,
          maxVideoSize: quotaInfo.maxVideoSize,
          maxAudioSize: quotaInfo.maxAudioSize,
          customModel: quotaInfo.customModel,
        },
        usage: {
          monthlyVideosUsed: quotaInfo.monthlyVideosUsed,
          monthlyAudiosUsed: quotaInfo.monthlyAudiosUsed,
          remainingVideos: quotaInfo.remainingVideos,
          remainingAudios: quotaInfo.remainingAudios,
        }
      };
      res.json(response);
    } catch (error) {
      console.error('Error fetching user quota:', error);
      res.status(500).json({ error: 'Failed to fetch quota information' });
    }
  });
  
router.get('/tier-features', authMiddleware, tierFeaturesCacheMiddleware, async (req: Request, res: Response) => {
try {
    const { user } = req as AuthRequest;
    const tierFeatures = await QuotaService.getUserTierFeatures(user.id);

    if (!tierFeatures) {
    return res.status(404).json({ error: 'User tier features not found' });
    }

    res.json(tierFeatures);
} catch (error) {
    console.error('Error fetching user tier features:', error);
    res.status(500).json({ error: 'Failed to fetch tier features' });
}
});

export default router;