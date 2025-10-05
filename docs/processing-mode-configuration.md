# Processing Mode Configuration

This document explains how to configure the Video Subtitles system to use either local Python service or RunPod for video processing.

## Overview

The system supports two processing modes controlled by a single environment variable:
1. **Local Python Service** - Uses a Python service running on the same server
2. **RunPod Service** - Uses RunPod serverless platform for cloud-based processing

## Configuration

### Environment Variable

The processing mode is controlled by the `USE_LOCAL_PYTHON` environment variable in your `backend/.env` file:

```bash
# Set to 'true' for local Python service, 'false' for RunPod
USE_LOCAL_PYTHON=false
```

### Local Python Service Configuration

When `USE_LOCAL_PYTHON=true`, the system will:
- Use the Python service running on `PYTHON_API_URL` (default: http://localhost:8000)
- Make HTTP requests to `/process/video` endpoint
- Require the Python service to be running and accessible

Required environment variables:
```bash
USE_LOCAL_PYTHON=true
PYTHON_API_URL="http://localhost:8000"
INTERNAL_API_KEY=your_internal_api_key_here
```

### RunPod Service Configuration

When `USE_LOCAL_PYTHON=false`, the system will:
- Use RunPod serverless platform for processing
- Make API calls to RunPod endpoints
- Offload computational work to RunPod's infrastructure

Required environment variables:
```bash
USE_LOCAL_PYTHON=false
RUNPOD_API_KEY=your_runpod_api_key
RUNPOD_ENDPOINT_URL=https://api.runpod.ai/v2/your-endpoint-id/run
INTERNAL_API_KEY=your_internal_api_key_here
```

## Deployment Scenarios

### Development Environment

For development, you might want to use the local Python service:
```bash
USE_LOCAL_PYTHON=true
PYTHON_API_URL="http://localhost:8000"
```

Then start both services:
```bash
# Terminal 1: Start Python service
cd app
python main.py

# Terminal 2: Start Node.js backend
cd backend
npm run dev
```

### Production Environment (Limited Resources)

For production with limited server resources:
```bash
USE_LOCAL_PYTHON=false
RUNPOD_API_KEY=your_production_runpod_key
RUNPOD_ENDPOINT_URL=https://api.runpod.ai/v2/your-endpoint-id/run
```

### Production Environment (Sufficient Resources)

For production with sufficient server resources:
```bash
USE_LOCAL_PYTHON=true
PYTHON_API_URL="http://python-service:8000"  # Use Docker network name
```

## Docker Configuration

### Using Local Python Service

Update your `docker-compose.yml` to include both services:
```yaml
services:
  python-app:
    build: ./app
    ports:
      - "8000:8000"
    environment:
      - NODE_API_URL=http://backend:4000
      - INTERNAL_API_KEY=your_internal_api_key_here
    
  backend:
    build: ./backend
    environment:
      - USE_LOCAL_PYTHON=true
      - PYTHON_API_URL=http://python-app:8000
      - INTERNAL_API_KEY=your_internal_api_key_here
```

### Using RunPod Service

Your `docker-compose.yml` only needs the backend service:
```yaml
services:
  backend:
    build: ./backend
    environment:
      - USE_LOCAL_PYTHON=false
      - RUNPOD_API_KEY=your_runpod_api_key
      - RUNPOD_ENDPOINT_URL=https://api.runpod.ai/v2/your-endpoint-id/run
      - INTERNAL_API_KEY=your_internal_api_key_here
```

## Switching Between Modes

To switch between processing modes:

1. Update the `USE_LOCAL_PYTHON` environment variable
2. Ensure all required environment variables for the chosen mode are set
3. Restart the Node.js backend service

## Implementation Details

The system uses a simple conditional check in `backend/services/videoProcessor.ts`:

```typescript
if (env.USE_LOCAL_PYTHON) {
  // Call local Python service
  await axios.post(`${env.PYTHON_API_URL}/process/video`, ...);
} else {
  // Call RunPod service
  await runpodService.processVideo(runpodRequest);
}
```

## Monitoring

The system logs which processing service is being used:
- `🐍 Using Local Python Service`
- `☁️ Using RunPod Service`

## Troubleshooting

### Local Python Service Issues
- Ensure Python service is running and accessible
- Check `PYTHON_API_URL` is correct
- Verify `INTERNAL_API_KEY` matches between services
- Check network connectivity between services

### RunPod Service Issues
- Verify `RUNPOD_API_KEY` is valid and active
- Check `RUNPOD_ENDPOINT_URL` is correct
- Ensure RunPod endpoint is properly configured
- Check RunPod API quotas and limits

### General Issues
- Check environment variables are properly set
- Verify service logs for error messages
- Ensure proper network connectivity
- Check authentication credentials