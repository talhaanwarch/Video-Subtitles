import axios from 'axios';
import prisma from '../lib/prisma.js';
import { env } from '../config/env.js';
import { ProcessingConfigInternal } from '../types/video.js';
import { VideoStatus } from '@prisma/client';
import { StorageService } from './storage.js';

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

      // Generate signed URL for processing service access
      const signedUrl = await this.storageService.getSignedUrl(video.s3Key);

      // Try to use the preferred external URL, fallback to env.PYTHON_API_URL if not accessible
      const preferredUrl = 'https://5f5ced04cce04d12-autovidify.runsync.novita.dev';
      let processingApiUrl = env.PYTHON_API_URL;

      try {
        // Check if preferred URL is accessible (GET request, since HEAD is not allowed)
        console.log(`🔍 Checking preferred API accessibility: ${preferredUrl}/health`);
        await axios.get(`${preferredUrl}/health`, {
          timeout: 5000,
          validateStatus: function (status) {
            return status >= 200 && status < 300;
          }
        });
        processingApiUrl = preferredUrl;
        console.log(`✅ Using preferred processing API: ${processingApiUrl}`);
      } catch (checkErr) {
        console.warn(`⚠️ Preferred processing API not accessible, falling back to env.PYTHON_API_URL: ${env.PYTHON_API_URL}`);
        console.warn(`❌ Check error details:`, checkErr instanceof Error ? checkErr.message : String(checkErr));
        if (axios.isAxiosError(checkErr)) {
          console.warn(`❌ Error code: ${checkErr.code}, Status: ${checkErr.response?.status}`);
        }
      }

      try {
        const response = await axios.post(
          `${processingApiUrl}/process/video`,
          {
            video_id: videoId,
            video_url: signedUrl,
            config: config
          },
          {
            headers: {
              'Content-Type': 'application/json',
              'X-Internal-API-Key': env.INTERNAL_API_KEY
            },
            timeout: 30000
          }
        );

        console.log(`Processing initiated for video: ${videoId} via ${processingApiUrl}`);
        console.log(`Response: ${response.data}`);
      } catch (error) {
        console.error(`Processing API error for video ${videoId}:`, error);
        if (axios.isAxiosError(error)) {
          throw new Error(`Processing API request failed: ${error.response?.data?.error || error.message}`);
        }
        throw new Error(`Processing service error: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }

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
      await prisma.video.update({
        where: { id: videoId },
        data: {
          status: VideoStatus.COMPLETED,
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