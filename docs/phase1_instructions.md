# Subtitle Generation Backend - Project Architecture

## Project Overview

### Description
A scalable subtitle generation system that automatically creates, enhances, and translates subtitles for uploaded videos using AI/ML technologies. The system processes videos through multiple stages including audio extraction, speech-to-text conversion, vocal separation, subtitle enhancement via LLMs, and final video generation with embedded subtitles.

### Project Goals
- **Primary Goal**: Create a working baseline where users can upload videos and get subtitles back
- **Core Flow**: Authentication → Upload → Process → Download Results
- **Future Goals**: 
  - Add queue management for concurrent processing
  - Enhance and translate subtitles using LLMs
  - Provide vocal separation and advanced features
  - Scale for multiple concurrent users

### Target Users
- Content creators needing automated subtitles
- Educational platforms requiring multi-language subtitles  
- Media companies processing large video libraries
- Developers integrating subtitle generation into their applications

### Key Features (Baseline)
- User authentication and video management
- Direct video upload and processing
- Basic subtitle generation
- Real-time progress tracking
- Artifact storage and download
- Simple error handling

### Future Features
- Queue management for concurrent users
- Optional vocal separation and subtitle enhancement
- Translation capabilities
- Advanced retry mechanisms

## System Architecture

### Simple Baseline Architecture
```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │  Node.js        │    │  Python AI      │
│   (Future)      │◄──►│  TypeScript     │◄──►│  FastAPI Core   │
└─────────────────┘    │  Backend        │    └─────────────────┘
                       │                 │              │
                       │  - Auth         │              │
                       │  - File Upload  │              │
                       │  - Direct Call  │              │
                       │  - Progress API │              │
                       │  - Database     │              │
                       └─────────┬───────┘              │
                                 │                      │
                       ┌─────────▼───────┐              │
                       │   Supabase      │              │
                       │  - Auth         │              │
                       │  - Storage      │              │
                       │  - PostgreSQL   │              │
                       └─────────────────┘              │
                                                        │
                       ┌─────────────────────────────────▼─┐
                       │    Simple Processing Pipeline     │
                       │  1. Download Video                │
                       │  2. Extract Audio                 │
                       │  3. Generate Subtitles (AI)       │
                       │  4. Create Final Video            │
                       │  5. Upload Artifacts & Cleanup    │
                       └───────────────────────────────────┘
```

## Technology Stack

### Node.js TypeScript Backend
- **Framework**: Express.js with TypeScript
- **Database ORM**: Prisma
- **Authentication**: Supabase Auth
- **File Storage**: Supabase Storage
- **Job Processing**: Database-based concurrent queue
- **HTTP Client**: Axios
- **Validation**: Zod or Joi

### Python AI Core
- **Framework**: FastAPI
- **Audio/Video Processing**: FFmpeg, MoviePy (examples - to be determined)
- **Speech-to-Text**: OpenAI Whisper (example - to be determined)
- **AI/ML Libraries**: PyTorch, TensorFlow (examples - to be determined)
- **LLM Integration**: OpenAI API, Anthropic API (examples - to be determined)
- **Audio Processing**: librosa, PyDub (examples - to be determined)

*Note: All AI/ML libraries listed are examples and will be determined based on specific requirements and performance testing.*

### Infrastructure
- **Database**: PostgreSQL (via Supabase)
- **File Storage**: Supabase Storage
- **Authentication**: Supabase Auth
- **Queue Management**: Database-based with concurrent processing
- **File Processing**: Local temporary storage with automatic cleanup

## Database Schema (Prisma)

### Simplified Database Relationships
```
┌─────────────┐         ┌─────────────┐         ┌─────────────┐
│    User     │         │   Video     │         │  Artifact   │
│             │         │             │         │             │
│ id (UUID)   │◄────────│ user_id (FK)│◄────────│ video_id(FK)│
│ email       │    1:N  │ id (UUID)   │    1:N  │ id (UUID)   │
│ created_at  │         │ filename    │         │ type        │
│ updated_at  │         │ status      │         │ supabase_url│
└─────────────┘         │ progress    │         │ file_size   │
                        │ config      │         │ created_at  │
                        │ error_msg   │         └─────────────┘
                        │ created_at  │
                        └─────────────┘
```

