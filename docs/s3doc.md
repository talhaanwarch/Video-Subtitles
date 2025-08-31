# S3 Migration: On-Demand Signed URLs Implementation

## Problem Statement

### Current Limitation
- **Supabase Storage**: 50MB file size limit (current implementation in `backend/services/storage.ts`)
- **Our Use Case**: Video processing requiring larger files
- **Impact**: Cannot handle typical video files that exceed 50MB
- **Current Implementation**: Uses public URLs stored in database (`supabaseUrl`, `supabasePath`)

### Why S3?
- **Scalability**: No practical file size limits
- **Cost Effective**: Pay-per-use pricing model
- **Reliability**: 99.999999999% (11 9's) durability
- **Integration**: AWS S3 SDK already installed (`@aws-sdk/client-s3` in `package.json`)

## Solution Overview: On-Demand Signed URLs

### Core Concept
Instead of storing public URLs in database, we generate **temporary signed URLs** on-demand when users need to access their files.

### How It Works
```
1. User uploads file → Stored in private S3 bucket
2. Database stores S3 key (not URL) 
3. When user needs access → Generate fresh signed URL
4. User gets temporary URL valid for 1 hour
5. Direct access to S3 (no server bandwidth used)
```

### Security Model
- **S3 Bucket**: Completely private (no public access)
- **Access Control**: Through our authentication system
- **Temporary URLs**: Auto-expire after defined period
- **User Ownership**: Verified before URL generation

## Technical Implementation

### 1. S3 Service Layer

**Create new file**: `backend/services/s3Service.ts`

```typescript
// services/s3Service.ts
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../config/env.js';

export class S3Service {
  private client: S3Client;
  private bucketName: string;

  constructor() {
    if (!env.AWS_ACCESS_KEY_ID || !env.AWS_SECRET_ACCESS_KEY || !env.AWS_REGION || !env.AWS_S3_BUCKET_NAME) {
      throw new Error('AWS S3 configuration is required: AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_REGION, AWS_S3_BUCKET_NAME');
    }

    this.bucketName = env.AWS_S3_BUCKET_NAME;
    this.client = new S3Client({
      region: env.AWS_REGION,
      credentials: {
        accessKeyId: env.AWS_ACCESS_KEY_ID,
        secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
      },
    });
  }

  // Upload file to S3
  async uploadFile(file: Express.Multer.File, key: string): Promise<string> {
    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: key,
      Body: file.buffer,
      ContentType: file.mimetype,
    });

    await this.client.send(command);
    return key; // Return S3 key instead of URL
  }

  // Generate signed URL for downloading
  async getSignedUrl(key: string, expiresIn = 3600): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.bucketName,
      Key: key,
    });

    return await getSignedUrl(this.client, command, { expiresIn });
  }

  // Delete file from S3
  async deleteFile(key: string): Promise<void> {
    const command = new DeleteObjectCommand({
      Bucket: this.bucketName,
      Key: key,
    });

    await this.client.send(command);
  }
}
```

### 2. Updated Storage Service

**Replace existing file**: `backend/services/storage.ts` - S3-only implementation

```typescript
// services/storage.ts (S3-only)
import { S3Service } from './s3Service.js';
import { ArtifactType } from '../types/prisma.js';

export class StorageService {
    private s3Service: S3Service;

    constructor() {
        // S3 is now required
        this.s3Service = new S3Service();
    }

    /**
     * Upload any file to S3 storage
     */
    async uploadFile(file: Express.Multer.File, filePath: string) {
        const s3Key = await this.s3Service.uploadFile(file, filePath);
        
        return {
            path: s3Key,
            url: null, // No URLs stored - use signed URLs on demand
        };
    }

    /**
     * Generate signed URL when needed
     */
    async getSignedUrl(s3Key: string): Promise<string> {
        return await this.s3Service.getSignedUrl(s3Key);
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
            'VOCALS': 'wav',
            'SUBTITLES_SRT': 'srt',
            'SUBTITLES_JSON': 'json',
            'SUBTITLES_SRT_ENHANCED': 'srt',
            'SUBTITLES_JSON_ENHANCED': 'json',
            'SUBTITLES_SRT_TRANSLATED': 'srt',
            'SUBTITLES_JSON_TRANSLATED': 'json',
            'FINAL_VIDEO': 'mp4'
        };
        return extensions[artifactType] || 'bin';
    }

    async deleteFile(s3Key: string) {
        await this.s3Service.deleteFile(s3Key);
    }
}
```

### 3. New API Endpoints

**Add to existing file**: `backend/routes/video.ts`

```typescript
// routes/video.ts (Add these new endpoints)

// Get signed URL for video access
router.get('/:id/url', authMiddleware, async (req: Request, res: Response) => {
  const authReq = req as AuthRequest;
  try {
    const { id } = req.params;

    // Verify user owns this video
    const video = await prisma.video.findFirst({
      where: {
        id: id,
        userId: authReq.user.id
      }
    });

    if (!video) {
      return res.status(404).json({ message: 'Video not found' });
    }

    // Use s3Key from database
    const signedUrl = await storageService.getSignedUrl(video.s3Key);

    res.json({
      url: signedUrl,
      expiresAt: new Date(Date.now() + 3600 * 1000).toISOString() // 1 hour
    });

  } catch (error) {
    console.error('Signed URL generation error:', error);
    res.status(500).json({ error: 'Failed to generate access URL' });
  }
});

// Get signed URL for artifact access
router.get('/artifact/:id/url', authMiddleware, async (req: Request, res: Response) => {
  const authReq = req as AuthRequest;
  try {
    const { id } = req.params;

    // Verify user owns this artifact (through video ownership)
    const artifact = await prisma.artifact.findFirst({
      where: {
        id: id,
        video: {
          userId: authReq.user.id
        }
      }
    });

    if (!artifact) {
      return res.status(404).json({ message: 'Artifact not found' });
    }

    // Use s3Key from database
    const signedUrl = await storageService.getSignedUrl(artifact.s3Key);

    res.json({
      url: signedUrl,
      expiresAt: new Date(Date.now() + 3600 * 1000).toISOString()
    });

  } catch (error) {
    console.error('Signed URL generation error:', error);
    res.status(500).json({ error: 'Failed to generate access URL' });
  }
});
```

### 4. Database Schema Changes

**Replace**: `backend/prisma/schema.prisma` - Clean S3-only schema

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
  
  // S3 storage - no more Supabase fields
  s3Key           String      @map("s3_key")
  
  status          VideoStatus @default(UPLOADED)
  progress        Int         @default(0)
  currentStep     String?     @map("current_step")
  errorMessage    String?     @map("error_message")
  processingConfig Json?      @map("processing_config")
  createdAt       DateTime    @default(now()) @map("created_at")
  updatedAt       DateTime    @updatedAt @map("updated_at")
  
  // Relations
  user            User             @relation(fields: [userId], references: [id], onDelete: Cascade)
  artifacts       Artifact[]
  aiContent       VideoAiContent?
  
  @@map("videos")
}

