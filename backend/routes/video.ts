import { Router, Request, Response, NextFunction } from "express";
import { randomUUID } from "crypto";
import { AuthRequest } from "../types/auth.js";
import type { MulterFilesMap } from "../types/auth.js";
import { authMiddleware } from "../middleware/auth.js";
import { videoStatusCacheMiddleware, videoListCacheMiddleware, videoArtifactsCacheMiddleware } from "../middleware/cache.js";
import { internalAuthMiddleware } from "../middleware/internalAuth.js";
import prisma from "../lib/prisma.js";
import { artifactUpload, getMaxBytesForMime } from "../middleware/upload.js";
import { chunkUpload, validateChunkRequest } from "../middleware/chunkValidation.js";
import { UploadVideoRequest, VideoResponse, ProcessingConfig, ProcessingConfigInternal, InitiateChunkedUploadRequest, InitiateChunkedUploadResponse, UploadChunkResponse, CompleteChunkedUploadResponse } from "../types/video.js";
import { StorageService } from "../services/storage.js";
import { videoProcessor } from "../services/videoProcessor.js";
import { artifactService } from "../services/artifactService.js";
import { ChunkUploadService } from "../services/chunkUploadService.js";
import { sanitizeConfig, ConfigValidationError, validateConfigAgainstTier } from "../utils/configValidation.js";
import { VideoStatus } from "@prisma/client";
import { QuotaService } from "../services/quotaService.js";
import { invalidateQuota, invalidateVideoList } from "../services/cacheInvalidation.js";
import axios from 'axios';
import { cobaltService } from '../services/cobaltService.js';


const router = Router();
const storageService = new StorageService();
const chunkUploadService = new ChunkUploadService();
  