### Simplified Prisma Schema
```prisma
// prisma/schema.prisma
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
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")
  
  // Relations
  videos    Video[]
  
  @@map("users")
}

model Video {
  id              String   @id @default(uuid())
  userId          String   @map("user_id")
  filename        String
  fileSize        Int      @map("file_size")
  supabaseUrl     String   @map("supabase_url")
  status          VideoStatus @default(UPLOADED)
  progress        Int      @default(0)
  currentStep     String?  @map("current_step")
  errorMessage    String?  @map("error_message")
  processingConfig Json?   @map("processing_config")
  createdAt       DateTime @default(now()) @map("created_at")
  updatedAt       DateTime @updatedAt @map("updated_at")
  
  // Relations
  user            User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  artifacts       Artifact[]
  
  @@map("videos")
}

model Artifact {
  id           String      @id @default(uuid())
  videoId      String      @map("video_id")
  type         ArtifactType
  supabaseUrl  String      @map("supabase_url")
  fileSize     Int?        @map("file_size")
  createdAt    DateTime    @default(now()) @map("created_at")
  
  // Relations
  video        Video       @relation(fields: [videoId], references: [id], onDelete: Cascade)
  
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
  SUBTITLES_JSON
  FINAL_VIDEO
}
```

## API Specifications

### Node.js TypeScript Backend APIs

#### Type Definitions
```typescript
// types/api.types.ts
export interface ProcessingConfig {
  subtitleFormat?: 'srt' | 'json' | 'both';
  videoOutput?: 'soft' | 'burn';
  // Future: vocalSeparation, enhanceSubtitles, translateTo
}

export interface VideoUploadRequest {
  config?: ProcessingConfig;
}

export interface VideoStatusResponse {
  videoId: string;
  status: string;
  progress: number;
  currentStep?: string;
  errorMessage?: string;
  artifacts: ArtifactResponse[];
}

export interface ArtifactResponse {
  type: string;
  url: string;
  fileSize?: number;
  createdAt: string;
}
```

#### Authentication Endpoints
```typescript
// POST /auth/register
interface RegisterRequest {
  email: string;
  password: string;
}

interface AuthResponse {
  user: { id: string; email: string };
  session: { access_token: string; refresh_token: string };
}

// POST /auth/login  
interface LoginRequest {
  email: string;
  password: string;
}

// POST /auth/logout
// Headers: Authorization: Bearer <token>
interface LogoutResponse {
  message: string;
}
```

#### Video Processing Endpoints
```typescript
// POST /video/upload
// Headers: Authorization: Bearer <token>
// Body: FormData with file and config
interface UploadResponse {
  videoId: string;
  status: string;
  message: string;
}

// GET /video/status/:videoId
// Headers: Authorization: Bearer <token>
interface StatusResponse extends VideoStatusResponse {}

// GET /video/list
// Headers: Authorization: Bearer <token>
interface VideoListResponse {
  videos: Array<{
    id: string;
    filename: string;
    status: string;
    progress: number;
    createdAt: string;
  }>;
}
```

### Python AI Core APIs

```python
# Python type definitions
from pydantic import BaseModel
from typing import Optional

class ProcessingConfig(BaseModel):
    subtitle_format: str = 'both'
    video_output: str = 'soft'
    # Future: vocal_separation, enhance_subtitles, translate_to

class ProcessVideoRequest(BaseModel):
    video_id: str
    video_url: str
    config: ProcessingConfig

class ProcessingStatus(BaseModel):
    status: str
    message: str

class CallbackRequest(BaseModel):
    video_id: str
    step: str
    status: str
    progress: int
    error_message: Optional[str] = None
    artifact_data: Optional[dict] = None
```

#### Processing Endpoints
```python
# GET /health
# Response: {"status": "healthy", "message": "AI core is running"}

# POST /process/video
# Body: ProcessVideoRequest
# Response: {"message": "Processing started", "video_id": str}

# POST /callback/progress
# Body: CallbackRequest  
# Response: {"message": "Progress updated"}
```

## Processing Pipeline Flow

### Baseline Processing Steps
```typescript
// Simple processing steps for baseline
const PROCESSING_STEPS = {
  UPLOAD: { progress: 10, description: 'File uploaded to storage' },
  DOWNLOAD: { progress: 20, description: 'Downloading video for processing' },
  AUDIO_CONVERT: { progress: 40, description: 'Converting video to audio' },
  SUBTITLE_GENERATE: { progress: 70, description: 'Generating subtitles with AI' },
  FINAL_VIDEO: { progress: 90, description: 'Creating final video with subtitles' },
  CLEANUP: { progress: 100, description: 'Processing completed successfully' }
} as const;
```