model Artifact {
  id           String       @id @default(uuid())
  videoId      String       @map("video_id")
  type         ArtifactType
  
  // S3 storage - no more Supabase fields
  s3Key        String       @map("s3_key")
  
  fileSize     Int?         @map("file_size")
  createdAt    DateTime     @default(now()) @map("created_at")
  
  // Relations
  video        Video        @relation(fields: [videoId], references: [id], onDelete: Cascade)
  
  @@map("artifacts")
}

model VideoAiContent {
  id            String   @id @default(uuid())
  videoId       String   @unique @map("video_id")
  aiTitle       String?  @map("ai_title")
  aiSummary     String?  @map("ai_summary")
  subtitlesText String?  @map("subtitles_text")
  createdAt     DateTime @default(now()) @map("created_at")
  updatedAt     DateTime @updatedAt @map("updated_at")
  
  // Relations
  video         Video    @relation(fields: [videoId], references: [id], onDelete: Cascade)
  
  @@map("video_ai_content")
}

enum VideoStatus {
  UPLOADED
  PROCESSING
  COMPLETED
  FAILED
}

enum ArtifactType {
  AUDIO
  VOCALS

  SUBTITLES_SRT
  SUBTITLES_JSON
  
  SUBTITLES_SRT_ENHANCED
  SUBTITLES_JSON_ENHANCED
  SUBTITLES_SRT_TRANSLATED
  SUBTITLES_JSON_TRANSLATED
  
