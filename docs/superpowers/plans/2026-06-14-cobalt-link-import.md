# Cobalt Link Import Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let users generate subtitles from a pasted media link by having the backend download it via a self-hosted Cobalt instance, upload it to S3, then run the existing processing pipeline unchanged.

**Architecture:** A new `POST /api/video/import-url` endpoint mirrors the existing `/upload` background flow. It calls a self-hosted Cobalt API to resolve a direct media URL, stream-downloads the file while enforcing the user's per-tier size limit, uploads the bytes to S3, then triggers the existing Python pipeline. Everything downstream of S3 is untouched. The frontend gets a toggle (Upload file / Paste link) plus a quality dropdown.

**Tech Stack:** Node.js + Express + Prisma + TypeScript (backend), axios (Cobalt + download), AWS S3 SDK, React + react-hook-form + react-query (frontend), self-hosted `imputnet/cobalt` Docker image, pytest E2E suite in `tests/`.

**Branch:** `feature/cobalt-link-import` (already created). Do not commit unless the user asks.

---

## File Structure

**Backend**
- Modify: `backend/prisma/schema.prisma` — add `sourceUrl` to `Video`.
- Create: `backend/services/cobaltService.ts` — resolve a link to a direct media URL via Cobalt; clamp quality; map errors.
- Modify: `backend/services/s3Service.ts` — add `uploadBuffer(buffer, key, contentType)`.
- Modify: `backend/services/storage.ts` — add `uploadBuffer(...)` wrapper.
- Modify: `backend/routes/video.ts` — add `POST /import-url` endpoint + background download/process job.

**Frontend**
- Modify: `frontend/src/lib/api.ts` (or a new helper) — add `importFromUrl(...)`.
- Modify: `frontend/src/components/dashboard/EnhancedUploadTab.tsx` — add mode toggle, URL input, quality dropdown, submit branch.

**Infra**
- Modify: `docker-compose.yml` — add `cobalt` service; set `COBALT_API_URL` for backend.

**Tests**
- Modify: `tests/test_e2e_workflow.py` and `tests/config.py` — add a link-import E2E test mirroring the upload test.

---

## Task 1: Add `sourceUrl` to the Video model

**Files:**
- Modify: `backend/prisma/schema.prisma` (the `model Video` block, near line 29)

- [ ] **Step 1: Add the column**

In `backend/prisma/schema.prisma`, inside `model Video`, add a nullable `sourceUrl` field directly after the `description` line:

```prisma
  description     String?
  sourceUrl       String?     @map("source_url")
```

- [ ] **Step 2: Generate the migration and client**

Run (from `backend/`):

```bash
cd backend && npx prisma migrate dev --name add_video_source_url
```

Expected: a new migration is created under `backend/prisma/migrations/`, applied to the dev DB, and `prisma generate` runs. Output ends with "Your database is now in sync with your schema."

- [ ] **Step 3: Verify the client typechecks**

Run (from `backend/`):

```bash
cd backend && npx tsc --noEmit
```

Expected: PASS (no errors). `sourceUrl` is now a known optional field on `Video`.

- [ ] **Step 4: Commit** (only if the user has asked you to commit)

```bash
git add backend/prisma/schema.prisma backend/prisma/migrations
git commit -m "feat(db): add sourceUrl column to Video"
```

---

## Task 2: Write the failing E2E test for the import-url endpoint

This is the red→green gate for the whole feature. It will fail now (endpoint does not exist) and pass after Task 6.

**Files:**
- Modify: `tests/config.py`
- Modify: `tests/test_e2e_workflow.py`

- [ ] **Step 1: Add test link config**

In `tests/config.py`, after the `TEST_VIDEO_CONFIG = {...}` block (around line 41), add:

```python
# Link-import test configuration
TEST_IMPORT_URL = os.getenv("TEST_IMPORT_URL")  # a public link Cobalt can download, e.g. a short YouTube clip
TEST_IMPORT_TITLE = "E2E Link Import Video"
TEST_IMPORT_QUALITY = "720"
```

