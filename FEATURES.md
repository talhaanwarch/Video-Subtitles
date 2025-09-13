# Project Features - Video Subtitles System

This document provides an overview of the implemented and planned features for the entire Video Subtitles project. It serves as a product backlog, prioritized by MVP (Minimum Viable Product) essentials, current capabilities, and future enhancements. Features are categorized by component where applicable, with user stories, acceptance criteria, and links to relevant documentation or code.

Features are tracked with status:
- **Done**: Fully implemented and tested.
- **In Progress**: Under development.
- **Planned**: Prioritized for future releases.
- **Backlog**: Ideas for consideration.

## Implemented Features (MVP)

These form the core functionality for subtitle generation workflow.

| Feature | Description | User Story | Acceptance Criteria | Status | Links |
|---------|-------------|------------|---------------------|--------|-------|
| User Authentication | Secure registration, login, logout, and profile retrieval using Supabase Auth with JWT tokens. | As a user, I want to create an account and log in securely so I can access my processing history. | - Register with email/password/name.<br>- Login returns access token.<br>- Protected routes require Bearer token.<br>- Logout invalidates session.<br>- Error for invalid creds (401). | Done | [Backend README - Auth](backend/README.md#authentication-endpoints), [Frontend - Auth Pages](frontend/README.md#authentication) |
| Video/Audio Upload | Drag-and-drop upload of media files (up to 100MB) with validation; stores in S3. | As a user, I want to upload videos or audio files easily so I can start processing. | - Supports MP4/AVI/MOV/MKV/WebM, MP3/WAV/M4A/FLAC/AAC.<br>- Client-side validation (type/size).<br>- Progress bar during upload.<br>- Backend multipart handling with Multer.<br>- Returns video ID immediately. | Done | [Frontend - Upload Form](frontend/README.md#media-processing), [Backend - Upload Endpoint](backend/README.md#post-videoupload) |
| Processing Pipeline Orchestration | Backend triggers Python core for full pipeline: audio extract, vocal sep, transcription, enhancement, translation, rendering. | As a user, I want my uploaded media processed automatically so I get subtitles without manual work. | - Configurable via JSON (languages, models, options).<br>- Asynchronous: Upload → S3 → Python POST → Callbacks for updates.<br>- Handles errors/failures with cleanup.<br>- Supports 50+ languages. | Done | [Python App README - Pipeline](app/README.md#core-features-and-functionalities), [Backend - Video Endpoints](backend/README.md#video-processing-endpoints) |
| Real-time Status Tracking | Polling-based progress updates; statuses like UPLOADING, PROCESSING, COMPLETED. | As a user, I want to see processing progress so I know when it's ready. | - Frontend polls /status/:id every 5s.<br>- Returns progress %, current step (e.g., "transcribing").<br>- Backend updates via Python callbacks.<br>- UI shows bars, steps, errors. | Done | [Frontend - Dashboard](frontend/README.md#dashboard), [Backend - Status Endpoint](backend/README.md#get-videostatusvideoId) |
| Artifact Generation & Download | Generate SRT/VTT/JSON/video artifacts; secure signed S3 URLs for download. | As a user, I want to download subtitles and rendered videos easily. | - Multiple formats (SRT, VTT, JSON, MP4 with subs).<br>- List artifacts per video.<br>- Signed URLs expire in 1h.<br>- UI dropdown for selection with size/time info. | Done | [Python App - Artifacts](app/README.md#artifact-generation), [Backend - Artifact URLs](backend/README.md#get-videoartifactartifactIdurl) |
| Analytics Dashboard | Summary metrics: total tasks, durations, file sizes, artifact counts. | As a user, I want analytics to track my usage and performance. | - Aggregated data from DB.<br>- Date range filtering.<br>- UI cards/charts for totals/averages.<br>- Includes formatted durations (e.g., "20h"). | Done | [Frontend - Analytics](frontend/README.md#dashboard), [Backend - Analytics](backend/README.md#get-analyticssummary) |
| Multi-Language Support | Transcription and translation in 50+ languages (ISO codes). | As a user, I want to process non-English media so subtitles match my needs. | - Auto-detect input lang.<br>- Select target for translation.<br>- LLM handles context-aware translation.<br>- Full list in docs. | Done | [Root README - Languages](README.md#supported-languages), [Python - Config](app/README.md#processing-configuration) |
| Configuration Options | Toggle vocal sep, choose Whisper model, enable LLM/translation, subtitle style. | As a user, I want customizable processing so I can optimize for accuracy/speed. | - JSON config in upload (validated with Zod/Pydantic).<br>- Defaults for all options.<br>- UI dropdowns/selects for choices. | Done | [Frontend - Config Options](frontend/README.md#media-processing), [Python - Config Schema](app/README.md#processing-configuration) |

## Planned Features

Prioritized enhancements post-MVP.

| Feature | Description | User Story | Acceptance Criteria | Status | Links/Notes |
|---------|-------------|------------|---------------------|--------|-------------|
| Real-time Updates with WebSockets | Replace polling with WebSockets for instant progress notifications. | As a user, I want live updates without refreshing so processing feels responsive. | - Socket.io integration in backend/frontend.<br>- Emit events on status changes.<br>- Fallback to polling if WS fails.<br>- Room-based per video ID. | Planned | Extend [Backend Callbacks](backend/README.md#callback-endpoints-internal); Q1 2026 |
| Advanced User Roles & Permissions | Admin/Viewer roles; share videos, team workspaces. | As a team member, I want role-based access so I can collaborate securely. | - RBAC in Supabase/Prisma.<br>- Endpoints for sharing/invites.<br>- UI for role management. | Planned | Depends on auth enhancements; Q2 2026 |
| More AI Backends & Models | Add Anthropic Claude, Azure Speech, custom fine-tuned models. | As a user, I want more LLM/ASR options so I can choose based on cost/accuracy. | - Configurable backends in Python (e.g., claude.py).<br>- Model selection dropdown.<br>- API key per backend. | Planned | Extend [Python LLM](app/README.md#llm-enhancement); Research costs |
| Batch Processing & Queue Management | Upload multiple files; view/cancel queue. | As a user, I want to process batches so I can handle multiple videos efficiently. | - Queue system (BullMQ + Redis).<br>- UI queue list with cancel/prioritize.<br>- Limit concurrent jobs per user. | Planned | Add to [Backend Services](backend/README.md#services); Q1 2026 |
| Export & Integration Options | Export to YouTube/Vimeo, API webhooks for completion. | As a content creator, I want direct exports so I can publish subtitles quickly. | - Webhook config in user profile.<br>- One-click YouTube upload.<br>- Additional formats (SBV, TTML). | Backlog | Future integration; Q3 2026 |
| Mobile App | Native iOS/Android app using React Native. | As a mobile user, I want an app for on-the-go uploads. | - Cross-platform with Expo.<br>- Camera integration for recording.<br>- Push notifications for completion. | Backlog | Separate repo; Long-term |

## User Stories Backlog

High-level stories for upcoming sprints:

1. **MVP+ Enhancements**: Implement WebSockets and batch queue (Priority: High).
   - Acceptance: 90% test coverage, perf <2s latency.

2. **Scalability**: Add Redis caching for analytics, auto-scale Python workers.
   - Acceptance: Handle 100 concurrent users.

3. **UX Improvements**: Dark mode, accessibility (WCAG 2.1), offline upload queue.
   - Acceptance: User testing feedback loop.

4. **Monetization**: Subscription tiers (free: 5 videos/mo, pro: unlimited).
   - Acceptance: Stripe integration, usage limits in DB.

Track progress in GitHub Issues/Milestones. Link to [CHANGELOG](CHANGELOG.md) for releases.

---
*Last Updated: 2025-09-13*