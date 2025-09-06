# Background Upload System Documentation

## Overview

This document describes the background upload system implemented to prevent API timeouts during video file uploads. The system uses Redis-backed queues to handle uploads asynchronously, providing immediate API responses while processing uploads in the background.

## Problem Solved

Previously, the video upload endpoint was blocking - it would:
1. Wait for S3 upload to complete (30+ seconds for large files)
2. Create database records
3. Start video processing
4. Only then return a response

This caused API timeouts and poor user experience for large video files.

## Architecture

### Components

1. **Upload Endpoint** (`routes/video.ts`): Accepts uploads, saves temp files, queues jobs
2. **Redis Queue** (`lib/queue.ts`): Manages background job processing
3. **Upload Worker** (`workers/uploadWorker.ts`): Processes uploads to S3
4. **Storage Services** (`services/storage.ts`, `services/s3Service.ts`): Handle S3 operations

### Data Flow

```
Client Upload → API Endpoint → Temp File → Redis Queue → Worker → S3 Upload → Processing
     ↓              ↓            ↓           ↓          ↓         ↓          ↓
Immediate      Save to       Queue Job    Process    Upload    Clean      Start
Response       /tmp          with Path    Job        to S3     Temp       Processing
```

## Implementation Details

### 1. Upload Endpoint Changes

**File**: `routes/video.ts`

- **Immediate Response**: Returns video ID and `QUEUED` status immediately
- **Temp File Storage**: Saves uploaded files to `tmp/` directory
- **Queue Job**: Adds upload job to Redis queue with temp file path

```typescript
// Save file temporarily to disk
const tempFilePath = join(tempDir, `${videoId}_${authReq.file.originalname}`);
writeFileSync(tempFilePath, authReq.file.buffer);

// Queue upload job
await uploadQueue.add('upload', {
  videoId,
  userId: authReq.user.id,
  tempFilePath,
  originalName: authReq.file.originalname,
  mimeType: authReq.file.mimetype,
  fileSize: authReq.file.size,
  config: finalConfig
});
```

### 2. Redis Queue Configuration

**File**: `lib/queue.ts`

- **Bull Queue**: Uses Bull.js for reliable job processing
- **Redis Connection**: Configurable Redis connection settings
- **Retry Logic**: 3 attempts with exponential backoff
- **Job Management**: Auto-cleanup of completed/failed jobs

```typescript
export const uploadQueue = new Bull('video upload', {
  redis: redisConfig,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: 10,
    removeOnFail: 5,
  }
});
```

### 3. Upload Worker

**File**: `workers/uploadWorker.ts`

- **File Processing**: Reads temp files from disk
- **S3 Upload**: Uploads to S3 using buffer method
- **Status Updates**: Real-time progress updates in database
- **Cleanup**: Removes temp files after successful upload
- **Error Handling**: Updates status to FAILED on errors

```typescript
uploadQueue.process('upload', async (job: Job<UploadJobData>) => {
  // Update status to UPLOADING
  await prisma.video.update({
    where: { id: videoId },
    data: { status: 'UPLOADING', progress: 0 }
  });

  // Read and upload file
  const fileBuffer = readFileSync(tempFilePath);
  const { path } = await storageService.uploadBuffer(fileBuffer, filePath, mimeType);
  
  // Cleanup temp file
  unlinkSync(tempFilePath);
  
  // Start processing
  await videoProcessor.startProcessing(videoId, config);
});
```

### 4. Enhanced Storage Service

**Files**: `services/storage.ts`, `services/s3Service.ts`

Added `uploadBuffer()` method to handle direct buffer uploads:

```typescript
async uploadBuffer(buffer: Buffer, key: string, mimeType: string): Promise<string> {
  const command = new PutObjectCommand({
    Bucket: this.bucketName,
    Key: key,
    Body: buffer,
    ContentType: mimeType,
  });
  
  await this.client.send(command);
  return key;
}
```

## Database Schema Updates

### VideoStatus Enum

Added new status values to track upload progress:

```prisma
enum VideoStatus {
  QUEUED      // Job queued for processing
  UPLOADING   // Currently uploading to S3
  UPLOADED    // Upload complete
  PROCESSING  // Video processing started
  COMPLETED   // All processing complete
  FAILED      // Upload or processing failed
}
```

## Status Flow

1. **QUEUED**: Upload job queued, temp file saved
2. **UPLOADING**: Worker started, uploading to S3
3. **PROCESSING**: S3 upload complete, video processing started
4. **COMPLETED**: All processing finished successfully
5. **FAILED**: Error occurred during upload or processing

## Running the System

### Development

```bash
# Terminal 1 - API Server
npm run dev

# Terminal 2 - Background Worker
npm run dev:worker
```

### Production

```bash
# API Server
npm run start

# Background Worker (separate process/container)
npm run start:worker
```

## Configuration

### Environment Variables

```bash
# Redis Configuration
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=optional

# AWS S3 Configuration
AWS_ACCESS_KEY_ID=your_key
AWS_SECRET_ACCESS_KEY=your_secret
AWS_REGION=us-east-1
AWS_S3_BUCKET_NAME=your_bucket
```

## Benefits

1. **No API Timeouts**: Immediate response regardless of file size
2. **Better UX**: Users get instant feedback with progress tracking
3. **Reliability**: Redis persistence ensures uploads survive server restarts
4. **Scalability**: Multiple workers can process uploads concurrently
5. **Error Handling**: Automatic retries with exponential backoff
6. **Resource Management**: Temp files automatically cleaned up

## Monitoring

### Queue Status

Check queue status programmatically:

```typescript
const waiting = await uploadQueue.getWaiting();
const active = await uploadQueue.getActive();
const completed = await uploadQueue.getCompleted();
const failed = await uploadQueue.getFailed();
```

### Video Status

Use existing status endpoint to track individual uploads:

```http
GET /api/video/status/:videoId
```

Returns current status, progress, and error messages.

## Troubleshooting

### Common Issues

1. **Redis Connection**: Ensure Redis server is running and accessible
2. **Temp Directory**: `/tmp` directory must be writable
3. **AWS Credentials**: Verify S3 access permissions
4. **Worker Process**: Ensure worker is running alongside API server

### Debugging

Enable debug logging:

```typescript
// In worker
console.log('Processing upload job:', job.id, job.data.videoId);
```

Check Redis queue:

```bash
redis-cli
> KEYS bull:video upload:*
> HGETALL "bull:video upload:job_id"
```

## Future Enhancements

1. **Progress Tracking**: Real-time upload progress via WebSocket
2. **Priority Queues**: Premium users get faster processing
3. **Horizontal Scaling**: Multiple worker instances
4. **Health Monitoring**: Queue metrics and alerting
5. **File Validation**: Virus scanning and format validation