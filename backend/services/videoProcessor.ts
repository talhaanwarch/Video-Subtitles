import prisma from '../lib/prisma.js';
import { ProcessingConfig } from '../types/video.js';
import { StorageService } from './storage.js';
import { processingQueue } from '../lib/queue.js';

export class VideoProcessor {
  private storageService: StorageService;

  constructor() {
    this.storageService = new StorageService();
  }
  
  async startProcessing(videoId: string, config: ProcessingConfig): Promise<void> {
    try {
      // Get video details
      const video = await prisma.video.findUnique({
        where: { id: videoId }
      });

      if (!video) {
        throw new Error('Video not found');
      }

      console.log(`Queueing processing job for video: ${videoId}`);

      // Generate signed URL for Python worker access
      const signedUrl = await this.storageService.getSignedUrl(video.s3Key);

      // Add processing job to Redis queue instead of HTTP call
      await processingQueue.add('process', {
        video_id: videoId,
        video_url: signedUrl,
        config: config,
      }, {
        priority: 1,
        delay: 0
      });

      console.log(`Processing job queued for video: ${videoId}`);

    } catch (error) {
      console.error(`Failed to queue processing for video ${videoId}:`, error);
      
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
      await prisma.video.update({
        where: { id: videoId },
        data: {
          status: 'COMPLETED',
          progress: 100,
          currentStep: 'Processing completed successfully'
        }
      });

      console.log(`Marked video ${videoId} as completed`);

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
          status: 'FAILED',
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