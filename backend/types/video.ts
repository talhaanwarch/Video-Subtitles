import { VideoStatus } from "../types/prisma.js";


export interface ProcessingConfig {
  video?: {
    input_language?: string;
  };
  audio?: {
    separation?: {
      enabled?: boolean;
    };
  };
  asr?: {
    backend?: 'local_whisper' | 'assemblyai' | 'groq_whisper' | 'cloud_whisper';
    whisper_model?: string;
  };
  llm?: {
    backend?: 'groq' | 'openai' | 'openrouter';
    model?: string;
    context?: string;  // User-provided context for summarization
    enhancer?: {
      enabled?: boolean;
    };
    translator?: {
      enabled?: boolean;
      target_language?: string;
    };
  };
  subtitles?: {
    enabled?: boolean;
    mode?: 'soft' | 'burn';
    box_opacity?: number;
    font_name?: string;
    font_size?: number;
  };
  api?: {
    groq_api_key?: string;
    openai_api_key?: string;
    openrouter_api_key?: string;
  };
  [key: string]: any;
}

// Internal-only config passed from backend to Python, augmented with server-derived metadata
export interface ProcessingConfigInternal extends ProcessingConfig {
  media?: {
    mime_type?: string;
    is_audio_upload?: boolean;
  };
}



export interface UploadVideoRequest {
    title: string;
    description?: string;
    config?: ProcessingConfig;
}

export interface UrlDownloadRequest {
    url: string;
    title: string;
    description?: string;
    config?: ProcessingConfig;
}

export interface VideoResponse {
    id: string;
    title: string;
    description: string;
    fileName: string;
    fileSize: number;
    mimeType: string;
    duration: number;
    status: VideoStatus;
    progress: number;
    currentStep: string | null;
    createdAt: Date;
    user: {
        id: string;
        name: string | null;
    };
}

// Chunked upload types
export interface InitiateChunkedUploadRequest {
    fileName: string;
    fileSize: number;
    mimeType: string;
    title: string;
    description?: string;
    config?: ProcessingConfig;
}

export interface InitiateChunkedUploadResponse {
    uploadId: string;
    videoId: string;
    chunkSize: number;
    totalChunks: number;
}

export interface UploadChunkRequest {
    chunkIndex: number;
    chunkData: Buffer;
}

export interface UploadChunkResponse {
    success: boolean;
    chunkIndex: number;
    uploadedChunks: number;
    totalChunks: number;
}

export interface CompleteChunkedUploadResponse {
    success: boolean;
    videoId: string;
    video: VideoResponse;
}