// Upload media (video or audio)
router.post("/upload", authMiddleware, artifactUpload.fields([{ name: "video", maxCount: 1 }, { name: "audio", maxCount: 1 }]), async (req: Request, res: Response, next: NextFunction) => {
  const authReq = req as AuthRequest;
  try {
    const { title, description, config }: UploadVideoRequest = req.body;
    


    // Sanitize and validate config
    let finalConfig: ProcessingConfig;
    try {
      finalConfig = sanitizeConfig(config || {});
    } catch (error) {
      if (error instanceof ConfigValidationError) {
        return res.status(400).json({ message: error.message });
      }
      throw error;
    }

    // Validate config against user's tier restrictions
    try {
      await validateConfigAgainstTier(finalConfig, authReq.user.id);
    } catch (error) {
      if (error instanceof ConfigValidationError) {
        return res.status(400).json({ message: error.message });
      }
      throw error;
    }

    // Resolve uploaded file (support either field name) with proper typing
    const filesRaw = authReq.files;
    let filesMap: MulterFilesMap | undefined = undefined;
    if (filesRaw && !Array.isArray(filesRaw)) {
      filesMap = filesRaw as MulterFilesMap;
    }
    const file: Express.Multer.File | undefined = filesMap?.video?.[0] || filesMap?.audio?.[0];
    if (!file) {
      return res.status(400).json({ message: "Media file is required (video or audio)" });
    }
    const uploadedFile: Express.Multer.File = file;

    const videoId = randomUUID();
    
    // Determine storage path based on MIME type
    const isAudio = uploadedFile.mimetype.startsWith('audio/');
    const filePath = isAudio
      ? storageService.buildAudioPath(authReq.user.id, videoId, uploadedFile.originalname)
      : storageService.buildVideoPath(authReq.user.id, videoId, uploadedFile.originalname);

    // Get user tier for auditing (quota will be checked atomically later)
    const quotaInfo = await QuotaService.getUserQuota(authReq.user.id);
    if (!quotaInfo) {
      return res.status(500).json({ error: 'Failed to retrieve user quota' });
    }

    // Enforce size limits using user's tier-specific limits
    const maxBytes = await getMaxBytesForMime(uploadedFile.mimetype, authReq.user.id);
    if (uploadedFile.size > maxBytes) {
      return res.status(400).json({ message: `File too large for type. Max ${Math.floor(maxBytes / (1024*1024))}MB` });
    }

    let duration = 0;

    // Create video record with S3 key (object may not exist yet)
    const video = await prisma.video.create({
      data: {
        id: videoId,
        title,
        description: description || null,
        fileName: uploadedFile.originalname,
        fileSize: uploadedFile.size,
        mimeType: uploadedFile.mimetype,
        duration,
        s3Key: filePath, // Store S3 key only
        userId: authReq.user.id,
        status: VideoStatus.UPLOADING,
        processingConfig: finalConfig,
        tierAtUpload: quotaInfo.tier, // For auditing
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

    console.log(`[Upload] Media ${videoId} created; initial status: ${video.status}.`);

    // Perform upload and then start processing in background
    const isAudioUpload = isAudio;
    let quotaIncremented = false;
    async function uploadAndProcess() {
      try {
        // Step 1: Check and increment quota BEFORE uploading to S3
        const quotaResult = await QuotaService.tryIncrementQuota(
          authReq.user.id,
          isAudioUpload ? 'audio' : 'video'
        );

        if (!quotaResult.success) {
          // Quota limit reached - mark video as failed without uploading
          const quotaType = isAudioUpload ? 'audio' : 'video';
          await prisma.video.update({
            where: { id: videoId },
            data: {
              status: VideoStatus.FAILED,
              errorMessage: quotaResult.reason || 'Quota limit exceeded',
              currentStep: `Monthly ${quotaType} quota exceeded`,
              updatedAt: new Date()
            }
          });
          console.log(`[Quota] Blocked upload for user ${authReq.user.id}, ${quotaType} ${videoId}: ${quotaResult.reason}`);
          throw new Error(quotaResult.reason || 'Quota limit exceeded');
        }
        quotaIncremented = true;

        const remainingQuota = isAudioUpload
          ? (quotaInfo ? quotaInfo.maxAudiosPerMonth - quotaInfo.monthlyAudiosUsed : 'unknown')
          : (quotaInfo ? quotaInfo.maxVideosPerMonth - quotaInfo.monthlyVideosUsed : 'unknown');
        const quotaType = isAudioUpload ? 'audio' : 'video';
        console.log(`[Quota] Successfully incremented ${quotaType} quota for user ${authReq.user.id}, ${quotaType} ${videoId} (remaining: ${remainingQuota})`);

        await invalidateQuota(authReq.user.id);
        await invalidateVideoList(authReq.user.id);
    
        // Step 2: Upload to S3 (quota already consumed)
        const uploadStart = Date.now();
        const fileBytes = uploadedFile.size;
        console.log(`[Upload] Starting S3 upload for media ${videoId} -> ${filePath} (${fileBytes} bytes)`);
        await storageService.uploadFile(uploadedFile, filePath);
        const uploadMs = Date.now() - uploadStart;
        const uploadSec = uploadMs / 1000;
        const mb = fileBytes / (1024 * 1024);
        const mbps = uploadSec > 0 ? (mb / uploadSec) : 0;
        console.log(`[Upload] Completed S3 upload for media ${videoId} in ${uploadMs} ms (${uploadSec.toFixed(2)} s) at ${mbps.toFixed(2)} MB/s`);

        // Step 3: Mark as uploaded
        await prisma.video.update({
          where: { id: videoId },
          data: {
            status: VideoStatus.UPLOADED,
            currentStep: 'Upload completed',
            updatedAt: new Date()
          }
        });
        console.log(`[Upload] Marked media ${videoId} as UPLOADED`);
        
        // Step 4: Start processing
        const cfgWithMime: ProcessingConfigInternal = {
          ...finalConfig,
          media: {
            mime_type: uploadedFile.mimetype,
            is_audio_upload: isAudio
          }
        } as ProcessingConfigInternal;
        await videoProcessor.startProcessing(videoId, cfgWithMime);
        
      } catch (error) {
        console.error('Processing failed:', error);

        // Refund quota only if it was actually deducted (not when the increment itself failed)
        const quotaType = isAudioUpload ? 'audio' : 'video';
        if (quotaIncremented) {
          const refundResult = isAudioUpload
            ? await QuotaService.refundAudioQuota(authReq.user.id)
            : await QuotaService.refundVideoQuota(authReq.user.id);

          if (refundResult.success) {
            console.log(`[Quota] Refunded ${quotaType} quota for failed upload/processing of ${quotaType} ${videoId} for user ${authReq.user.id}`);
          } else {
            console.warn(`[Quota] Refund failed for ${quotaType} ${videoId}: ${refundResult.reason}`);
          }
        }

        try {
          await prisma.video.update({
            where: { id: videoId },
            data: {
              status: VideoStatus.FAILED,
              errorMessage: error instanceof Error ? error.message : 'Unknown error',
              currentStep: 'Upload or processing failed',
              updatedAt: new Date()
            }
          });
        } catch (updateError) {
          console.error('Failed to update video status after error:', updateError);
        }
      }
    }
    // Fire-and-forget with rejection handling to avoid unhandled promise rejections
    void uploadAndProcess().catch((err) => {
      console.error('Background uploadAndProcess unhandled error:', err);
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
      user: (video as any).user,
    };

    res.status(201).json(response);
  } catch (error) {
    next(error);
  }
});

router.post("/import-url", authMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  const authReq = req as AuthRequest;
  try {
    const { url, title, description, config, videoQuality } = req.body as {
      url?: string;
      title?: string;
      description?: string;
      config?: unknown;
      videoQuality?: string;
    };

    // Validate URL
    if (!url || typeof url !== 'string') {
      return res.status(400).json({ message: "A media URL is required" });
    }
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return res.status(400).json({ message: "URL must be http or https" });
      }
    } catch {
      return res.status(400).json({ message: "Invalid URL" });
    }

    // Sanitize + validate config (identical to /upload)
    let finalConfig: ProcessingConfig;
    try {
      finalConfig = sanitizeConfig(config || {});
    } catch (error) {
      if (error instanceof ConfigValidationError) {
        return res.status(400).json({ message: error.message });
      }
      throw error;
    }
    try {
      await validateConfigAgainstTier(finalConfig, authReq.user.id);
    } catch (error) {
      if (error instanceof ConfigValidationError) {
        return res.status(400).json({ message: error.message });
      }
      throw error;
    }

    const quotaInfo = await QuotaService.getUserQuota(authReq.user.id);
    if (!quotaInfo) {
      return res.status(500).json({ error: 'Failed to retrieve user quota' });
    }

    const videoId = randomUUID();

    const video = await prisma.video.create({
      data: {
        id: videoId,
        title: title || 'Imported video',
        description: description || null,
        sourceUrl: url,
        fileName: 'pending',
        fileSize: 0,
        mimeType: 'video/mp4',
        duration: 0,
        s3Key: '',
        userId: authReq.user.id,
        status: VideoStatus.UPLOADING,
        currentStep: 'Queued for download',
        processingConfig: finalConfig,
        tierAtUpload: quotaInfo.tier,
      },
      include: { user: { select: { id: true, name: true } } },
    });

    // Link imports always charge the video quota (the content type is only known
    // after download); audio-only links are rare for this feature and still count
    // as one video slot.
    let quotaIncremented = false;
    async function downloadAndProcess() {
      try {
        const quotaResult = await QuotaService.tryIncrementQuota(authReq.user.id, 'video');
        if (!quotaResult.success) {
          await prisma.video.update({
            where: { id: videoId },
            data: {
              status: VideoStatus.FAILED,
              errorMessage: quotaResult.reason || 'Quota limit exceeded',
              currentStep: 'Monthly video quota exceeded',
              updatedAt: new Date(),
            },
          });
          throw new Error(quotaResult.reason || 'Quota limit exceeded');
        }
        quotaIncremented = true;
        await invalidateQuota(authReq.user.id);
        await invalidateVideoList(authReq.user.id);

        await prisma.video.update({
          where: { id: videoId },
          data: { currentStep: 'Downloading from link', updatedAt: new Date() },
        });
        const resolved = await cobaltService.resolveMediaUrl(url as string, videoQuality);

        // SSRF guard: Cobalt 'tunnel' URLs point back to the trusted (internal)
        // Cobalt host, and 'redirect' URLs are external https CDNs. Allow only
        // those; reject plaintext http to any other (internal) address.
        const mediaTarget = new URL(resolved.mediaUrl);
        const cobaltHost = process.env.COBALT_API_URL ? new URL(process.env.COBALT_API_URL).host : '';
        if (!(cobaltHost && mediaTarget.host === cobaltHost) && mediaTarget.protocol !== 'https:') {
          throw new Error('Refusing to download media from an untrusted address.');
        }

        const dl = await axios.get(resolved.mediaUrl, {
          responseType: 'stream',
          timeout: 60000,
          maxContentLength: Infinity,
          maxBodyLength: Infinity,
        });
        const contentType = (dl.headers['content-type'] as string) || 'video/mp4';

        // Cap against the tier limit for the actual media type now that it is known.
        const maxBytes = await getMaxBytesForMime(contentType, authReq.user.id);

        const buffer: Buffer = await new Promise((resolve, reject) => {
          const chunks: Buffer[] = [];
          let total = 0;
          dl.data.on('data', (chunk: Buffer) => {
            total += chunk.length;
            if (total > maxBytes) {
              dl.data.destroy();
              reject(new Error(`Downloaded media exceeds your size limit (max ${Math.floor(maxBytes / (1024 * 1024))}MB)`));
              return;
            }
            chunks.push(chunk);
          });
          dl.data.on('end', () => resolve(Buffer.concat(chunks)));
          dl.data.on('error', reject);
        });

        const isAudio = contentType.startsWith('audio/');
        const filePath = isAudio
          ? storageService.buildAudioPath(authReq.user.id, videoId, resolved.fileName)
          : storageService.buildVideoPath(authReq.user.id, videoId, resolved.fileName);
        await storageService.uploadBuffer(buffer, filePath, contentType);

        await prisma.video.update({
          where: { id: videoId },
          data: {
            status: VideoStatus.UPLOADED,
            currentStep: 'Upload completed',
            fileName: resolved.fileName,
            fileSize: buffer.length,
            mimeType: contentType,
            s3Key: filePath,
            updatedAt: new Date(),
          },
        });

        const cfgWithMime: ProcessingConfigInternal = {
          ...finalConfig,
          media: { mime_type: contentType, is_audio_upload: isAudio },
        } as ProcessingConfigInternal;
        await videoProcessor.startProcessing(videoId, cfgWithMime);
      } catch (error) {
        console.error('Link import failed:', error);
        // Only refund if we actually consumed a slot (not when the increment itself failed).
        if (quotaIncremented) {
          const refundResult = await QuotaService.refundVideoQuota(authReq.user.id);
          if (!refundResult.success) {
            console.warn(`[Quota] Refund failed for video ${videoId}: ${refundResult.reason}`);
          }
        }
        try {
          await prisma.video.update({
            where: { id: videoId },
            data: {
              status: VideoStatus.FAILED,
              errorMessage: error instanceof Error ? error.message : 'Unknown error',
              currentStep: 'Link import failed',
              updatedAt: new Date(),
            },
          });
        } catch (updateError) {
          console.error('Failed to update video status after error:', updateError);
        }
      }
    }

    void downloadAndProcess().catch((err) => {
      console.error('Background downloadAndProcess unhandled error:', err);
    });

    const response: VideoResponse = {
      id: video.id,
      title: video.title,
      description: video.description || "",
      fileName: video.fileName,
      fileSize: video.fileSize,
      mimeType: video.mimeType,
      duration: video.duration,
      status: video.status,
      progress: video.progress,
      currentStep: video.currentStep,
      createdAt: video.createdAt,
      user: (video as any).user,
    };

    res.status(201).json(response);
  } catch (error) {
    next(error);
  }
});

// Update video duration (called by Python processor)
// Validates against user quota and refunds count if duration exceeds limit
router.patch('/:id/duration', internalAuthMiddleware, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { duration } = req.body;

    if (!id) {
      return res.status(400).json({ message: "Video ID is required" });
    }

    if (typeof duration !== 'number' || duration < 0) {
      return res.status(400).json({ message: "Invalid duration value" });
    }

    // Get video with user info for quota check
    const video = await prisma.video.findUnique({
      where: { id },
      include: { user: true }
    });

    if (!video) {
      return res.status(404).json({ message: "Video not found" });
    }

    // Determine if this is an audio upload based on MIME type
    const isAudioUpload = video.mimeType.startsWith('audio/');

    // Validate duration quota using service (modular, handles errors)
    const durationValidation = await QuotaService.validateDuration(
      video.userId,
      duration,
      isAudioUpload ? 'audio' : 'video'
    );

    if (!durationValidation.valid) {
      // Refund the count quota (consumed early during upload)
      const refundResult = isAudioUpload
        ? await QuotaService.refundAudioQuota(video.userId)
        : await QuotaService.refundVideoQuota(video.userId);

      const mediaType = isAudioUpload ? 'audio' : 'video';
      if (refundResult.success) {
        console.log(`[Quota] Duration exceeded for ${mediaType} ${id}, refunded quota slot for user ${video.userId}`);
      } else {
        console.warn(`[Quota] Duration exceeded for ${mediaType} ${id}, refund failed: ${refundResult.reason}`);
      }

      // Mark video as failed with user-friendly quota message
      await prisma.video.update({
        where: { id },
        data: {
          status: VideoStatus.FAILED,
          errorMessage: durationValidation.reason || null,
          currentStep: 'Duration quota exceeded',
          duration, // Still save for analytics
          updatedAt: new Date()
        }
      });

      console.log(`[Quota] Video ${id} failed: duration ${duration}s exceeds limit for user ${video.userId}`);
      return res.status(400).json({ message: durationValidation.reason });
    }

    // Duration valid - update video record
    const updatedVideo = await prisma.video.update({
      where: { id },
      data: {
        duration,
        currentStep: 'Duration validated, starting transcription',
        updatedAt: new Date()
      }
    });

    console.log(`[Duration] Validated and updated video ${id}: ${duration} seconds (user: ${video.userId})`);
    res.json({ duration: updatedVideo.duration });

  } catch (error) {
    console.error('Duration update error:', error);
    res.status(500).json({ error: 'Failed to update video duration' });
  }
});