- [ ] **Step 2: Write the failing test**

In `tests/test_e2e_workflow.py`, add this import to the existing `from config import (...)` block:

```python
    TEST_IMPORT_URL,
    TEST_IMPORT_TITLE,
    TEST_IMPORT_QUALITY,
```

Then add a new test method inside `class TestE2EWorkflow` (after `test_02_video_upload`):

```python
    def test_02b_video_import_from_url(self):
        """Test importing a video from a link via Cobalt."""
        token, _ = ensure_logged_in()
        if not TEST_IMPORT_URL:
            pytest.skip("Skipping link import - TEST_IMPORT_URL not set")

        session = requests.Session()
        try:
            import_url = f"{NODE_API_BASE_URL}/api/video/import-url"
            headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
            payload = {
                "url": TEST_IMPORT_URL,
                "title": TEST_IMPORT_TITLE,
                "videoQuality": TEST_IMPORT_QUALITY,
                "config": TEST_VIDEO_CONFIG,
            }
            response = session.post(import_url, headers=headers, json=payload, timeout=UPLOAD_TIMEOUT)
            assert response.status_code in [200, 201], f"Import failed with status {response.status_code}: {response.text}"
            resp = response.json()

            # Same response shape as upload
            for field in ["id", "title", "status", "progress", "createdAt", "user"]:
                assert field in resp, f"Response should contain '{field}' field"
            assert resp["title"] == TEST_IMPORT_TITLE
            assert resp["status"] == "UPLOADING"
            assert resp["progress"] == 0

            video_id = resp["id"]

            # Monitor to completion using the existing status endpoint
            status_url = f"{NODE_API_BASE_URL}/api/video/status/{video_id}"
            start_time = time.time()
            while time.time() - start_time < PROCESSING_TIMEOUT:
                s = session.get(status_url, headers={"Authorization": f"Bearer {token}"}, timeout=30)
                assert s.status_code == 200, f"Status check failed: {s.status_code}: {s.text}"
                body = s.json()
                if body["status"] == "COMPLETED":
                    artifacts = body.get("artifacts", [])
                    assert isinstance(artifacts, list) and len(artifacts) > 0, "Completed import should have artifacts"
                    print(f"✓ Link import processed; {len(artifacts)} artifacts")
                    return
                if body["status"] == "FAILED":
                    pytest.fail(f"Link import failed: {body.get('errorMessage', 'Unknown error')}")
                time.sleep(STATUS_CHECK_INTERVAL)
            pytest.fail(f"Link import did not complete within {PROCESSING_TIMEOUT} seconds")
        finally:
            session.close()
```

- [ ] **Step 3: Run the test and confirm it fails**

Run (from `tests/`, with the backend running but the endpoint not yet built, and `TEST_IMPORT_URL` set in `tests/.env`):

```bash
cd tests && pytest test_e2e_workflow.py::TestE2EWorkflow::test_02b_video_import_from_url -v
```

Expected: FAIL — the POST returns 404 (route does not exist), so the `status_code in [200, 201]` assertion fails.

- [ ] **Step 4: Commit** (only if the user has asked you to commit)

```bash
git add tests/config.py tests/test_e2e_workflow.py
git commit -m "test(e2e): add failing link-import test"
```

---

## Task 3: Create the Cobalt service

**Files:**
- Create: `backend/services/cobaltService.ts`

- [ ] **Step 1: Write the service**

Create `backend/services/cobaltService.ts`:

