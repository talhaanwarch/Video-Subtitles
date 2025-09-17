# Video Subtitles - AI-Powered Subtitle Generation System [![CI](https://github.com/badges/ci.svg)](https://github.com/user/repo/actions) [![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)](https://github.com/user/repo/releases) [![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

A scalable, full-stack video subtitle generation system that automatically creates, enhances, and translates subtitles using advanced AI/ML technologies. This monorepo includes:

- **[Python AI Core](app/README.md)**: Handles media processing pipeline (transcription, enhancement, rendering).
- **[Node.js Backend](backend/README.md)**: API server for auth, uploads, orchestration.
- **[React Frontend](frontend/README.md)**: User interface for uploads, dashboard, analytics.
- **Shared Docs & Tests**: Root-level utilities and E2E validation.

The system processes videos through multiple stages including audio extraction, vocal separation, speech-to-text conversion, LLM enhancement, translation, and final video generation with embedded subtitles.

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
│   (React)       │◄──►│  TypeScript     │◄──►│  FastAPI Core   │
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

## 🛠️ Technologies Used

| Component       | Technologies                                                                 |
|-----------------|------------------------------------------------------------------------------|
| **Frontend**    | React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui, Zustand, React Query    |
| **Backend**     | Node.js 18, Express.js, TypeScript, Prisma ORM, Supabase Auth, AWS S3 SDK    |
| **AI Core**     | Python 3.9+, FastAPI, Uvicorn, Faster-Whisper, OpenAI API, FFmpeg, audio-separator |
| **Database**    | PostgreSQL (Supabase)                                                        |
| **Storage**     | AWS S3 (with signed URLs)                                                    |
| **Dev Tools**   | ESLint, Prettier, Jest, pytest, Postman, Docker (optional)                   |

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

### Full Stack Setup Script (Recommended)
Create a `start-stack.sh` script in root for one-command setup (assumes Docker installed for Python/Node):

```bash
#!/bin/bash
# start-stack.sh - Full stack bootstrap

echo "Starting Video Subtitles Full Stack..."

# Start Supabase (local) if needed: docker run -d --name supabase ...
# Or use cloud Supabase

# Backend
cd backend
npm install
npx prisma db push
npm run dev &
BACKEND_PID=$!

# Python Core
cd ../app
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python main.py &
PYTHON_PID=$!

# Frontend
cd ../frontend
npm install
npm run dev &
FRONTEND_PID=$!

echo "Stack running:"
echo "- Backend: http://localhost:4000 (PID: $BACKEND_PID)"
echo "- Python Core: http://localhost:8000 (PID: $PYTHON_PID)"
echo "- Frontend: http://localhost:5173 (PID: $FRONTEND_PID)"

# Wait for Ctrl+C
wait
```

Make executable: `chmod +x start-stack.sh`, run `./start-stack.sh`.

For Docker Compose (advanced): See `docker-compose.yml` (create if needed) with services for backend, app, postgres.

### Manual Step-by-Step
1. **Clone the Repository**:
   ```bash
   git clone <repository-url>
   cd Video-Subtitles
   ```

2. **Setup Node.js Backend** [See Backend README](backend/README.md):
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
   Backend: `http://localhost:4000`

3. **Setup Python AI Core** [See Python AI Core README](app/README.md):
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
   Core: `http://localhost:8000`

4. **Setup Frontend** [See Frontend README](frontend/README.md):
   ```bash
   cd frontend
   npm install
   # .env: VITE_API_URL=http://localhost:4000
   npm run dev
   ```
   Frontend: `http://localhost:5173`

5. **Verify Setup**:
   - Backend: `curl http://localhost:4000/health`
   - Python Core: `curl http://localhost:8000/health`
   - Frontend: Open browser to `http://localhost:5173`, register/login, upload video.

## 🛠️ Development Workflow

Components interact as follows:

1. **User Interaction**: Frontend (React) handles UI; calls backend APIs for auth/upload.
2. **Auth Flow**: Frontend → Backend (/auth/login) → Supabase Auth → JWT token stored in localStorage.
3. **Upload & Process**:
   - Frontend → Backend (/video/upload, multipart file + config) → S3 upload → Backend → Python Core (/process/video with S3 URL + config).
4. **Processing Pipeline**: Python Core downloads from S3, processes (audio extract → transcribe → enhance → render), callbacks to Backend (/callback/progress, /callback/upload-artifact) → DB update.
5. **Status & Artifacts**: Frontend polls Backend (/video/status/:id) → Returns progress + signed S3 URLs for downloads.
6. **Analytics**: Backend queries DB (/analytics/summary) → Aggregates user data.

Data Flow: User Input (Frontend) → API Requests (Backend) → Processing (Python + S3/DB) → Results (Signed URLs to Frontend).

For dev: Run all services concurrently; use Postman for API testing, pytest for E2E.

## 🏃 Running the Full Stack

### Local Development
- **Ports**:
  - Backend API: 4000
  - Python AI Core: 8000
  - Frontend: 5173 (Vite dev server)
  - Supabase (local Docker): 5432 (DB), 8001 (API) – or use cloud.
- **Commands**: As in Quick Start. Use terminals or the script.
- **Hot Reload**: Enabled in dev for all (nodemon, uvicorn reload, Vite).
- **Database**: Supabase cloud (recommended) or local Docker: `docker run -d -p 5432:5432 supabase/postgres`.
- **Testing End-to-End**: Upload video via frontend/dashboard; monitor console logs for processing.

### Production
- Deploy Backend to Heroku/Render (with DB add-on).
- Python Core to AWS EC2/GPU instance or Railway.
- Frontend to Vercel/Netlify.
- Use env vars for URLs (e.g., VITE_API_URL=prod-api.com).
- Monitoring: Add logging (Winston), health checks.

## 📁 Project Structure

Full monorepo structure:

```
Video-Subtitles/
├── README.md                    # This file
├── LICENSE
├── .gitignore
├── CHANGELOG.md                # Release notes
├── FEATURES.md                 # High-level features
├── Subtitles.postman_collection.json  # API testing
├── docs/                       # Additional docs
│   ├── asr-integration-specs.md
│   ├── context-feature-example.md
│   ├── fastapi-blocking-issues.md
│   ├── font-installation-guide.md
│   ├── frontend.md
│   ├── phase1_instructions.md
│   ├── phase1_tutorial.md
│   ├── s3doc.md
│   └── video-duration-ai-metadata-task.md
├── app/                        # Python AI Core [See app/README.md]
│   ├── .env.example
│   ├── artifacts.py
│   ├── callback.py
│   ├── main.py
│   ├── models.py
│   ├── requirements.txt
│   ├── video_processor.py
│   └── core/
│       ├── __init__.py
│       ├── audio/
│       │   ├── extract.py
│       │   └── separator.py
│       ├── llm/
│       │   ├── __init__.py
│       │   ├── base.py
│       │   ├── enhance.py
│       │   ├── translate.py
│       │   └── utils.py
│       ├── renderer/
│       │   ├── __init__.py
│       │   ├── burn.py
│       │   ├── main.py
│       │   ├── soft.py
│       │   └── utils.py
│       │   └── fonts/
│       │       ├── __init__.py
│       │       ├── config.py
│       │       └── validator.py
│       ├── transcribe/
│       │   ├── __init__.py
│       │   ├── assemblyai.py
│       │   ├── groq_whisper.py
│       │   ├── local_whisper.py
│       │   ├── main.py
│       │   └── utils.py
│       └── utils/
│           ├── __init__.py
│           ├── check_audio_source.py
│           ├── check_gpu_availability.py
│           ├── clean_files.py
│           ├── cmd.py
│           ├── download_file.py
│           ├── download_video.py
│           ├── lang.py
│           ├── logger.py
│           ├── progress_tracker.py
│           └── video_info.py
├── backend/                    # Node.js Backend [See backend/README.md]
│   ├── .env.example
│   ├── package.json
│   ├── package-lock.json
│   ├── server.ts
│   ├── tsconfig.json
│   ├── config/
│   │   ├── env.ts
│   │   └── supabase.ts
│   ├── lib/
│   │   └── prisma.ts
│   ├── middleware/
│   │   ├── auth.ts
│   │   └── upload.ts
│   ├── prisma/
│   │   └── schema.prisma
│   ├── routes/
│   │   ├── analytics.ts
│   │   ├── auth.ts
│   │   ├── callback.ts
│   │   └── video.ts
│   ├── services/
│   │   ├── artifactService.ts
│   │   ├── s3Service.ts
│   │   ├── storage.ts
│   │   └── videoProcessor.ts
│   ├── types/
│   │   ├── auth.ts
│   │   ├── prisma.ts
│   │   └── video.ts
│   └── utils/
│       └── configValidation.ts
├── frontend/                   # React Frontend [See frontend/README.md]
│   ├── .gitignore
│   ├── eslint.config.js
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   ├── postcss.config.js
│   ├── README.md
│   ├── tailwind.config.js
│   ├── tsconfig.app.json
│   ├── tsconfig.json
│   ├── tsconfig.node.json
│   ├── vite.config.ts
│   ├── public/
│   │   └── vite.svg
│   └── src/
│       ├── App.css
│       ├── App.tsx
│       ├── index.css
│       ├── main.tsx
│       ├── vite-env.d.ts
│       ├── assets/
│       │   └── react.svg
│       ├── components/
│       │   ├── ProtectedRoute.tsx
│       │   └── dashboard/
│       │       ├── AnalyticsSummary.tsx
│       │       ├── ProcessingHistory.tsx
│       │       ├── VideoItem.tsx
│       │       └── VideoUploadForm.tsx
│       │   └── ui/
│       │       └── button.tsx
│       ├── lib/
│       │   ├── api.ts
│       │   ├── queryClient.ts
│       │   └── utils.ts
│       ├── pages/
│       │   ├── DashboardPage.tsx
│       │   ├── LandingPage.tsx
│       │   ├── LoginPage.tsx
│       │   └── RegisterPage.tsx
│       └── store/
│           └── auth.ts
├── tests/                      # E2E and integration tests
│   ├── __init__.py
│   ├── .env.example
│   ├── config.py
│   ├── minimal_test.md
│   ├── README.md
│   ├── requirements.txt
│   └── test_e2e_workflow.py
├── mock/                       # Mock server for frontend testing
│   ├── API_SPECIFICATION.md
│   ├── package.json
│   ├── package-lock.json
│   ├── README.md
│   └── server.js
├── .claude/                    # AI assistant files (gitignored)
└── .github/                    # CI/CD workflows
```

## 🔌 API Endpoints

See [Backend README](backend/README.md) for comprehensive documentation, including cURL examples, schemas, and Postman collection.

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - Logout current user
- `GET /api/auth/me` - Get current user

### Video Processing
- `POST /api/video/upload` - Upload video for processing (multipart: `video`, `title`, `config`)
- `PATCH /api/video/:id/duration` - Update video duration (internal callback used by AI core)
- `GET /api/video/status/:videoId` - Check processing status (includes artifacts list)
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

### Frontend (.env)
```env
VITE_API_URL=http://localhost:4000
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
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Make your changes
4. Add tests if applicable (`npm test` for backend/frontend, `pytest` for Python)
5. Ensure the code follows style guidelines (ESLint, black)
6. Submit a pull request

See component READMEs for specific guidelines:
- [Backend Contributing](backend/README.md#contributing)
- [Python Core Contributing](app/README.md#contributing)
- [Frontend Contributing](frontend/README.md#contributing)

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
- Join discussions in GitHub Discussions

---
*Built with ❤️ using Node.js, Python, and modern AI technologies*