### Clear Baseline Workflow with Artifact Upload
```
1. User uploads video via /upload endpoint
   ↓
2. Node.js saves to Supabase Storage, creates video record
   ↓  
3. Node.js immediately calls Python API to start processing
   ↓
4. Python downloads video and processes through pipeline:
   
   Step A: Extract audio from video
   - Python creates audio.wav file locally
   - Python calls POST /internal/upload-artifact with audio file
   - Node.js uploads to Supabase Storage, creates artifact record
   - Node.js returns Supabase URL to Python
   - Python deletes local audio file
   
   Step B: Generate subtitles with AI model  
   - Python creates subtitles.srt and subtitles.json files
   - Python calls /internal/upload-artifact for each subtitle file
   - Node.js uploads both files, creates artifact records
   - Python deletes local subtitle files
   
   Step C: Create final video with embedded subtitles
   - Python creates final_video.mp4 with subtitles
   - Python calls /internal/upload-artifact with final video
   - Node.js uploads video, creates artifact record
   - Python deletes local final video file
   ↓
5. After each step, Python calls Node.js callback with progress updates
   ↓
6. Node.js updates video record with progress percentage
   ↓
7. User checks /status endpoint for real-time progress and artifact URLs
   ↓
8. User downloads final video and subtitle files when complete
   ↓
9. Python cleans up remaining temporary files
```

#### Node.js Artifact Upload Endpoint
```typescript
// routes/internal.ts - Internal endpoints for Python to call
import multer from 'multer';
import { supabase } from '../lib/supabase';

const upload = multer({ storage: multer.memoryStorage() });

// Internal endpoint for Python to upload artifacts
app.post('/internal/upload-artifact', upload.single('file'), async (req, res) => {
  try {
    const { videoId, artifactType } = req.body;
    const file = req.file;

    if (!file || !videoId || !artifactType) {
      return res.status(400).json({ 
        error: 'Missing required fields: file, videoId, artifactType' 
      });
    }

    // Generate unique filename
    const fileName = `${videoId}/${artifactType.toLowerCase()}_${Date.now()}.${getFileExtension(artifactType)}`;

    // Upload to Supabase Storage
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('artifacts')
      .upload(fileName, file.buffer, {
        contentType: file.mimetype,
        upsert: false
      });

    if (uploadError) {
      throw new Error(`Upload failed: ${uploadError.message}`);
    }

    // Get public URL
    const { data: { publicUrl } } = supabase.storage
      .from('artifacts')
      .getPublicUrl(fileName);

    // Create artifact record in database
    const artifact = await prisma.artifact.create({
      data: {
        videoId,
        type: artifactType as ArtifactType,
        supabaseUrl: publicUrl,
        fileSize: file.size
      }
    });

    console.log(`Artifact uploaded: ${artifactType} for video ${videoId}`);

    res.json({
      success: true,
      artifactId: artifact.id,
      supabaseUrl: publicUrl,
      fileSize: file.size
    });

  } catch (error) {
    console.error('Artifact upload error:', error);
    res.status(500).json({ 
      error: 'Failed to upload artifact',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

function getFileExtension(artifactType: string): string {
  const extensions: Record<string, string> = {
    'AUDIO': 'wav',
    'SUBTITLES_SRT': 'srt',
    'SUBTITLES_JSON': 'json',
    'FINAL_VIDEO': 'mp4'
  };
  return extensions[artifactType] || 'bin';
}
```

## Simple Direct Processing

