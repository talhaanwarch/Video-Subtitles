import { Job } from 'bull';
import { readFileSync, unlinkSync } from 'fs';
import { uploadQueue } from '../lib/queue.js';
import { StorageService } from '../services/storage.js';
import { videoProcessor } from '../services/videoProcessor.js';
import prisma from '../lib/prisma.js';
import { ProcessingConfig } from '../types/video.js';

interface UploadJobData {
  videoId: string;
  userId: string;
  tempFilePath: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
  config: ProcessingConfig;
}

const storageService = new StorageService();

uploadQueue.process('upload', async (job: Job<UploadJobData>) => {
  const { videoId, userId, tempFilePath, originalName, mimeType, fileSize, config } = job.data;
  
  try {
    // Update status to uploading
    await prisma.video.update({
      where: { id: videoId },
      data: { 
        status: 'UPLOADING',
        progress: 0,
        currentStep: 'Uploading to storage'
      }
    });

    // Read file from disk and upload to S3
    const fileBuffer = readFileSync(tempFilePath);
    const filePath = storageService.buildVideoPath(userId, videoId, originalName);
    const { path } = await storageService.uploadBuffer(fileBuffer, filePath, mimeType);

    // Clean up temp file
    try {
      unlinkSync(tempFilePath);
    } catch (cleanupError) {
      console.warn('Failed to clean up temp file:', cleanupError);
    }

    // Update video with S3 key and change status to processing
    await prisma.video.update({
      where: { id: videoId },
      data: { 
        s3Key: path,
        status: 'PROCESSING',
        progress: 10,
        currentStep: 'Processing video'
      }
    });

    // Start video processing
    await videoProcessor.startProcessing(videoId, config);

  } catch (error) {
    console.error('Upload job failed:', error);
    
    // Update video status to failed
    await prisma.video.update({
      where: { id: videoId },
      data: { 
        status: 'FAILED',
        errorMessage: error instanceof Error ? error.message : 'Upload failed'
      }
    });
    
    throw error;
  }
});

// Handle job completion
uploadQueue.on('completed', (job: Job, result: any) => {
  console.log(`Upload job ${job.id} completed successfully`);
});

// Handle job failure
uploadQueue.on('failed', (job: Job, err: Error) => {
  console.error(`Upload job ${job.id} failed:`, err.message);
});

export { uploadQueue };