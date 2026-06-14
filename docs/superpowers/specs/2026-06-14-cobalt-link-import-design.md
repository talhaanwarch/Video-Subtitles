# Cobalt Link Import — Design

**Date:** 2026-06-14
**Branch:** `feature/cobalt-link-import`
**Status:** Approved design, pending implementation plan

## Summary

Let users generate subtitles from a pasted link (YouTube, TikTok, X, etc.)
instead of uploading a file. A self-hosted [Cobalt](https://github.com/imputnet/cobalt)
API resolves and downloads the media. The backend streams that download to S3,
then triggers the existing Python processing pipeline. Everything downstream of
S3 is unchanged.

## Goals

- Accept a media link as an alternative input to file upload.
- Reuse the existing processing pipeline, quota, artifact storage, and progress
  tracking with no changes downstream of S3.
- Keep download sizes within each user's existing per-tier limits.

## Non-goals

- No changes to the Python AI core or its processing config.
- No new quota or size-limit rules; links obey the same limits as uploads.
- No playlist/batch import. One link → one video.

## Current flow (for reference)

1. Frontend uploads a file (chunked) to backend `POST /video/upload`.
2. Backend creates a `Video` record (`UPLOADING`), runs a background
   `uploadAndProcess()` that: increments quota, uploads to S3, marks `UPLOADED`,
   then calls Python `POST /process/video` with a signed `video_url`.
3. Python downloads from that URL and runs: transcribe → enhance → translate →
   render, reporting progress via callbacks.

## New flow

```
Frontend (toggle: Upload file / Paste link)
  └─ POST /video/import-url { url, title, description, config, videoQuality }
        │  validate config + tier, create Video record, return immediately
        ▼
  Backend background job (mirrors uploadAndProcess):
    1. tryIncrementQuota (refund on any failure)
    2. cobaltService.resolveMediaUrl(url, videoQuality) → direct media URL + filename
    3. Stream-download media; abort if bytes > tier max (getMaxBytesForMime)
    4. storageService.uploadFile(...) → S3 (buildVideoPath / buildAudioPath)
    5. Mark UPLOADED → trigger Python POST /process/video  (unchanged)
        ▼
  Python pipeline: transcribe → enhance → translate → render  (unchanged)
```

## Components

### 1. Cobalt service container (`docker-compose.yml`)

- Add the official `imputnet/cobalt` API service on the internal network.
- Backend reaches it via `COBALT_API_URL` env var (configurable so the instance
  can be swapped or pointed externally later).

### 2. Backend — `services/cobaltService.ts` (new)

- `resolveMediaUrl(link, videoQuality)`:
  - Calls Cobalt `POST /` with `{ url, videoQuality }`.
  - Returns `{ mediaUrl, fileName, mimeType }` on success.
  - Maps Cobalt error statuses (unsupported site, geo/age-blocked, private,
    rate-limited) to clear user-facing messages.
  - Uses `COBALT_API_URL` and a short request timeout.
- Validates/clamps `videoQuality` to an allowed set (e.g. `360`, `720`, `1080`),
  default `720`.

### 3. Backend — `POST /video/import-url` (in `routes/video.ts`)

- Body: `{ url, title, description, config, videoQuality }`.
- Reuse `sanitizeConfig` + `validateConfigAgainstTier` exactly as `/upload`.
- Validate the URL is well-formed; reject with 400 otherwise.
- Create `Video` record: status `UPLOADING`, `sourceUrl` set, `fileName` /
  `fileSize` / `mimeType` filled in once known from Cobalt.
- Return the record immediately. Run a background job mirroring
  `uploadAndProcess()`:
  1. `tryIncrementQuota(userId, type)` — refund on any later failure.
  2. `cobaltService.resolveMediaUrl(url, videoQuality)`.
  3. Stream-download the media. Enforce `getMaxBytesForMime` **during** the
     stream — abort and mark `FAILED` with a clear message if exceeded.
  4. `storageService.uploadFile` to S3 (path chosen by resolved mime type).
  5. Mark `UPLOADED`, then trigger Python — identical to the upload path here on.
- Set `currentStep = "Downloading from link"` during the Cobalt download so the
  existing progress UI shows it. No new progress mechanism.

### 4. Database — Prisma migration

- Add nullable `sourceUrl String?` to the `Video` model.

### 5. Frontend — `components/dashboard/EnhancedUploadTab.tsx`

- Segmented toggle at top: **Upload file** / **Paste link**.
- Link mode: URL input + quality dropdown (`360p` / `720p` / `1080p`, default
  `720p`). All other processing options stay shared and unchanged.
- New API helper `importFromUrl(...)` → `POST /video/import-url`.
- Basic client-side URL validation before submit.
- After submit, the existing progress/history UI tracks the video unchanged.

## Error handling

All failures set `Video.status = FAILED` with a clear `errorMessage` and refund
the quota that was incremented:

| Case | Behavior |
|------|----------|
| Malformed URL | 400 before any work; no record side effects |
| Cobalt can't process (unsupported / geo / age / private) | Fail with Cobalt's reason |
| Download exceeds tier size limit | Abort stream, fail, refund quota |
| Cobalt unreachable / timeout | Fail, refund quota |

## Size & quota

- Links obey the same per-tier limits as uploads (`getMaxBytesForMime`).
- Size is enforced while streaming, since the true size is only known then.
- Default Cobalt video quality (720p) keeps sizes predictable.

## Testing

- `cobaltService` unit tests: mock Cobalt success, error responses, oversize.
- `/video/import-url` tests: config validation, tier validation, quota
  increment/refund, size-limit abort, happy path triggers Python.
- Frontend: toggle renders both modes; link submit calls the right API with the
  selected quality.

## Out of scope / future

- User-selectable audio quality or format beyond the quality dropdown.
- Playlist / batch link import.
- Caching repeated links.
