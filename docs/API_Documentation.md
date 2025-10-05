# Video Subtitles API Documentation

## Overview

This document provides comprehensive documentation for the Video Subtitles API, focusing on functional aspects and frontend integration patterns. The API supports video/audio processing, user authentication, quota management, and analytics.

Base URL: `http://localhost:4000` (Development) | `https://api.autovidify.com` (Production)

All requests that require authentication must include the JWT token in the Authorization header: `Authorization: Bearer <token>`

## Table of Contents

1. [Authentication Endpoints](#authentication-endpoints)
2. [Video Processing Endpoints](#video-processing-endpoints)
3. [Analytics Endpoints](#analytics-endpoints)
4. [Quota Management Endpoints](#quota-management-endpoints)
5. [Health Check Endpoints](#health-check-endpoints)
6. [Data Types](#data-types)

## Authentication Endpoints

### Register User

**Endpoint:** `POST /api/auth/register`

**Description:** Creates a new user account in the system.

**Request Body:**
```json
{
  "email": "string (required) - User email address",
  "password": "string (required) - Password (min 8 characters)",
  "name": "string (required) - User display name"
}
```

**Response (201 Created):**
```json
{
  "response": {
    "user": {
      "id": "string (UUID)",
      "email": "string",
      "name": "string",
      "createdAt": "string (ISO date)"
    },
    "accessToken": "string (JWT token)",
    "refreshToken": "string (JWT token)"
  }
}
```

**Frontend Usage:**
```typescript
// Register new user
const registerUser = async (userData) => {
  const response = await api.post('/api/auth/register', {
    email: userData.email,
    password: userData.password,
    name: userData.name
  });

  // Store tokens in localStorage/state management
  localStorage.setItem('accessToken', response.data.response.accessToken);
  localStorage.setItem('refreshToken', response.data.response.refreshToken);

  return response.data.response.user;
};
```

**Error Responses:**
- `400 Bad Request` - Missing required fields or user already exists
- `500 Internal Server Error` - Authentication service error

### Login User

**Endpoint:** `POST /api/auth/login`

**Description:** Authenticates user and returns JWT tokens.

**Request Body:**
```json
{
  "email": "string (required) - User email address",
  "password": "string (required) - User password"
}
```

**Response (200 OK):**
```json
{
  "response": {
    "user": {
      "id": "string (UUID)",
      "email": "string",
      "name": "string",
      "createdAt": "string (ISO date)"
    },
    "accessToken": "string (JWT token)",
    "refreshToken": "string (JWT token)"
  }
}
```

**Frontend Usage:**
```typescript
// Login user
const loginUser = async (credentials) => {
  const response = await api.post('/api/auth/login', {
    email: credentials.email,
    password: credentials.password
  });

  // Store user data and tokens
  localStorage.setItem('accessToken', response.data.response.accessToken);
  localStorage.setItem('refreshToken', response.data.response.refreshToken);

  // Update auth state
  setUser(response.data.response.user);

  return response.data.response;
};
```

**Error Responses:**
- `400 Bad Request` - Missing credentials
- `401 Unauthorized` - Invalid email/password combination
- `500 Internal Server Error` - Authentication service error

### Logout User

**Endpoint:** `POST /api/auth/logout`

**Description:** Invalidates current user session and tokens.

**Headers:**
```
Authorization: Bearer <access_token> (required)
```

**Response (200 OK):**
```json
{
  "message": "Logged out successfully"
}
```

**Frontend Usage:**
```typescript
// Logout user
const logoutUser = async () => {
  await api.post('/api/auth/logout');

  // Clear local storage and auth state
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
  setUser(null);
};
```

**Error Responses:**
- `401 Unauthorized` - Invalid or missing token

### Get Current User

**Endpoint:** `GET /api/auth/me`

**Description:** Retrieves current authenticated user profile.

**Headers:**
```
Authorization: Bearer <access_token> (required)
```

**Response (200 OK):**
```json
{
  "user": {
    "id": "string (UUID)",
    "email": "string",
    "name": "string",
    "createdAt": "string (ISO date)"
  }
}
```

**Frontend Usage:**
```typescript
// Get current user profile
const getCurrentUser = async () => {
  const response = await api.get('/api/auth/me');
  return response.data.user;
};

// Initialize user session on app start
const initializeAuth = async () => {
  try {
    const user = await getCurrentUser();
    setUser(user);
  } catch (error) {
    // Token invalid, redirect to login
    logoutUser();
  }
};
```

**Error Responses:**
- `401 Unauthorized` - Invalid or missing token

## Video Processing Endpoints

### Upload Video/Audio File

**Endpoint:** `POST /api/video/upload`

**Description:** Uploads a video or audio file for processing and triggers the AI pipeline.

**Headers:**
```
Authorization: Bearer <access_token> (required)
Content-Type: multipart/form-data
```

**Request Body (Form Data):**
- `video` - File (required) - Video or audio file (max 100MB)
- `title` - String (required) - Display title for the upload
- `description` - String (optional) - Description of the content
- `config` - String (required) - JSON configuration for processing

**Processing Configuration:**
```json
{
  "video": {
    "input_language": "string (optional) - ISO language code, null for auto-detect"
  },
  "audio": {
    "separation": {
      "enabled": "boolean - Enable vocal separation"
    }
  },
  "asr": {
    "backend": "string (enum: local_whisper, groq_whisper, assemblyai)",
    "whisper_model": "string (optional) - Whisper model version"
  },
  "llm": {
    "backend": "string (enum: openai, openrouter)",
    "model": "string - AI model identifier",
    "context": "string (optional) - Additional context for processing",
    "enhancer": {
      "enabled": "boolean - Enable subtitle enhancement"
    },
    "translator": {
      "enabled": "boolean - Enable translation",
      "target_language": "string (required if enabled) - ISO language code"
    }
  },
  "subtitles": {
    "enabled": "boolean - Generate subtitles",
    "mode": "string (enum: burn, soft) - Subtitle embedding mode",
    "box_opacity": "number - Subtitle background opacity",
    "font_name": "string - Font family",
    "font_size": "number - Font size"
  }
}
```

**Response (201 Created):**
```json
{
  "id": "string (UUID)",
  "title": "string",
  "fileName": "string",
  "fileSize": "number (bytes)",
  "mimeType": "string",
  "status": "string (enum: UPLOADING, UPLOADED, PROCESSING, COMPLETED, FAILED)",
  "progress": "number (0-100)",
  "currentStep": "string (nullable)",
  "duration": "number (seconds) (optional)",
  "createdAt": "string (ISO date)",
  "user": {
    "id": "string (UUID)",
    "email": "string",
    "name": "string",
    "createdAt": "string (ISO date)"
  }
}
```

**Frontend Usage:**
```typescript
// Upload video with processing configuration
const uploadVideo = async (file, title, config) => {
  const formData = new FormData();
  formData.append('video', file);
  formData.append('title', title);
  formData.append('config', JSON.stringify(config));

  const response = await api.post('/api/video/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
    onUploadProgress: (progressEvent) => {
      const percentCompleted = Math.round(
        (progressEvent.loaded * 100) / (progressEvent.total || 1)
      );
      setUploadProgress(percentCompleted);
    },
  });

  // Initial response will have: status="UPLOADING", progress=0, currentStep=null
  return response.data;
};
```

**Error Responses:**
- `400 Bad Request` - Invalid file, config, or quota exceeded
- `401 Unauthorized` - Invalid or missing token
- `413 Payload Too Large` - File exceeds size limit

### Get Video Processing Status

**Endpoint:** `GET /api/video/status/{videoId}`

**Description:** Retrieves current processing status and generated artifacts for a specific video.

**Path Parameters:**
- `videoId` - String (required) - UUID of the video

**Headers:**
```
Authorization: Bearer <access_token> (required)
```

**Response (200 OK):**
```json
{
  "id": "string (UUID)",
  "status": "string (enum: UPLOADING, UPLOADED, PROCESSING, COMPLETED, FAILED)",
  "progress": "number (0-100)",
  "currentStep": "string (nullable)",
  "errorMessage": "string (nullable)",
  "artifacts": [
    {
      "id": "string (UUID)",
      "type": "string (enum: SRT, VTT, JSON, VIDEO, AUDIO, VOCALS, etc.)",
      "fileSize": "number (bytes)",
      "executionTimeMinutes": "number",
      "createdAt": "string (ISO date)"
    }
  ]
}
```

**Frontend Usage:**
```typescript
// Get video status and artifacts
const getVideoStatus = async (videoId) => {
  const response = await api.get(`/api/video/status/${videoId}`);
  return response.data;
};

// Poll for status updates
const pollVideoStatus = async (videoId) => {
  const status = await getVideoStatus(videoId);

  if (status.status === 'COMPLETED' || status.status === 'FAILED') {
    stopPolling();
  }

  return status;
};
```

**Error Responses:**
- `401 Unauthorized` - Invalid or missing token
- `404 Not Found` - Video not found or unauthorized access

### List User Videos

**Endpoint:** `GET /api/video/list`

**Description:** Returns paginated list of user's videos with basic information.

**Query Parameters:**
- `page` - Integer (optional, default: 1) - Page number
- `limit` - Integer (optional, default: 10, max: 100) - Items per page
- `status` - String (optional) - Filter by status

**Headers:**
```
Authorization: Bearer <access_token> (required)
```

**Response (200 OK):**
```json
{
  "videos": [
    {
      "id": "string (UUID)",
      "title": "string",
      "fileName": "string",
      "status": "string (enum: UPLOADING, UPLOADED, PROCESSING, COMPLETED, FAILED)",
      "progress": "number (0-100)",
      "currentStep": "string (nullable)",
      "createdAt": "string (ISO date)",
      "artifactCount": "number"
    }
  ]
}
```

**Frontend Usage:**
```typescript
// Get user's video list
const getUserVideos = async (page = 1, limit = 10, status = null) => {
  const params = new URLSearchParams({
    page: page.toString(),
    limit: limit.toString(),
  });

  if (status) {
    params.append('status', status);
  }

  const response = await api.get(`/api/video/list?${params}`);
  return response.data.videos;
};
```

**Error Responses:**
- `401 Unauthorized` - Invalid or missing token
- `500 Internal Server Error` - Database error

### Get Videos with Full Artifact Details

**Endpoint:** `GET /api/video/artifacts`

**Description:** Returns paginated videos with complete artifact information.

**Query Parameters:**
- `page` - Integer (optional, default: 1) - Page number
- `limit` - Integer (optional, default: 10, max: 100) - Items per page

**Headers:**
```
Authorization: Bearer <access_token> (required)
```

**Response (200 OK):**
```json
{
  "videos": [
    {
      "id": "string (UUID)",
      "title": "string",
      "artifacts": [
        {
          "id": "string (UUID)",
          "type": "string (enum: SRT, VTT, JSON, VIDEO, etc.)",
          "fileSize": "number (bytes)",
          "executionTimeMinutes": "number",
          "createdAt": "string (ISO date)"
        }
      ]
    }
  ],
  "pagination": {
    "currentPage": "number",
    "totalPages": "number",
    "totalCount": "number",
    "limit": "number",
    "hasNext": "boolean",
    "hasPrevious": "boolean"
  }
}
```

**Frontend Usage:**
```typescript
// Get videos with full artifact details
const getVideosWithArtifacts = async (page = 1, limit = 10) => {
  const response = await api.get('/api/video/artifacts', {
    params: { page, limit }
  });

  return {
    videos: response.data.videos,
    pagination: response.data.pagination
  };
};
```

**Error Responses:**
- `401 Unauthorized` - Invalid or missing token
- `500 Internal Server Error` - Database error

### Get Original Video File URL

**Endpoint:** `GET /api/video/{id}/url`

**Description:** Generates a temporary signed URL for accessing the original uploaded file.

**Path Parameters:**
- `id` - String (required) - UUID of the video

**Headers:**
```
Authorization: Bearer <access_token> (required)
```

**Response (200 OK):**
```json
{
  "url": "string - Pre-signed S3 URL",
  "expiresAt": "string (ISO date) - URL expiration time"
}
```

**Frontend Usage:**
```typescript
// Get original video file URL
const getVideoUrl = async (videoId) => {
  const response = await api.get(`/api/video/${videoId}/url`);
  return response.data;
};

// Use URL to download or display video
const downloadVideo = (url) => {
  window.open(url, '_blank');
};
```

**Error Responses:**
- `401 Unauthorized` - Invalid or missing token
- `404 Not Found` - Video not found
- `500 Internal Server Error` - S3 error

### Get Artifact File URL

**Endpoint:** `GET /api/video/artifact/{id}/url`

**Description:** Generates a temporary signed URL for downloading a specific artifact.

**Path Parameters:**
- `id` - String (required) - UUID of the artifact

**Headers:**
```
Authorization: Bearer <access_token> (required)
```

**Response (200 OK):**
```json
{
  "url": "string - Pre-signed S3 URL",
  "expiresAt": "string (ISO date) - URL expiration time"
}
```

**Frontend Usage:**
```typescript
// Get artifact download URL
const getArtifactUrl = async (artifactId) => {
  const response = await api.get(`/api/video/artifact/${artifactId}/url`);
  return response.data;
};

// Download artifact
const downloadArtifact = async (artifactId, filename) => {
  const { url } = await getArtifactUrl(artifactId);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};
```

**Error Responses:**
- `401 Unauthorized` - Invalid or missing token
- `404 Not Found` - Artifact not found or not ready
- `500 Internal Server Error` - S3 error

## Analytics Endpoints

### Get Analytics Summary

**Endpoint:** `GET /api/analytics/summary`

**Description:** Returns aggregated analytics statistics for user's completed tasks.

**Headers:**
```
Authorization: Bearer <access_token> (required)
```

**Response (200 OK):**
```json
{
  "totalCompletedTasks": "number",
  "totalVideoFileSize": "number (bytes)",
  "totalArtifactFileSize": "number (bytes)",
  "totalFileSize": "number (bytes)",
  "totalDuration": "number (seconds)",
  "totalDurationFormatted": "string (e.g., '2h 30m 45s')",
  "averageTaskDuration": "number (seconds)",
  "averageFileSize": "number (bytes)",
  "totalArtifacts": "number"
}
```

**Frontend Usage:**
```typescript
// Get analytics summary
const getAnalyticsSummary = async () => {
  const response = await api.get('/api/analytics/summary');
  return response.data;
};

// Display summary statistics
const displayAnalytics = (summary) => {
  console.log(`Total videos processed: ${summary.totalCompletedTasks}`);
  console.log(`Total processing time: ${summary.totalDurationFormatted}`);
  console.log(`Storage used: ${formatBytes(summary.totalFileSize)}`);
};
```

**Error Responses:**
- `401 Unauthorized` - Invalid or missing token
- `500 Internal Server Error` - Database error

### Get Full Analytics Data

**Endpoint:** `GET /api/analytics`

**Description:** Returns detailed analytics for all completed video processing tasks.

**Headers:**
```
Authorization: Bearer <access_token> (required)
```

**Response (200 OK):**
```json
{
  "summary": {
    "totalCompletedTasks": "number",
    "totalVideoFileSize": "number (bytes)",
    "totalArtifactFileSize": "number (bytes)",
    "totalFileSize": "number (bytes)",
    "totalDuration": "number (seconds)",
    "totalDurationFormatted": "string",
    "averageTaskDuration": "number (seconds)",
    "averageFileSize": "number (bytes)",
    "totalArtifacts": "number"
  },
  "tasks": [
    {
      "id": "string (UUID)",
      "title": "string",
      "fileName": "string",
      "videoFileSize": "number (bytes)",
      "artifactFileSize": "number (bytes)",
      "totalFileSize": "number (bytes)",
      "duration": "number (seconds)",
      "artifactCount": "number",
      "completedAt": "string (ISO date)",
      "processingTime": "number (milliseconds)"
    }
  ]
}
```

**Frontend Usage:**
```typescript
// Get detailed analytics
const getDetailedAnalytics = async () => {
  const response = await api.get('/api/analytics');
  return response.data;
};

// Analyze processing performance
const analyzePerformance = (analytics) => {
  const avgProcessingTime = analytics.tasks.reduce((sum, task) =>
    sum + task.processingTime, 0) / analytics.tasks.length;

  console.log(`Average processing time: ${avgProcessingTime}ms`);
};
```

**Error Responses:**
- `401 Unauthorized` - Invalid or missing token
- `500 Internal Server Error` - Database error

### Get Analytics by Date Range

**Endpoint:** `GET /api/analytics/range`

**Description:** Returns analytics summary filtered by date range.

**Query Parameters:**
- `startDate` - String (required) - Start date (ISO format: YYYY-MM-DD)
- `endDate` - String (required) - End date (ISO format: YYYY-MM-DD)

**Headers:**
```
Authorization: Bearer <access_token> (required)
```

**Response (200 OK):**
```json
{
  "dateRange": {
    "startDate": "string (ISO date)",
    "endDate": "string (ISO date)"
  },
  "summary": {
    "totalCompletedTasks": "number",
    "totalVideoFileSize": "number (bytes)",
    "totalArtifactFileSize": "number (bytes)",
    "totalFileSize": "number (bytes)",
    "totalDuration": "number (seconds)",
    "totalDurationFormatted": "string",
    "averageTaskDuration": "number (seconds)",
    "averageFileSize": "number (bytes)",
    "totalArtifacts": "number"
  }
}
```

**Frontend Usage:**
```typescript
// Get analytics for specific period
const getAnalyticsByDateRange = async (startDate, endDate) => {
  const response = await api.get('/api/analytics/range', {
    params: { startDate, endDate }
  });

  return response.data;
};

// Compare monthly analytics
const compareMonths = async (currentMonth, previousMonth) => {
  const current = await getAnalyticsByDateRange(...currentMonth);
  const previous = await getAnalyticsByDateRange(...previousMonth);

  return {
    current: current.summary,
    previous: previous.summary
  };
};
```

**Error Responses:**
- `400 Bad Request` - Invalid date parameters
- `401 Unauthorized` - Invalid or missing token
- `500 Internal Server Error` - Database error

## Quota Management Endpoints

### Get User Quota Information

**Endpoint:** `GET /api/quota/usage-limits`

**Description:** Retrieves current user's subscription tier, limits, and usage statistics.

**Headers:**
```
Authorization: Bearer <access_token> (required)
```

**Response (200 OK):**
```json
{
  "tier": "string (enum: FREE, PRO, ENTERPRISE)",
  "limits": {
    "maxVideosPerMonth": "number",
    "maxDurationPerVideo": "number (seconds)",
    "maxAudiosPerMonth": "number",
    "maxDurationPerAudio": "number (seconds)",
    "customModel": "boolean"
  },
  "usage": {
    "monthlyVideosUsed": "number",
    "monthlyAudiosUsed": "number",
    "remainingVideos": "number",
    "remainingAudios": "number"
  }
}
```

**Frontend Usage:**
```typescript
// Get user quota information
const getUserQuota = async () => {
  const response = await api.get('/api/quota/usage-limits');
  return response.data;
};

// Check if user can upload video
const canUploadVideo = (quota, videoDuration) => {
  return (
    quota.usage.remainingVideos > 0 &&
    videoDuration <= quota.limits.maxDurationPerVideo
  );
};
```

**Error Responses:**
- `401 Unauthorized` - Invalid or missing token
- `500 Internal Server Error` - Database error

### Get User Tier Features

**Endpoint:** `GET /api/quota/tier-features`

**Description:** Returns features and capabilities available for user's subscription tier.

**Headers:**
```
Authorization: Bearer <access_token> (required)
```

**Response (200 OK):**
```json
{
  "tier": "string (enum: FREE, PRO, ENTERPRISE)",
  "features": {
    "audio": {
      "separation": {
        "enabled": "boolean"
      }
    },
    "asr": {
      "backends": ["string"],
      "whisper_models": ["string"] (optional)
    },
    "llm": {
      "backends": ["string"],
      "models": ["string"],
      "enhancer": {
        "enabled": "boolean"
      },
      "translator": {
        "enabled": "boolean",
        "target_languages": ["string"] (optional, only if enabled)
      }
    }
  }
}
```

**Frontend Usage:**
```typescript
// Get available features for user tier
const getTierFeatures = async () => {
  const response = await api.get('/api/quota/tier-features');
  return response.data;
};

// Check if feature is available
const isFeatureAvailable = (features, featurePath) => {
  const keys = featurePath.split('.');
  let current = features;

  for (const key of keys) {
    if (current && typeof current === 'object' && key in current) {
      current = current[key];
    } else {
      return false;
    }
  }

  return Boolean(current);
};
```

**Error Responses:**
- `401 Unauthorized` - Invalid or missing token
- `500 Internal Server Error` - Database error

## Health Check Endpoints

### Health Check

**Endpoint:** `GET /health`

**Description:** Returns current status of the API server.

**Response (200 OK):**
```json
{
  "status": "string (e.g., 'ok')",
  "timestamp": "string (ISO date)",
  "uptime": "number (seconds)",
  "environment": "string (e.g., 'development')"
}
```

**Frontend Usage:**
```typescript
// Check API health
const checkApiHealth = async () => {
  try {
    const response = await api.get('/health');
    return response.data.status === 'ok';
  } catch (error) {
    return false;
  }
};

// Monitor API availability
const monitorApiHealth = () => {
  setInterval(async () => {
    const isHealthy = await checkApiHealth();
    setApiStatus(isHealthy ? 'healthy' : 'unhealthy');
  }, 30000); // Check every 30 seconds
};
```

**Error Responses:**
- `500 Internal Server Error` - Server is not healthy

## Data Types

### Video Status Enum
- `UPLOADING` - File is being uploaded (progress: 0)
- `UPLOADED` - Upload completed, processing pending
- `PROCESSING` - AI processing in progress (progress: 0-100)
- `COMPLETED` - Processing finished successfully (progress: 100)
- `FAILED` - Processing failed (progress: varies)

### Artifact Types Enum
- `SRT` - SubRip subtitle file
- `VTT` - WebVTT subtitle file
- `JSON` - JSON subtitle data
- `VIDEO` - Processed video file
- `AUDIO` - Extracted audio
- `VOCALS` - Separated vocals
- `SUBTITLES_SRT_ENHANCED` - Enhanced SRT subtitles
- `SUBTITLES_JSON_ENHANCED` - Enhanced JSON subtitles
- `SUBTITLES_SRT_TRANSLATED` - Translated SRT subtitles
- `SUBTITLES_JSON_TRANSLATED` - Translated JSON subtitles
- `FINAL_VIDEO` - Final video with subtitles
- `SUBTITLES_SUMMARY` - AI-generated summary

### User Tiers Enum
- `FREE` - Basic tier with limited features
- `PRO` - Professional tier with enhanced features
- `ENTERPRISE` - Enterprise tier with all features

### Supported File Formats
**Video:** MP4, AVI, MOV, MKV, WebM (max 100MB)
**Audio:** MP3, WAV, M4A, FLAC, AAC (max 100MB)

This documentation provides complete functional specifications for integrating with the Video Subtitles API. All endpoints include detailed parameter descriptions, response formats, and practical frontend usage examples.