```typescript
import axios from 'axios';

export interface ResolvedMedia {
  mediaUrl: string;
  fileName: string;
}

const ALLOWED_QUALITIES = ['360', '720', '1080'] as const;
const DEFAULT_QUALITY = '720';

/** Clamp an arbitrary quality input to an allowed Cobalt videoQuality value. */
export function clampQuality(input: unknown): string {
  const value = String(input ?? '');
  return (ALLOWED_QUALITIES as readonly string[]).includes(value) ? value : DEFAULT_QUALITY;
}

/** Map a Cobalt error code to a user-facing message. */
export function mapCobaltError(code: string | undefined): string {
  switch (code) {
    case 'error.api.link.invalid':
    case 'error.api.link.unsupported':
      return 'This link is not supported or is invalid.';
    case 'error.api.content.video.unavailable':
    case 'error.api.content.video.private':
      return 'The video is private or unavailable.';
    case 'error.api.content.video.region':
      return 'The video is not available in this region.';
    case 'error.api.content.video.age':
      return 'The video is age-restricted and cannot be downloaded.';
    case 'error.api.fetch.rate':
      return 'The downloader is rate-limited right now. Try again shortly.';
    default:
      return 'Could not download media from this link.';
  }
}

export class CobaltService {
  private baseUrl: string;

  constructor(baseUrl: string = process.env.COBALT_API_URL || '') {
    this.baseUrl = baseUrl.replace(/\/$/, '');
  }

  /** Resolve a link to a direct media URL via the Cobalt API. */
  async resolveMediaUrl(link: string, quality: unknown): Promise<ResolvedMedia> {
    if (!this.baseUrl) {
      throw new Error('Cobalt is not configured (COBALT_API_URL missing).');
    }

    const response = await axios.post(
      `${this.baseUrl}/`,
      { url: link, videoQuality: clampQuality(quality) },
      {
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        timeout: 30000,
        validateStatus: () => true,
      }
    );

    const data = response.data as {
      status?: string;
      url?: string;
      filename?: string;
      error?: { code?: string };
    };

    if (data?.status === 'tunnel' || data?.status === 'redirect') {
      if (!data.url) {
        throw new Error('Could not download media from this link.');
      }
      return { mediaUrl: data.url, fileName: data.filename || 'download.mp4' };
    }

    if (data?.status === 'error') {
      throw new Error(mapCobaltError(data.error?.code));
    }

    // 'picker' (multiple items) or any unexpected status
    throw new Error('This link returned multiple items and is not supported.');
  }
}

export const cobaltService = new CobaltService();
```

- [ ] **Step 2: Verify it typechecks**

Run (from `backend/`):

```bash
cd backend && npx tsc --noEmit
```

Expected: PASS (no errors).

- [ ] **Step 3: Commit** (only if the user has asked you to commit)

```bash
git add backend/services/cobaltService.ts
git commit -m "feat(backend): add Cobalt service for link resolution"
```

---

## Task 4: Add buffer upload to S3 and storage

The existing `uploadFile` takes a Multer file. The Cobalt download yields a Buffer, so add a buffer-based upload.

**Files:**
- Modify: `backend/services/s3Service.ts` (after `uploadFile`, around line 44)
- Modify: `backend/services/storage.ts` (after `uploadFile`, around line 22)

- [ ] **Step 1: Add `uploadBuffer` to S3Service**

In `backend/services/s3Service.ts`, add this method right after the existing `uploadFile` method (after line 44):

```typescript
  async uploadBuffer(body: Buffer, key: string, contentType: string): Promise<string> {
    let finalContentType = contentType || 'application/octet-stream';
    if (finalContentType.startsWith('text/') || finalContentType === 'application/json') {
      if (!finalContentType.includes('charset=')) {
        finalContentType = `${finalContentType}; charset=utf-8`;
      }
    }

    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: key,
      Body: body,
      ContentType: finalContentType,
    });

    await this.client.send(command);
    return key;
  }
```

- [ ] **Step 2: Add `uploadBuffer` to StorageService**

In `backend/services/storage.ts`, add this method right after the existing `uploadFile` method (after line 22):

```typescript
    /**
     * Upload a raw buffer to S3 storage
     */
    async uploadBuffer(body: Buffer, filePath: string, contentType: string) {
        const s3Key = await this.s3Service.uploadBuffer(body, filePath, contentType);
        return {
            path: s3Key,
            url: null,
        };
    }
```

- [ ] **Step 3: Verify it typechecks**

