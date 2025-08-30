# Subtitle Generation System - Complete Tutorial

This tutorial will guide you through building a complete subtitle generation system where users can authenticate, upload videos, and receive processed videos with subtitles.

## Architecture Overview

```
User → Node.js Backend → Python FastAPI → Process Video → Upload Artifacts → Update Database → User Gets Results
```

## Prerequisites

- Node.js 18+
- Python 3.9+
- Docker (optional)
- Supabase account
- FFmpeg installed

## Project Structure

```
subtitle-generation/
├── backend/
│   ├── config/
│   │   ├── env.ts
│   │   └── supabase.ts
│   ├── lib/
│   │   └── prisma.ts
│   ├── middleware/
│   │   ├── auth.ts
│   │   └── upload.ts
│   ├── routes/
│   │   ├── auth.ts
│   │   ├── callback.ts
│   │   └── video.ts
│   ├── services/
│   │   ├── artifactService.ts
│   │   ├── storage.ts
│   │   └── videoProcessor.ts
│   ├── types/
│   │   ├── auth.ts
│   │   ├── prisma.ts
│   │   └── video.ts
│   ├── prisma/
│   │   └── schema.prisma
│   ├── package.json
│   ├── server.ts
│   ├── tsconfig.json
│   └── .env
├── app/
│   ├── main.py
│   ├── models.py
│   ├── video_processor.py
│   ├── callback.py
│   ├── artifacts.py
│   ├── requirements.txt
│   └── .env
└── docker-compose.yml
```

## Step 1: Database Setup (Prisma Schema)

Create the database schema that will store users, videos, and artifacts.

**File: `backend/prisma/schema.prisma`**

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model User {
  id        String   @id @default(uuid())
  email     String   @unique
  name      String?
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")
  
  // Relations
  videos    Video[]
  
  @@map("users")
}

model Video {
  id              String      @id @default(uuid())
  userId          String      @map("user_id")
  title           String
  description     String?
  fileName        String      @map("file_name")
  fileSize        Int         @map("file_size")
  mimeType        String      @map("mime_type")
  duration        Int         @default(0)
  supabaseUrl     String      @map("supabase_url")
  supabasePath    String      @map("supabase_path")
  status          VideoStatus @default(UPLOADED)
  progress        Int         @default(0)
  currentStep     String?     @map("current_step")
  errorMessage    String?     @map("error_message")
  processingConfig Json?      @map("processing_config")
  createdAt       DateTime    @default(now()) @map("created_at")
  updatedAt       DateTime    @updatedAt @map("updated_at")
  
  // Relations
  user            User        @relation(fields: [userId], references: [id], onDelete: Cascade)
  artifacts       Artifact[]
  
  @@map("videos")
}

model Artifact {
  id           String       @id @default(uuid())
  videoId      String       @map("video_id")
  type         ArtifactType
  supabaseUrl  String       @map("supabase_url")
  supabasePath String       @map("supabase_path")
  fileSize     Int?         @map("file_size")
  createdAt    DateTime     @default(now()) @map("created_at")
  
  // Relations
  video        Video        @relation(fields: [videoId], references: [id], onDelete: Cascade)
  
  @@map("artifacts")
}

enum VideoStatus {
  UPLOADED
  PROCESSING
  COMPLETED
  FAILED
}

enum ArtifactType {
  AUDIO
  SUBTITLES_SRT
  FINAL_VIDEO
}
```

## Step 2: Node.js Backend Setup

### Environment Configuration

**File: `backend/.env`**

```env
DATABASE_URL="postgresql://user:pass@localhost:5432/subtitle_db"
SUPABASE_URL="https://your-project.supabase.co"
SUPABASE_ANON_KEY="your-anon-key"
SUPABASE_SERVICE_KEY="your-service-role-key"
PYTHON_API_URL="http://localhost:8000"
JWT_SECRET="your-jwt-secret"
PORT=4000
NODE_ENV=development
```

### Package.json

**File: `backend/package.json`**

```json
{
  "name": "backend",
  "version": "1.0.0",
  "type": "module",
  "main": "index.js",
  "scripts": {
    "dev": "tsx watch server.ts",
    "build": "tsc",
    "start": "node dist/server.js",
    "db:generate": "prisma generate",
    "db:push": "prisma db push",
    "db:migrate": "prisma migrate dev"
  },
  "keywords": [],
  "author": "",
  "license": "ISC",
  "description": "",
  "devDependencies": {
    "@prisma/client": "^6.15.0",
    "@supabase/supabase-js": "^2.56.1",
    "@types/cors": "^2.8.19",
    "@types/express": "^5.0.3",
    "@types/multer": "^2.0.0",
    "@types/node": "^24.3.0",
    "axios": "^1.11.0",
    "cors": "^2.8.5",
    "dotenv": "^17.2.1",
    "express": "^5.1.0",
    "helmet": "^8.1.0",
    "multer": "^2.0.2",
    "prisma": "^6.15.0",
    "tsx": "^4.20.5",
    "typescript": "^5.9.2",
    "zod": "^4.1.5"
  }
}
```

### Environment Configuration

**File: `backend/config/env.ts`**

```typescript
import {z} from "zod";
import dotenv from "dotenv";

