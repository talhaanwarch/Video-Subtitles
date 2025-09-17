const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 3001;

// Configure multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

// Middleware
app.use(cors());
app.use(express.json());

// Mock data store
let users = [
  {
    id: 'user-123',
    email: 'demo@example.com',
    name: 'Demo User',
    createdAt: new Date().toISOString()
  }
];

let videos = [];
let artifacts = [];
let aiContent = [];

// Helper to simulate delays
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// Mock authentication middleware
const mockAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
  
  req.user = users[0]; // Always return demo user
  next();
};

// Auth routes
app.post('/auth/register', async (req, res) => {
  await delay(500);
  const { email, password, name } = req.body;
  
  if (!email || !password || !name) {
    return res.status(400).json({ message: 'Missing required fields' });
  }
  
  const existingUser = users.find(u => u.email === email);
  if (existingUser) {
    return res.status(400).json({ message: 'User already exists' });
  }
  
  const newUser = {
    id: uuidv4(),
    email,
    name,
    createdAt: new Date().toISOString()
  };
  
  users.push(newUser);
  
  res.status(201).json({
    response: {
      user: newUser,
      accessToken: 'mock-access-token-' + Date.now(),
      refreshToken: 'mock-refresh-token-' + Date.now()
    }
  });
});

app.post('/auth/login', async (req, res) => {
  await delay(500);
  const { email, password } = req.body;
  
  if (!email || !password) {
    return res.status(400).json({ message: 'Missing required fields' });
  }
  
  const user = users.find(u => u.email === email);
  if (!user) {
    return res.status(500).json({ message: 'User not found in Database' });
  }
  
  res.json({
    response: {
      user,
      accessToken: 'mock-access-token-' + Date.now(),
      refreshToken: 'mock-refresh-token-' + Date.now()
    }
  });
});

app.post('/auth/logout', mockAuth, async (req, res) => {
  await delay(200);
  res.json({ message: 'Logged out successfully' });
});

app.get('/auth/me', mockAuth, (req, res) => {
  res.json({
    user: {
      id: req.user.id,
      email: req.user.email,
      name: req.user.name,
      createdAt: req.user.createdAt
    }
  });
});

// Video routes
app.post('/video/upload', mockAuth, upload.fields([{ name: 'video', maxCount: 1 }, { name: 'audio', maxCount: 1 }]), async (req, res) => {
  await delay(1000);
  const { title, description, config } = req.body;
  
  const file = req.files?.video?.[0] || req.files?.audio?.[0];
  if (!file) {
    return res.status(400).json({ message: 'Media file is required (video or audio)' });
  }
  
  const videoId = uuidv4();
  const video = {
    id: videoId,
    title: title || 'Untitled',
    description: description || '',
    fileName: file.originalname,
    fileSize: file.size,
    mimeType: file.mimetype,
    duration: Math.floor(Math.random() * 600) + 60, // Random duration 60-660 seconds
    status: 'UPLOADING',
    progress: 0,
    currentStep: 'Uploading file...',
    createdAt: new Date().toISOString(),
    user: {
      id: req.user.id,
      name: req.user.name
    },
    userId: req.user.id
  };
  
  videos.push(video);
  
  // Simulate processing progression
  setTimeout(async () => {
    const videoIndex = videos.findIndex(v => v.id === videoId);
    if (videoIndex !== -1) {
      videos[videoIndex].status = 'UPLOADED';
      videos[videoIndex].currentStep = 'Upload completed';
      videos[videoIndex].progress = 20;
      
      // Continue with processing simulation
      setTimeout(() => {
        const vi = videos.findIndex(v => v.id === videoId);
        if (vi !== -1) {
          videos[vi].status = 'PROCESSING';
          videos[vi].currentStep = 'Extracting audio...';
          videos[vi].progress = 40;
        }
      }, 2000);
      
      setTimeout(() => {
        const vi = videos.findIndex(v => v.id === videoId);
        if (vi !== -1) {
          videos[vi].currentStep = 'Generating subtitles...';
          videos[vi].progress = 70;
          
          // Create mock artifacts
          artifacts.push({
            id: uuidv4(),
            videoId: videoId,
            type: 'SUBTITLES_SRT',
            fileSize: Math.floor(Math.random() * 10000) + 1000,
            executionTimeMinutes: Math.random() * 2,
            createdAt: new Date().toISOString()
          });
          
          artifacts.push({
            id: uuidv4(),
            videoId: videoId,
            type: 'SUBTITLES_JSON',
            fileSize: Math.floor(Math.random() * 15000) + 2000,
            executionTimeMinutes: Math.random() * 2,
            createdAt: new Date().toISOString()
          });
        }
      }, 4000);
      
      setTimeout(() => {
        const vi = videos.findIndex(v => v.id === videoId);
        if (vi !== -1) {
          videos[vi].status = 'COMPLETED';
          videos[vi].currentStep = 'Processing completed';
          videos[vi].progress = 100;
          
          // Create AI content
          aiContent.push({
            id: uuidv4(),
            videoId: videoId,
            aiTitle: 'AI Generated: ' + videos[vi].title,
            aiSummary: 'This is a mock AI-generated summary of the video content. It highlights key points and provides insights.',
            subtitlesText: 'Mock subtitles text content generated by AI processing.',
            createdAt: new Date().toISOString()
          });
        }
      }, 6000);
    }
  }, 1500);
  
  res.status(201).json(video);
});

