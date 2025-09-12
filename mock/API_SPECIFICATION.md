# Video Subtitles Mock API Specification

## Overview

This is a mock API server for the Video Subtitles application frontend development. It simulates all the backend functionality without requiring the actual backend services, databases, or external integrations.

**Base URL:** `http://localhost:3001`

## Getting Started

### Installation & Setup

```bash
cd mock
npm install
npm start
```

The server will start on port 3001 by default. You can change the port using the `PORT` environment variable.

### Health Check

```bash
GET /health
```

Response:
```json
{
  "status": "OK",
  "message": "Mock API server is running"
}
```

## Authentication

All endpoints (except auth endpoints) require a Bearer token in the Authorization header:
```
Authorization: Bearer <token>
```

The mock server accepts any token that starts with "Bearer " for authenticated endpoints.

### Register User

```bash
POST /auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123",
  "name": "John Doe"
}
```

**Success Response (201):**
```json
{
  "response": {
    "user": {
      "id": "uuid-string",
      "email": "user@example.com",
      "name": "John Doe",
      "createdAt": "2024-01-01T00:00:00.000Z"
    },
    "accessToken": "mock-access-token-1234567890",
    "refreshToken": "mock-refresh-token-1234567890"
  }
}
```

**Error Response (400):**
```json
{
  "message": "User already exists"
}
```

### Login User

```bash
POST /auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123"
}
```

**Success Response (200):**
```json
{
  "response": {
    "user": {
      "id": "uuid-string",
      "email": "user@example.com",
      "name": "John Doe",
      "createdAt": "2024-01-01T00:00:00.000Z"
    },
    "accessToken": "mock-access-token-1234567890",
    "refreshToken": "mock-refresh-token-1234567890"
  }
}
```

### Logout User

```bash
POST /auth/logout
Authorization: Bearer <token>
```

**Success Response (200):**
```json
{
  "message": "Logged out successfully"
}
```

### Get Current User

```bash
GET /auth/me
Authorization: Bearer <token>
```

**Success Response (200):**
```json
{
  "user": {
    "id": "uuid-string",
    "email": "user@example.com",
    "name": "John Doe",
    "createdAt": "2024-01-01T00:00:00.000Z"
  }
}
```

## Video Management

### Upload Video/Audio

```bash
POST /video/upload
Authorization: Bearer <token>
Content-Type: multipart/form-data

Form Data:
- video: File (video file) OR audio: File (audio file)
- title: string (required)
- description: string (optional)
- config: JSON string (optional processing configuration)
```

**Success Response (201):**
```json
{
  "id": "video-uuid",
  "title": "My Video",
  "description": "Video description",
  "fileName": "sample.mp4",
  "fileSize": 1048576,
  "mimeType": "video/mp4",
  "duration": 120,
  "status": "UPLOADING",
  "progress": 0,
  "currentStep": "Uploading file...",
  "createdAt": "2024-01-01T00:00:00.000Z",
  "user": {
    "id": "user-uuid",
    "name": "John Doe"
  }
}
```

**Processing Statuses:**
- `UPLOADING` → `UPLOADED` → `PROCESSING` → `COMPLETED` or `FAILED`

The mock server automatically simulates the processing progression with realistic delays.

### Get Video Status

```bash
GET /video/status/:videoId
Authorization: Bearer <token>
```

**Success Response (200):**
```json
{
  "id": "video-uuid",
  "status": "PROCESSING",
  "progress": 75,
  "currentStep": "Generating subtitles...",
  "errorMessage": null,
  "artifacts": [
    {
      "id": "artifact-uuid",
      "type": "SUBTITLES_SRT",
      "fileSize": 5432,
      "executionTimeMinutes": 1.5,
      "createdAt": "2024-01-01T00:05:00.000Z"
    }
  ]
}
```

### List User Videos

```bash
GET /video/list
Authorization: Bearer <token>
```