Run (from `backend/`):

```bash
cd backend && npx tsc --noEmit
```

Expected: PASS (no errors).

- [ ] **Step 4: Commit** (only if the user has asked you to commit)

```bash
git add backend/services/s3Service.ts backend/services/storage.ts
git commit -m "feat(backend): add buffer upload to S3 and storage"
```

---

## Task 5: Add the `POST /import-url` endpoint

This mirrors `/upload`'s background flow. Reuse the exact same imports already present in `routes/video.ts` (`prisma`, `storageService`, `videoProcessor`, `QuotaService`, `sanitizeConfig`, `validateConfigAgainstTier`, `ConfigValidationError`, `getMaxBytesForMime`, `invalidateQuota`, `invalidateVideoList`, `VideoStatus`, `randomUUID`).

**Files:**
- Modify: `backend/routes/video.ts`

- [ ] **Step 1: Import the Cobalt service and axios**

At the top of `backend/routes/video.ts`, add to the existing imports:

```typescript
import axios from 'axios';
import { cobaltService } from '../services/cobaltService.js';
```

- [ ] **Step 2: Add the endpoint**

In `backend/routes/video.ts`, directly after the existing `router.post("/upload", ...)` handler (after its closing `});` near line 239), add:

```typescript
router.post("/import-url", authMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  const authReq = req as AuthRequest;
  try {
    const { url, title, description, config, videoQuality } = req.body as {
      url?: string;
      title?: string;
      description?: string;
      config?: unknown;
      videoQuality?: string;
    };

    // Validate URL
    if (!url || typeof url !== 'string') {
      return res.status(400).json({ message: "A media URL is required" });
    }
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return res.status(400).json({ message: "URL must be http or https" });
      }
    } catch {
      return res.status(400).json({ message: "Invalid URL" });
    }

    // Sanitize + validate config (identical to /upload)
    let finalConfig: ProcessingConfig;
    try {
      finalConfig = sanitizeConfig(config || {});
    } catch (error) {
      if (error instanceof ConfigValidationError) {
        return res.status(400).json({ message: error.message });
      }
      throw error;
    }
    try {
      await validateConfigAgainstTier(finalConfig, authReq.user.id);
    } catch (error) {
      if (error instanceof ConfigValidationError) {
        return res.status(400).json({ message: error.message });
      }
      throw error;
    }

    const quotaInfo = await QuotaService.getUserQuota(authReq.user.id);
    if (!quotaInfo) {
      return res.status(500).json({ error: 'Failed to retrieve user quota' });
    }

    const videoId = randomUUID();

    // Create the record up-front; file fields are filled once known.
    const video = await prisma.video.create({
      data: {
        id: videoId,
        title: title || 'Imported video',
        description: description || null,
        sourceUrl: url,
        fileName: 'pending',
        fileSize: 0,
        mimeType: 'video/mp4',
        duration: 0,
        s3Key: '',
        userId: authReq.user.id,
        status: VideoStatus.UPLOADING,
        currentStep: 'Queued for download',
        processingConfig: finalConfig,
        tierAtUpload: quotaInfo.tier,
      },
      include: { user: { select: { id: true, name: true } } },
    });

    async function downloadAndProcess() {
      try {
        // Step 1: quota
        const quotaResult = await QuotaService.tryIncrementQuota(authReq.user.id, 'video');
        if (!quotaResult.success) {
          await prisma.video.update({
            where: { id: videoId },
            data: {
              status: VideoStatus.FAILED,
              errorMessage: quotaResult.reason || 'Quota limit exceeded',
              currentStep: 'Monthly video quota exceeded',
              updatedAt: new Date(),
            },
          });
          throw new Error(quotaResult.reason || 'Quota limit exceeded');
        }
        await invalidateQuota(authReq.user.id);
        await invalidateVideoList(authReq.user.id);

        // Step 2: resolve via Cobalt
        await prisma.video.update({
          where: { id: videoId },
          data: { currentStep: 'Downloading from link', updatedAt: new Date() },
        });
        const resolved = await cobaltService.resolveMediaUrl(url as string, videoQuality);

        // Step 3: stream-download with a size cap
        const maxBytes = await getMaxBytesForMime('video/mp4', authReq.user.id);
        const dl = await axios.get(resolved.mediaUrl, {
          responseType: 'stream',
          timeout: 60000,
          maxContentLength: Infinity,
          maxBodyLength: Infinity,
        });
        const contentType = (dl.headers['content-type'] as string) || 'video/mp4';

        const buffer: Buffer = await new Promise((resolve, reject) => {
          const chunks: Buffer[] = [];
          let total = 0;
          dl.data.on('data', (chunk: Buffer) => {
            total += chunk.length;
            if (total > maxBytes) {
              dl.data.destroy();
              reject(new Error(`Downloaded media exceeds your size limit (max ${Math.floor(maxBytes / (1024 * 1024))}MB)`));
              return;
            }
            chunks.push(chunk);
          });
          dl.data.on('end', () => resolve(Buffer.concat(chunks)));
          dl.data.on('error', reject);
        });

        // Step 4: upload to S3
        const isAudio = contentType.startsWith('audio/');
        const filePath = isAudio
          ? storageService.buildAudioPath(authReq.user.id, videoId, resolved.fileName)
          : storageService.buildVideoPath(authReq.user.id, videoId, resolved.fileName);
        await storageService.uploadBuffer(buffer, filePath, contentType);

        // Step 5: mark uploaded + record real file info
        await prisma.video.update({
          where: { id: videoId },
          data: {
            status: VideoStatus.UPLOADED,
            currentStep: 'Upload completed',
            fileName: resolved.fileName,
            fileSize: buffer.length,
            mimeType: contentType,
            s3Key: filePath,
            updatedAt: new Date(),
          },
        });

        // Step 6: trigger Python (identical to /upload)
        const cfgWithMime: ProcessingConfigInternal = {
          ...finalConfig,
          media: { mime_type: contentType, is_audio_upload: isAudio },
        } as ProcessingConfigInternal;
        await videoProcessor.startProcessing(videoId, cfgWithMime);
      } catch (error) {
        console.error('Link import failed:', error);
        const refundResult = await QuotaService.refundVideoQuota(authReq.user.id);
        if (!refundResult.success) {
          console.warn(`[Quota] Refund failed for video ${videoId}: ${refundResult.reason}`);
        }
        try {
          await prisma.video.update({
            where: { id: videoId },
            data: {
              status: VideoStatus.FAILED,
              errorMessage: error instanceof Error ? error.message : 'Unknown error',
              currentStep: 'Link import failed',
              updatedAt: new Date(),
            },
          });
        } catch (updateError) {
          console.error('Failed to update video status after error:', updateError);
        }
      }
    }

    void downloadAndProcess().catch((err) => {
      console.error('Background downloadAndProcess unhandled error:', err);
    });

    const response: VideoResponse = {
      id: video.id,
      title: video.title,
      description: video.description || "",
      fileName: video.fileName,
      fileSize: video.fileSize,
      mimeType: video.mimeType,
      duration: video.duration,
      status: video.status,
      progress: video.progress,
      currentStep: video.currentStep,
      createdAt: video.createdAt,
      user: (video as any).user,
    };

    res.status(201).json(response);
  } catch (error) {
    next(error);
  }
});
```

