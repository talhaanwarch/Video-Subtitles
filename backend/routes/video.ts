import { Router, Request, Response, NextFunction } from "express";
import { randomUUID } from "crypto";
import { AuthRequest } from "../types/auth.js";
import { authMiddleware } from "../middleware/auth.js";
import prisma from "../lib/prisma.js";
import { artifactUpload } from "../middleware/upload.js";
import { UploadVideoRequest, VideoResponse, ProcessingConfig,  } from "../types/video.js";
import { StorageService } from "../services/storage.js";
import { videoProcessor } from "../services/videoProcessor.js";
import { artifactService } from "../services/artifactService.js";

// Helper function to sanitize config and fix common JSON formatting issues
function sanitizeConfig(config: any): ProcessingConfig {
  const sanitized = JSON.parse(JSON.stringify(config)); // Deep copy



  // Ensure required structure exists with defaults
  if (!sanitized.llm) sanitized.llm = {};
  if (!sanitized.llm.enhancer) sanitized.llm.enhancer = { enabled: false };
  if (!sanitized.llm.translator) sanitized.llm.translator = { enabled: false };
  if (!sanitized.subtitles) sanitized.subtitles = { enabled: true, mode: 'burn' };

  return sanitized as ProcessingConfig;
}

const router = Router();
const storageService = new StorageService();

// Upload video
router.post("/upload", authMiddleware, artifactUpload.single("video"), async (req: Request, res: Response, next: NextFunction) => {
  const authReq = req as AuthRequest;
  try {
    const { title, description, config }: UploadVideoRequest = req.body;
    
    // Parse config if it's a string (from form data), otherwise use as-is
    let parsedConfig: any = {};
    try {
      parsedConfig = typeof config === 'string' ? JSON.parse(config) : config;
    } catch (error) {
      console.error("Failed to parse config JSON:", error);
      console.error("Raw config received:", config);
      // Use empty config as fallback
      parsedConfig = {};
    }

    // Sanitize config to fix common JSON formatting issues
    const sanitizedConfig = sanitizeConfig(parsedConfig || {});
    const finalConfig = sanitizedConfig;

    console.log("Original config:", parsedConfig);
    console.log("Sanitized config:", finalConfig);
    if (!authReq.file) {
      return res.status(400).json({ message: "Video file is required" });
    }

    const videoId = randomUUID();
    
    // Build S3 key and upload to S3
    const filePath = storageService.buildVideoPath(authReq.user.id, videoId, authReq.file.originalname);
    const { path } = await storageService.uploadFile(authReq.file, filePath);

    let duration = 0;

    // Create video record with S3 key
    const video = await prisma.video.create({
      data: {
        id: videoId,
        title,
        description: description || null,
        fileName: authReq.file.originalname,
        fileSize: authReq.file.size,
        mimeType: authReq.file.mimetype,
        duration,
        s3Key: path, // Store S3 key only
        userId: authReq.user.id,
        processingConfig: finalConfig,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
          }
        }
      }
    });

    // Start processing asynchronously
    videoProcessor.startProcessing(videoId, finalConfig).catch((error: unknown) => {
      console.error('Processing failed:', error);
    });

    const response: VideoResponse = {
      id: video.id,
      title: video.title,
      description: video.description || "",
      fileName: video.fileName,
      fileSize: video.fileSize,
      mimeType: video.mimeType,
      duration: video.duration,
      // No direct URL in response - use signed URL endpoint
      status: video.status,
      progress: video.progress,
      currentStep: video.currentStep,
      createdAt: video.createdAt,
      user: video.user,
    };

    res.status(201).json(response);
  } catch (error) {
    next(error);
  }
});

// Update video duration (called by Python processor)
router.patch('/:id/duration', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { duration } = req.body;
    
    if (!id) {
      return res.status(400).json({ message: "Video ID is required" });
    }
    
    if (typeof duration !== 'number' || duration < 0) {
      return res.status(400).json({ message: "Invalid duration value" });
    }
    
    const video = await prisma.video.update({
      where: { id },
      data: { duration, updatedAt: new Date() }
    });
    
    res.json({ duration: video.duration });
  } catch (error) {
    console.error('Duration update error:', error);
    res.status(500).json({ error: 'Failed to update video duration' });
  }
});