**Success Response (200):**
```json
{
  "videos": [
    {
      "id": "video-uuid",
      "title": "My Video",
      "fileName": "sample.mp4",
      "status": "COMPLETED",
      "progress": 100,
      "currentStep": "Processing completed",
      "createdAt": "2024-01-01T00:00:00.000Z",
      "artifactCount": 3
    }
  ]
}
```

### Get Paginated Videos with Artifacts

```bash
GET /video/artifacts?page=1&limit=10
Authorization: Bearer <token>
```

**Success Response (200):**
```json
{
  "videos": [
    {
      "id": "video-uuid",
      "title": "My Video",
      "artifacts": [
        {
          "id": "artifact-uuid",
          "type": "SUBTITLES_SRT"
        }
      ]
    }
  ],
  "pagination": {
    "currentPage": 1,
    "totalPages": 5,
    "totalCount": 50,
    "limit": 10,
    "hasNext": true,
    "hasPrevious": false
  }
}
```

### Get Video Access URL

```bash
GET /video/:id/url
Authorization: Bearer <token>
```

**Success Response (200):**
```json
{
  "url": "https://mock-s3-bucket.s3.amazonaws.com/videos/video-id/sample.mp4?expires=1704153600000",
  "expiresAt": "2024-01-01T01:00:00.000Z"
}
```

### Save AI Content

```bash
POST /video/:id/ai-content
Content-Type: application/json

{
  "summary": "AI-generated video summary",
  "title": "AI-generated title",
  "subtitlesText": "Full subtitle text content"
}
```

**Success Response (200):**
```json
{
  "success": true,
  "aiContentId": "content-uuid",
  "message": "AI content saved successfully"
}
```

### Get Artifact Access URL

```bash
GET /video/artifact/:id/url
Authorization: Bearer <token>
```

**Success Response (200):**
```json
{
  "url": "https://mock-s3-bucket.s3.amazonaws.com/artifacts/artifact-id/file.srt?expires=1704153600000",
  "expiresAt": "2024-01-01T01:00:00.000Z"
}
```

## Analytics

### Get Complete Analytics

```bash
GET /analytics
Authorization: Bearer <token>
```

**Success Response (200):**
```json
{
  "summary": {
    "totalCompletedTasks": 10,
    "totalVideoFileSize": 104857600,
    "totalArtifactFileSize": 52428800,
    "totalFileSize": 157286400,
    "totalDuration": 3600,
    "totalDurationFormatted": "1h",
    "averageTaskDuration": 360,
    "averageFileSize": 15728640,
    "totalArtifacts": 25
  },
  "tasks": [
    {
      "id": "video-uuid",
      "title": "My Video",
      "fileName": "sample.mp4",
      "videoFileSize": 10485760,
      "artifactFileSize": 5242880,
      "totalFileSize": 15728640,
      "duration": 360,
      "artifactCount": 3,
      "completedAt": "2024-01-01T00:10:00.000Z",
      "createdAt": "2024-01-01T00:00:00.000Z",
      "processingTime": 600000
    }
  ]
}
```

### Get Analytics Summary

```bash
GET /analytics/summary
Authorization: Bearer <token>
```

**Success Response (200):**
```json
{
  "totalCompletedTasks": 10,
  "totalVideoFileSize": 104857600,
  "totalArtifactFileSize": 52428800,
  "totalFileSize": 157286400,
  "totalDuration": 3600,
  "totalDurationFormatted": "1h",
  "averageTaskDuration": 360,
  "averageFileSize": 15728640,
  "totalArtifacts": 25
}
```

### Get Analytics by Date Range

```bash
GET /analytics/range?startDate=2024-01-01&endDate=2024-01-31
Authorization: Bearer <token>
```

