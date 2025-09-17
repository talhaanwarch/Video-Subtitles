# Node.js Backend - API Server for Video Subtitles

A robust, scalable Node.js/TypeScript backend providing RESTful APIs for user authentication, video upload and processing orchestration, artifact management, and analytics. This server acts as the central coordinator between the frontend, Python AI Core, and external services like Supabase (auth/DB) and AWS S3 (storage).

## 🚀 Introduction

### Purpose
The backend handles HTTP requests from the frontend and other clients, manages user sessions, orchestrates video processing by delegating to the Python AI Core, stores metadata in PostgreSQL, and serves secure access to files via signed S3 URLs. It ensures secure, rate-limited access to all resources and provides real-time status updates during long-running processes.

Key responsibilities:
- **API Gateway**: Exposes clean, versioned endpoints (/api/v1/... if extended).
- **Orchestration**: Triggers Python processing, handles callbacks for progress/artifacts.
- **Data Persistence**: Manages user data, video metadata, and processing history.
- **Security**: JWT authentication, input validation, CORS, rate limiting.
- **Integration**: With Supabase (auth), Prisma (ORM), AWS S3 (storage), and Python FastAPI (processing).

This backend enables a full-stack video subtitle generation system, supporting concurrent users and scalable deployment.

### Role in the Project
- **API Layer**: Serves the React frontend and potential mobile/admin clients.
- **Middleware Hub**: Auth checks, file uploads (Multer), validation (Zod).
- **Event Bridge**: Receives progress callbacks from Python core, updates DB, notifies frontend via WebSockets (future).
- **Analytics Engine**: Aggregates processing metrics for dashboard insights.

### Tech Stack
- **Runtime**: Node.js 18+ (LTS)
- **Framework**: Express.js 4.x
- **Language**: TypeScript 5.x (strict mode)
- **Database**: PostgreSQL via Prisma ORM 5.x; Supabase for managed hosting/auth
- **Authentication**: Supabase Auth (JWT tokens)
- **File Upload/Storage**: Multer for multipart, AWS SDK v3 for S3 signed URLs
- **Validation**: Zod for schema validation
- **Security**: Helmet (headers), CORS, bcryptjs (if custom hashing), express-rate-limit
- **Utilities**: dotenv for env, winston for logging, nodemon for dev reload
- **Dependencies**: Listed in `package.json` (e.g., express, prisma, @supabase/supabase-js, aws-sdk, multer, zod, typescript, etc.)
- **Dev Tools**: ESLint, Prettier, ts-node, Jest (for tests)

### Quick Setup
For local development:
```bash
cd backend
npm install
cp .env.example .env
# Edit .env with Supabase/AWS creds
npx prisma generate
npx prisma db push  # Or migrate for prod
npm run dev
```
Server runs on `http://localhost:4000`. Health: `curl http://localhost:4000/health`.

## 🏗️ Core Features and Functionalities

The backend is built with a modular Express architecture, emphasizing security, performance, and maintainability.

- **Server Architecture**: RESTful design with route modules (auth.ts, video.ts, etc.), middleware stack (auth, upload, validation), and centralized error handling.
- **Middleware**:
  - **Auth**: JWT verification using Supabase (Bearer token in Authorization header).
  - **Upload**: Multer for multipart/form-data, with file size/type limits (100MB max, video/audio only).
  - **Validation**: Zod schemas for query/body/params; automatic error responses.
  - **Rate Limiting**: Prevents abuse (e.g., 100 req/min per IP).
  - **CORS**: Configured for frontend origins (localhost:5173 in dev).
- **Authentication**: Supabase-managed user auth with email/password; JWT tokens for sessions. Supports register/login/logout/me.
- **Integrations**:
  - **Python AI Core**: POST to `http://localhost:8000/process/video` with video details/config; handles callbacks for progress (POST /api/callback/progress) and artifacts (POST /api/callback/upload-artifact).
  - **Storage**: Uploads to S3 bucket; generates pre-signed URLs for secure, temporary access (expires in 1h).
  - **Database**: Prisma for CRUD on Users, Videos, Artifacts; auto-generates types.