- [ ] **Step 3: Verify it typechecks**

Run (from `backend/`):

```bash
cd backend && npx tsc --noEmit
```

Expected: PASS. If `ProcessingConfig` / `ProcessingConfigInternal` / `VideoResponse` are reported missing, confirm they are imported at the top of `video.ts` (they are used by `/upload`, so they already are).

- [ ] **Step 4: Commit** (only if the user has asked you to commit)

```bash
git add backend/routes/video.ts
git commit -m "feat(backend): add POST /video/import-url endpoint"
```

---

## Task 6: Add the Cobalt container and wire the env var

**Files:**
- Modify: `docker-compose.yml`

- [ ] **Step 1: Add the Cobalt service**

In `docker-compose.yml`, add this service inside the top-level `services:` block (e.g. after the `redis` service, before the `volumes:` block):

```yaml
  # Cobalt media downloader API
  cobalt:
    image: ghcr.io/imputnet/cobalt:10
    container_name: video-subtitles-cobalt
    init: true
    environment:
      API_URL: "http://cobalt:9000/"
    networks:
      - mynetwork
    restart: unless-stopped
```

- [ ] **Step 2: Point the backend at Cobalt**

Add `COBALT_API_URL=http://cobalt:9000` to `backend/.env` (the file the backend loads). If `backend/.env.example` exists, add the same line there too so it is documented.