app.patch('/video/:id/duration', async (req, res) => {
  await delay(200);
  const { id } = req.params;
  const { duration } = req.body;
  
  const videoIndex = videos.findIndex(v => v.id === id);
  if (videoIndex === -1) {
    return res.status(404).json({ message: 'Video not found' });
  }
  
  videos[videoIndex].duration = duration;
  res.json({ duration: videos[videoIndex].duration });
});

app.get('/video/status/:videoId', mockAuth, async (req, res) => {
  await delay(300);
  const { videoId } = req.params;
  
  const video = videos.find(v => v.id === videoId && v.userId === req.user.id);
  if (!video) {
    return res.status(404).json({ message: 'Video not found' });
  }
  
  const videoArtifacts = artifacts.filter(a => a.videoId === videoId);
  
  res.json({
    id: video.id,
    status: video.status,
    progress: video.progress,
    currentStep: video.currentStep,
    errorMessage: video.errorMessage || null,
    artifacts: videoArtifacts.map(artifact => ({
      id: artifact.id,
      type: artifact.type,
      fileSize: artifact.fileSize,
      executionTimeMinutes: artifact.executionTimeMinutes,
      createdAt: artifact.createdAt
    }))
  });
});

app.get('/video/list', mockAuth, async (req, res) => {
  await delay(400);
  const userVideos = videos.filter(v => v.userId === req.user.id);
  
  res.json({
    videos: userVideos.map(video => ({
      id: video.id,
      title: video.title,
      fileName: video.fileName,
      status: video.status,
      progress: video.progress,
      currentStep: video.currentStep,
      createdAt: video.createdAt,
      artifactCount: artifacts.filter(a => a.videoId === video.id).length
    }))
  });
});

app.get('/video/artifacts', mockAuth, async (req, res) => {
  await delay(400);
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;
  
  const userVideos = videos.filter(v => v.userId === req.user.id);
  const paginatedVideos = userVideos.slice(skip, skip + limit);
  
  const totalCount = userVideos.length;
  const totalPages = Math.ceil(totalCount / limit);
  
  res.json({
    videos: paginatedVideos.map(video => ({
      id: video.id,
      title: video.title,
      artifacts: artifacts.filter(a => a.videoId === video.id).map(artifact => ({
        id: artifact.id,
        type: artifact.type
      }))
    })),
    pagination: {
      currentPage: page,
      totalPages,
      totalCount,
      limit,
      hasNext: page < totalPages,
      hasPrevious: page > 1
    }
  });
});

app.get('/video/:id/url', mockAuth, async (req, res) => {
  await delay(200);
  const { id } = req.params;
  
  const video = videos.find(v => v.id === id && v.userId === req.user.id);
  if (!video) {
    return res.status(404).json({ message: 'Video not found' });
  }
  
  res.json({
    url: `https://mock-s3-bucket.s3.amazonaws.com/videos/${id}/${video.fileName}?expires=${Date.now() + 3600000}`,
    expiresAt: new Date(Date.now() + 3600 * 1000).toISOString()
  });
});

app.post('/video/:id/ai-content', async (req, res) => {
  await delay(500);
  const { id } = req.params;
  const { summary, title, subtitlesText } = req.body;
  
  if (!summary || !title || !subtitlesText) {
    return res.status(400).json({ message: 'Summary, title, and subtitlesText are required' });
  }
  
  const video = videos.find(v => v.id === id);
  if (!video) {
    return res.status(404).json({ message: 'Video not found' });
  }
  
  const contentId = uuidv4();
  const existingContentIndex = aiContent.findIndex(c => c.videoId === id);
  
  if (existingContentIndex !== -1) {
    aiContent[existingContentIndex] = {
      ...aiContent[existingContentIndex],
      aiTitle: title,
      aiSummary: summary,
      subtitlesText: subtitlesText,
      updatedAt: new Date().toISOString()
    };
  } else {
    aiContent.push({
      id: contentId,
      videoId: id,
      aiTitle: title,
      aiSummary: summary,
      subtitlesText: subtitlesText,
      createdAt: new Date().toISOString()
    });
  }
  
  res.json({
    success: true,
    aiContentId: contentId,
    message: 'AI content saved successfully'
  });
});

