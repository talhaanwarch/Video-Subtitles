import { Router, Request, Response } from 'express';
import { videoProcessor } from '../services/videoProcessor.js';
import prisma from '../lib/prisma.js';
import { invalidateVideoStatus, invalidateVideoList, invalidateAnalytics } from '../services/cacheInvalidation.js';
import { artifactService } from '../services/artifactService.js';
import { artifactUpload, getMaxBytesForArtifactType } from '../middleware/upload.js';
import { internalAuthMiddleware } from '../middleware/internalAuth.js';
import { ArtifactType } from '../types/prisma.js';
import { chunkUpload, validateChunkRequest } from '../middleware/chunkValidation.js';
import { ChunkUploadService } from '../services/chunkUploadService.js';

const router = Router();
const chunkUploadService = new ChunkUploadService();

// Progress update callback
router.post('/progress', internalAuthMiddleware, async (req: Request, res: Response) => {
    try {
        const { video_id, step, progress, error_message } = req.body;

        if (!video_id) {
            return res.status(400).json({ error: 'video_id is required' });
        }

        if (error_message) {
            // Handle error
            await videoProcessor.updateError(video_id, error_message);
        } else {
            // Update progress
            await videoProcessor.updateProgress(video_id, step, progress);

            // Mark as completed if progress is 100
            if (progress >= 100) {
                await videoProcessor.markCompleted(video_id);
            }
        }

        res.json({ message: 'Progress updated successfully' });

        // Invalidate caches immediately after mutations to ensure frontend polls (status/list/analytics) get fresh data; TTL provides fallback but isn't instant for real-time UX
        await invalidateVideoStatus(video_id);

        if (error_message) {
          // For error, only invalidate status
        } else if (progress >= 100) {
          // For completion, invalidate status, list, and analytics
          const video = await prisma.video.findUnique({
            where: { id: video_id },
            select: { userId: true }
          });
          if (video && video.userId) {
            await Promise.all([
              invalidateVideoList(video.userId),
              invalidateAnalytics(video.userId)
            ]);
          }
        } else {
          // For progress update, only invalidate status
        }

    } catch (error) {
        console.error('Callback progress error:', error);
        res.status(500).json({ error: 'Failed to update progress' });
    }
});