dotenv.config();

const envSchema  = z.object({
    SUPABASE_URL: z.string().min(1,"Supabase URL Required"),
    SUPABASE_ANON_KEY: z.string().min(1,"Supabase Annon Key Required"),
    SUPABASE_SERVICE_KEY: z.string().min(1,"Supabase Service Key Required"),

    DATABASE_URL: z.string().min(1, "Database URL required"),

    PORT: z.string().transform(Number).default("4000"),
    NODE_ENV: z.enum(['development','production','test']).default("development"),
    PYTHON_API_URL: z.string().min(1, "Python API URL required"),

});

export const env = envSchema.parse(process.env);

console.log(`🌍 Environment: ${env.NODE_ENV}`);
console.log(`🚀 Port: ${env.PORT}`);
```

### Supabase Configuration

**File: `backend/config/supabase.ts`**

```typescript
import { createClient } from "@supabase/supabase-js";
import { env } from "./env.js";

// Regular Supabase client for auth operations
// Uses anon key - limited to Row Level Security (RLS) permissions
export const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY,
    {
        auth: {
            autoRefreshToken: true,
            persistSession: false, // We handle sessions via JWT tokens instead
            // Note: If email confirmation is enabled in Supabase Auth settings,
            // signUp() won't return a session immediately - user must verify email first
        },
    }
);

// Admin Supabase client for server-side operations  
// Uses service key - bypasses RLS, has full database access
export const supabaseAdmin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_KEY,
    {
        auth: {
            autoRefreshToken: true,
            persistSession: false,
        },
    }
);
```

### Type Definitions

**File: `backend/types/prisma.ts`**

```typescript
export type { User, Video, Artifact, VideoStatus, ArtifactType } from '@prisma/client';
```

**File: `backend/types/auth.ts`**

```typescript
import { Request } from "express";
import { User } from "./prisma.js";

export interface AuthRequest extends Request {
    user: User;
}

export interface LoginRequest {
    email: string;
    password: string;
}

export interface RegisterRequest {
    email: string;
    password: string;
    name: string;
}

export interface AuthResponse {
    user: User;
    accessToken: string;
    refreshToken: string;
}
```

**File: `backend/types/video.ts`**

```typescript
import { VideoStatus } from "../types/prisma.js";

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
```

### Prisma Client Setup

**File: `backend/lib/prisma.ts`**

```typescript
import { PrismaClient } from "@prisma/client";
import { env } from "../config/env.js";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

export default prisma;
```

### Video Processing Service

### Authentication Middleware

**File: `backend/middleware/auth.ts`**

```typescript
import { Request, Response, NextFunction } from "express";
import { AuthRequest } from "../types/auth.js";
import prisma from "../lib/prisma.js";
import { supabase } from "../config/supabase.js";

export async function authMiddleware(req: Request, res: Response, next: NextFunction) {
    try{
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith("Bearer ")) {
        throw new Error("Invalid authorization header");}
    
    const token = authHeader.replace("Bearer ", "");

    // verify token with supabase

    const { data: { user: supabaseUser }, error } = await supabase.auth.getUser(token);
    // user:supabaseUser is just renaming
    if (error || !supabaseUser) {
        throw new Error("Invalid or expired token");
    }

   // create user in dabatabse
   let dbUser = await prisma.user.findUnique({where:{id:supabaseUser.id}});

   if (!dbUser){
    dbUser = await prisma.user.create({data:{
        id: supabaseUser.id,
        email: supabaseUser.email,
        name: supabaseUser?.user_metadata?.name,
    }})
   }

   (req as AuthRequest).user = dbUser;
   next();
}
catch(error){
    console.error("Error in authMiddleware", error);
    res.status(500).json({message: "Internal server error"});
}
}
```

### Upload Middleware

**File: `backend/middleware/upload.ts`**

```typescript
import multer from 'multer';
import { Request } from 'express';

// Define allowed MIME types for different contexts
const MIME_TYPES = {
  video: [
    'video/mp4',
    'video/mpeg', 
    'video/quicktime',
    'video/x-msvideo', // .avi
    'video/x-ms-wmv'   // .wmv
  ],
  audio: [
    'audio/wav',
    'audio/wave',
    'audio/x-wav',
    'audio/mpeg',
    'audio/mp3'
  ],
  subtitle: [
    'text/plain',           // .srt files
    'application/json',     // .json files
    'text/srt'             // some systems use this for .srt
  ],
  any: [] // No restrictions
};

