import axios from 'axios';
import prisma from '../lib/prisma.js';
import { env } from '../config/env.js';
import { ProcessingConfigInternal } from '../types/video.js';
import { VideoStatus } from '@prisma/client';
import { StorageService } from './storage.js';
import { QuotaService } from './quotaService.js';

export class VideoProcessor {
  private storageService: StorageService;

  constructor() {
    this.storageService = new StorageService();
  }
  
  async startProcessing(videoId: string, config: ProcessingConfigInternal): Promise<void> {
    try {
      // Get video details
      const video = await prisma.video.findUnique({
        where: { id: videoId }
      });

      if (!video) {
        throw new Error('Video not found');
      }

      // Update status to processing
      await prisma.video.update({
        where: { id: videoId },
        data: {
          status: VideoStatus.PROCESSING,
          progress: 10,
          currentStep: 'Starting processing...',
          processingConfig: config as any
        }
      });

      console.log(`Starting processing for video: ${videoId}`);
      console.log(`Config: ${JSON.stringify(config)}`);

      // Generate signed URL for Python API access
      const signedUrl = await this.storageService.getSignedUrl(video.s3Key);

      // Call Python API to start processing
      const response = await axios.post(
        `${env.PYTHON_API_URL}/process/video`,
        {
          video_id: videoId,
          video_url: signedUrl,
          config: config,
        },
        {
          timeout: 60000 // 60s timeout for the initial call
        }
      );

      console.log(`Processing initiated for video: ${videoId}`);

    } catch (error) {
      console.error(`Failed to start processing for video ${videoId}:`, error);
      
      // Update video with error
      await this.updateError(videoId, error instanceof Error ? error.message : 'Unknown error');
      
      throw error;
    }
  }

  async updateProgress(
    videoId: string, 
    step: string, 
    progress: number
  ): Promise<void> {
    try {
      await prisma.video.update({
        where: { id: videoId },
        data: {
          progress,
          currentStep: step,
          updatedAt: new Date()
        }
      });

      console.log(`Updated progress for video ${videoId}: ${progress}% - ${step}`);

    } catch (error) {
      console.error(`Failed to update progress for video ${videoId}:`, error);
      throw error;
    }
  }

  async markCompleted(videoId: string): Promise<void> {
    try {
      // Fetch video to get userId for quota update
      const video = await prisma.video.findUnique({
        where: { id: videoId },
        select: { userId: true }
      });

      if (!video) {
        throw new Error('Video not found');
      }

      await prisma.video.update({
        where: { id: videoId },
        data: {
          status: VideoStatus.COMPLETED,
          progress: 100,
          currentStep: 'Processing completed successfully'
        }
      });

      // Increment quota only on successful completion
      await QuotaService.incrementMonthlyVideos(video.userId);

      console.log(`Marked video ${videoId} as completed and quota incremented for user ${video.userId}`);

    } catch (error) {
      console.error(`Failed to mark video ${videoId} as completed:`, error);
      throw error;
    }
  }

  async updateError(videoId: string, errorMessage: string): Promise<void> {
    try {
      await prisma.video.update({
        where: { id: videoId },
        data: {
          status: VideoStatus.FAILED,
          errorMessage,
          currentStep: 'Processing failed',
          updatedAt: new Date()
        }
      });

      console.log(`Marked video ${videoId} as failed: ${errorMessage}`);

    } catch (error) {
      console.error(`Failed to update error for video ${videoId}:`, error);
    }
  }
}

export const videoProcessor = new VideoProcessor();