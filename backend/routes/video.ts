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

  // Fix malformed 'enabled:' keys that should be 'enabled'
  if (sanitized.llm?.enhancer?.['enabled:'] !== undefined) {
    console.log("Fixed malformed enhancer enabled key");
    sanitized.llm.enhancer.enabled = sanitized.llm.enhancer['enabled:'];
    delete sanitized.llm.enhancer['enabled:'];
  }

  if (sanitized.llm?.translator?.['enabled:'] !== undefined) {
    console.log("Fixed malformed translator enabled key");
    sanitized.llm.translator.enabled = sanitized.llm.translator['enabled:'];
    delete sanitized.llm.translator['enabled:'];
  }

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
    
    // Build path and upload to Supabase Storage
    const filePath = storageService.buildVideoPath(authReq.user.id, videoId, authReq.file.originalname);
    const { path, url } = await storageService.uploadFile(authReq.file, filePath);

    // Create video record in database
    const video = await prisma.video.create({
      data: {
        id: videoId,
        title,
        description: description || null,
        fileName: authReq.file.originalname,
        fileSize: authReq.file.size,
        mimeType: authReq.file.mimetype,
        duration: 0,
        supabaseUrl: url,
        supabasePath: path,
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
      supabaseUrl: video.supabaseUrl,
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
        url: artifact.supabaseUrl,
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

export default router;