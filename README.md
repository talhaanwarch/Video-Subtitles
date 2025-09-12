# Video Subtitles - AI-Powered Subtitle Generation System

A scalable, full-stack video subtitle generation system that automatically creates, enhances, and translates subtitles using advanced AI/ML technologies. The system processes videos through multiple stages including audio extraction, vocal separation, speech-to-text conversion, LLM enhancement, translation, and final video generation with embedded subtitles.

## ✨ Features

### Core Features
- **Automatic Subtitle Generation**: AI-powered speech-to-text using Whisper models
- **Audio & Video Support**: Process both video files (MP4, AVI, MOV, MKV, WebM) and audio files (MP3, WAV, M4A, FLAC, AAC)
- **Vocal Separation**: Separate vocals from background music for better transcription accuracy
- **LLM Enhancement**: Improve subtitle quality using AI models (OpenAI, Gemini, etc.)
- **Multi-language Translation**: Translate subtitles to 50+ supported languages
- **Flexible Video Output**: Soft subtitles (embedded) or burned-in subtitles
- **Real-time Progress Tracking**: Monitor processing status in real-time
- **Multiple AI Backends**: Support for local Whisper, OpenAI, and other models
- **Context-Aware Summarization**: Provide additional context for more accurate AI processing

### Advanced Features
- **User Authentication**: Secure user management with Supabase Auth
- **S3 Storage**: Scalable file storage with on-demand signed URLs for security
- **File Management**: Automatic artifact storage and cleanup
- **Configurable Processing**: Customizable processing pipelines
- **Background Processing**: Non-blocking video processing with progress callbacks
- **RESTful API**: Clean API design for easy integration

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │  Node.js        │    │  Python AI      │
│   (Future)      │◄──►│  TypeScript     │◄──►│  FastAPI Core   │
└─────────────────┘    │  Backend        │    └─────────────────┘
                       │                 │              │
                       │  - Auth         │              │
                       │  - File Upload  │              │
                       │  - Progress API │              │
                       │  - Database     │              │
                       └─────────┬───────┘              │
                                 │                      │
                       ┌─────────▼───────┐              │
                       │   Supabase      │              │
                       │  - Auth         │              │
                       │  - PostgreSQL   │              │
                       └─────────────────┘              │
                                                        │
                       ┌─────────────────┐              │
                       │   AWS S3        │              │
                       │  - File Storage │              │
                       │  - Signed URLs  │              │
                       └─────────────────┘              │
                                                        │
                       ┌─────────────────────────────────▼─┐
                       │    AI Processing Pipeline         │
                       │  1. Download & Extract Audio      │
                       │  2. Vocal Separation (Optional)   │
                       │  3. Generate Subtitles (Whisper)  │
                       │  4. Enhance with LLM (Optional)   │
                       │  5. Translate (Optional)          │
                       │  6. Create Final Video            │
                       │  7. Upload Artifacts & Cleanup    │
                       └───────────────────────────────────┘
```

## 🛠️ Technology Stack

### Backend (Node.js/TypeScript)
- **Framework**: Express.js with TypeScript
- **Database**: PostgreSQL with Prisma ORM
- **Authentication**: Supabase Auth
- **Storage**: AWS S3 with signed URLs
- **File Processing**: Multer for uploads
- **Validation**: Zod for request validation

### AI Core (Python/FastAPI)
- **Framework**: FastAPI
- **Speech-to-Text**: Faster-Whisper, OpenAI Whisper
- **Audio Processing**: FFmpeg, PyAV
- **Vocal Separation**: audio-separator
- **LLM Integration**: OpenAI, Anthropic, Gemini APIs
- **Video Processing**: FFmpeg integration

## 📋 Prerequisites

- Node.js 18+
- Python 3.9+
- FFmpeg installed
- Supabase account
- AWS S3 account
- GPU support recommended for faster processing

## 📁 Supported File Formats

### Video Files
- MP4 (.mp4)
- AVI (.avi)
- MOV (.mov)
- MKV (.mkv)
- WebM (.webm)

### Audio Files
- MP3 (.mp3)
- WAV (.wav)
- M4A (.m4a)
- FLAC (.flac)
- AAC (.aac)

**Maximum file size**: 100MB

## 🌍 Supported Languages

The system supports 50+ languages for both input (transcription) and output (translation):

### Major Languages
- English, Spanish, French, German, Italian, Portuguese
- Russian, Arabic, Urdu, Hindi, Chinese, Japanese, Korean
- Turkish, Vietnamese, Hebrew, Persian, Ukrainian

### Full Language List
Afrikaans, Arabic, Armenian, Azerbaijani, Belarusian, Bosnian, Bulgarian, Catalan, Chinese, Croatian, Czech, Danish, Dutch, English, Estonian, Finnish, French, Galician, German, Greek, Hebrew, Hindi, Hungarian, Icelandic, Indonesian, Italian, Japanese, Kannada, Kazakh, Korean, Latvian, Lithuanian, Macedonian, Malay, Marathi, Maori, Nepali, Norwegian, Persian, Polish, Portuguese, Romanian, Russian, Serbian, Slovak, Slovenian, Spanish, Swahili, Swedish, Tagalog, Tamil, Thai, Turkish, Ukrainian, Urdu, Vietnamese, Welsh

All languages use ISO 639-1 codes internally for API communication.

## 🚀 Quick Start

### 1. Clone the Repository
```bash
git clone <repository-url>
cd Video-Subtitles
```

### 2. Setup Node.js Backend
```bash
cd backend
npm install

# Configure environment variables
cp .env.example .env
# Edit .env with your Supabase and AWS S3 credentials