### Node.js Direct Processing (TypeScript)
```typescript
// services/videoProcessor.ts
import axios from 'axios';
import { prisma } from '../lib/prisma';

class SimpleVideoProcessor {
  
  async processVideo(videoId: string): Promise<void> {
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
          currentStep: 'Starting processing...'
        }
      });

      console.log(`Starting processing for video: ${videoId}`);

      // Call Python API directly
      const response = await axios.post(
        `${process.env.PYTHON_API_URL}/process/video`,
        {
          video_id: videoId,
          video_url: video.supabaseUrl,
          config: video.processingConfig || {}
        },
        { 
          timeout: 30 * 60 * 1000 // 30 minutes timeout
        }
      );

      console.log(`Processing initiated for video: ${videoId}`);

    } catch (error) {
      console.error(`Failed to process video ${videoId}:`, error);
      
      // Update video with error
      await prisma.video.update({
        where: { id: videoId },
        data: {
          status: 'FAILED',
          errorMessage: error instanceof Error ? error.message : 'Unknown error'
        }
      });
      
      throw error;
    }
  }

  async updateProgress(
    videoId: string, 
    step: string, 
    progress: number, 
    artifactData?: any
  ): Promise<void> {
    try {
      // Update video progress
      await prisma.video.update({
        where: { id: videoId },
        data: {
          progress,
          currentStep: step,
          updatedAt: new Date()
        }
      });

      // Create artifact record if provided
      if (artifactData) {
        await prisma.artifact.create({
          data: {
            videoId,
            type: artifactData.type,
            supabaseUrl: artifactData.supabaseUrl,
            fileSize: artifactData.fileSize
          }
        });
      }

      // Mark as completed if progress is 100
      if (progress >= 100) {
        await prisma.video.update({
          where: { id: videoId },
          data: {
            status: 'COMPLETED',
            currentStep: 'Processing completed successfully'
          }
        });
      }

      console.log(`Updated progress for video ${videoId}: ${progress}% - ${step}`);

    } catch (error) {
      console.error(`Failed to update progress for video ${videoId}:`, error);
      throw error;
    }
  }
}

export const videoProcessor = new SimpleVideoProcessor();
```

### Updated Upload Endpoint
```typescript
// routes/video.ts
app.post('/video/upload', authenticateUser, upload.single('video'), async (req, res) => {
  try {
    const file = req.file;
    const userId = req.user.id;
    const config = req.body.config ? JSON.parse(req.body.config) : {};

    if (!file) {
      return res.status(400).json({ error: 'No video file provided' });
    }

    // Upload to Supabase Storage
    const fileName = `${userId}/${Date.now()}-${file.originalname}`;
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('videos')
      .upload(fileName, file.buffer);

    if (uploadError) {
      throw new Error(`Upload failed: ${uploadError.message}`);
    }

    // Get public URL
    const { data: { publicUrl } } = supabase.storage
      .from('videos')
      .getPublicUrl(fileName);

    // Create video record
    const video = await prisma.video.create({
      data: {
        userId,
        filename: file.originalname,
        fileSize: file.size,
        supabaseUrl: publicUrl,
        processingConfig: config,
        status: 'UPLOADED',
        progress: 10
      }
    });

    // Start processing immediately (non-blocking)
    videoProcessor.processVideo(video.id).catch(error => {
      console.error('Processing failed:', error);
    });

    res.json({
      videoId: video.id,
      status: 'uploaded',
      message: 'Video uploaded successfully, processing started'
    });

  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'Upload failed' });
  }
});
```

## Configuration Management

### Baseline Configuration
```typescript
// config/processing.config.ts
export const DEFAULT_PROCESSING_CONFIG: ProcessingConfig = {
  subtitleFormat: 'both',         // Generate both .srt and .json
  videoOutput: 'soft',            // Soft subtitles by default
  // Future features will be added here
};

export const SYSTEM_LIMITS = {
  maxFileSize: 50 * 1024 * 1024, // 50MB default
  supportedFormats: ['mp4', 'mov', 'avi', 'mkv'],
  processingTimeoutMs: 30 * 60 * 1000, // 30 minutes
} as const;
```

## Simple Error Handling

### Basic Error Handling Strategy
```typescript
// services/errorHandler.ts
export class SimpleErrorHandler {
  
  static async handleProcessingError(
    videoId: string,
    error: Error
  ): Promise<void> {
    console.error(`Processing error for video ${videoId}:`, error.message);
    
    // Update video record with error
    await prisma.video.update({
      where: { id: videoId },
      data: {
        status: 'FAILED',
        errorMessage: error.message,
        progress: 0,
        currentStep: 'Processing failed',
        updatedAt: new Date()
      }
    });
  }

  static async handleUploadError(
    error: Error,
    context: string
  ): Promise<void> {
    console.error(`Upload error in ${context}:`, error.message);
    // Basic error logging - can be enhanced with monitoring services later
  }
}
```

### Progress Callback Handler
```typescript
// routes/callbacks.ts
app.post('/callback/progress', async (req, res) => {
  try {
    const { video_id, step, status, progress, error_message, artifact_data } = req.body;

    if (status === 'failed') {
      // Handle error
      await SimpleErrorHandler.handleProcessingError(
        video_id, 
        new Error(error_message || 'Unknown processing error')
      );
    } else {
      // Update progress
      await videoProcessor.updateProgress(
        video_id,
        step,
        progress,
        artifact_data
      );
    }

    res.json({ message: 'Callback processed successfully' });

  } catch (error) {
    console.error('Callback error:', error);
    res.status(500).json({ error: 'Callback processing failed' });
  }
});
```