  FINAL_VIDEO
}
```

#### Database Reset Commands
```bash
# Reset and recreate database with new schema
npx prisma db push --force-reset
npx prisma generate
```

### 5. Updated Upload Flow

**Modify existing**: `backend/routes/video.ts` upload endpoint

```typescript
// Updated upload endpoint - S3-only version
router.post("/upload", authMiddleware, artifactUpload.single("video"), async (req: Request, res: Response, next: NextFunction) => {
  const authReq = req as AuthRequest;
  try {
    const { title, description, config }: UploadVideoRequest = req.body;
    
    // ... existing config parsing code from lines 35-51 ...

    if (!authReq.file) {
      return res.status(400).json({ message: "Video file is required" });
    }

    const videoId = randomUUID();
    
    // Build S3 key and upload to S3
    const filePath = storageService.buildVideoPath(authReq.user.id, videoId, authReq.file.originalname);
    const { path } = await storageService.uploadFile(authReq.file, filePath);

    let duration = 0;

    // Create video record with S3 key
    const video = await prisma.video.create({
      data: {
        id: videoId,
        title,
        description: description || null,
        fileName: authReq.file.originalname,
        fileSize: authReq.file.size,
        mimeType: authReq.file.mimetype,
        duration,
        s3Key: path, // Store S3 key only
        userId: authReq.user.id,
        processingConfig: finalConfig,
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
    videoProcessor.startProcessing(videoId, finalConfig).catch((error: unknown) => {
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
      // No direct URL in response - use signed URL endpoint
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
```

## Frontend Integration

### Request Flow
```javascript
// When frontend needs to access a video/artifact:

// 1. Request signed URL
const response = await fetch(`/api/video/${videoId}/url`, {
  headers: { 'Authorization': `Bearer ${token}` }
});

const { url, expiresAt } = await response.json();

// 2. Use signed URL directly
videoElement.src = url;
// or
window.open(url); // For downloads
```

### Caching Strategy (Optional)
```javascript
// Frontend can cache URLs until expiry
const urlCache = new Map();

async function getVideoUrl(videoId) {
  const cached = urlCache.get(videoId);
  
  if (cached && new Date() < new Date(cached.expiresAt)) {
    return cached.url;
  }
  
  // Generate new URL
  const response = await fetch(`/api/video/${videoId}/url`);
  const data = await response.json();
  
  urlCache.set(videoId, data);
  return data.url;
}
```

## Benefits Achieved

### ✅ **Scalability**
- No file size limitations (S3 handles files up to 5TB)
- Handle large video files without issues

### ✅ **Security** 
- S3 bucket completely private
- Access controlled through authentication
- Temporary URLs prevent unauthorized sharing
- User ownership verified before access

### ✅ **Performance**
- Direct client-to-S3 access (no server bandwidth)
- Fast downloads/streaming
- No server resource usage for file serving

### ✅ **Cost Efficiency**
- Pay only for S3 storage and transfer
- No server bandwidth costs
- Cheaper than proxy approaches

### ✅ **Reliability**
- 99.999999999% S3 durability
- AWS global infrastructure
- Built-in redundancy

### ✅ **User Experience**
- Users always have access to their content
- Fresh URLs generated on demand
- No "expired link" issues for regular usage

## Implementation Roadmap - Simplified Clean Slate Approach

### Phase 1: Infrastructure Setup ✅ 
1. ✅ **S3 bucket created** with private access policy
2. ✅ **AWS credentials** configured in environment (`backend/config/env.ts`)
3. ✅ **AWS S3 SDK installed** (`@aws-sdk/client-s3` in `package.json`)

### Phase 2: Code Implementation
4. **Create S3Service class** - `backend/services/s3Service.ts`
5. **Replace StorageService** - Clean S3-only `backend/services/storage.ts`
6. **Update Database Schema** - Clean S3-only `backend/prisma/schema.prisma`
7. **Reset Database** - `npx prisma db push --force-reset`

### Phase 3: API Development  
8. **Add signed URL endpoints** - New routes in `backend/routes/video.ts`
9. **Update upload endpoint** - Modify to use s3Key only
10. **Update other endpoints** - Remove supabaseUrl references

### Phase 4: Testing & Deployment
11. **Configure AWS credentials** in `.env`
12. **Test upload flow** with S3 integration
13. **Test signed URL generation** and expiry
14. **Verify user authentication** and ownership checks

### Quick Implementation Commands
```bash
# Backend setup
cd backend

# 1. Update environment variables (required)
# Add AWS credentials to .env

# 2. Reset database with new schema
npx prisma db push --force-reset
npx prisma generate

# 3. Start backend (will fail without AWS config)
npm run dev

# 4. Test endpoints (after implementing)
curl -H "Authorization: Bearer <token>" http://localhost:4000/api/video/<id>/url
```

### Files to Create/Modify
- ✅ **Create**: `backend/services/s3Service.ts`
- ✅ **Replace**: `backend/services/storage.ts`
- ✅ **Replace**: `backend/prisma/schema.prisma`
- ✅ **Update**: `backend/routes/video.ts` (add 2 new endpoints, modify upload)
- ✅ **Update**: `backend/.env` (add AWS credentials)

No data migration needed since database can be reset!

## Trade-offs Considered

### ✅ **Chosen: On-Demand Signed URLs**
- **Pros**: Simple, secure, performant, cost-effective
- **Cons**: Requires frontend to request URL before access

### ❌ **Alternative: Proxy Streaming**
- **Pros**: More control, simpler frontend
- **Cons**: Uses server bandwidth, higher latency, more complexity

### ❌ **Alternative: Public S3 with Authentication**
- **Pros**: Direct access
- **Cons**: Security risk, harder to control access

## Configuration Requirements

### Environment Variables
**Update**: `backend/.env.example` and your actual `.env`

```bash
# Existing variables...
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_KEY=
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/video-subtitle"
PORT=4000
NODE_ENV=development
PYTHON_API_URL="http://localhost:8000"

# S3 Configuration (all required for S3 to work)
AWS_ACCESS_KEY_ID=your_access_key
AWS_SECRET_ACCESS_KEY=your_secret_key  
AWS_REGION=us-east-1
AWS_S3_BUCKET_NAME=video-subtitles-ai
```

**Environment Variable Validation**: Already implemented in `backend/config/env.ts:17-21`

### S3 Bucket Policy (Already configured)
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:GetObject", 
        "s3:ListBucket",
        "s3:PutObjectAcl"
      ],
      "Resource": [
        "arn:aws:s3:::video-subtitles-ai",
        "arn:aws:s3:::video-subtitles-ai/*"
      ]
    }
  ]
}
```

## Success Metrics

- ✅ **File Size**: Support videos > 50MB  
- ✅ **Security**: No unauthorized access to files
- ✅ **Performance**: Direct S3 access speeds
- ✅ **Reliability**: 99.9% uptime for URL generation
- ✅ **Cost**: Lower than current Supabase + bandwidth costs

---

**This approach provides a robust, scalable, and secure solution for handling large video files while maintaining user access control and optimal performance.**