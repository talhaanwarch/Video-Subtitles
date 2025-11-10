import { randomUUID } from 'crypto';
import redisClient from '../lib/redis.js';
import { S3Service } from './s3Service.js';
import { StorageService } from './storage.js';

export interface ChunkUploadState {
  uploadId: string;
  videoId: string;
  userId: string;
  s3Key: string;
  s3UploadId: string;
  mimeType: string;
  totalChunks: number;
  chunkSize: number;
  parts: Array<{ PartNumber: number; ETag: string }>;
  uploadedChunks: number;
  createdAt: number;
}

const CHUNK_SIZE = 10 * 1024 * 1024; // 10MB per chunk
const REDIS_KEY_PREFIX = 'chunk_upload:';
const STATE_TTL = 24 * 60 * 60; // 24 hours

export class ChunkUploadService {
  private s3Service: S3Service;
  private storageService: StorageService;

  constructor() {
    this.s3Service = new S3Service();
    this.storageService = new StorageService();
  }

  /**
   * Calculate chunk size and total chunks for a file
   */
  calculateChunks(fileSize: number): { chunkSize: number; totalChunks: number } {
    const totalChunks = Math.ceil(fileSize / CHUNK_SIZE);
    return { chunkSize: CHUNK_SIZE, totalChunks };
  }

  /**
   * Initialize a chunked upload
   */
  async initiateUpload(
    userId: string,
    videoId: string,
    fileName: string,
    fileSize: number,
    mimeType: string
  ): Promise<{ uploadId: string; chunkSize: number; totalChunks: number; s3UploadId: string }> {
    const uploadId = randomUUID();
    const { chunkSize, totalChunks } = this.calculateChunks(fileSize);

    // Determine S3 key based on MIME type
    const isAudio = mimeType.startsWith('audio/');
    const s3Key = isAudio
      ? this.storageService.buildAudioPath(userId, videoId, fileName)
      : this.storageService.buildVideoPath(userId, videoId, fileName);

    // Initialize S3 multipart upload
    const s3UploadId = await this.s3Service.createMultipartUpload(s3Key, mimeType);

    // Store upload state in Redis
    const state: ChunkUploadState = {
      uploadId,
      videoId,
      userId,
      s3Key,
      s3UploadId,
      mimeType,
      totalChunks,
      chunkSize,
      parts: [],
      uploadedChunks: 0,
      createdAt: Date.now(),
    };

    await this.saveState(uploadId, state);

    return { uploadId, chunkSize, totalChunks, s3UploadId };
  }

  /**
   * Upload a chunk
   */
  async uploadChunk(
    uploadId: string,
    chunkIndex: number,
    chunkData: Buffer
  ): Promise<{ success: boolean; uploadedChunks: number; totalChunks: number }> {
    const state = await this.getState(uploadId);
    if (!state) {
      throw new Error('Upload session not found');
    }

    // Validate chunk index
    if (chunkIndex < 0 || chunkIndex >= state.totalChunks) {
      throw new Error(`Invalid chunk index: ${chunkIndex}. Expected 0-${state.totalChunks - 1}`);
    }

    // Check if chunk already uploaded
    const existingPart = state.parts.find(p => p.PartNumber === chunkIndex + 1);
    if (existingPart) {
      // Chunk already uploaded, return current state
      return {
        success: true,
        uploadedChunks: state.uploadedChunks,
        totalChunks: state.totalChunks,
      };
    }

    // Upload chunk to S3
    const partNumber = chunkIndex + 1; // S3 part numbers start at 1
    const etag = await this.s3Service.uploadPart(
      state.s3Key,
      state.s3UploadId,
      partNumber,
      chunkData
    );

    // Update state
    state.parts.push({ PartNumber: partNumber, ETag: etag });
    state.uploadedChunks = state.parts.length;

    await this.saveState(uploadId, state);

    return {
      success: true,
      uploadedChunks: state.uploadedChunks,
      totalChunks: state.totalChunks,
    };
  }

  /**
   * Complete the chunked upload
   */
  async completeUpload(uploadId: string): Promise<{ s3Key: string; videoId: string }> {
    const state = await this.getState(uploadId);
    if (!state) {
      throw new Error('Upload session not found');
    }

    // Verify all chunks are uploaded
    if (state.uploadedChunks !== state.totalChunks) {
      throw new Error(
        `Not all chunks uploaded. Expected ${state.totalChunks}, got ${state.uploadedChunks}`
      );
    }

    // Complete S3 multipart upload
    await this.s3Service.completeMultipartUpload(state.s3Key, state.s3UploadId, state.parts);

    // Clean up Redis state
    await this.deleteState(uploadId);

    return { s3Key: state.s3Key, videoId: state.videoId };
  }

  /**
   * Abort the chunked upload (cleanup)
   */
  async abortUpload(uploadId: string): Promise<void> {
    const state = await this.getState(uploadId);
    if (!state) {
      return; // Already cleaned up or doesn't exist
    }

    try {
      // Abort S3 multipart upload
      await this.s3Service.abortMultipartUpload(state.s3Key, state.s3UploadId);
    } catch (error) {
      console.error(`Failed to abort S3 multipart upload ${state.s3UploadId}:`, error);
      // Continue with cleanup even if S3 abort fails
    }

    // Clean up Redis state
    await this.deleteState(uploadId);
  }

  /**
   * Get upload state from Redis
   */
  private async getState(uploadId: string): Promise<ChunkUploadState | null> {
    try {
      const key = `${REDIS_KEY_PREFIX}${uploadId}`;
      const data = await redisClient.get(key);
      if (!data) {
        return null;
      }
      return JSON.parse(data) as ChunkUploadState;
    } catch (error) {
      console.error(`Failed to get upload state for ${uploadId}:`, error);
      return null;
    }
  }

  /**
   * Save upload state to Redis
   */
  private async saveState(uploadId: string, state: ChunkUploadState): Promise<void> {
    try {
      const key = `${REDIS_KEY_PREFIX}${uploadId}`;
      await redisClient.setEx(key, STATE_TTL, JSON.stringify(state));
    } catch (error) {
      console.error(`Failed to save upload state for ${uploadId}:`, error);
      throw error;
    }
  }

  /**
   * Delete upload state from Redis
   */
  private async deleteState(uploadId: string): Promise<void> {
    try {
      const key = `${REDIS_KEY_PREFIX}${uploadId}`;
      await redisClient.del(key);
    } catch (error) {
      console.error(`Failed to delete upload state for ${uploadId}:`, error);
    }
  }

  /**
   * Get upload progress
   */
  async getUploadProgress(uploadId: string): Promise<{ uploadedChunks: number; totalChunks: number } | null> {
    const state = await this.getState(uploadId);
    if (!state) {
      return null;
    }
    return {
      uploadedChunks: state.uploadedChunks,
      totalChunks: state.totalChunks,
    };
  }

  /**
   * Get upload state (for ownership verification)
   */
  async getUploadState(uploadId: string): Promise<ChunkUploadState | null> {
    return this.getState(uploadId);
  }
}

