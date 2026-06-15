# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## How to Use This File
- Update this file with each release or major commit.
- Use subsections for component-specific changes (Python App, Node.js Backend, Frontend).
- Follow the structure: Added, Changed, Deprecated, Removed, Fixed, Security.
- Bump version: MAJOR.MINOR.PATCH (e.g., 1.1.0 for minor features).

## [Unreleased]
### Added
- **Tier-Based Quota System**: Implemented configurable user tiers (Free, Standard, Premium, Enterprise) with usage limits on video count and duration
  - Database: Added UserTier enum, Quota model for tier definitions, UserQuota model for tracking monthly usage
  - Backend: QuotaService class with validation methods, GET /api/quota/usage-limits endpoint, upload enforcement with monthly resets via cron
  - Frontend: Pricing display on landing page, quota usage dashboard, client-side validation for file size/duration using HTML5 media elements
  - Python Core: Duration quota checking in video processor with API integration
  - Features: Free tier (25 videos/month, 15min/video), client-side prevention, server-side enforcement, real-time UI feedback

### Changed
### Deprecated
### Removed
### Fixed
- Fixed quota seeding issue by adding Prisma seed configuration to package.json, ensuring tier definitions are properly inserted on database setup
### Security

## [1.0.0] - 2025-09-13

### Added
Initial release of the Video Subtitles AI-Powered Subtitle Generation System. This monorepo establishes the full-stack architecture for automated subtitle creation, enhancement, and translation.

#### Python App
- **Core Processing Pipeline**: Multi-stage media processing including audio extraction (FFmpeg), optional vocal separation (audio-separator), speech-to-text transcription (Faster-Whisper local, Groq, AssemblyAI), LLM enhancement and translation (OpenAI GPT, Google Gemini via OpenRouter), and subtitle rendering (burn-in or soft subs with FFmpeg).
- **FastAPI Server**: REST API endpoint `/process/video` for asynchronous job queuing with ThreadPoolExecutor; supports configurable pipelines via Pydantic models.
- **Artifact Generation**: Outputs SRT,  JSON transcripts, translated subs, rendered videos, and audio clips; automatic upload to S3 via callbacks.
- **Progress Tracking**: Real-time callbacks to backend with status updates (e.g., "transcribing", 75% progress).
- **Multi-Language Support**: 50+ languages for input/output; ISO 639-1 codes.
- **Error Handling & Cleanup**: Robust temp file management, retries for API calls, fallback to CPU if GPU unavailable.
- **Configuration**: .env for API keys, per-request JSON config for models/backends.
- **Dependencies**: requirements.txt with fastapi, uvicorn, faster-whisper, openai, google-generativeai, ffmpeg-python, etc.

#### Node.js Backend
- **RESTful API Server**: Express.js with TypeScript; routes for auth, video management, callbacks, analytics.
- **Authentication**: Supabase Auth integration for register/login/logout/me; JWT Bearer tokens.
- **Video Endpoints**: Upload (multipart with Multer, 100MB limit), status polling, list/paginated artifacts, signed S3 URLs for videos/artifacts.
- **Orchestration**: Triggers Python core processing; handles internal callbacks for progress and artifact uploads.
- **Database**: Prisma ORM with PostgreSQL (Supabase); models for User, Video (status, progress, config), Artifact (type, S3 key).
- **Storage**: AWS S3 integration for secure file uploads and temporary signed URLs (1h expiry).
- **Validation & Security**: Zod schemas, Helmet, CORS, rate limiting; global error handler.
- **Analytics**: Summary endpoints for metrics (total tasks, durations, sizes).
- **Dependencies**: package.json with express, prisma, @supabase/supabase-js, aws-sdk, multer, zod, typescript.

#### Frontend
- **React Application**: Vite + TypeScript; responsive UI with Tailwind CSS and shadcn/ui components.
- **Authentication Pages**: Landing, Login, Register with form validation (React Hook Form + Zod).
- **Dashboard**: VideoUploadForm (drag-drop, language/config selection), ProcessingHistory (status list), AnalyticsSummary (metrics), VideoItem (artifact downloads with signed URLs).
- **State Management**: Zustand for auth, React Query for API caching/polling.
- **API Integration**: Axios client with auth interceptors; real-time status updates via polling.
- **Features**: File validation (type/size), progress bars, error toasts, mobile-responsive design.
- **Dependencies**: package.json with react, vite, tailwindcss, @tanstack/react-query, zustand, lucide-react.

### Changed
N/A (Initial release)

### Deprecated
N/A

### Removed
N/A

### Fixed
N/A

### Security
- Backend: JWT validation, input sanitization, private S3 bucket with signed URLs only.
- All components: No hardcoded secrets; env vars required.

[1.0.0]: https://github.com/talhaanwarch/Video-Subtitles/releases/tag/v1.0.0