// Get video status
router.get("/status/:videoId", authMiddleware, videoStatusCacheMiddleware, async (req: Request, res: Response) => {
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
      artifacts: artifacts.map((artifact) => ({
        id: artifact.id,
        type: artifact.type,
        fileSize: artifact.fileSize,
        executionTimeMinutes: artifact.executionTimeMinutes,
        createdAt: artifact.createdAt
      }))
    });

  } catch (error) {
    console.error('Status check error:', error);
    res.status(500).json({ error: 'Failed to get video status' });
  }
});

// List user videos
router.get("/list", authMiddleware, videoListCacheMiddleware, async (req: Request, res: Response) => {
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
router.get("/artifacts", authMiddleware, videoArtifactsCacheMiddleware, async (req: Request, res: Response) => {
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
      videos: videos.map((video) => ({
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

// Save AI-generated content (summary, title, and subtitles text)
router.post('/:id/ai-content', internalAuthMiddleware, async (req: Request, res: Response) => {
  // save summary and title generated one AI side in DB table
  try {
    const { id } = req.params;
    const { summary, title, subtitlesText } = req.body;

    if (!id) {
      return res.status(400).json({ message: 'Video ID is required' });
    }

    if (!summary || !title || !subtitlesText) {
      return res.status(400).json({ 
        message: 'Summary, title, and subtitlesText are required' 
      });
    }

    if (typeof summary !== 'string' || typeof title !== 'string' || typeof subtitlesText !== 'string') {
      return res.status(400).json({ 
        message: 'Summary, title, and subtitlesText must be strings' 
      });
    }

    // Verify video exists
    const video = await prisma.video.findUnique({
      where: { id }
    });

    if (!video) {
      return res.status(404).json({ message: 'Video not found' });
    }

    // Upsert AI content (create or update if exists)
    const aiContent = await prisma.videoAiContent.upsert({
      where: { videoId: id },
      update: {
        aiTitle: title,
        aiSummary: summary,
        subtitlesText: subtitlesText,
        updatedAt: new Date()
      },
      create: {
        videoId: id,
        aiTitle: title,
        aiSummary: summary,
        subtitlesText: subtitlesText
      }
    });

    res.json({
      success: true,
      aiContentId: aiContent.id,
      message: 'AI content saved successfully'
    });

  } catch (error) {
    console.error('Save AI content error:', error);
    res.status(500).json({ 
      error: 'Failed to save AI content',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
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

// Initialize chunked upload
router.post("/upload/chunked/init", authMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  const authReq = req as AuthRequest;
  try {
    const { fileName, fileSize, mimeType, title, description, config }: InitiateChunkedUploadRequest = req.body;

    // Validate required fields
    if (!fileName || !fileSize || !mimeType || !title) {
      return res.status(400).json({ error: 'Missing required fields: fileName, fileSize, mimeType, title' });
    }

    // Get user quota info first to get tier-specific limits
    const quotaInfo = await QuotaService.getUserQuota(authReq.user.id);
    if (!quotaInfo) {
      return res.status(500).json({ error: 'Failed to retrieve user quota' });
    }

    // Validate file size using user's tier-specific limits
    const maxBytes = await getMaxBytesForMime(mimeType, authReq.user.id);
    if (fileSize > maxBytes) {
      return res.status(400).json({ message: `File too large for type. Max ${Math.floor(maxBytes / (1024*1024))}MB` });
    }

    // Check if file is large enough to require chunked upload (optional, but good for validation)
    const CHUNKED_UPLOAD_THRESHOLD = 100 * 1024 * 1024; // 100MB
    if (fileSize < CHUNKED_UPLOAD_THRESHOLD) {
      return res.status(400).json({ error: 'File is too small for chunked upload. Use regular upload endpoint.' });
    }

    // Sanitize and validate config
    let finalConfig: ProcessingConfig;
    try {
      finalConfig = sanitizeConfig(config || {});
    } catch (error) {
      if (error instanceof ConfigValidationError) {
        return res.status(400).json({ message: error.message });
      }
      throw error;
    }

    // Validate config against user's tier restrictions
    try {
      await validateConfigAgainstTier(finalConfig, authReq.user.id);
    } catch (error) {
      if (error instanceof ConfigValidationError) {
        return res.status(400).json({ message: error.message });
      }
      throw error;
    }

    const videoId = randomUUID();

    // Create video record with status UPLOADING
    await prisma.video.create({
      data: {
        id: videoId,
        title,
        description: description || null,
        fileName,
        fileSize,
        mimeType,
        duration: 0,
        s3Key: '', // Will be set after upload completes
        userId: authReq.user.id,
        status: VideoStatus.UPLOADING,
        processingConfig: finalConfig,
        tierAtUpload: quotaInfo.tier,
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

    // Initialize chunked upload
    const { uploadId, chunkSize, totalChunks } = await chunkUploadService.initiateUpload(
      authReq.user.id,
      videoId,
      fileName,
      fileSize,
      mimeType
    );

    const response: InitiateChunkedUploadResponse = {
      uploadId,
      videoId,
      chunkSize,
      totalChunks,
    };

    res.status(201).json(response);
  } catch (error) {
    next(error);
  }
});

// Upload a chunk
router.post("/upload/chunked/:uploadId/chunk", authMiddleware, chunkUpload.single('chunk'), validateChunkRequest, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { uploadId } = req.params;
    if (!uploadId) {
      return res.status(400).json({ error: 'Upload ID is required' });
    }
    const chunkIndex = parseInt(req.body.chunkIndex, 10);
    const chunkData = req.file!.buffer;

    // Upload chunk
    const result = await chunkUploadService.uploadChunk(uploadId, chunkIndex, chunkData);

    const response: UploadChunkResponse = {
      success: result.success,
      chunkIndex,
      uploadedChunks: result.uploadedChunks,
      totalChunks: result.totalChunks,
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

// Complete chunked upload
router.post("/upload/chunked/:uploadId/finalize", authMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  const authReq = req as AuthRequest;
  const { uploadId } = req.params;
  if (!uploadId) {
    return res.status(400).json({ error: 'Upload ID is required' });
  }
  try {
    // Complete the upload
    const { s3Key, videoId } = await chunkUploadService.completeUpload(uploadId);

    // Get video record
    const video = await prisma.video.findUnique({
      where: { id: videoId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
          }
        }
      }
    });

    if (!video) {
      return res.status(404).json({ error: 'Video not found' });
    }

    // Verify ownership
    if (video.userId !== authReq.user.id) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    // Get quota info
    const quotaInfo = await QuotaService.getUserQuota(authReq.user.id);
    if (!quotaInfo) {
      return res.status(500).json({ error: 'Failed to retrieve user quota' });
    }

    const isAudio = video.mimeType.startsWith('audio/');

    // Check and increment quota BEFORE marking as uploaded
    const quotaResult = await QuotaService.tryIncrementQuota(
      authReq.user.id,
      isAudio ? 'audio' : 'video'
    );

    if (!quotaResult.success) {
      // Quota limit reached - abort upload and mark as failed
      await chunkUploadService.abortUpload(uploadId).catch(err => {
        console.error(`Failed to abort upload ${uploadId}:`, err);
      });

      await prisma.video.update({
        where: { id: videoId },
        data: {
          status: VideoStatus.FAILED,
          errorMessage: quotaResult.reason || 'Quota limit exceeded',
          currentStep: `Monthly ${isAudio ? 'audio' : 'video'} quota exceeded`,
          updatedAt: new Date()
        }
      });

      return res.status(400).json({ error: quotaResult.reason || 'Quota limit exceeded' });
    }

    // Update video with S3 key and mark as uploaded
    await prisma.video.update({
      where: { id: videoId },
      data: {
        s3Key,
        status: VideoStatus.UPLOADED,
        currentStep: 'Upload completed',
        updatedAt: new Date()
      }
    });

    await invalidateQuota(authReq.user.id);
    await invalidateVideoList(authReq.user.id);

    // Start processing in background
    const finalConfig = video.processingConfig as ProcessingConfig;
    const cfgWithMime: ProcessingConfigInternal = {
      ...finalConfig,
      media: {
        mime_type: video.mimeType,
        is_audio_upload: isAudio
      }
    } as ProcessingConfigInternal;

    // Fire-and-forget processing
    videoProcessor.startProcessing(videoId, cfgWithMime).catch((err) => {
      console.error('Background processing failed:', err);
      // Refund quota on processing failure
      const refundResult = isAudio
        ? QuotaService.refundAudioQuota(authReq.user.id)
        : QuotaService.refundVideoQuota(authReq.user.id);
      
      refundResult.then(result => {
        if (result.success) {
          console.log(`[Quota] Refunded ${isAudio ? 'audio' : 'video'} quota for failed processing of ${videoId}`);
        }
      });

      prisma.video.update({
        where: { id: videoId },
        data: {
          status: VideoStatus.FAILED,
          errorMessage: err instanceof Error ? err.message : 'Processing failed',
          currentStep: 'Processing failed',
          updatedAt: new Date()
        }
      }).catch(updateErr => {
        console.error('Failed to update video status after processing error:', updateErr);
      });
    });

    const videoResponse: VideoResponse = {
      id: video.id,
      title: video.title,
      description: video.description || "",
      fileName: video.fileName,
      fileSize: video.fileSize,
      mimeType: video.mimeType,
      duration: video.duration,
      status: VideoStatus.UPLOADED,
      progress: video.progress,
      currentStep: 'Upload completed',
      createdAt: video.createdAt,
      user: (video as any).user,
    };

    const response: CompleteChunkedUploadResponse = {
      success: true,
      videoId,
      video: videoResponse,
    };

    res.json(response);
  } catch (error) {
    // On error, try to abort the upload
    try {
      await chunkUploadService.abortUpload(uploadId);
    } catch (abortError) {
      console.error(`Failed to abort upload ${uploadId} after error:`, abortError);
    }
    next(error);
  }
});

// Abort chunked upload (cleanup)
router.post("/upload/chunked/:uploadId/abort", authMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  const authReq = req as AuthRequest;
  try {
    const { uploadId } = req.params;
    if (!uploadId) {
      return res.status(400).json({ error: 'Upload ID is required' });
    }

    // Get upload state to verify ownership
    const state = await chunkUploadService.getUploadState(uploadId);
    if (!state) {
      return res.status(404).json({ error: 'Upload session not found' });
    }

    // Verify ownership
    if (state.userId !== authReq.user.id) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    await chunkUploadService.abortUpload(uploadId);

    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

export default router;