// Create configurable file filter
const createFileFilter = (allowedTypes: string[] = []) => {
  return (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
    // If no restrictions, allow all files
    if (allowedTypes.length === 0) {
      cb(null, true);
      return;
    }

    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Invalid file type ${file.mimetype}. Allowed types: ${allowedTypes.join(', ')}`));
    }
  };
};

// Create multer instances for different contexts
const createUploadMiddleware = (fileTypes: keyof typeof MIME_TYPES = 'any', maxSize: number = 1024 * 1024 * 100) => {
  const allowedTypes = MIME_TYPES[fileTypes];
  
  return multer({
    storage: multer.memoryStorage(),
    fileFilter: createFileFilter(allowedTypes),
    limits: {
      fileSize: maxSize,
    },
  });
};

// Export specific middleware instances
export const videoUpload = createUploadMiddleware('video', 1024 * 1024 * 50); // 50MB for videos
export const audioUpload = createUploadMiddleware('audio', 1024 * 1024 * 20); // 20MB for audio
export const subtitleUpload = createUploadMiddleware('subtitle', 1024 * 1024); // 1MB for subtitles
export const genericUpload = createUploadMiddleware('any', 1024 * 1024 * 50); // 50MB for any file

// Smart upload middleware that accepts multiple file types
export const artifactUpload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
    // Combine all allowed types for artifacts
    const allArtifactTypes = [
      ...MIME_TYPES.video,
      ...MIME_TYPES.audio, 
      ...MIME_TYPES.subtitle
    ];

    if (allArtifactTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Invalid artifact file type: ${file.mimetype}. Allowed: ${allArtifactTypes.join(', ')}`));
    }
  },
  limits: {
    fileSize: 1024 * 1024 * 50  , // 50MB max
  },
});
```

### Video Processing Service

**File: `backend/services/videoProcessor.ts`**

```typescript
import axios from 'axios';
import prisma from '../lib/prisma.js';
import { env } from '../config/env.js';

export interface ProcessingConfig {
  subtitleFormat?: 'srt' | 'json' | 'both';
  videoOutput?: 'soft' | 'burn';
}

export class VideoProcessor {
  