**Success Response (200):**
```json
{
  "dateRange": {
    "startDate": "2024-01-01T00:00:00.000Z",
    "endDate": "2024-01-31T23:59:59.999Z"
  },
  "summary": {
    "totalCompletedTasks": 5,
    "totalVideoFileSize": 52428800,
    "totalArtifactFileSize": 26214400,
    "totalFileSize": 78643200,
    "totalDuration": 1800,
    "totalDurationFormatted": "30m",
    "totalArtifacts": 12
  }
}
```

## Callback Endpoints (Internal)

These endpoints simulate callbacks from the Python processing service.

### Update Processing Progress

```bash
POST /callback/progress
Content-Type: application/json

{
  "video_id": "video-uuid",
  "step": "Extracting audio...",
  "progress": 50,
  "error_message": null
}
```

### Upload Artifact

```bash
POST /callback/upload-artifact
Content-Type: multipart/form-data

Form Data:
- file: File (artifact file)
- video_id: string
- artifact_type: string (AUDIO, VOCALS, SUBTITLES_SRT, etc.)
- execution_time_minutes: number (optional)
```

## Data Models

### User
```typescript
{
  id: string;
  email: string;
  name: string;
  createdAt: string;
}
```

### Video
```typescript
{
  id: string;
  title: string;
  description: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  duration: number; // seconds
  status: 'UPLOADING' | 'UPLOADED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  progress: number; // 0-100
  currentStep: string | null;
  errorMessage?: string;
  createdAt: string;
  user: {
    id: string;
    name: string;
  };
}
```

### Artifact
```typescript
{
  id: string;
  videoId: string;
  type: 'AUDIO' | 'VOCALS' | 'SUBTITLES_SRT' | 'SUBTITLES_JSON' | 'SUBTITLES_SRT_ENHANCED' | 'SUBTITLES_JSON_ENHANCED' | 'SUBTITLES_SRT_TRANSLATED' | 'SUBTITLES_JSON_TRANSLATED' | 'FINAL_VIDEO' | 'SUBTITLES_SUMMARY';
  fileSize: number;
  executionTimeMinutes: number | null;
  createdAt: string;
}
```

### Processing Configuration
```typescript
{
  video?: {
    input_language?: string;
  };
  audio?: {
    separation?: {
      enabled?: boolean;
    };
  };
  asr?: {
    backend?: 'local_whisper' | 'assemblyai' | 'groq_whisper';
    whisper_model?: string;
  };
  llm?: {
    backend?: 'groq' | 'openai' | 'openrouter';
    model?: string;
    context?: string;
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
}
```

## Mock Behavior

### Realistic Delays
- Authentication: 200-500ms
- File upload: 1000ms
- Status checks: 300ms
- Analytics: 400-600ms

### Processing Simulation
When a video is uploaded, the mock server automatically simulates the processing pipeline:

1. **UPLOADING** (immediate) → 1.5s delay
2. **UPLOADED** (progress: 20%) → 2s delay  
3. **PROCESSING** (progress: 40%) → 2s delay
4. **Processing subtitles** (progress: 70%) → 2s delay
5. **COMPLETED** (progress: 100%)

During processing, mock artifacts are automatically created with realistic file sizes and execution times.

### Data Persistence
All data is stored in memory and will be reset when the server restarts. For persistent testing, consider adding a file-based storage mechanism.

### Error Simulation
To simulate errors, you can manually call the progress callback with an error message, or modify the server code to introduce random failures.

## Frontend Integration Tips

1. **Environment Configuration**: Use environment variables to switch between mock and real API URLs
2. **Token Management**: Store the mock tokens in localStorage/sessionStorage for testing
3. **File Upload Testing**: The mock server accepts any file type for upload testing
4. **Real-time Updates**: Poll the status endpoint to see processing progress simulation
5. **Error Handling**: Test error scenarios by calling callback endpoints manually

## Development Notes

- The mock server uses in-memory storage, so data persists only during the server session
- Random data generation is used for realistic file sizes, durations, and processing times
- All responses include appropriate HTTP status codes and error messages
- CORS is enabled for frontend development
- The server logs all available endpoints on startup for easy reference