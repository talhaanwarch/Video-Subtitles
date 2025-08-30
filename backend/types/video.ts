import { VideoStatus } from "../types/prisma.js";


export interface ProcessingConfig {
    videoOutput?: 'soft' | 'burn';
  }




export interface UploadVideoRequest {
    title: string;
    description?: string;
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