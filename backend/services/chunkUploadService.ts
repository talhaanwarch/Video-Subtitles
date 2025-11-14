import { randomUUID } from 'crypto';
import redisClient from '../lib/redis.js';
import { S3Service } from './s3Service.js';
import { StorageService } from './storage.js';
import { ArtifactType } from '../types/prisma.js';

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
  // For artifact uploads
  artifactType?: ArtifactType;
  executionTimeMinutes?: number | null;
  fileSize?: number;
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
    const key = `${REDIS_KEY_PREFIX}${uploadId}`;
    const MAX_RETRIES = 10;
    let retries = 0;
    let etag: string | null = null;
    const partNumber = chunkIndex + 1; // S3 part numbers start at 1

    // Lua script to atomically add a part to the state
    // Returns JSON string with result
    const addPartScript = `
      local key = KEYS[1]
      local ttl = tonumber(ARGV[1])
      local partNumber = tonumber(ARGV[2])
      local etag = ARGV[3]
      
      local stateData = redis.call('GET', key)
      if not stateData then
        return '{"err":"Upload session not found"}'
      end
      
      local state = cjson.decode(stateData)
      
      -- Check if part already exists
      for i, part in ipairs(state.parts) do
        if part.PartNumber == partNumber then
          return cjson.encode({uploadedChunks = #state.parts, totalChunks = state.totalChunks})
        end
      end
      
      -- Add the new part
      table.insert(state.parts, {PartNumber = partNumber, ETag = etag})
      state.uploadedChunks = #state.parts
      
      -- Save updated state
      redis.call('SETEX', key, ttl, cjson.encode(state))
      return cjson.encode({uploadedChunks = state.uploadedChunks, totalChunks = state.totalChunks})
    `;

    while (retries < MAX_RETRIES) {
      try {
        // Get current state to validate and get S3 info
        const stateData = await redisClient.get(key);
        if (!stateData) {
          throw new Error('Upload session not found');
        }
        
        const state = JSON.parse(stateData) as ChunkUploadState;

        // Validate chunk index
        if (chunkIndex < 0 || chunkIndex >= state.totalChunks) {
          throw new Error(`Invalid chunk index: ${chunkIndex}. Expected 0-${state.totalChunks - 1}`);
        }

        // Check if chunk already uploaded (optimistic check before S3 upload)
        const existingPart = state.parts.find(p => p.PartNumber === partNumber);
        if (existingPart) {
          // Chunk already uploaded, return current state
          return {
            success: true,
            uploadedChunks: state.parts.length,
            totalChunks: state.totalChunks,
          };
        }

        // Upload chunk to S3 (only if we don't have an etag from previous attempt)
        if (!etag) {
          try {
            etag = await this.s3Service.uploadPart(
              state.s3Key,
              state.s3UploadId,
              partNumber,
              chunkData
            );
          } catch (s3Error) {
            throw new Error(`S3 upload failed for chunk ${chunkIndex}: ${s3Error instanceof Error ? s3Error.message : String(s3Error)}`);
          }
        }

        // Use Lua script to atomically add the part
        try {
          // Redis v4+ eval syntax: eval(script, options)
          const result = await redisClient.eval(addPartScript, {
            keys: [key],
            arguments: [STATE_TTL.toString(), partNumber.toString(), etag],
          });

          // Parse the result (Lua script returns JSON string)
          let resultStr: string;
          if (typeof result === 'string') {
            resultStr = result;
          } else if (Array.isArray(result) && result.length > 0) {
            resultStr = String(result[0]);
          } else {
            throw new Error(`Lua script returned unexpected format: ${JSON.stringify(result)}`);
          }

          const parsed = JSON.parse(resultStr) as { err?: string; uploadedChunks?: number; totalChunks?: number };
          
          if (parsed.err) {
            throw new Error(parsed.err);
          }

          if (parsed.uploadedChunks !== undefined && parsed.totalChunks !== undefined) {
            console.log(`[ChunkUpload] Successfully uploaded chunk ${chunkIndex} (part ${partNumber}), total uploaded: ${parsed.uploadedChunks}/${parsed.totalChunks}`);
            
            // Success - clear etag so we don't reuse it
            etag = null;
            return {
              success: true,
              uploadedChunks: parsed.uploadedChunks,
              totalChunks: parsed.totalChunks,
            };
          }

          throw new Error(`Unexpected result from Lua script: ${resultStr}`);
        } catch (luaError: any) {
          // If the part was already added by another process, that's okay
          if (luaError.message && luaError.message.includes('already exists')) {
            // Re-read state to get current count
            const currentStateData = await redisClient.get(key);
            if (currentStateData) {
              const currentState = JSON.parse(currentStateData) as ChunkUploadState;
              return {
                success: true,
                uploadedChunks: currentState.parts.length,
                totalChunks: currentState.totalChunks,
              };
            }
          }
          
          // If it's a retryable error, continue to retry loop
          retries++;
          if (retries >= MAX_RETRIES) {
            throw new Error(`Failed to update upload state after ${MAX_RETRIES} retries: ${luaError.message || String(luaError)}`);
          }
          
          // Wait before retrying (exponential backoff)
          await new Promise(resolve => setTimeout(resolve, 50 * retries));
          continue;
        }
      } catch (error) {
        // If it's a non-retryable error, throw immediately
        if (error instanceof Error) {
          // Don't retry on validation errors or S3 errors
          if (error.message.includes('Invalid chunk index') || 
              error.message.includes('Upload session not found') ||
              error.message.includes('S3 upload failed')) {
            throw error;
          }
        }
        
        retries++;
        if (retries >= MAX_RETRIES) {
          throw error;
        }
        
        // Wait before retrying (exponential backoff)
        await new Promise(resolve => setTimeout(resolve, 50 * retries));
      }
    }

    throw new Error(`Failed to upload chunk ${chunkIndex} after ${MAX_RETRIES} retries`);
  }

  /**
   * Complete the chunked upload
   */
  async completeUpload(uploadId: string): Promise<{ s3Key: string; videoId: string }> {
    const state = await this.getState(uploadId);
    if (!state) {
      throw new Error('Upload session not found');
    }

    // Recalculate uploadedChunks from parts array to handle race conditions
    const actualUploadedChunks = state.parts.length;
    
    console.log(`[ChunkUpload] Completing upload ${uploadId}: ${actualUploadedChunks}/${state.totalChunks} chunks uploaded`);
    console.log(`[ChunkUpload] Uploaded parts: ${state.parts.map(p => p.PartNumber).sort((a, b) => a - b).join(', ')}`);
    
    // Verify all chunks are uploaded
    if (actualUploadedChunks !== state.totalChunks) {
      throw new Error(
        `Not all chunks uploaded. Expected ${state.totalChunks}, got ${actualUploadedChunks} (parts: ${state.parts.map(p => p.PartNumber).sort((a, b) => a - b).join(', ')})`
      );
    }
    
    // Verify all expected parts are present
    const expectedPartNumbers = Array.from({ length: state.totalChunks }, (_, i) => i + 1);
    const uploadedPartNumbers = state.parts.map(p => p.PartNumber).sort((a, b) => a - b);
    const missingParts = expectedPartNumbers.filter(p => !uploadedPartNumbers.includes(p));
    
    if (missingParts.length > 0) {
      throw new Error(
        `Missing chunks: ${missingParts.join(', ')}. Expected ${state.totalChunks} chunks, got ${actualUploadedChunks}`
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

  /**
   * Initialize a chunked artifact upload
   */
  async initiateArtifactUpload(
    userId: string,
    videoId: string,
    artifactType: ArtifactType,
    fileSize: number,
    mimeType: string,
    executionTimeMinutes?: number | null
  ): Promise<{ uploadId: string; chunkSize: number; totalChunks: number; s3UploadId: string }> {
    const uploadId = randomUUID();
    const { chunkSize, totalChunks } = this.calculateChunks(fileSize);

    // Build artifact path
    const s3Key = this.storageService.buildArtifactPath(userId, videoId, artifactType);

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
      artifactType,
      executionTimeMinutes: executionTimeMinutes ?? null,
      fileSize,
    };

    await this.saveState(uploadId, state);

    return { uploadId, chunkSize, totalChunks, s3UploadId };
  }
}