// Chunked artifact upload routes (must come before /upload-artifact to ensure proper route matching)
// Initialize chunked artifact upload
router.post('/upload-artifact/chunked/init', internalAuthMiddleware, async (req: Request, res: Response) => {
    try {
        const { video_id, artifact_type, file_size, mime_type, execution_time_minutes } = req.body;

        // Validate required fields
        if (!video_id || !artifact_type || !file_size || !mime_type) {
            return res.status(400).json({ 
                error: 'Missing required fields: video_id, artifact_type, file_size, mime_type' 
            });
        }

        // Validate artifact type
        const validTypes = ['AUDIO', 'VOCALS', 'SUBTITLES_SRT', 'SUBTITLES_JSON','SUBTITLES_SRT_ENHANCED', 'SUBTITLES_JSON_ENHANCED', 'SUBTITLES_SRT_TRANSLATED', 'SUBTITLES_JSON_TRANSLATED', 'FINAL_VIDEO', 'SUBTITLES_SUMMARY'];
        if (!validTypes.includes(artifact_type)) {
            return res.status(400).json({ error: 'Invalid artifact type' });
        }

        const artifactTypeEnum = artifact_type as ArtifactType;

        // Get video to get user ID (needed for tier-specific limits)
        const video = await prisma.video.findUnique({
            where: { id: video_id },
            select: { userId: true }
        });

        if (!video) {
            return res.status(404).json({ error: 'Video not found' });
        }

        // Validate file size using user's tier-specific limits
        const maxBytes = await getMaxBytesForArtifactType(artifact_type, mime_type, video.userId);
        if (file_size > maxBytes) {
            return res.status(400).json({ 
                error: `Artifact too large for type. Max ${Math.floor(maxBytes / (1024*1024))}MB` 
            });
        }

        // Parse execution time (optional)
        const executionTime = execution_time_minutes ? parseFloat(execution_time_minutes) : null;

        // Initialize chunked upload
        const { uploadId, chunkSize, totalChunks } = await chunkUploadService.initiateArtifactUpload(
            video.userId,
            video_id,
            artifactTypeEnum,
            file_size,
            mime_type,
            executionTime
        );

        res.status(201).json({
            upload_id: uploadId,
            video_id,
            chunk_size: chunkSize,
            total_chunks: totalChunks
        });
    } catch (error) {
        console.error('Chunked artifact upload init error:', error);
        res.status(500).json({ 
            error: 'Failed to initialize chunked upload',
            details: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});

// Upload a chunk for artifact
router.post('/upload-artifact/chunked/:uploadId/chunk', internalAuthMiddleware, chunkUpload.single('chunk'), validateChunkRequest, async (req: Request, res: Response) => {
    try {
        const { uploadId } = req.params;
        if (!uploadId) {
            return res.status(400).json({ error: 'uploadId is required' });
        }
        const chunkIndex = parseInt(req.body.chunkIndex, 10);
        const chunkData = req.file!.buffer;

        // Upload chunk
        const result = await chunkUploadService.uploadChunk(uploadId, chunkIndex, chunkData);

        res.json({
            success: result.success,
            chunk_index: chunkIndex,
            uploaded_chunks: result.uploadedChunks,
            total_chunks: result.totalChunks
        });
    } catch (error) {
        console.error('Chunked artifact upload chunk error:', error);
        res.status(500).json({ 
            error: 'Failed to upload chunk',
            details: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});

// Complete chunked artifact upload
router.post('/upload-artifact/chunked/:uploadId/finalize', internalAuthMiddleware, async (req: Request, res: Response) => {
    try {
        const { uploadId } = req.params;
        if (!uploadId) {
            return res.status(400).json({ error: 'uploadId is required' });
        }
        // Get upload state BEFORE completing (completeUpload deletes the state)
        const state = await chunkUploadService.getUploadState(uploadId);
        if (!state || !state.artifactType) {
            return res.status(404).json({ error: 'Upload session not found or invalid' });
        }

        // Complete the upload (this will delete the Redis state)
        const { s3Key, videoId } = await chunkUploadService.completeUpload(uploadId);

        // Get video to verify it exists
        const video = await prisma.video.findUnique({
            where: { id: videoId }
        });

        if (!video) {
            return res.status(404).json({ error: 'Video not found' });
        }

        // Create artifact record directly (file already uploaded to S3)
        const artifact = await prisma.artifact.create({
            data: {
                videoId,
                type: state.artifactType,
                s3Key: s3Key,
                fileSize: state.fileSize || 0,
                executionTimeMinutes: state.executionTimeMinutes ?? null
            }
        });

        res.json({
            success: true,
            artifact_id: artifact.id,
            s3_key: s3Key,
            video_id: videoId
        });
    } catch (error) {
        console.error('Chunked artifact upload finalize error:', error);
        // Try to abort on error
        try {
            const uploadId = req.params.uploadId;
            if (uploadId) {
                await chunkUploadService.abortUpload(uploadId);
            }
        } catch (abortError) {
            const uploadId = req.params.uploadId;
            console.error(`Failed to abort upload ${uploadId || 'unknown'}:`, abortError);
        }
        res.status(500).json({ 
            error: 'Failed to finalize chunked upload',
            details: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});

// Abort chunked artifact upload
router.post('/upload-artifact/chunked/:uploadId/abort', internalAuthMiddleware, async (req: Request, res: Response) => {
    try {
        const { uploadId } = req.params;
        if (!uploadId) {
            return res.status(400).json({ error: 'uploadId is required' });
        }
        await chunkUploadService.abortUpload(uploadId);
        res.json({ success: true });
    } catch (error) {
        console.error('Chunked artifact upload abort error:', error);
        res.status(500).json({ 
            error: 'Failed to abort upload',
            details: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});

// Artifact upload callback (regular upload - must come after chunked routes)
router.post('/upload-artifact', internalAuthMiddleware, artifactUpload.single('file'), async (req: Request, res: Response) => {
    try {
        const { video_id, artifact_type, execution_time_minutes } = req.body;
        const file = req.file;

        if (!file || !video_id || !artifact_type) {
            return res.status(400).json({ 
                error: 'Missing required fields: file, video_id, artifact_type' 
            });
        }

        // Validate and convert artifact type
        const validTypes = ['AUDIO', 'VOCALS', 'SUBTITLES_SRT', 'SUBTITLES_JSON','SUBTITLES_SRT_ENHANCED', 'SUBTITLES_JSON_ENHANCED', 'SUBTITLES_SRT_TRANSLATED', 'SUBTITLES_JSON_TRANSLATED', 'FINAL_VIDEO', 'SUBTITLES_SUMMARY'];
        if (!validTypes.includes(artifact_type)) {
            return res.status(400).json({ error: 'Invalid artifact type' });
        }

        // Convert string to ArtifactType enum
        const artifactTypeEnum = artifact_type as ArtifactType;

        // Get video to get user ID (needed for tier-specific limits)
        const video = await prisma.video.findUnique({
            where: { id: video_id },
            select: { userId: true }
        });

        if (!video) {
            return res.status(404).json({ error: 'Video not found' });
        }

        // Parse execution time (optional)
        const executionTime = execution_time_minutes ? parseFloat(execution_time_minutes) : null;

        // Enforce centralized per-artifact size limits using user's tier-specific limits
        const maxBytes = await getMaxBytesForArtifactType(artifact_type, file.mimetype, video.userId);
        if (file.size > maxBytes) {
            return res.status(400).json({ 
                error: `Artifact too large for type. Max ${Math.floor(maxBytes / (1024*1024))}MB` 
            });
        }

        // Upload artifact
        const artifact = await artifactService.uploadArtifact(
            file,
            video_id,
            artifactTypeEnum,
            executionTime
        );

        res.json({
            success: true,
            artifact_id: artifact.id,
            s3_key: artifact.s3Key,
            file_size: artifact.fileSize
        });

    } catch (error) {
        console.error('Artifact upload callback error:', error);
        res.status(500).json({ 
            error: 'Failed to upload artifact',
            details: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});

export default router;