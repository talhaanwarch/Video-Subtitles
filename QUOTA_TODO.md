# Quota and Tier System Implementation TODO

This document outlines the planned implementation for a tier-based quota system in the Video Subtitles project. Currently, all users operate under a basic free tier with no enforced quotas beyond file size (100MB). The goal is to introduce configurable tiers (Free, Standard, Premium, Enterprise) with usage limits on video duration and monthly video counts. For now, focus on the Free tier enforcement and pricing display; higher tiers are "coming soon" without payment integration.

## Project Context
- **Current State**: No user-specific quotas. Video duration is extracted in Python core ([app/core/utils/video_info.py](app/core/utils/video_info.py)) and sent back via callback to backend ([backend/routes/video.ts](backend/routes/video.ts)). File size checked on upload in backend middleware ([backend/middleware/upload.ts](backend/middleware/upload.ts)).
- **New Requirements**:
  - Tiers: Free (15 min/video, 25 videos/month), Standard (40 min/video, 50 videos/month), Premium (60 min/video, 60 videos/month), Enterprise (2.5 hours/video, unlimited videos + custom model).
  - Display pricing on frontend landing page ([frontend/src/pages/LandingPage.tsx](frontend/src/pages/LandingPage.tsx)); show "Coming Soon" for paid tiers (no prices).
  - Client-side validation: Research and implement checks for file size and duration before upload to prevent unnecessary backend/Python calls.
  - Enforce Free tier limits for all users initially.
  - Database: Configurable quota table.
  - Backend: Endpoint to fetch user quotas for frontend display.
- **Constraints**: No payment gateway yet; all users default to Free. Make quotas configurable via DB for easy tier adjustments.

## Research Notes
- **Client-Side File Validation**:
  - File size: Easy via `file.size` in JS (e.g., in [frontend/src/components/dashboard/VideoUploadForm.tsx](frontend/src/components/dashboard/VideoUploadForm.tsx)).
  - Duration/Length: Possible using HTML5 Video/Audio elements to load metadata without full upload. Use `video.addEventListener('loadedmetadata', () => video.duration)` for videos; similar for audio. Libraries like `get-video-duration` or native File API. Limitations: Works for most formats but may not support all (e.g., some codecs need FFmpeg-like probing, which is server-side). Test cross-browser (Chrome, Firefox, Safari). Due to these limitations, always enforce on server-side (Python core) and return a clear, user-friendly error message (e.g., "Video exceeds Free tier limit of 15 minutes. Upgrade to continue.") via callback to frontend.
  - Conclusion: Implement client-side checks to warn/block uploads exceeding limits, but fallback to server-side enforcement for accuracy.

## TODO Checklist

### 1. Database Schema Updates (Backend: Prisma)
- [ ] Add `UserTier` enum/model in [backend/prisma/schema.prisma](backend/prisma/schema.prisma): e.g., FREE, STANDARD, PREMIUM, ENTERPRISE. Default to FREE.
- [ ] Create `Quota` model: Fields like `tier` (enum), `maxVideosPerMonth` (int), `maxDurationPerVideo` (int, in seconds), `customModel` (boolean for Enterprise). Make configurable (one row per tier).
- [ ] Add `UserQuota` relation: Link users to tier, track monthly usage (e.g., `monthlyVideosUsed` int, reset via cron job monthly).
- [ ] Update `Video` model: Add `tierAtUpload` field for auditing.
- [ ] Run `npx prisma db push` and generate migrations.
- [ ] Seed initial quotas for tiers in DB.

### 2. Backend Implementation (Node.js/Express)
- [ ] Add user tier assignment: On register/login ([backend/routes/auth.ts](backend/routes/auth.ts)), default to FREE; future endpoint to upgrade tier (POST /api/user/tier).
- [ ] Quota Fetch Endpoint: GET /api/quota (auth required) – Return user's current tier, limits, and used amounts. Use Prisma to query [backend/services/quotaService.ts](backend/services/quotaService.ts) (new service).
- [ ] Quota Enforcement:
  - On upload ([backend/routes/video.ts](backend/routes/video.ts)): Check monthly videos used < limit; if Python callback provides duration, verify post-process.
  - Duration check: Move early validation to backend if client fails; use FFmpeg in a lightweight endpoint or keep in Python but block upload if size suggests long video.
  - Error responses: 402 Payment Required or 429 Too Many Requests with quota details.
