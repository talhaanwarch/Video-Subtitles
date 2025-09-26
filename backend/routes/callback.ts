import { Router, Request, Response } from 'express';
import { videoProcessor } from '../services/videoProcessor.js';
import prisma from '../lib/prisma.js';
import { invalidateVideoStatus, invalidateVideoList, invalidateAnalytics } from '../services/cacheInvalidation.js';
import { artifactService } from '../services/artifactService.js';
import { artifactUpload, getMaxBytesForArtifactType } from '../middleware/upload.js';
import { internalAuthMiddleware } from '../middleware/internalAuth.js';
import { ArtifactType } from '../types/prisma.js';

const router = Router();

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

// Artifact upload callback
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

        // Parse execution time (optional)
        const executionTime = execution_time_minutes ? parseFloat(execution_time_minutes) : null;

        // Enforce centralized per-artifact size limits
        const maxBytes = getMaxBytesForArtifactType(artifact_type, file.mimetype);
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