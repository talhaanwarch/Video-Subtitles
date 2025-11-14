import api from './api';

export interface ChunkUploadOptions {
  file: File;
  fileName: string;
  fileSize: number;
  mimeType: string;
  title: string;
  description?: string;
  config: any;
  onProgress?: (progress: number) => void;
  onChunkProgress?: (chunkIndex: number, totalChunks: number) => void;
}

export interface ChunkUploadResult {
  success: boolean;
  videoId: string;
  video?: any;
  error?: string;
}

const MAX_RETRIES = 3;
const RETRY_DELAY = 1000; // 1 second

/**
 * Sleep utility for retry delays
 */
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Slice file into chunks
 */
export function sliceFile(file: File, chunkSize: number): Blob[] {
  const chunks: Blob[] = [];
  let start = 0;
  
  while (start < file.size) {
    const end = Math.min(start + chunkSize, file.size);
    chunks.push(file.slice(start, end));
    start = end;
  }
  
  return chunks;
}

/**
 * Upload a single chunk with retry logic
 */
async function uploadChunkWithRetry(
  uploadId: string,
  chunkIndex: number,
  chunk: Blob,
  retries = MAX_RETRIES
): Promise<void> {
  let lastError: Error | null = null;
  
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const formData = new FormData();
      formData.append('chunk', chunk);
      formData.append('chunkIndex', chunkIndex.toString());
      
      await api.post(`/api/video/upload/chunked/${uploadId}/chunk`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      
      return; // Success
    } catch (error: any) {
      lastError = error instanceof Error ? error : new Error(String(error));
      
      // Don't retry on 4xx errors (client errors)
      if (error.response?.status >= 400 && error.response?.status < 500) {
        throw lastError;
      }
      
      // Wait before retrying (exponential backoff)
      if (attempt < retries - 1) {
        await sleep(RETRY_DELAY * Math.pow(2, attempt));
      }
    }
  }
  
  throw lastError || new Error('Failed to upload chunk after retries');
}

/**
 * Abort a chunked upload
 */
async function abortUpload(uploadId: string): Promise<void> {
  try {
    await api.post(`/api/video/upload/chunked/${uploadId}/abort`);
  } catch (error) {
    console.error(`Failed to abort upload ${uploadId}:`, error);
    // Don't throw - abort is best effort
  }
}

/**
 * Upload file using chunked upload
 */
export async function uploadFileInChunks(options: ChunkUploadOptions): Promise<ChunkUploadResult> {
  const {
    file,
    fileName,
    fileSize,
    mimeType,
    title,
    description,
    config,
    onProgress,
    onChunkProgress,
  } = options;

  let uploadId: string | null = null;

  try {
    // Step 1: Initialize chunked upload
    const initResponse = await api.post('/api/video/upload/chunked/init', {
      fileName,
      fileSize,
      mimeType,
      title,
      description,
      config,
    });

    uploadId = initResponse.data.uploadId;
    const { chunkSize, totalChunks } = initResponse.data;

    if (!uploadId) {
      throw new Error('Failed to initialize upload: uploadId is missing');
    }

    // Step 2: Slice file into chunks
    const chunks = sliceFile(file, chunkSize);
    
    if (chunks.length !== totalChunks) {
      throw new Error(`Chunk count mismatch: expected ${totalChunks}, got ${chunks.length}`);
    }

    // Step 3: Upload chunks sequentially (or in parallel with concurrency limit)
    const CONCURRENT_CHUNKS = 3; // Upload 3 chunks at a time
    let uploadedChunks = 0;
    const uploadResults: Array<{ chunkIndex: number; success: boolean; error?: string }> = [];

    for (let i = 0; i < chunks.length; i += CONCURRENT_CHUNKS) {
      const batch = chunks.slice(i, i + CONCURRENT_CHUNKS);
      const batchIndices = Array.from({ length: batch.length }, (_, j) => i + j);

      // Upload batch in parallel
      const batchResults = await Promise.allSettled(
        batch.map(async (chunk, batchIndex) => {
          const chunkIndex = batchIndices[batchIndex];
          try {
            await uploadChunkWithRetry(uploadId!, chunkIndex, chunk);
            uploadedChunks++;
            uploadResults.push({ chunkIndex, success: true });
            
            // Update progress
            if (onChunkProgress) {
              onChunkProgress(uploadedChunks, totalChunks);
            }
            
            if (onProgress) {
              const progress = Math.round((uploadedChunks / totalChunks) * 90); // 90% for chunks, 10% for finalization
              onProgress(progress);
            }
          } catch (error: any) {
            const errorMsg = error.response?.data?.error || error.message || 'Unknown error';
            console.error(`Failed to upload chunk ${chunkIndex}:`, errorMsg);
            uploadResults.push({ chunkIndex, success: false, error: errorMsg });
            throw error; // Re-throw to be caught by Promise.allSettled
          }
        })
      );

      // Check if any chunks in this batch failed
      const failedChunks = batchResults
        .map((result, idx) => ({ result, chunkIndex: batchIndices[idx] }))
        .filter(({ result }) => result.status === 'rejected');
      
      if (failedChunks.length > 0) {
        const failedIndices = failedChunks.map(({ chunkIndex }) => chunkIndex).join(', ');
        throw new Error(`Failed to upload chunks: ${failedIndices}. Please try again.`);
      }
    }

    // Step 4: Finalize upload
    const finalizeResponse = await api.post(`/api/video/upload/chunked/${uploadId}/finalize`);
    
    if (onProgress) {
      onProgress(100);
    }

    return {
      success: true,
      videoId: finalizeResponse.data.videoId,
      video: finalizeResponse.data.video,
    };
  } catch (error: any) {
    console.error('Chunked upload error:', error);
    
    // Try to abort the upload on error
    if (uploadId) {
      await abortUpload(uploadId);
    }
    
    return {
      success: false,
      videoId: '',
      error: error.response?.data?.error || error.message || 'Upload failed',
    };
  }
}

/**
 * Check if file requires chunked upload (>= 100MB)
 */
export function requiresChunkedUpload(fileSize: number): boolean {
  const CHUNKED_UPLOAD_THRESHOLD = 100 * 1024 * 1024; // 100MB
  return fileSize >= CHUNKED_UPLOAD_THRESHOLD;
}