# Setup database
npm run db:generate
npm run db:push

# Start backend server
npm run dev
```

### 3. Setup Python AI Core
```bash
cd app
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure environment variables
cp .env.example .env
# Edit .env with your API keys

# Start AI core
python main.py
```

### 4. Verify Setup
- Node.js backend: http://localhost:4000/health
- Python AI core: http://localhost:8000/health

## 📁 Project Structure

```
Video-Subtitles/
├── backend/                    # Node.js TypeScript backend
│   ├── config/                # Configuration files
│   ├── lib/                   # Database and utilities
│   ├── middleware/            # Auth and upload middleware
│   ├── routes/                # API endpoints
│   ├── services/              # Business logic
│   ├── types/                 # TypeScript definitions
│   ├── prisma/               # Database schema
│   └── server.ts             # Main server file
├── app/                       # Python AI core
│   ├── core/                 # Core processing modules
│   │   ├── audio/           # Audio extraction and separation
│   │   ├── subtitles/       # Subtitle generation
│   │   ├── llm/            # LLM enhancement and translation
│   │   └── renderer/       # Video rendering
│   ├── main.py             # FastAPI application
│   ├── models.py           # Pydantic models
│   ├── video_processor.py  # Main processing pipeline
│   ├── callback.py         # Progress callbacks
│   └── artifacts.py        # Artifact management
└── docs/                      # Documentation
```

## 🔌 API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - Logout current user
- `GET /api/auth/me` - Get current user

### Video Processing
- `POST /api/video/upload` - Upload video for processing (multipart: `video`, `title`, `config`)
- `PATCH /api/video/:id/duration` - Update video duration (internal callback used by AI core)
- `GET /api/video/status/:videoId` - Check processing status
- `GET /api/video/list` - List user's videos
- `GET /api/video/artifacts?page=1&limit=10` - Paginated videos with artifacts
- `GET /api/video/:id/url` - Get signed URL for video access
- `GET /api/video/artifact/:id/url` - Get signed URL for artifact access

### Analytics
- `GET /api/analytics` - Full analytics for completed tasks
- `GET /api/analytics/summary` - Aggregated analytics summary
- `GET /api/analytics/range?startDate=ISO&endDate=ISO` - Analytics summary for a date range

### Callback Endpoints (Internal)
- `POST /api/callback/progress` - Processing progress updates
- `POST /api/callback/upload-artifact` - Artifact uploads

### Health Checks
- `GET /health` - Backend health status
- `GET /health` - AI core health status (port 8000)

## 📊 Processing Configuration

The system supports extensive configuration options:

```json
{
  "video": {
    "input_language": "en"
  },
  "audio": {
    "separation": {
      "enabled": false
    }
  },
  "asr": {
    "backend": "local_whisper",
    "whisper_model": "large-v3"
  },
  "llm": {
    "backend": "openrouter",
    "model": "google/gemini-2.0-flash-001",
    "enhancer": {
      "enabled": false
    },
    "translator": {
      "enabled": false,
      "target_language": "urdu"
    }
  },
  "subtitles": {
    "enabled": true,
    "mode": "burn",
    "box_opacity": 0.8,
    "font_name": "Arial",
    "font_size": 30
  },
  "api": {
    "openai_api_key": "",
    "openrouter_api_key": ""
  }
}
```

## 🧪 Testing with Postman

Import the included `Subtitles.postman_collection.json` file to test the API endpoints:

1. Register a new user
2. Login to get authentication token
3. Upload a video with processing configuration
4. Monitor processing status
5. Download generated artifacts

## 🌍 Environment Variables

### Backend (.env)
```env
DATABASE_URL=postgresql://user:pass@localhost:5432/subtitle_db
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_KEY=your-service-role-key
AWS_ACCESS_KEY_ID=your-aws-access-key
AWS_SECRET_ACCESS_KEY=your-aws-secret-key
AWS_REGION=us-east-1
AWS_S3_BUCKET_NAME=video-subtitles-ai
PYTHON_API_URL=http://localhost:8000
JWT_SECRET=your-jwt-secret
PORT=4000
NODE_ENV=development
```

### Python AI Core (.env)
```env
NODE_API_URL=http://localhost:4000
OPENAI_API_KEY=your-openai-key
OPENROUTER_API_KEY=your-openrouter-key
MAX_CONCURRENT_JOBS=3
TEMP_DIR=/tmp/subtitle_processing
PYTHON_ENV=development
```

## 📈 Processing Pipeline

1. **Video Upload**: User uploads video through REST API
2. **Audio Extraction**: Extract audio track from video
3. **Vocal Separation**: (Optional) Separate vocals from background music
4. **Speech Recognition**: Generate subtitles using Whisper or other ASR models
5. **Enhancement**: (Optional) Improve subtitle quality using LLMs
6. **Translation**: (Optional) Translate subtitles to target language
7. **Video Rendering**: Create final video with embedded or burned-in subtitles
8. **Artifact Storage**: Upload all generated files to cloud storage
9. **Cleanup**: Remove temporary files and notify completion

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

This project is proprietary software. All rights reserved.

**Usage Restrictions:**
- ❌ Commercial use prohibited without written permission
- ❌ Personal/private use prohibited without written permission
- ❌ Modification and distribution prohibited without written permission
- ❌ No warranty or liability provided

For licensing inquiries, please contact the project owner.

## 🆘 Support

For support and questions:
- Create an issue in the repository
- Check the documentation in the `docs/` folder
- Review the API collection in Postman

---

*Built with ❤️ using Node.js, Python, and modern AI technologies*