app.get('/video/artifact/:id/url', mockAuth, async (req, res) => {
  await delay(200);
  const { id } = req.params;
  
  const artifact = artifacts.find(a => a.id === id);
  if (!artifact) {
    return res.status(404).json({ message: 'Artifact not found' });
  }
  
  res.json({
    url: `https://mock-s3-bucket.s3.amazonaws.com/artifacts/${id}/file.${artifact.type.toLowerCase()}?expires=${Date.now() + 3600000}`,
    expiresAt: new Date(Date.now() + 3600 * 1000).toISOString()
  });
});

// Analytics routes
app.get('/analytics', mockAuth, async (req, res) => {
  await delay(600);
  const userVideos = videos.filter(v => v.userId === req.user.id && v.status === 'COMPLETED');
  
  let totalVideoFileSize = 0;
  let totalArtifactFileSize = 0;
  let totalDuration = 0;
  
  const taskAnalytics = userVideos.map(video => {
    const videoArtifacts = artifacts.filter(a => a.videoId === video.id);
    const videoArtifactFileSize = videoArtifacts.reduce((sum, a) => sum + (a.fileSize || 0), 0);
    
    totalVideoFileSize += video.fileSize;
    totalArtifactFileSize += videoArtifactFileSize;
    totalDuration += video.duration;
    
    return {
      id: video.id,
      title: video.title,
      fileName: video.fileName,
      videoFileSize: video.fileSize,
      artifactFileSize: videoArtifactFileSize,
      totalFileSize: video.fileSize + videoArtifactFileSize,
      duration: video.duration,
      artifactCount: videoArtifacts.length,
      completedAt: video.updatedAt || video.createdAt,
      createdAt: video.createdAt,
      processingTime: Math.floor(Math.random() * 300000) + 60000 // Random processing time
    };
  });
  
  const formatDuration = (seconds) => {
    if (seconds === 0) return "0s";
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = seconds % 60;
    
    const parts = [];
    if (hours > 0) parts.push(`${hours}h`);
    if (minutes > 0) parts.push(`${minutes}m`);
    if (remainingSeconds > 0) parts.push(`${remainingSeconds}s`);
    
    return parts.join(' ');
  };
  
  res.json({
    summary: {
      totalCompletedTasks: userVideos.length,
      totalVideoFileSize,
      totalArtifactFileSize,
      totalFileSize: totalVideoFileSize + totalArtifactFileSize,
      totalDuration,
      totalDurationFormatted: formatDuration(totalDuration),
      averageTaskDuration: userVideos.length > 0 ? Math.round(totalDuration / userVideos.length) : 0,
      averageFileSize: userVideos.length > 0 ? Math.round((totalVideoFileSize + totalArtifactFileSize) / userVideos.length) : 0,
      totalArtifacts: artifacts.filter(a => userVideos.some(v => v.id === a.videoId)).length
    },
    tasks: taskAnalytics
  });
});

app.get('/analytics/summary', mockAuth, async (req, res) => {
  await delay(400);
  const userVideos = videos.filter(v => v.userId === req.user.id && v.status === 'COMPLETED');
  
  const totalVideoFileSize = userVideos.reduce((sum, v) => sum + v.fileSize, 0);
  const totalArtifactFileSize = artifacts
    .filter(a => userVideos.some(v => v.id === a.videoId))
    .reduce((sum, a) => sum + (a.fileSize || 0), 0);
  const totalDuration = userVideos.reduce((sum, v) => sum + v.duration, 0);
  
  const formatDuration = (seconds) => {
    if (seconds === 0) return "0s";
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = seconds % 60;
    
    const parts = [];
    if (hours > 0) parts.push(`${hours}h`);
    if (minutes > 0) parts.push(`${minutes}m`);
    if (remainingSeconds > 0) parts.push(`${remainingSeconds}s`);
    
    return parts.join(' ');
  };
  
  res.json({
    totalCompletedTasks: userVideos.length,
    totalVideoFileSize,
    totalArtifactFileSize,
    totalFileSize: totalVideoFileSize + totalArtifactFileSize,
    totalDuration,
    totalDurationFormatted: formatDuration(totalDuration),
    averageTaskDuration: userVideos.length > 0 ? Math.round(totalDuration / userVideos.length) : 0,
    averageFileSize: userVideos.length > 0 ? Math.round((totalVideoFileSize + totalArtifactFileSize) / userVideos.length) : 0,
    totalArtifacts: artifacts.filter(a => userVideos.some(v => v.id === a.videoId)).length
  });
});

