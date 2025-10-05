# Processing Mode Feature

## Summary

This feature adds the ability to switch between local Python service and RunPod for video processing based on a simple environment variable configuration, providing flexibility for different deployment scenarios.

## Problem Solved

Previously, the system had two separate branches:
- `main`: Used local Python service (limited by server resources)
- `feat/runpod`: Used RunPod service (better for resource-intensive processing)

This feature merges both approaches into a single codebase with configurable processing mode using a simple conditional check.

## Implementation

### Files Modified
1. `backend/config/env.ts` - Added USE_LOCAL_PYTHON environment variable
2. `backend/services/videoProcessor.ts` - Added simple conditional logic to choose service
3. `backend/.env.example` - Added new configuration options

### Implementation Details

The solution uses a simple if-else condition in `videoProcessor.ts`:

```typescript
if (env.USE_LOCAL_PYTHON) {
  // Use local Python service
  await axios.post(`${env.PYTHON_API_URL}/process/video`, ...);
} else {
  // Use RunPod service
  await runpodService.processVideo(runpodRequest);
}
```

## Usage

### Environment Configuration

Add to your `backend/.env` file:

```bash
# For local Python service
USE_LOCAL_PYTHON=true
PYTHON_API_URL=http://localhost:8000

# For RunPod service
USE_LOCAL_PYTHON=false
RUNPOD_API_KEY=your_runpod_api_key
RUNPOD_ENDPOINT_URL=https://api.runpod.ai/v2/your-endpoint-id/run
```

### Docker Configuration

#### Local Python Mode
```yaml
services:
  python-app:
    build: ./app
    environment:
      - NODE_API_URL=http://backend:4000
      - INTERNAL_API_KEY=your_key
  
  backend:
    build: ./backend
    environment:
      - USE_LOCAL_PYTHON=true
      - PYTHON_API_URL=http://python-app:8000
```

#### RunPod Mode
```yaml
services:
  backend:
    build: ./backend
    environment:
      - USE_LOCAL_PYTHON=false
      - RUNPOD_API_KEY=your_key
      - RUNPOD_ENDPOINT_URL=https://api.runpod.ai/v2/your-endpoint-id/run
```

## Benefits

1. **Simple Implementation**: Uses a simple conditional check - no complex abstraction
2. **Single Codebase**: No need to maintain separate branches
3. **Flexible Deployment**: Choose processing mode based on resources
4. **Easy Testing**: Switch between modes by changing environment variable
5. **Production Ready**: Suitable for both development and production
6. **Minimal Changes**: Very little code modification required

## Migration Guide

### From Main Branch
1. Update your `.env` file to include `USE_LOCAL_PYTHON=true`
2. No other changes needed - system will work as before

### From feat/runpod Branch
1. Update your `.env` file to include `USE_LOCAL_PYTHON=false`
2. No other changes needed - system will work as before

## Monitoring

The system logs which processing service is being used:
- `🐍 Using Local Python Service`
- `☁️ Using RunPod Service`

## Troubleshooting

### Local Python Service Issues
- Ensure Python service is running and accessible
- Check `PYTHON_API_URL` is correct
- Verify `INTERNAL_API_KEY` matches between services

### RunPod Service Issues
- Verify `RUNPOD_API_KEY` is valid and active
- Check `RUNPOD_ENDPOINT_URL` is correct
- Ensure RunPod endpoint is properly configured

### General Issues
- Check environment variables are properly set
- Verify service logs for error messages
- Ensure proper network connectivity