// Get video status
router.get("/status/:videoId", authMiddleware, async (req: Request, res: Response) => {
  const authReq = req as AuthRequest;
  try {
    const { videoId } = req.params;

    // Get video details
    const video = await prisma.video.findFirst({
      where: {
        id: videoId!,
        userId: authReq.user.id
      }
    });

    if (!video) {
      return res.status(404).json({ message: "Video not found" });
    }

    // Get artifacts using the service method
    const artifacts = await artifactService.getVideoArtifacts(videoId!);

    res.json({
      id: video.id,
      status: video.status,
      progress: video.progress,
      currentStep: video.currentStep,
      errorMessage: video.errorMessage,
      artifacts: artifacts.map((artifact: any) => ({
        id: artifact.id,
        type: artifact.type,
        fileSize: artifact.fileSize,
        createdAt: artifact.createdAt
      }))
    });

  } catch (error) {
    console.error('Status check error:', error);
    res.status(500).json({ error: 'Failed to get video status' });
  }
});

// List user videos
router.get("/list", authMiddleware, async (req: Request, res: Response) => {
  const authReq = req as AuthRequest;
  try {
    const videos = await prisma.video.findMany({
      where: { userId: authReq.user.id },
      orderBy: { createdAt: 'desc' },
      include: {
        artifacts: {
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    res.json({
      videos: videos.map((video: any) => ({
        id: video.id,
        title: video.title,
        fileName: video.fileName,
        status: video.status,
        progress: video.progress,
        currentStep: video.currentStep,
        createdAt: video.createdAt,
        artifactCount: video.artifacts.length
      }))
    });

  } catch (error) {
    console.error('Video list error:', error);
    res.status(500).json({ error: 'Failed to get video list' });
  }
});

// Get paginated videos with artifacts
router.get("/artifacts", authMiddleware, async (req: Request, res: Response) => {
  const authReq = req as AuthRequest;
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const skip = (page - 1) * limit;

    const [videos, totalCount] = await Promise.all([
      prisma.video.findMany({
        where: { userId: authReq.user.id },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          artifacts: {
            orderBy: { createdAt: 'desc' }
          }
        }
      }),
      prisma.video.count({
        where: { userId: authReq.user.id }
      })
    ]);

    const totalPages = Math.ceil(totalCount / limit);

    res.json({
      videos: videos.map((video: any) => ({
        id: video.id,
        title: video.title,
        artifacts: video.artifacts.map((artifact: any) => ({
          id: artifact.id,
          type: artifact.type
        }))
      })),
      pagination: {
        currentPage: page,
        totalPages,
        totalCount,
        limit,
        hasNext: page < totalPages,
        hasPrevious: page > 1
      }
    });

  } catch (error) {
    console.error('Paginated video list error:', error);
    res.status(500).json({ error: 'Failed to get paginated video list' });
  }
});

// Get signed URL for video access
router.get('/:id/url', authMiddleware, async (req: Request, res: Response) => {
  const authReq = req as AuthRequest;
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ message: 'Video ID is required' });
    }

    // Verify user owns this video
    const video = await prisma.video.findFirst({
      where: {
        id,
        userId: authReq.user.id
      }
    });

    if (!video) {
      return res.status(404).json({ message: 'Video not found' });
    }

    // Use s3Key from database
    const signedUrl = await storageService.getSignedUrl(video.s3Key);

    res.json({
      url: signedUrl,
      expiresAt: new Date(Date.now() + 3600 * 1000).toISOString() // 1 hour
    });

  } catch (error) {
    console.error('Signed URL generation error:', error);
    res.status(500).json({ error: 'Failed to generate access URL' });
  }
});

// Get signed URL for artifact access
router.get('/artifact/:id/url', authMiddleware, async (req: Request, res: Response) => {
  const authReq = req as AuthRequest;
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ message: 'Artifact ID is required' });
    }

    // Verify user owns this artifact (through video ownership)
    const artifact = await prisma.artifact.findFirst({
      where: {
        id,
        video: {
          userId: authReq.user.id
        }
      }
    });

    if (!artifact) {
      return res.status(404).json({ message: 'Artifact not found' });
    }

    // Use s3Key from database
    const signedUrl = await storageService.getSignedUrl(artifact.s3Key);

    res.json({
      url: signedUrl,
      expiresAt: new Date(Date.now() + 3600 * 1000).toISOString()
    });

  } catch (error) {
    console.error('Signed URL generation error:', error);
    res.status(500).json({ error: 'Failed to generate access URL' });
  }
});

export default router;