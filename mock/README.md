# Video Subtitles Mock API

A complete mock API server for frontend development of the Video Subtitles application.

## Quick Start

1. **Install dependencies:**
   ```bash
   cd mock
   npm install
   ```

2. **Start the server:**
   ```bash
   npm start
   ```

3. **Server will be available at:** `http://localhost:3001`

4. **Health check:** Visit `http://localhost:3001/health`

## What's Included

- **Complete API simulation** - All endpoints from the real backend
- **Realistic processing simulation** - Videos progress through UPLOADING → PROCESSING → COMPLETED
- **Mock data generation** - Automatic creation of artifacts and AI content
- **Authentication simulation** - JWT-like token handling
- **File upload handling** - Accepts video/audio files for testing
- **Real-time progress updates** - Status endpoints show processing progression
- **Analytics simulation** - Complete user analytics with mock data

## Features

### 🔐 Authentication
- User registration and login
- Token-based authentication
- User profile management

### 📹 Video Processing
- Video/audio file upload
- Processing status tracking
- Artifact management (subtitles, audio tracks, etc.)
- AI content generation (summaries, enhanced subtitles)

### 📊 Analytics
- Task completion statistics
- File size and duration analytics
- Date-range filtering
- Paginated data views

### 🔄 Real-time Simulation
- Automatic processing progression
- Realistic delays and timing
- Mock artifact generation
- Error simulation capabilities

## Usage for Frontend Development

### Environment Setup
```javascript
// In your frontend config
const API_BASE_URL = process.env.NODE_ENV === 'development' 
  ? 'http://localhost:3001'  // Mock API
  : 'https://your-production-api.com';  // Real API
```

### Example API Calls
```javascript
// Register user
const response = await fetch('http://localhost:3001/auth/register', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    email: 'test@example.com',
    password: 'password123',
    name: 'Test User'
  })
});

// Upload video
const formData = new FormData();
formData.append('video', videoFile);
formData.append('title', 'My Test Video');

const uploadResponse = await fetch('http://localhost:3001/video/upload', {
  method: 'POST',
  headers: { 'Authorization': `Bearer ${token}` },
  body: formData
});
```

## API Documentation

Complete API documentation is available in `API_SPECIFICATION.md` including:

- All endpoints with request/response examples
- Authentication flow
- Data models and types
- Error handling
- Processing simulation details

## Customization

### Adding New Endpoints
Edit `server.js` and add new routes following the existing patterns.

### Modifying Processing Simulation
Update the timing and progression logic in the upload endpoint to match your needs.

### Custom Mock Data
Modify the data generation functions to create more realistic test data for your use case.

## Development Tips

1. **Keep the mock server running** during frontend development
2. **Use realistic test files** for upload testing
3. **Test error scenarios** by modifying the mock responses
4. **Monitor processing progression** using the status endpoints
5. **Test pagination and filtering** with the analytics endpoints

## Files Structure

```
mock/
├── package.json          # Dependencies and scripts
├── server.js            # Main mock server implementation
├── API_SPECIFICATION.md # Complete API documentation
└── README.md           # This file
```

The mock server is completely self-contained and requires no external services or databases.