## Deployment Configuration

### Development Environment
```yaml
# docker-compose.yml
version: '3.8'

services:
  node-backend:
    build: 
      context: ./node-backend
      dockerfile: Dockerfile
    ports:
      - "3000:3000"
    environment:
      - DATABASE_URL=${DATABASE_URL}
      - SUPABASE_URL=${SUPABASE_URL}
      - SUPABASE_ANON_KEY=${SUPABASE_ANON_KEY}
      - PYTHON_API_URL=http://python-core:8000
      - NODE_ENV=development
    depends_on:
      - python-core
    volumes:
      - ./node-backend:/app
      - /app/node_modules

  python-core:
    build:
      context: ./python-core
      dockerfile: Dockerfile
    ports:
      - "8000:8000"
    environment:
      - NODE_API_URL=http://node-backend:3000
      - PYTHON_ENV=development
    volumes:
      - ./python-core:/app
      - /tmp:/tmp/processing

# No Redis needed - using database-based queue

networks:
  default:
    name: subtitle-generation
```

### Environment Variables
```bash
# .env files for each service
# node-backend/.env
DATABASE_URL="postgresql://user:pass@localhost:5432/subtitle_db"
SUPABASE_URL="https://your-project.supabase.co"
SUPABASE_ANON_KEY="your-anon-key"
SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"
PYTHON_API_URL="http://localhost:8000"
JWT_SECRET="your-jwt-secret"
PORT=3000

# python-core/.env  
NODE_API_URL="http://localhost:3000"
OPENAI_API_KEY="your-openai-key"  # Example - TBD
MAX_CONCURRENT_JOBS=3
TEMP_DIR="/tmp/subtitle_processing"
```

## Implementation Phases

### Phase 1: Core Baseline (Week 1-2)
**Goal**: Get basic end-to-end flow working
- [x] Set up Node.js TypeScript backend with Express
- [x] Configure Prisma with simplified schema (User, Video, Artifact)
- [x] Implement user authentication with Supabase
- [x] Set up Python FastAPI core with basic health endpoint
- [x] Create video upload endpoint with Supabase Storage
- [x] Implement direct processing call (no queue)

### Phase 2: Basic Processing Pipeline (Week 3-4) 
**Goal**: Complete the subtitle generation workflow
- [ ] Implement Python video download from Supabase
- [ ] Add audio extraction using FFmpeg
- [ ] Integrate basic subtitle generation (Whisper or similar)
- [ ] Create final video with embedded subtitles
- [ ] Add progress tracking with callback system
- [ ] Implement artifact upload and storage
- [ ] Add basic error handling

### Phase 3: Polish & Testing (Week 5-6)
**Goal**: Make the baseline robust and user-friendly
- [ ] Add comprehensive error handling and user feedback
- [ ] Implement proper file cleanup and temp file management  
- [ ] Add video format validation and size limits
- [ ] Create user-friendly status and download endpoints
- [ ] Add basic logging and monitoring
- [ ] Write tests for critical paths

### Phase 4: Enhanced Features (Week 7+)
**Goal**: Add advanced functionality
- [ ] Implement queue management for concurrent processing
- [ ] Add vocal separation capability
- [ ] Integrate LLM for subtitle enhancement
- [ ] Add translation functionality
- [ ] Create batch processing capabilities
- [ ] Add advanced monitoring and analytics

### Future Enhancements
- **UI Frontend**: React/Next.js interface
- **Advanced AI**: Custom model integration
- **Real-time Updates**: WebSocket notifications
- **API Management**: Rate limiting, analytics
- **Scaling**: Horizontal scaling, load balancing

## Future Considerations

### Scalability Improvements
- **Horizontal Scaling**: Multiple Node.js instances with shared database queue
- **Resource Optimization**: GPU acceleration for AI processing
- **Caching Layer**: Redis for frequently accessed data
- **Message Queue**: Consider Bull/Redis for very high throughput

### Advanced Features  
- **Real-time Updates**: WebSocket connections for live progress
- **Batch Processing**: Process multiple videos simultaneously
- **API Analytics**: Track usage patterns and performance metrics
- **Custom Models**: Allow users to upload custom AI models

This architecture provides a solid, scalable foundation that separates concerns effectively while maintaining simplicity and avoiding unnecessary complexity like Redis caching until actually needed.