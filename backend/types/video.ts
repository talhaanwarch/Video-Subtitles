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
    backend?: 'local_whisper' | 'local_whisperx' | 'groq_whisper';
    whisper_model?: string;
  };
  llm?: {
    backend?: 'groq' | 'openai' | 'openrouter';
    model?: string;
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



export interface UploadVideoRequest {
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
    supabaseUrl: string;
    status: VideoStatus;
    progress: number;
    currentStep: string | null;
    createdAt: Date;
    user: {
        id: string;
        name: string | null;
    };
}