- [ ] Monthly Reset: Implement cron job (node-cron) to reset `monthlyVideosUsed` on 1st of month. Ensure no carryover from previous month – strictly reset to 0 without adding remaining quota.
- [ ] Configurability: Admin endpoint to update quota values in DB (future).

### 3. Python Core Adjustments (If Needed)
- [ ] Early Duration Check: Expose a lightweight endpoint in [app/main.py](app/main.py) for pre-upload duration probe via S3 URL (using [app/core/utils/video_info.py](app/core/utils/video_info.py)), but prefer client-side to reduce load.
- [ ] Enforce in Processing: In [app/video_processor.py](app/video_processor.py), check duration against fetched user tier/quota before full pipeline; if exceeded, halt processing and callback an error with a useful message (e.g., "Quota exceeded: Video duration (XX min) > tier limit (15 min). Upgrade required.").
- [ ] Callback Enhancement: Include tier in process request; return quota violation in progress callback.

### 4. Frontend Implementation (React)
- [ ] Pricing Display: Update [frontend/src/pages/LandingPage.tsx](frontend/src/pages/LandingPage.tsx) with tier cards showing limits. Free: Active button to register; others: "Coming Soon" badge, no price.
- [ ] Quota Display: In dashboard ([frontend/src/components/dashboard/AnalyticsSummary.tsx](frontend/src/components/dashboard/AnalyticsSummary.tsx)), fetch and show remaining quota (videos left, max duration) via new API call in [frontend/src/lib/api.ts](frontend/src/lib/api.ts). Use React Query for caching.
- [ ] Client-Side Validation in Upload Form ([frontend/src/components/dashboard/VideoUploadForm.tsx](frontend/src/components/dashboard/VideoUploadForm.tsx)):
  - File size: Check `e.target.files[0].size < 100MB`.
  - Duration: Load file into `<video>` or `<audio>` element hidden, get `duration`; warn if >15 min (900s) for Free. Use promise-based loading to avoid blocking UI.
  - Integrate with form validation (Zod/React Hook Form); show errors before submit.
  - Fetch user quota on load to set dynamic limits.
- [ ] UI Feedback: Progress bar with quota warnings; disable upload if over limit.
- [ ] Auth Integration: Use [frontend/src/store/auth.ts](frontend/src/store/auth.ts) to trigger quota fetch on login.

### 5. Testing and Validation
- [ ] Unit Tests: Backend quota service/endpoints (Jest); frontend validation (React Testing Library).
- [ ] Integration Tests: E2E upload with quota exceed (update [tests/test_e2e_workflow.py](tests/test_e2e_workflow.py) or add JS tests).
- [ ] Edge Cases: Month rollover, tier upgrade mid-month, large file duration miscalculation, non-supported formats.
- [ ] Performance: Ensure client duration check <2s; no full decode.

### 6. Documentation and Deployment
- [ ] Update READMEs: Root, backend, frontend with quota sections.
- [ ] Update CHANGELOG.md: Add entry for quota system implementation upon completion.
- [ ] Postman: Add quota endpoints to [Subtitles.postman_collection.json](Subtitles.postman_collection.json).
- [ ] Monitoring: Log quota violations; add to analytics ([backend/routes/analytics.ts](backend/routes/analytics.ts)).
- [ ] Deployment: No changes needed; DB migration via Prisma.

## Dependencies
- Backend: Add `node-cron` for resets, `@prisma/client` updates.
- Frontend: `get-video-duration` npm package for robust duration check.
- No new Python deps unless probing endpoint added.

## Risks and Considerations
- Client-side duration not 100% accurate (format support); always enforce server-side.
- Privacy: Duration check loads file in memory; ok for <100MB.
- Scalability: Monthly resets via cron; use DB triggers or Supabase edge functions for prod.
- Future: Payment integration (Stripe) to upgrade tiers; Webhooks for usage tracking.

This TODO will be implemented in phases: DB/Backend first, then Frontend, testing last. Track progress in issues.