app.get('/analytics/range', mockAuth, async (req, res) => {
  await delay(400);
  const { startDate, endDate } = req.query;
  
  if (!startDate || !endDate) {
    return res.status(400).json({ message: 'startDate and endDate are required' });
  }
  
  const start = new Date(startDate);
  const end = new Date(endDate);
  
  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    return res.status(400).json({ message: 'Invalid date format. Use ISO date strings.' });
  }
  
  end.setHours(23, 59, 59, 999);
  
  const filteredVideos = videos.filter(v => {
    const videoDate = new Date(v.createdAt);
    return v.userId === req.user.id && 
           v.status === 'COMPLETED' && 
           videoDate >= start && 
           videoDate <= end;
  });
  
  const totalVideoFileSize = filteredVideos.reduce((sum, v) => sum + v.fileSize, 0);
  const totalArtifactFileSize = artifacts
    .filter(a => filteredVideos.some(v => v.id === a.videoId))
    .reduce((sum, a) => sum + (a.fileSize || 0), 0);
  const totalDuration = filteredVideos.reduce((sum, v) => sum + v.duration, 0);
  
  const formatDuration = (seconds) => {
    if (seconds === 0) return "0s";
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = seconds % 60;
    
    const parts = [];
    if (hours > 0) parts.push(`${hours}h`);
    if (minutes > 0) parts.push(`${minutes}m`);
    if (remainingSeconds > 0) parts.push(`${remainingSeconds}s`);
    
    return parts.join(' ');
  };
  
  res.json({
    dateRange: {
      startDate: start.toISOString(),
      endDate: end.toISOString()
    },
    summary: {
      totalCompletedTasks: filteredVideos.length,
      totalVideoFileSize,
      totalArtifactFileSize,
      totalFileSize: totalVideoFileSize + totalArtifactFileSize,
      totalDuration,
      totalDurationFormatted: formatDuration(totalDuration),
      totalArtifacts: artifacts.filter(a => filteredVideos.some(v => v.id === a.videoId)).length
    }
  });
});

// Callback routes (for Python processor simulation)
app.post('/callback/progress', async (req, res) => {
  await delay(100);
  const { video_id, step, progress, error_message } = req.body;
  
  if (!video_id) {
    return res.status(400).json({ error: 'video_id is required' });
  }
  
  const videoIndex = videos.findIndex(v => v.id === video_id);
  if (videoIndex !== -1) {
    if (error_message) {
      videos[videoIndex].status = 'FAILED';
      videos[videoIndex].errorMessage = error_message;
      videos[videoIndex].currentStep = 'Processing failed';
    } else {
      videos[videoIndex].currentStep = step;
      videos[videoIndex].progress = progress;
      
      if (progress >= 100) {
        videos[videoIndex].status = 'COMPLETED';
      }
    }
  }
  
  res.json({ message: 'Progress updated successfully' });
});

app.post('/callback/upload-artifact', upload.single('file'), async (req, res) => {
  await delay(200);
  const { video_id, artifact_type, execution_time_minutes } = req.body;
  const file = req.file;
  
  if (!file || !video_id || !artifact_type) {
    return res.status(400).json({ 
      error: 'Missing required fields: file, video_id, artifact_type' 
    });
  }
  
  const artifactId = uuidv4();
  const artifact = {
    id: artifactId,
    videoId: video_id,
    type: artifact_type,
    fileSize: file.size,
    executionTimeMinutes: execution_time_minutes ? parseFloat(execution_time_minutes) : null,
    createdAt: new Date().toISOString()
  };
  
  artifacts.push(artifact);
  
  res.json({
    success: true,
    artifact_id: artifactId,
    s3_key: `artifacts/${video_id}/${artifactId}/${file.originalname}`,
    file_size: file.size
  });
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', message: 'Mock API server is running' });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ message: 'Endpoint not found' });
});

// Error handler
app.use((error, req, res, next) => {
  console.error('Server error:', error);
  res.status(500).json({ 
    error: 'Internal server error',
    message: error.message 
  });
});

app.listen(PORT, () => {
  console.log(`Mock API server running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
  console.log('\\nAvailable endpoints:');
  console.log('- POST /auth/register');
  console.log('- POST /auth/login');
  console.log('- POST /auth/logout');
  console.log('- GET /auth/me');
  console.log('- POST /video/upload');
  console.log('- GET /video/status/:videoId');
  console.log('- GET /video/list');
  console.log('- GET /video/artifacts');
  console.log('- GET /video/:id/url');
  console.log('- POST /video/:id/ai-content');
  console.log('- GET /video/artifact/:id/url');
  console.log('- GET /analytics');
  console.log('- GET /analytics/summary');
  console.log('- GET /analytics/range');
  console.log('- POST /callback/progress');
  console.log('- POST /callback/upload-artifact');
});