- **Background Processing**: Uses BullMQ or simple setInterval for polling status (future: WebSockets for real-time).
- **Error Handling**: Global handler returns JSON {error, message, status}; logs to console/file.
- **Logging**: Structured logs with timestamps, request IDs.

### High-Level Architecture Diagram
```
┌─────────────────┐    ┌──────────────────┐    ┌──────────────────┐
│   Frontend      │◄──▶│  Express Server  │───▶│ Supabase (Auth)  │
│   (React)       │    │  (server.ts)     │    │  (PostgreSQL)    │
└─────────────────┘    │ - Routes         │    └──────────────────┘
                       │ - Middleware     │              ▲
                       │ - Services       │              │ Prisma ORM
                       └───────┬──────────┘              │
                               │                          │
                       ┌───────▼──────────┐              │
                       │   AWS S3         │              │
                       │ - File Storage   │              │
                       │ - Signed URLs    │              │
                       └──────────────────┘              │
                               │                          │
                               ▼                          │
                       ┌──────────────┐                   │
                       │ Python AI    │◄──────────────────┘
                       │ Core         │  (Callbacks: Progress/Artifacts)
                       │ (FastAPI)    │
                       └──────────────┘
```

## 🔌 API Endpoints

All endpoints under `/api/` prefix. Authentication required for protected routes (Bearer token). Base URL: `http://localhost:4000/api`.

Use JSON for requests/responses unless specified. Errors: 4xx/5xx with {error: string, message: string, details?: object}.

### Authentication Endpoints
No auth required for register/login; others need valid JWT.

1. **POST /auth/register**
   - **Description**: Create new user account.
   - **Auth**: None.
   - **Request**:
     - Headers: `Content-Type: application/json`
     - Body:
       ```json
       {
         "email": "user@example.com",
         "password": "securepass123",
         "name": "John Doe"
       }
       ```
     - Validation: Email unique, password min 8 chars.
   - **Response**:
     - 201 Created:
       ```json
       {
         "response": {
           "user": {"id": "uuid", "email": "user@example.com", "name": "John Doe"},
           "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
           "refreshToken": "refresh..."
         }
       }
       ```
     - Errors: 400 (Invalid input), 409 (Email exists), 500 (Server error).
   - **cURL Example**:
     ```bash
     curl -X POST "http://localhost:4000/api/auth/register" \
       -H "Content-Type: application/json" \
       -d '{"email":"test@example.com","password":"pass123","name":"Test User"}'
     ```

2. **POST /auth/login**
   - **Description**: Authenticate user and return tokens.
   - **Auth**: None.
   - **Request**: As register, without name.
   - **Response**: 200 OK, same as register.
   - **Errors**: 401 (Invalid creds), 429 (Too many attempts).
   - **cURL**:
     ```bash
     curl -X POST "http://localhost:4000/api/auth/login" \
       -H "Content-Type: application/json" \
       -d '{"email":"test@example.com","password":"pass123"}'
     ```

3. **POST /auth/logout**
   - **Description**: Invalidate current session (blacklist token if implemented).
   - **Auth**: Bearer token required.
   - **Request**: Empty body.
   - **Response**: 200 OK, {"message": "Logged out"}.
   - **Errors**: 401 (Invalid token).
   - **cURL**:
     ```bash
     curl -X POST "http://localhost:4000/api/auth/logout" \
       -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
       -H "Content-Type: application/json"
     ```

4. **GET /auth/me**
   - **Description**: Get current user profile.
   - **Auth**: Bearer required.
   - **Request**: No body.
   - **Response**: 200 OK,
     ```json
     {
       "user": {"id": "uuid", "email": "...", "name": "...", "createdAt": "2023-..."}
     }
     ```
   - **Errors**: 401 (Unauthorized).
   - **cURL**:
     ```bash
     curl -X GET "http://localhost:4000/api/auth/me" \
       -H "Authorization: Bearer <token>"
     ```

### Video Processing Endpoints
Auth required for all. Handles upload, status, and access.

