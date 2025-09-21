# Internal API Security Configuration

This document outlines the internal communication setup between the Node.js backend and Python AI processing service.

## Overview

The system uses a shared `INTERNAL_API_KEY` for secure communication between services:

- **Node.js Backend** (`backend/`) - Main API server
- **Python AI Service** (`app/`) - AI processing core

## Endpoints

### Node.js → Python Communication

- **Endpoint**: `/process/video`
- **Purpose**: Initiates video processing on the Python service
- **Used by**: Node.js backend when starting video processing
- **Security**: Requires `X-Internal-API-Key` header

### Python → Node.js Communication

- **Endpoint**: `/api/callback/progress`
- **Purpose**: Updates processing progress and status
- **Used by**: Python service during video processing

- **Endpoint**: `/api/callback/upload-artifact`
- **Purpose**: Uploads generated artifacts (subtitles, audio, video)
- **Used by**: Python service after processing completion

- **Endpoint**: `/api/video/{video_id}/duration`
- **Purpose**: Updates video duration in the database
- **Used by**: Python service after analyzing video

- **Endpoint**: `/api/video/{video_id}/ai-content`
- **Purpose**: Saves AI-generated content (summary, title, subtitles)
- **Used by**: Python service after AI processing

## Environment Variables

### Node.js Backend (`backend/.env`)

```bash
# Internal API Security - Shared secret for Python <-> Node.js communication
INTERNAL_API_KEY=your_internal_api_key_here

# Python service URL
PYTHON_API_URL=http://localhost:8000
```

### Python AI Service (`app/.env`)

```bash
# Node.js backend URL
NODE_API_URL=http://localhost:4000

# Internal API Security - Shared secret for Python <-> Node.js communication
INTERNAL_API_KEY=your_internal_api_key_here
```

## Security Key Setup

1. **Generate a secure key**: Use a cryptographically secure random string (64+ characters)
2. **Set the same key** in both `.env` files:
   - `backend/.env`
   - `app/.env`
3. **Copy to example files** for new deployments:
   - `backend/.env.example`
   - `app/.env.example`

## API Authentication

All internal API endpoints require the `INTERNAL_API_KEY` to be sent in the `X-Internal-API-Key` header:

```bash
X-Internal-API-Key: your_internal_api_key_here
```

### Python Service Implementation

The Python service automatically includes this header in all requests to the Node.js backend:

- Progress updates: `POST /api/callback/progress`
- Artifact uploads: `POST /api/callback/upload-artifact`
- Duration updates: `PATCH /api/video/{video_id}/duration`
- AI content updates: `POST /api/video/{video_id}/ai-content`

### Node.js to Python Communication

The Node.js service includes the `X-Internal-API-Key` header when calling the Python service:

- Video processing initiation: `POST /process/video`

## Example Secure Key Generation

```bash
# Generate a secure 64-character key
openssl rand -hex 32
```

## Configuration Validation

The Node.js backend validates the `INTERNAL_API_KEY` on startup through `backend/config/env.ts`. If the key is missing or invalid, the application will fail to start.

## Development Setup

1. Copy the example files:
   ```bash
   cp backend/.env.example backend/.env
   cp app/.env.example app/.env
   ```

2. Generate and set the same `INTERNAL_API_KEY` in both files

3. Update the service URLs if running on different ports/hosts

## Production Considerations

- Use environment-specific keys for different deployment environments
- Rotate keys periodically for enhanced security
- Ensure keys are stored securely (not in version control)
- Use HTTPS for all internal communication in production