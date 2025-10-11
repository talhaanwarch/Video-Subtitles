import { Router, Request, Response, NextFunction } from "express";
import { AuthRequest } from "../types/auth.js";
import { authMiddleware } from "../middleware/auth.js";
import { analyticsFullCacheMiddleware, analyticsSummaryCacheMiddleware, analyticsRangeCacheMiddleware } from "../middleware/cache.js";
import prisma from "../lib/prisma.js";
import { VideoStatus } from "@prisma/client";

const router = Router();

// Get analytics for completed tasks for a user
router.get("/", authMiddleware, analyticsFullCacheMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  const authReq = req as AuthRequest;
  try {
    // Get all completed videos for the user with their artifacts
    const completedVideos = await prisma.video.findMany({
      where: {
        userId: authReq.user.id,
        status: VideoStatus.COMPLETED
      },
      include: {
        artifacts: true
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    // Calculate analytics
    let totalVideoFileSize = 0;
    let totalArtifactFileSize = 0;
    let totalDuration = 0;
    const taskAnalytics = [];

    for (const video of completedVideos) {
      totalVideoFileSize += video.fileSize;
      totalDuration += video.duration;

      // Calculate artifacts total file size for this video
      let videoArtifactFileSize = 0;
      for (const artifact of video.artifacts) {
        if (artifact.fileSize) {
          videoArtifactFileSize += artifact.fileSize;
          totalArtifactFileSize += artifact.fileSize;
        }
      }

      taskAnalytics.push({
        id: video.id,
        title: video.title,
        fileName: video.fileName,
        videoFileSize: video.fileSize,
        artifactFileSize: videoArtifactFileSize,
        totalFileSize: video.fileSize + videoArtifactFileSize,
        duration: video.duration,
        artifactCount: video.artifacts.length,
        completedAt: video.updatedAt,
        createdAt: video.createdAt,
        processingTime: video.updatedAt.getTime() - video.createdAt.getTime() // in milliseconds
      });
    }

    // Overall analytics summary
    const analytics = {
      summary: {
        totalCompletedTasks: completedVideos.length,
        totalVideoFileSize,
        totalArtifactFileSize,
        totalFileSize: totalVideoFileSize + totalArtifactFileSize,
        totalDuration, // in seconds
        totalDurationFormatted: formatDuration(totalDuration),
        averageDuration: completedVideos.length > 0 ? Math.round(totalDuration / completedVideos.length) : 0,
        averageFileSize: completedVideos.length > 0 ? Math.round((totalVideoFileSize + totalArtifactFileSize) / completedVideos.length) : 0,
        totalArtifacts: completedVideos.reduce((sum, video) => sum + video.artifacts.length, 0)
      },
      tasks: taskAnalytics
    };

    res.json(analytics);
  } catch (error) {
    next(error);
  }
});

// Get analytics summary only (lighter endpoint)
router.get("/summary", authMiddleware, analyticsSummaryCacheMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  const authReq = req as AuthRequest;
  try {
    // Get aggregated data for completed videos
    const result = await prisma.video.aggregate({
      where: {
        userId: authReq.user.id,
        status: VideoStatus.COMPLETED
      },
      _count: {
        id: true
      },
      _sum: {
        fileSize: true,
        duration: true
      }
    });

    // Get videos with progress=100 to calculate average processing time
    const completedVideos = await prisma.video.findMany({
      where: {
        userId: authReq.user.id,
        progress: 100
      },
      select: {
        createdAt: true,
        updatedAt: true,
        fileSize: true,
        duration: true
      }
    });

    // Calculate average processing time for videos with progress=100
    let totalProcessingTime = 0;
    for (const video of completedVideos) {
      totalProcessingTime += video.updatedAt.getTime() - video.createdAt.getTime();
    }
    const averageProcessingTime = completedVideos.length > 0 ? Math.round(totalProcessingTime / completedVideos.length) : 0;

    // Get total artifact file size
    const artifactResult = await prisma.artifact.aggregate({
      where: {
        video: {
          userId: authReq.user.id,
          status: VideoStatus.COMPLETED
        }
      },
      _count: {
        id: true
      },
      _sum: {
        fileSize: true
      }
    });

    const totalVideoFileSize = result._sum.fileSize || 0;
    const totalArtifactFileSize = artifactResult._sum.fileSize || 0;
    const totalDuration = result._sum.duration || 0;
    const totalTasks = result._count.id;

    const summary = {
      totalCompletedTasks: totalTasks,
      totalVideoFileSize,
      totalArtifactFileSize,
      totalFileSize: totalVideoFileSize + totalArtifactFileSize,
      totalDuration,
      totalDurationFormatted: formatDuration(totalDuration),
      averageDuration: totalTasks > 0 ? Math.round(totalDuration / totalTasks) : 0,
      averageFileSize: totalTasks > 0 ? Math.round((totalVideoFileSize + totalArtifactFileSize) / totalTasks) : 0,
      averageProcessingTime, // in milliseconds
      totalArtifacts: artifactResult._count.id
    };

    res.json(summary);
  } catch (error) {
    next(error);
  }
});

// Get analytics for a specific date range
router.get("/range", authMiddleware, analyticsRangeCacheMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  const authReq = req as AuthRequest;
  try {
    const { startDate, endDate } = req.query;
    
    if (!startDate || !endDate) {
      return res.status(400).json({ message: "startDate and endDate are required" });
    }

    const start = new Date(startDate as string);
    const end = new Date(endDate as string);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return res.status(400).json({ message: "Invalid date format. Use ISO date strings." });
    }

    // Set end date to end of day
    end.setHours(23, 59, 59, 999);

    const completedVideos = await prisma.video.findMany({
      where: {
        userId: authReq.user.id,
        status: VideoStatus.COMPLETED,
        updatedAt: {
          gte: start,
          lte: end
        }
      },
      include: {
        artifacts: true
      },
      orderBy: {
        updatedAt: 'desc'
      }
    });

    let totalVideoFileSize = 0;
    let totalArtifactFileSize = 0;
    let totalDuration = 0;

    for (const video of completedVideos) {
      totalVideoFileSize += video.fileSize;
      totalDuration += video.duration;

      for (const artifact of video.artifacts) {
        if (artifact.fileSize) {
          totalArtifactFileSize += artifact.fileSize;
        }
      }
    }

    const analytics = {
      dateRange: {
        startDate: start.toISOString(),
        endDate: end.toISOString()
      },
      summary: {
        totalCompletedTasks: completedVideos.length,
        totalVideoFileSize,
        totalArtifactFileSize,
        totalFileSize: totalVideoFileSize + totalArtifactFileSize,
        totalDuration,
        totalDurationFormatted: formatDuration(totalDuration),
        totalArtifacts: completedVideos.reduce((sum, video) => sum + video.artifacts.length, 0)
      }
    };

    res.json(analytics);
  } catch (error) {
    next(error);
  }
});

// Helper function to format duration from seconds to human-readable format
function formatDuration(seconds: number): string {
  if (seconds === 0) return "0s";
  
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;
  
  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (remainingSeconds > 0) parts.push(`${remainingSeconds}s`);
  
  return parts.join(' ');
}

export default router;