5. **POST /video/upload**
   - **Description**: Upload video/audio file and queue for processing. Triggers Python core.
   - **Auth**: Bearer required.
   - **Request**:
     - Multipart/form-data: `video` (file, max 100MB, types: video/*, audio/*), `title` (string), `config` (JSON string for processing options).
     - Headers: `Authorization: Bearer <token>`
   - **Response**:
     - 201 Created:
       ```json
       {
         "id": "vid_uuid",
         "title": "My Video",
         "fileName": "video.mp4",
         "fileSize": 52428800,
         "mimeType": "video/mp4",
         "status": "UPLOADING",
         "progress": 0,
         "createdAt": "2023-...",
         "user": {"id": "...", "name": "..."}
       }
       ```
     - After upload, backend downloads to S3, calls Python /process/video, updates status.
   - **Errors**: 400 (Invalid file/config), 413 (Payload too large), 401.
   - **cURL Example** (use --form for multipart):
     ```bash
     curl -X POST "http://localhost:4000/api/video/upload" \
       -H "Authorization: Bearer <token>" \
       -F "video=@/path/to/video.mp4" \
       -F "title=Test Video" \
       -F "config={\"input_language\":\"en\",\"llm\":{\"enabled\":true}}"
     ```
   - **Postman**: Use collection `Subtitles.postman_collection.json` in root.

6. **GET /video/status/:videoId**
   - **Description**: Get real-time processing status and artifacts.
   - **Auth**: Bearer.
   - **Path Param**: `videoId` (UUID).
   - **Response**: 200 OK,
     ```json
     {
       "id": "vid_uuid",
       "status": "PROCESSING",  // UPLOADING | PROCESSING | COMPLETED | FAILED
       "progress": 75,
       "currentStep": "transcribing",
       "artifacts": [  // If completed
         {"id": "art_uuid", "type": "srt", "fileSize": 1024, "createdAt": "..."}
       ],
       "errorMessage": null  // If failed
     }
     ```
   - **Errors**: 404 (Video not found), 401.
   - **cURL**:
     ```bash
     curl -X GET "http://localhost:4000/api/video/status/vid_123" \
       -H "Authorization: Bearer <token>"
     ```
   - Poll every 5s during processing.

7. **GET /video/list**
   - **Description**: List user's videos with basic info.
   - **Auth**: Bearer.
   - **Query Params**: Optional `page=1`, `limit=10`, `status=COMPLETED`.
   - **Response**: 200 OK,
     ```json
     {
       "videos": [
         {
           "id": "vid_uuid",
           "title": "...",
           "fileName": "...",
           "status": "COMPLETED",
           "progress": 100,
           "currentStep": null,
           "createdAt": "...",
           "artifactCount": 5
         }
       ],
       "pagination": {"currentPage": 1, "totalPages": 1, "totalCount": 5}
     }
     ```
   - **Errors**: 401.
   - **cURL**:
     ```bash
     curl -X GET "http://localhost:4000/api/video/list?page=1&limit=10" \
       -H "Authorization: Bearer <token>"
     ```

8. **GET /video/artifacts**
   - **Description**: Paginated list of videos with full artifacts details.
   - **Auth**: Bearer.
   - **Query**: `page`, `limit`.
   - **Response**: Similar to /list, but each video includes "artifacts": array of full details.
   - **Errors**: 401.
   - **cURL**: As /list, but endpoint /video/artifacts.

9. **GET /video/:videoId/url**
   - **Description**: Get signed S3 URL for original video access.
   - **Auth**: Bearer.
   - **Response**: 200 OK,
     ```json
     {
       "url": "https://bucket.s3.amazonaws.com/video.mp4?X-Amz-...",
       "expiresAt": "2023-10-01T12:00:00Z"
     }
     ```
   - **Errors**: 404, 401.
   - **cURL**:
     ```bash
     curl -X GET "http://localhost:4000/api/video/vid_123/url" \
       -H "Authorization: Bearer <token>"
     ```

10. **GET /video/artifact/:artifactId/url**
    - **Description**: Get signed URL for specific artifact download.
    - **Auth**: Bearer.
    - **Response**: As above.
    - **Errors**: 404 (Artifact not ready/found), 401.
    - **cURL**:
      ```bash
      curl -X GET "http://localhost:4000/api/video/artifact/art_uuid/url" \
        -H "Authorization: Bearer <token>"
      ```
    - Poll if "not ready"; backend checks DB.

11. **PATCH /video/:videoId/duration** (Internal)
    - **Description**: Update video duration (called by Python core callback).
    - **Auth**: Internal (API key?).
    - **Body**: {"duration": 120.5}
    - **Response**: 200 OK.

### Analytics Endpoints
Auth required.

12. **GET /analytics/summary**
    - **Description**: Aggregated metrics for user (total videos, duration, sizes).
    - **Auth**: Bearer.
    - **Response**: 200 OK,
      ```json
      {
        "totalCompletedTasks": 10,
        "totalVideoFileSize": 524288000,
        "totalArtifactFileSize": 10485760,
        "totalFileSize": 534773760,
        "totalDuration": 1200.5,
        "totalDurationFormatted": "20h 0m",
        "averageTaskDuration": 120.05,
        "averageFileSize": 53477376,
        "totalArtifacts": 50
      }
      ```
    - **Errors**: 401.
    - **cURL**:
      ```bash
      curl -X GET "http://localhost:4000/api/analytics/summary" \
        -H "Authorization: Bearer <token>"
      ```

13. **GET /analytics**
    - **Description**: Full analytics data (per-video breakdown).
    - **Auth**: Bearer.
    - **Query**: `startDate=2023-01-01&endDate=2023-12-31`.
    - **Response**: Array of task analytics.
    - **Errors**: 401.

### Callback Endpoints (Internal - Called by Python Core)
Protected by secret or IP whitelist.

14. **POST /callback/progress**
    - **Description**: Update video progress/status from AI core.
    - **Auth**: Internal (NODE_API_URL callback).
    - **Body**:
      ```json
      {
        "videoId": "vid_123",
        "status": "PROCESSING",
        "progress": 50,
        "currentStep": "llm_enhance",
        "error": null
      }
      ```
    - **Response**: 200 OK, {"acknowledged": true}.
    - **Errors**: 400 (Invalid videoId), 500.

15. **POST /callback/upload-artifact**
    - **Description**: Notify new artifact uploaded to S3.
    - **Body**:
      ```json
      {
        "videoId": "vid_123",
        "artifact": {
          "id": "art_uuid",
          "type": "srt",
          "fileSize": 1024,
          "s3Key": "artifacts/srt/vid_123.srt",
          "createdAt": "..."
        }
      }
      ```
    - **Response**: 200 OK.

### Health Check
- **GET /health** (No auth): {"status": "ok", "timestamp": "...", "uptime": 123, "environment": "development"}.

**Postman Collection**: Import root `Subtitles.postman_collection.json` for all endpoints, including auth setup and video upload tests.

**Status Codes**:
- 2xx: Success
- 400: Bad Request (validation)
- 401: Unauthorized (token missing/invalid)
- 403: Forbidden (insufficient perms)
- 404: Not Found
- 413: Payload Too Large
- 429: Rate Limit Exceeded
- 500: Internal Error

**Error Format**:
```json
{
  "error": "ValidationError",
  "message": "Invalid email format",
  "details": {"field": "email"}
}
```

## 🛠️ Installation and Setup

### Prerequisites
- Node.js 18+ and npm/yarn
- PostgreSQL (via Supabase) or local instance
- Supabase project (free tier ok)
- AWS account with S3 bucket created
- Python AI Core running (for full testing)

### Step-by-Step Guide
1. **Clone Repository**:
   ```bash
   git clone <repo-url>
   cd Video-Subtitles/backend
   ```

2. **Install Dependencies**:
   ```bash
   npm install
   # Or yarn install
   ```

3. **Environment Configuration**:
   ```bash
   cp .env.example .env
   ```
   Edit `.env`:
   ```
   NODE_ENV=development
   PORT=4000
   DATABASE_URL="postgresql://user:pass@db.supabase.co:5432/postgres"
   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_ANON_KEY=eyJ...
   SUPABASE_SERVICE_KEY=eyJ...  # For server-side ops
   AWS_ACCESS_KEY_ID=AKIA...
   AWS_SECRET_ACCESS_KEY=...
   AWS_REGION=us-east-1
   AWS_S3_BUCKET_NAME=video-subtitles-bucket
   PYTHON_API_URL=http://localhost:8000
   JWT_SECRET=your-super-secret-key  # If custom JWT
   ```
   - Get Supabase keys from dashboard (Settings > API).
   - Create S3 bucket with public read? No, private with signed URLs.
   - DATABASE_URL from Supabase (Connection Pooler).

4. **Database Setup**:
   ```bash
   npx prisma generate  # Generate client from schema.prisma
   npx prisma db push   # Sync schema to DB (dev)
   # Or npx prisma migrate dev --name init  # For migrations
   npx prisma studio    # Browse DB in browser
   ```
   Schema in `prisma/schema.prisma`: Models for User, Video, Artifact.

5. **Seed Data (Optional)**:
   ```bash
   npx prisma db seed  # If seed script added
   ```

6. **Run in Development**:
   ```bash
   npm run dev  # nodemon server.ts
   ```
   - Auto-reload on changes.
   - Logs: Verbose in dev.

7. **Production Mode**:
   - Build: `npm run build` (tsc compile to dist/)
   - Run: `npm start` (node dist/server.js)
   - Process Manager: PM2 (`pm2 start ecosystem.config.js --env production`)
     Example ecosystem.js:
     ```js
     module.exports = {
       apps: [{
         name: 'video-backend',
         script: 'dist/server.js',
         instances: 'max',
         env: { NODE_ENV: 'production', PORT: 4000 }
       }]
     };
     ```
   - Docker: See Dockerfile (if created): FROM node:18-alpine, COPY ., npm ci, prisma generate, CMD ["npm", "start"].

### Verification
- Health: `curl http://localhost:4000/health` → {"status": "ok"}
- DB: `npx prisma studio` → See tables.
- Auth: Test register/login with Postman.

## 🗄️ Database Schema

Uses Prisma ORM with PostgreSQL. Schema defined in `prisma/schema.prisma`. Key models:

### User
- id: String (UUID, @id @default(cuid()))
- email: String @unique
- name: String?
- createdAt: DateTime @default(now())
- updatedAt: DateTime @updatedAt
- Relations: Has many Videos

### Video
- id: String (UUID) @id @default(cuid())
- title: String
- fileName: String
- fileSize: BigInt
- mimeType: String
- s3Key: String  // Original video key
- status: VideoStatus (enum: UPLOADING | PROCESSING | COMPLETED | FAILED)
- progress: Int @default(0)
- currentStep: String?  // e.g., "transcribing"
- duration: Float?  // Seconds
- config: Json?  // Processing config
- errorMessage: String?
- createdAt: DateTime @default(now())
- updatedAt: DateTime @updatedAt
- userId: String
- user: User @relation(fields: [userId], references: [id])
- artifacts: Artifact[]

### Artifact
- id: String (UUID) @id @default(cuid())
- type: ArtifactType (enum: SRT | VTT | JSON | VIDEO | AUDIO)
- fileSize: BigInt
- s3Key: String
- createdAt: DateTime @default(now())
- videoId: String
- video: Video @relation(fields: [videoId], references: [id], onDelete: Cascade)

**Enums**:
- VideoStatus: UPLOADING | PROCESSING | COMPLETED | FAILED
- ArtifactType: SRT | VTT | JSON | MP4 | MP3 | ... (expand as needed)

**Migrations**: Use `prisma migrate` for schema changes. Indexes on userId, status for queries.

No full ER diagram in text; visualize with `npx prisma studio` or tools like dbdiagram.io from schema.

**Seeding**: Add sample users/videos in `prisma/seed.ts` if needed.

## 🧪 Testing

### Unit/Integration Tests
- Framework: Jest + Supertest (HTTP testing)
- Run: `npm test` or `npm run test:watch`
- Coverage: `npm run test:cov` (aim 80%+)
- Examples: Test routes (auth login), services (S3 upload), middleware (validation).
- Mocks: Jest mocks for Prisma, AWS SDK, Supabase.

### End-to-End Tests
- Reference root `tests/test_e2e_workflow.py` (Python pytest, but calls this backend).
- Run: `cd ../tests && python test_e2e_workflow.py`
- Covers: Full user journey (login, upload, status polling, artifact download).
- Requires: Backend + Python core running, test video file.

### API Testing
- Postman: Import `Subtitles.postman_collection.json`; includes env vars for local/dev.
- Tools: Insomnia, curl scripts in docs.
- Load Testing: Artillery or k6 for concurrency.

Add tests for new endpoints; run `npm run lint && npm test` before PR.

## 🚀 Deployment

### Basic Guide
1. **Build**: `npm run build` → Compiles TS to JS in /dist.
2. **Environment**: Set prod .env (secure keys via secrets manager).
3. **Database**: Run migrations: `npx prisma migrate deploy`.
4. **Hosting Options**:
   - **Heroku**: `heroku create`, add Postgres add-on, set env vars, `git push heroku main`. Use Procfile: `web: npm start`.
   - **AWS (EC2/Elastic Beanstalk)**: Deploy via EB CLI, IAM role for S3/DB access. Use RDS for PostgreSQL.
   - **Vercel/Netlify**: Serverless (adapt to API routes), but for full Express, use Railway or Render.
   - **Docker/K8s**: Build image, deploy to ECS/EKS; scale workers.
5. **Scaling Considerations**:
   - Horizontal: Multiple instances behind load balancer (ALB).
   - DB: Read replicas for analytics.
   - Queue: Add Redis + BullMQ for job queuing (uploads/processing).
   - CDN: CloudFront for S3 artifacts.
   - Monitoring: PM2 logs, New Relic, or AWS CloudWatch.

### CI/CD
- GitHub Actions: Lint/test on PR, deploy on merge.
- Badges: Add to root README (build status, coverage).

## 🔧 Troubleshooting and Security

### Common Issues
- **DB Connection Failed**: Check DATABASE_URL, Supabase status. Test: `npx prisma db pull`.
- **S3 Upload Errors**: Verify AWS creds/bucket policy (allow PutObject). Logs: Check AWS console.
- **CORS Errors**: Frontend can't access? Update cors origins in server.ts.
- **JWT Invalid**: Token expired? Implement refresh. Check SUPABASE keys.
- **Upload Timeout**: Large files; increase Multer limits, use chunked uploads.
- **Prisma Errors**: Schema mismatch; run `prisma db push`.
- **Port Conflict**: Change PORT env.
- **Slow Queries**: Index on video.status/userId; use Prisma's $queryRaw for complex analytics.

### Security
- **Rate Limiting**: Integrated (express-rate-limit: 100/min global, 10/min login).
- **CORS**: Restricted to trusted origins; credentials: true.
- **Helmet**: Security headers (CSP, HSTS, etc.).
- **Input Sanitization**: Zod validation prevents injection; no SQL (Prisma params).
- **Secrets**: Never commit .env; use .gitignore. Rotate keys regularly.
- **HTTPS**: Enforce in prod (via reverse proxy like Nginx).
- **Auditing**: Log all auth/upload events; monitor for anomalies.
- **Vulnerabilities**: Run `npm audit`; update deps weekly.
- **OWASP Top 10**: Mitigated (auth broken access, injection via ORM, etc.).

Debug: Set NODE_ENV=development for stack traces. Logs in console; add Winston for files.

## 🤝 Contributing

### Code Style
- **Linting**: ESLint + Prettier: `npm run lint` (fix: `npm run lint:fix`).
- **Types**: Strict TS: No any; use interfaces from types/.
- **Commits**: Semantic: `feat: add endpoint`, `fix: cors bug`. Use conventional-changelog.

### Guidelines
1. **Setup**: Follow Installation; run `npm run dev` + tests.
2. **Branching**: `feat/new-endpoint`, `fix/bug-desc`. Rebase main.
3. **Adding Features**:
   - New Route: Add to routes/, export from server.ts.
   - Service: Business logic in services/ (e.g., videoService.ts).
   - DB Changes: Update schema.prisma, `prisma generate && db push`.
   - Validation: Zod schema in utils/configValidation.ts.
   - Tests: Add Jest cases; mock externals.
4. **PR Process**:
   - Title: "feat(auth): add refresh token support"
   - Description: Changes, screenshots (if UI), related issues.
   - Checklist: Tests pass, lint clean, docs updated (this README, API section).
   - Review: At least 1 approval; squash merge.
5. **Bugs**: Repro steps, env details, logs. Assign priority.

Align with root project standards (root README.md). For API changes, update Postman collection.

---
*Built with ❤️ using Node.js, TypeScript, and modern web standards.*