  async startProcessing(videoId: string, config: ProcessingConfig = {}): Promise<void> {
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
          status: 'PROCESSING',
          progress: 10,
          currentStep: 'Starting processing...',
          processingConfig: config
        }
      });

      console.log(`Starting processing for video: ${videoId}`);

      // Call Python API to start processing
      const response = await axios.post(
        `${env.PYTHON_API_URL}/process/video`,
        {
          video_id: videoId,
          video_url: video.supabaseUrl,
          config: config,
        },
        { 
          timeout: 50000 // 50 seconds timeout for the initial call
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
```

### Updated Artifact Service

**File: `node-backend/src/services/artifactService.ts`**

```typescript
import prisma from '../lib/prisma';
import { StorageService } from './storage';
import { ArtifactType } from '@prisma/client';

export class ArtifactService {
  private storageService = new StorageService();

  async uploadArtifact(
    file: Express.Multer.File,
    videoId: string,
    artifactType: ArtifactType
  ) {
    try {
      // Get video to get user ID
      const video = await prisma.video.findUnique({
        where: { id: videoId }
      });

      if (!video) {
        throw new Error('Video not found');
      }

      // Build path and upload file
      const filePath = this.storageService.buildArtifactPath(
        video.userId, 
        videoId, 
        artifactType
      );
      
      const { path, url } = await this.storageService.uploadFile(file, filePath);

      // Create artifact record
      const artifact = await prisma.artifact.create({
        data: {
          videoId,
          type: artifactType,
          supabaseUrl: url,
          supabasePath: path,
          fileSize: file.size
        }
      });

      console.log(`Created artifact ${artifactType} for video ${videoId}`);

      return {
        id: artifact.id,
        url: artifact.supabaseUrl,
        type: artifact.type,
        fileSize: artifact.fileSize
      };

    } catch (error) {
      console.error(`Failed to upload artifact:`, error);
      throw error;
    }
  }

  async getVideoArtifacts(videoId: string) {
    return await prisma.artifact.findMany({
      where: { videoId },
      orderBy: { createdAt: 'desc' }
    });
  }
}

export const artifactService = new ArtifactService();
```

### Storage Service

**File: `backend/services/storage.ts`**

```typescript
import { supabaseAdmin } from "../config/supabase.js";
import { ArtifactType } from '../types/prisma.js';

export class StorageService {
    private bucketName: string = "upload-bucket";

    /**
     * Upload any file to storage with specified path
     */
    async uploadFile(file: Express.Multer.File, filePath: string) {
        const { data, error } = await supabaseAdmin.storage
            .from(this.bucketName)
            .upload(filePath, file.buffer, {
                contentType: file.mimetype,
                duplex: "half",
            });

        if (error) {
            throw new Error(`Upload failed: ${error.message}`);
        }

        const { data: urlData } = supabaseAdmin.storage
            .from(this.bucketName)
            .getPublicUrl(filePath);
        
        return {
            path: filePath,
            url: urlData.publicUrl,
        };
    }

    /**
     * Build path for video uploads
     */
    buildVideoPath(userId: string, videoId: string, originalFilename: string): string {
        const fileExtension = originalFilename.split(".").pop();
        return `videos/${userId}/${videoId}.${fileExtension}`;
    }

    /**
     * Build path for artifact uploads
     */
    buildArtifactPath(userId: string, videoId: string, artifactType: ArtifactType): string {
        const extension = this.getArtifactExtension(artifactType);
        return `artifacts/${userId}/${videoId}/${artifactType.toLowerCase()}_${Date.now()}.${extension}`;
    }

    private getArtifactExtension(artifactType: ArtifactType): string {
        const extensions: Record<ArtifactType, string> = {
            'AUDIO': 'wav',
            'SUBTITLES_SRT': 'srt',
            'FINAL_VIDEO': 'mp4'
        };
        return extensions[artifactType] || 'bin';
    }

    async deleteFile(path: string) {
        const { error } = await supabaseAdmin.storage
            .from(this.bucketName)
            .remove([path]);

        if (error) {
            throw new Error(`Delete failed: ${error.message}`);
        }
    }
}
```

### Updated Callback Routes

**File: `backend/routes/callback.ts`**

```typescript
import { Router, Request, Response } from 'express';
import { videoProcessor } from '../services/videoProcessor.js';
import { artifactService } from '../services/artifactService.js';
import { artifactUpload } from '../middleware/upload.js';

const router = Router();

// Progress update callback
router.post('/progress', async (req: Request, res: Response) => {
    try {
        const { video_id, step, progress, error_message } = req.body;

        if (!video_id) {
            return res.status(400).json({ error: 'video_id is required' });
        }

        if (error_message) {
            // Handle error
            await videoProcessor.updateError(video_id, error_message);
        } else {
            // Update progress
            await videoProcessor.updateProgress(video_id, step, progress);

            // Mark as completed if progress is 100
            if (progress >= 100) {
                await videoProcessor.markCompleted(video_id);
            }
        }

        res.json({ message: 'Progress updated successfully' });

    } catch (error) {
        console.error('Callback progress error:', error);
        res.status(500).json({ error: 'Failed to update progress' });
    }
});

// Artifact upload callback - use artifactUpload middleware for multi-type support
router.post('/upload-artifact', artifactUpload.single('file'), async (req: Request, res: Response) => {
    try {
        const { video_id, artifact_type } = req.body;
        const file = req.file;

        if (!file || !video_id || !artifact_type) {
            return res.status(400).json({ 
                error: 'Missing required fields: file, video_id, artifact_type' 
            });
        }

        // Validate artifact type
        const validTypes = ['AUDIO', 'SUBTITLES_SRT', 'FINAL_VIDEO'];
        if (!validTypes.includes(artifact_type)) {
            return res.status(400).json({ error: 'Invalid artifact type' });
        }

        // Upload artifact
        const artifact = await artifactService.uploadArtifact(
            file,
            video_id,
            artifact_type
        );

        res.json({
            success: true,
            artifact_id: artifact.id,
            url: artifact.url,
            file_size: artifact.fileSize
        });

    } catch (error) {
        console.error('Artifact upload callback error:', error);
        res.status(500).json({ 
            error: 'Failed to upload artifact',
            details: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});

export default router;
```

### Updated Video Routes

**File: `backend/routes/video.ts`**

```typescript
import { Router, Request, Response, NextFunction } from "express";
import { randomUUID } from "crypto";
import { AuthRequest } from "../types/auth.js";
import { authMiddleware } from "../middleware/auth.js";
import prisma from "../lib/prisma.js";
import { artifactUpload } from "../middleware/upload.js";
import { UploadVideoRequest, VideoResponse } from "../types/video.js";
import { StorageService } from "../services/storage.js";
import { videoProcessor } from "../services/videoProcessor.js";
import { artifactService } from "../services/artifactService.js";

const router = Router();
const storageService = new StorageService();

// Upload video
router.post("/upload", authMiddleware, artifactUpload.single("video"), async (req: Request, res: Response, next: NextFunction) => {
  const authReq = req as AuthRequest;
  try {
    const { title, description, config }: UploadVideoRequest & { config?: any } = req.body;

    if (!authReq.file) {
      return res.status(400).json({ message: "Video file is required" });
    }

    const videoId = randomUUID();
    
    // Build path and upload to Supabase Storage
    const filePath = storageService.buildVideoPath(authReq.user.id, videoId, authReq.file.originalname);
    const { path, url } = await storageService.uploadFile(authReq.file, filePath);

    // Create video record in database
    const video = await prisma.video.create({
      data: {
        id: videoId,
        title,
        description: description || null,
        fileName: authReq.file.originalname,
        fileSize: authReq.file.size,
        mimeType: authReq.file.mimetype,
        duration: 0,
        supabaseUrl: url,
        supabasePath: path,
        userId: authReq.user.id,
        processingConfig: config || {}
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
          }
        }
      }
    });

    // Start processing asynchronously
    videoProcessor.startProcessing(videoId, config).catch(error => {
      console.error('Processing failed:', error);
    });

    const response: VideoResponse = {
      id: video.id,
      title: video.title,
      description: video.description || "",
      fileName: video.fileName,
      fileSize: video.fileSize,
      mimeType: video.mimeType,
      duration: video.duration,
      supabaseUrl: video.supabaseUrl,
      status: video.status,
      progress: video.progress,
      currentStep: video.currentStep,
      createdAt: video.createdAt,
      user: video.user,
    };

    res.status(201).json(response);
  } catch (error) {
    next(error);
  }
});

// Get video status
router.get("/status/:videoId", authMiddleware, async (req: Request, res: Response) => {
  const authReq = req as AuthRequest;
  try {
    const { videoId } = req.params;

    // Get video details
    const video = await prisma.video.findFirst({
      where: {
        id: videoId,
        userId: authReq.user.id
      }
    });

    if (!video) {
      return res.status(404).json({ message: "Video not found" });
    }

    // Get artifacts using the service method
    const artifacts = await artifactService.getVideoArtifacts(videoId);

    res.json({
      id: video.id,
      status: video.status,
      progress: video.progress,
      currentStep: video.currentStep,
      errorMessage: video.errorMessage,
      artifacts: artifacts.map(artifact => ({
        id: artifact.id,
        type: artifact.type,
        url: artifact.supabaseUrl,
        fileSize: artifact.fileSize,
        createdAt: artifact.createdAt
      }))
    });

  } catch (error) {
    console.error('Status check error:', error);
    res.status(500).json({ error: 'Failed to get video status' });
  }
});

// List user videos
router.get("/list", authMiddleware, async (req: Request, res: Response) => {
  const authReq = req as AuthRequest;
  try {
    const videos = await prisma.video.findMany({
      where: { userId: authReq.user.id },
      orderBy: { createdAt: 'desc' },
      include: {
        artifacts: {
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    res.json({
      videos: videos.map(video => ({
        id: video.id,
        title: video.title,
        fileName: video.fileName,
        status: video.status,
        progress: video.progress,
        currentStep: video.currentStep,
        createdAt: video.createdAt,
        artifactCount: video.artifacts.length
      }))
    });

  } catch (error) {
    console.error('Video list error:', error);
    res.status(500).json({ error: 'Failed to get video list' });
  }
});

export default router;
```

### Updated Server Setup

**File: `backend/server.ts`**

```typescript
import express, { Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import authRoutes from './routes/auth.js';
import videoRoutes from './routes/video.js';
import callbackRoutes from './routes/callback.js';

const app = express();

app.use(helmet());

app.use(cors({
    origin: env.NODE_ENV === 'production' ? ["your-frontend-url"] : ['http://localhost:3000', 'http://localhost:5173'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/health', (req: Request, res: Response) => {
    res.json({
        status: "ok",
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        environment: env.NODE_ENV,
    });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/video', videoRoutes);
app.use('/api/callback', callbackRoutes);

// 404 handler
app.use((req: Request, res: Response) => {
    res.status(404).json({
        error: "Not Found",
        message: "The requested resource was not found",
        path: req.originalUrl,
        method: req.method,
    });
});

// Error handler
app.use((err: any, req: Request, res: Response, next: any) => {
    console.error('Server error:', err);
    res.status(500).json({
        error: "Internal Server Error",
        message: env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
    });
});

app.listen(env.PORT, () => {
    console.log(`🚀 Node.js server running on port ${env.PORT}`);
});
```

## Step 3: Python FastAPI Setup

### Environment Configuration

**File: `app/.env`**

```env
NODE_API_URL=http://localhost:4000
OPENAI_API_KEY=your-openai-key
MAX_CONCURRENT_JOBS=3
TEMP_DIR=/tmp/subtitle_processing
PYTHON_ENV=development
```

### Requirements

**File: `app/requirements.txt`**

```txt
fastapi==0.104.1
uvicorn==0.24.0
python-multipart==0.0.6
requests==2.31.0
python-dotenv==1.0.0
pydantic==2.5.0
faster-whisper==0.9.0
torch==2.1.0
torchaudio==2.1.0
```

### Models and Types

**File: `app/models.py`**

```python
from pydantic import BaseModel
from typing import Optional, Dict, Any, List
from enum import Enum

class ProcessingConfig(BaseModel):
    video_output: str = 'soft'

class ProcessVideoRequest(BaseModel):
    video_id: str
    video_url: str
    config: ProcessingConfig



class ArtifactType(str, Enum):
    AUDIO = "AUDIO"
    SUBTITLES_SRT = "SUBTITLES_SRT"
    FINAL_VIDEO = "FINAL_VIDEO"

class CallbackData(BaseModel):
    video_id: str
    step: str
    progress: int
    error_message: Optional[str] = None


```

### Processing Pipeline

**File: `app/video_processor.py`**

```python
import os
import shlex
import subprocess
import tempfile
import json
from pathlib import Path
from typing import Dict, Any, List, Optional
import requests
from faster_whisper import WhisperModel

from models import ProcessVideoRequest, ArtifactType, CallbackData
from callback import CallbackService
from artifacts import ArtifactService

class VideoProcessor:
    
    def __init__(self, callback_service: CallbackService, artifact_service: ArtifactService):
        self.callback_service = callback_service
        self.artifact_service = artifact_service
        self.temp_dir = os.getenv('TEMP_DIR', '/tmp/subtitle_processing')
        os.makedirs(self.temp_dir, exist_ok=True)
    
    async def process_video(self, request: ProcessVideoRequest) -> None:
        """Main processing pipeline"""
        video_id = request.video_id
        
        try:
            # Create working directory
            work_dir = Path(self.temp_dir) / video_id
            work_dir.mkdir(parents=True, exist_ok=True)
            
            print(f"Starting processing for video: {video_id}")
            
            # Step 1: Download video
            await self.callback_service.update_progress(
                video_id, "Downloading video", 20
            )
            
            video_path = await self._download_video(request.video_url, work_dir)
            
            # Step 2: Extract audio
            await self.callback_service.update_progress(
                video_id, "Extracting audio", 30
            )
            
            audio_path = await self._extract_audio(video_path, work_dir)
            await self.artifact_service.upload_artifact(
                audio_path, video_id, ArtifactType.AUDIO
            )
            
            # Step 3: Generate subtitles
            await self.callback_service.update_progress(
                video_id, "Generating subtitles", 50
            )
            
            subtitles_data = await self._generate_subtitles(audio_path)
            
            # Save subtitle files
            srt_path = await self._save_subtitles(
                subtitles_data, work_dir
            )
            
            if srt_path:
                await self.artifact_service.upload_artifact(
                    srt_path, video_id, ArtifactType.SUBTITLES_SRT
                )
            
            # Step 4: Create final video
            await self.callback_service.update_progress(
                video_id, "Creating final video", 80
            )
            
            final_video_path = await self._create_final_video(
                video_path, srt_path, work_dir
            )
            
            await self.artifact_service.upload_artifact(
                final_video_path, video_id, ArtifactType.FINAL_VIDEO
            )
            
            # Step 5: Complete
            await self.callback_service.update_progress(
                video_id, "Processing completed", 100
            )
            
            print(f"Completed processing for video: {video_id}")
            
        except Exception as e:
            error_msg = f"Processing failed: {str(e)}"
            print(f"Error processing video {video_id}: {error_msg}")
            await self.callback_service.update_error(video_id, error_msg)
            
        finally:
            # Cleanup
            await self._cleanup_files(work_dir)
    
    async def _download_video(self, video_url: str, work_dir: Path) -> Path:
        """Download video from URL"""
        video_path = work_dir / "input_video.mp4"
        
        response = requests.get(video_url, stream=True)
        response.raise_for_status()
        
        with open(video_path, 'wb') as f:
            for chunk in response.iter_content(chunk_size=8192):
                f.write(chunk)
        
        return video_path
    
    async def _extract_audio(self, video_path: Path, work_dir: Path) -> Path:
        """Extract audio from video using your existing function"""
        audio_path = work_dir / "audio.wav"
        
        # Using your existing extract_audio function
        self._extract_audio_ffmpeg(str(video_path), str(audio_path))
        
        return audio_path
    
    def _extract_audio_ffmpeg(self, input_video_path: str, output_audio_path: str, 
                             sample_rate_hz: int = 16000, mono: bool = True) -> str:
        """Your existing audio extraction function"""
        channels_arg = "-ac 1" if mono else ""
        cmd = (
            f"ffmpeg -y -i {shlex.quote(input_video_path)} -vn -acodec pcm_s16le "
            f"-ar {sample_rate_hz} {channels_arg} {shlex.quote(output_audio_path)}"
        )
        self._run_cmd(cmd)
        return output_audio_path
    
    def _run_cmd(self, command: str) -> None:
        """Your existing command runner"""
        process = subprocess.run(
            shlex.split(command), 
            stdout=subprocess.PIPE, 
            stderr=subprocess.STDOUT
        )
        if process.returncode != 0:
            output = process.stdout.decode("utf-8", errors="ignore")
            print(f"Command failed: {command}")
            print(f"Output: {output}")
            raise RuntimeError(f"Command failed: {command}")
    
    async def _generate_subtitles(self, audio_path: Path) -> Dict[str, Any]:
        """Generate subtitles using your existing transcription function"""
        return self._transcribe_with_local_whisper(str(audio_path))
    
    def _transcribe_with_local_whisper(self, audio_path: str) -> Dict[str, Any]:
        """Your existing transcription function"""
        model_name = "large-v3"
        language = "en"
        model = WhisperModel(model_name, device="auto", compute_type="float16")

        segments_iter, info = model.transcribe(
            audio_path,
            language=language,
            beam_size=5,
            word_timestamps=True,
        )

        segments: List[Dict[str, Any]] = []
        for seg in segments_iter:
            segments.append({
                "start": float(seg.start or 0.0),
                "end": float(seg.end or (seg.start or 0.0)),
                "text": (seg.text or "").strip(),
            })

        language = getattr(info, "language", None)
        return {"language": language, "segments": segments}
    
    async def _save_subtitles(self, subtitles_data: Dict[str, Any], work_dir: Path) -> Optional[Path]:
        """Save subtitles in requested formats"""
        srt_path = None
        
        segments = subtitles_data.get("segments", [])
        
        srt_path = work_dir / "subtitles.srt"
        self._write_srt(str(srt_path), segments)
        
        return srt_path
    
    def _write_srt(self, path: str, segments: List[Dict[str, Any]]) -> None:
        """Your existing SRT writing function"""
        lines: List[str] = []
        for idx, seg in enumerate(segments, start=1):
            start = float(seg.get("start", 0))
            end = float(seg.get("end", start))
            text = str(seg.get("text", "")).strip()
            lines.append(str(idx))
            lines.append(f"{self._seconds_to_srt_time(start)} --> {self._seconds_to_srt_time(end)}")
            lines.append(text)
            lines.append("")
        
        with open(path, 'w', encoding='utf-8') as f:
            f.write("\n".join(lines))
    
    def _seconds_to_srt_time(self, seconds: float) -> str:
        """Your existing time conversion function"""
        if seconds < 0:
            seconds = 0
        total_milliseconds = int(round(seconds * 1000))
        hours = total_milliseconds // 3600000
        remainder = total_milliseconds % 3600000
        minutes = remainder // 60000
        remainder = remainder % 60000
        secs = remainder // 1000
        millis = remainder % 1000
        return f"{hours:02d}:{minutes:02d}:{secs:02d},{millis:03d}"
    
    async def _create_final_video(self, video_path: Path, srt_path: Path, 
                                 work_dir: Path) -> Path:
        """Create final video with subtitles using your existing function"""
        final_video_path = work_dir / "final_video.mp4"
        
        self._add_subtitles_soft(
            str(video_path), 
            str(srt_path), 
            str(final_video_path)
        )
        
        return final_video_path
    
    def _add_subtitles_soft(self, input_video: str, srt_file: str, 
                           output_path: str, language: str = "eng") -> str:
        """Your existing subtitle embedding function"""
        cmd = (
            f"ffmpeg -y -i {shlex.quote(input_video)} -i {shlex.quote(srt_file)} "
            f"-c copy -c:s mov_text -metadata:s:s:0 language={shlex.quote(language)} "
            f"{shlex.quote(output_path)}"
        )
        self._run_cmd(cmd)
        return output_path
    
    async def _cleanup_files(self, work_dir: Path) -> None:
        """Clean up temporary files"""
        try:
            if work_dir.exists():
                import shutil
                shutil.rmtree(work_dir)
                print(f"Cleaned up temporary files for {work_dir.name}")
        except Exception as e:
            print(f"Error cleaning up files: {e}")
```

### Callback Service

**File: `app/callback.py`**

```python
import os
import requests
from typing import Optional
from models import CallbackData

class CallbackService:
    
    def __init__(self):
        self.node_api_url = os.getenv('NODE_API_URL', 'http://localhost:4000')
    
    async def update_progress(self, video_id: str, step: str, progress: int) -> None:
        """Update processing progress via callback"""
        try:
            callback_data = CallbackData(
                video_id=video_id,
                step=step,
                progress=progress
            )
            
            response = requests.post(
                f"{self.node_api_url}/api/callback/progress",
                json=callback_data.dict(),
                timeout=10
            )
            
            if response.status_code != 200:
                print(f"Failed to update progress: {response.text}")
            else:
                print(f"Updated progress for {video_id}: {progress}% - {step}")
                
        except Exception as e:
            print(f"Error updating progress: {e}")
    
    async def update_error(self, video_id: str, error_message: str) -> None:
        """Update with error via callback"""
        try:
            callback_data = CallbackData(
                video_id=video_id,
                step="Error occurred",
                progress=0,
                error_message=error_message
            )
            
            response = requests.post(
                f"{self.node_api_url}/api/callback/progress",
                json=callback_data.dict(),
                timeout=10
            )
            
            if response.status_code != 200:
                print(f"Failed to update error: {response.text}")
            else:
                print(f"Updated error for {video_id}: {error_message}")
                
        except Exception as e:
            print(f"Error updating error: {e}")
```

### Artifact Service

**File: `app/artifacts.py`**

```python
import os
import requests
from pathlib import Path
from models import ArtifactType

class ArtifactService:
    
    def __init__(self):
        self.node_api_url = os.getenv('NODE_API_URL', 'http://localhost:4000')
    
    async def upload_artifact(self, file_path: Path, video_id: str, 
                            artifact_type: ArtifactType) -> None:
        """Upload artifact to Node.js backend"""
        try:
            if not file_path.exists():
                raise Exception(f"File not found: {file_path}")
            
            with open(file_path, 'rb') as file:
                files = {'file': (file_path.name, file, self._get_content_type(artifact_type))}
                data = {
                    'video_id': video_id,
                    'artifact_type': artifact_type.value
                }
                
                response = requests.post(
                    f"{self.node_api_url}/api/callback/upload-artifact",
                    files=files,
                    data=data,
                    timeout=300  # 5 minutes for large files
                )
                
                if response.status_code != 200:
                    raise Exception(f"Upload failed: {response.text}")
                
                result = response.json()
                print(f"Uploaded {artifact_type.value} for video {video_id}: {result.get('url')}")
                
        except Exception as e:
            print(f"Error uploading artifact {artifact_type.value}: {e}")
            raise
    
    def _get_content_type(self, artifact_type: ArtifactType) -> str:
        """Get appropriate content type for artifact"""
        content_types = {
            ArtifactType.AUDIO: 'audio/wav',
            ArtifactType.SUBTITLES_SRT: 'text/plain',
            ArtifactType.FINAL_VIDEO: 'video/mp4'
        }
        return content_types.get(artifact_type, 'application/octet-stream')
```

### Main FastAPI Application

**File: `app/main.py`**

```python
import asyncio
import os
from contextlib import asynccontextmanager
from fastapi import FastAPI, BackgroundTasks
from dotenv import load_dotenv

from models import ProcessVideoRequest
from video_processor import VideoProcessor
from callback import CallbackService
from artifacts import ArtifactService

# Load environment variables
load_dotenv()

# Global services
callback_service = CallbackService()
artifact_service = ArtifactService()
video_processor = VideoProcessor(callback_service, artifact_service)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    print("🚀 Python AI Core starting up...")
    print(f"Node API URL: {os.getenv('NODE_API_URL')}")
    
    # Ensure temp directory exists
    temp_dir = os.getenv('TEMP_DIR', '/tmp/subtitle_processing')
    os.makedirs(temp_dir, exist_ok=True)
    
    yield
    
    # Shutdown
    print("🛑 Python AI Core shutting down...")

app = FastAPI(
    title="Subtitle Generation AI Core",
    description="AI processing core for subtitle generation system",
    version="1.0.0",
    lifespan=lifespan
)

@app.get("/")
async def root():
    return {"message": "Subtitle Generation AI Core", "status": "running"}

@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "message": "AI core is running",
        "node_api_url": os.getenv('NODE_API_URL')
    }

@app.post("/process/video")
async def process_video(request: ProcessVideoRequest, background_tasks: BackgroundTasks):
    """Start video processing in background"""
    print(f"Received processing request for video: {request.video_id}")
    
    # Add processing task to background
    background_tasks.add_task(video_processor.process_video, request)
    
    return {
        "message": "Processing started",
        "video_id": request.video_id
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True if os.getenv('PYTHON_ENV') == 'development' else False
    )
```

## Step 4: Docker Setup (Optional)

**File: `docker-compose.yml`**

```yaml
version: '3.8'

services:
  backend:
    build: 
      context: ./backend
      dockerfile: Dockerfile
    ports:
      - "4000:4000"
    environment:
      - DATABASE_URL=${DATABASE_URL}
      - SUPABASE_URL=${SUPABASE_URL}
      - SUPABASE_ANON_KEY=${SUPABASE_ANON_KEY}
      - SUPABASE_SERVICE_KEY=${SUPABASE_SERVICE_KEY}
      - PYTHON_API_URL=http://app:8000
      - NODE_ENV=development
    depends_on:
      - app
    volumes:
      - ./backend:/app
      - /app/node_modules

  app:
    build:
      context: ./app
      dockerfile: Dockerfile
    ports:
      - "8000:8000"
    environment:
      - NODE_API_URL=http://backend:4000
      - PYTHON_ENV=development
      - TEMP_DIR=/tmp/processing
    volumes:
      - ./app:/app
      - /tmp:/tmp/processing

networks:
  default:
    name: subtitle-generation
```

**File: `backend/Dockerfile`**

```dockerfile
FROM node:18-alpine

WORKDIR /app

# Install ffmpeg for video processing
RUN apk add --no-cache ffmpeg

COPY package*.json ./
RUN npm install

COPY . .
RUN npm run build

EXPOSE 4000

CMD ["npm", "start"]
```

**File: `app/Dockerfile`**

```dockerfile
FROM python:3.11-slim

WORKDIR /app

# Install system dependencies including ffmpeg
RUN apt-get update && apt-get install -y \
    ffmpeg \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

## Step 5: Running the System

### Setup Instructions

1. **Clone and setup the project structure**
```bash
mkdir subtitle-generation
cd subtitle-generation
mkdir -p backend app
```

2. **Setup Node.js backend**
```bash
cd backend
npm install
# Copy all the Node.js files from above
npm run db:generate
npm run db:push
```

3. **Setup Python app**
```bash
cd app
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
# Copy all the Python files from above
```

4. **Configure environment variables**
```bash
# Copy .env files and update with your actual values
# Set up Supabase project and get your keys
# Create database and storage buckets
```

5. **Start the services**
```bash
# Terminal 1 - Node.js backend
cd backend
npm run dev

# Terminal 2 - Python app
cd app
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

### Testing the System

1. **Register a user**
```bash
curl -X POST http://localhost:4000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email": "9xwwu0izhb@xkxkud.comm", "password": "9xwwu0izhb@", "name": "Test User"}'
```

2. **Login and get token**
```bash
curl -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "9xwwu0izhb@xkxkud.com", "password": "9xwwu0izhb@"}'
```

3. **Upload a video**
```bash
curl -X POST http://localhost:4000/api/video/upload \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -F "video=@path/to/your/video.mp4" \
  -F "title=Test Video" \
  -F "description=Test description"
```

4. **Check processing status**
```bash
curl -X GET http://localhost:4000/api/video/status/VIDEO_ID \
  -H "Authorization: Bearer YOUR_TOKEN"
```

## System Flow Summary

1. **User uploads video** → Node.js saves to Supabase Storage
2. **Node.js calls Python API** → Starts processing pipeline
3. **Python downloads video** → Processes through multiple steps
4. **Each processing step** → Updates progress via callback to Node.js
5. **Artifacts created** → Uploaded to Supabase Storage via Node.js endpoint
6. **Database updated** → Progress and artifact records maintained
7. **User polls status** → Gets real-time progress and download links
8. **Final video ready** → User can download all artifacts

The system is now complete and modular, with clear separation between the Node.js API layer and Python processing core, connected via HTTP callbacks and artifact uploads.