- [ ] **Step 3: Bring up the stack and confirm Cobalt responds**

Run (from repo root):

```bash
docker compose up -d cobalt backend python-app
docker compose exec backend sh -c "wget -qO- http://cobalt:9000/ || true"
```

Expected: Cobalt returns a small JSON describing the instance (a `cobalt` key with version info), confirming the backend can reach it on the internal network.

- [ ] **Step 4: Run the E2E test to green**

With `TEST_IMPORT_URL` set in `tests/.env` and the full stack running:

```bash
cd tests && pytest test_e2e_workflow.py::TestE2EWorkflow::test_02b_video_import_from_url -v
```

Expected: PASS — the import returns 201, status reaches `COMPLETED`, and artifacts are present.

- [ ] **Step 5: Commit** (only if the user has asked you to commit)

```bash
git add docker-compose.yml
git commit -m "feat(infra): add self-hosted Cobalt service"
```

---

## Task 7: Add the frontend API helper

**Files:**
- Modify: `frontend/src/lib/api.ts`

- [ ] **Step 1: Add the helper**

At the bottom of `frontend/src/lib/api.ts` (the file exports a configured axios instance named `api`), add:

```typescript
export interface ImportFromUrlPayload {
  url: string;
  title: string;
  description?: string;
  videoQuality: string;
  config: unknown;
}

export async function importFromUrl(payload: ImportFromUrlPayload) {
  const response = await api.post('/api/video/import-url', payload);
  return response.data;
}
```

If `api` is the default export, keep using it as the file already does; only add the named `importFromUrl` export.

- [ ] **Step 2: Verify it typechecks**

Run (from `frontend/`):

```bash
cd frontend && npx tsc --noEmit -p tsconfig.app.json
```

Expected: PASS (no errors).

- [ ] **Step 3: Commit** (only if the user has asked you to commit)

```bash
git add frontend/src/lib/api.ts
git commit -m "feat(frontend): add importFromUrl API helper"
```

---

## Task 8: Add the toggle, URL input, and quality dropdown to the upload tab

**Files:**
- Modify: `frontend/src/components/dashboard/EnhancedUploadTab.tsx`

The component (`EnhancedUploadTab`, defined around line 169) uses `useState` and react-hook-form. Add a small local mode state and a link submit path that does not depend on the file form.

- [ ] **Step 1: Import the helper and add state**

At the top of the file, add to the existing import from `../../lib/api` (or wherever `api` is imported):

```typescript
import { importFromUrl } from '../../lib/api';
```

Inside the `EnhancedUploadTab` component, next to the other `useState` calls (around line 170), add:

```typescript
  const [inputMode, setInputMode] = useState<'file' | 'link'>('file');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkQuality, setLinkQuality] = useState<'360' | '720' | '1080'>('720');
  const [linkError, setLinkError] = useState<string | null>(null);
```

- [ ] **Step 2: Add a link submit handler**

Inside the component, near the existing file upload submit handler, add:

```typescript
  const handleLinkSubmit = async (formValues: { title?: string; config?: unknown }) => {
    setLinkError(null);
    try {
      const parsed = new URL(linkUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        setLinkError('Enter a valid http(s) link.');
        return;
      }
    } catch {
      setLinkError('Enter a valid link.');
      return;
    }

    setIsUploading(true);
    try {
      await importFromUrl({
        url: linkUrl,
        title: formValues.title || 'Imported video',
        videoQuality: linkQuality,
        config: formValues.config,
      });
      queryClient.invalidateQueries({ queryKey: ['videos'] });
      setLinkUrl('');
    } catch (e: any) {
      setLinkError(e?.response?.data?.message || 'Failed to import from link.');
    } finally {
      setIsUploading(false);
    }
  };
```

Note: pass the same processing-config object the file form builds (language, enhancer, translator, subtitle mode, etc.) as `formValues.config`. Reuse the existing config-building logic from the file submit path — do not duplicate it; extract it into a small helper if needed so both paths share it.

- [ ] **Step 3: Add the toggle and link UI**

In the component's JSX, just above the existing file dropzone, add the mode toggle and conditionally render either the dropzone (mode `file`) or the link UI (mode `link`). Follow the existing Tailwind/shadcn styling used elsewhere in the file:

```tsx
      <div className="flex gap-2 mb-4">
        <button
          type="button"
          onClick={() => setInputMode('file')}
          className={inputMode === 'file' ? 'font-semibold underline' : 'text-muted-foreground'}
        >
          Upload file
        </button>
        <button
          type="button"
          onClick={() => setInputMode('link')}
          className={inputMode === 'link' ? 'font-semibold underline' : 'text-muted-foreground'}
        >
          Paste link
        </button>
      </div>

      {inputMode === 'link' && (
        <div className="space-y-3">
          <input
            type="url"
            placeholder="https://..."
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            className="w-full border rounded px-3 py-2"
          />
          <select
            value={linkQuality}
            onChange={(e) => setLinkQuality(e.target.value as '360' | '720' | '1080')}
            className="border rounded px-3 py-2"
          >
            <option value="360">360p</option>
            <option value="720">720p</option>
            <option value="1080">1080p</option>
          </select>
          {linkError && <p className="text-red-500 text-sm">{linkError}</p>}
        </div>
      )}
```

Wrap the existing file dropzone JSX in `{inputMode === 'file' && ( ... )}` so only one input shows at a time. Wire the form's submit so that when `inputMode === 'link'` it calls `handleLinkSubmit` (with the shared config) instead of the file upload path. Keep all other processing-option controls visible in both modes.

- [ ] **Step 4: Verify it typechecks and builds**

Run (from `frontend/`):

```bash
cd frontend && npx tsc --noEmit -p tsconfig.app.json && npm run build
```

Expected: PASS — no type errors, build succeeds.

- [ ] **Step 5: Manual check**

Run the frontend dev server, open the upload tab, switch to "Paste link", paste a public link, pick a quality, submit. Confirm a new video appears in history and progresses to completed.

- [ ] **Step 6: Commit** (only if the user has asked you to commit)

```bash
git add frontend/src/components/dashboard/EnhancedUploadTab.tsx
git commit -m "feat(frontend): add link-import toggle and quality dropdown"
```

---

## Final verification

- [ ] Backend typechecks: `cd backend && npx tsc --noEmit` → PASS
- [ ] Frontend builds: `cd frontend && npm run build` → PASS
- [ ] E2E link import passes: `cd tests && pytest test_e2e_workflow.py::TestE2EWorkflow::test_02b_video_import_from_url -v` → PASS
- [ ] Existing upload E2E still passes: `cd tests && pytest test_e2e_workflow.py -v` → PASS
- [ ] Manual: link import via the UI reaches COMPLETED with artifacts

## Notes / decisions baked in

- Links obey the same per-tier size limits as uploads (`getMaxBytesForMime`), enforced while streaming.
- Quality is clamped server-side to `360` / `720` / `1080`, default `720`.
- The source link is stored in `Video.sourceUrl`.
- Quota is incremented before download and refunded on any failure, matching the upload path.
- Everything downstream of S3 (Python pipeline, callbacks, artifacts) is unchanged.
