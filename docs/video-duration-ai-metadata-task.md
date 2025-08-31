# Video Duration & AI Metadata Enhancement Task

## Background

### Current Issue
- **Error**: `getVideoDuration` function in `backend/utils/video.ts:18` receives `undefined` file path
- **Root cause**: Node.js upload middleware uses `multer.memoryStorage()`, so `authReq.file.path` is undefined
- **Error location**: `backend/routes/video.ts:67` - `duration = await getVideoDuration(authReq.file.path)`
- **Current flow**: Upload → Memory → Supabase → Python downloads → Processing

### Architecture Analysis
```
Current Flow:
User Upload → Node (memory) → Supabase Storage → Python Download → Process → Artifacts

Inefficiency:
- Node tries to get duration from non-existent file path
- Python already downloads the same file for processing
- Redundant file operations
```

## Context & Long-term Vision

### Planned Features
1. **AI-Generated Content Storage**:
   - Video titles (AI-generated)
   - Video summaries (AI-generated) 
   - Subtitle text (editable by users)
   - Video duration

2. **User Experience Goals**:
   - Search videos by content
   - Review AI-generated summaries
   - Edit subtitles before burning to video
   - Quick preview without downloading artifacts

### Storage Strategy Decision
**Hybrid Approach**:
- **Database**: Editable content (subtitles text, metadata) for fast access/search
- **Artifacts**: Immutable versions (original files, processed files) for backup/versioning

## Technical Implementation Plan

### 1. Database Schema Changes

#### Schema Design Decision
**Duration stays in Video table** - it's core video metadata, not AI-generated content. This provides better performance for basic video queries and semantic separation.

#### New Prisma Model: `VideoAiContent` (AI-generated content only)
```prisma
model VideoAiContent {
  id            String   @id @default(uuid())
  videoId       String   @unique @map("video_id")
  aiTitle       String?  @map("ai_title")
  aiSummary     String?  @map("ai_summary")
  subtitlesText String?  @map("subtitles_text") // editable version for user review
  createdAt     DateTime @default(now()) @map("created_at")
  updatedAt     DateTime @updatedAt @map("updated_at")
  
  // Relations
  video         Video    @relation(fields: [videoId], references: [id], onDelete: Cascade)
  
  @@map("video_ai_content")
}
```

#### Update Video Model
```prisma
model Video {
  // ... existing fields (including duration field which stays here)
  duration        Int         @default(0)  // Keep in Video table
  
  // Relations
  user          User             @relation(fields: [userId], references: [id], onDelete: Cascade)
  artifacts     Artifact[]
  aiContent     VideoAiContent?  // One-to-one relationship
  
  @@map("videos")
}
```

### 2. Node.js Backend Changes

#### Duration Update Endpoint: `/api/video/:id/duration`
```typescript
// backend/routes/video.ts - Update duration in Video table
// Phase 1: No authentication (will add server-to-server auth in Phase 3)
router.patch('/:id/duration', async (req, res) => {
  const { id } = req.params;
  const { duration } = req.body;
  
  const video = await prisma.video.update({
    where: { id },
    data: { duration, updatedAt: new Date() }
  });
  
  res.json({ duration: video.duration });
});
```

#### Future AI Metadata Endpoint: `/api/video/:id/ai-content` (Phase 2)
```typescript
// backend/routes/video.ts - For AI-generated content
router.patch('/:id/ai-content', async (req, res) => {  // Phase 2: No auth initially
  const { id } = req.params;
  const { aiTitle, aiSummary, subtitlesText } = req.body;
  
  // Update or create AI content
  const metadata = await prisma.videoAiContent.upsert({
    where: { videoId: id },
    update: { aiTitle, aiSummary, subtitlesText, updatedAt: new Date() },
    create: { videoId: id, aiTitle, aiSummary, subtitlesText }
  });
  
  res.json(metadata);
});
```

#### Remove Current Duration Logic
```typescript
// In backend/routes/video.ts, comment out lines 67-71:
/*
let duration = 0;
try {
  duration = await getVideoDuration(authReq.file.path);
} catch (error) {
  console.error('Failed to get video duration:', error);
}
*/

// Duration field in video creation stays as default:
const video = await prisma.video.create({
  data: {
    // ... other fields
    duration: 0, // Will be updated by Python processor via /duration endpoint
  }
});
```

### 3. Python Integration

#### Extend CallbackService
```python
# app/callback.py
class CallbackService:
    # ... existing methods
    
    async def update_video_duration(self, video_id: str, duration: int):
        """Update video duration in Video table"""
        url = f"{self.base_url}/api/video/{video_id}/duration"
        # Phase 1: No authentication headers for simplicity
        
        async with aiohttp.ClientSession() as session:
            async with session.patch(url, json={"duration": duration}) as response:
                if response.status != 200:
                    raise Exception(f"Failed to update video duration: {response.status}")
    
    # Future: AI content updates (Phase 2)
    async def update_ai_content(self, video_id: str, ai_content: dict):
        """Update AI-generated content in VideoAiContent table"""
        url = f"{self.base_url}/api/video/{video_id}/ai-content"
        # Phase 2: No authentication headers initially
        
        async with aiohttp.ClientSession() as session:
            async with session.patch(url, json=ai_content) as response:
                if response.status != 200:
                    raise Exception(f"Failed to update AI content: {response.status}")
```

#### Add Duration Extraction Utility
```python
# app/core/utils/video_info.py
import subprocess
import json

def get_video_duration(video_path: str) -> int:
    """Extract video duration using ffprobe"""
    cmd = [
        'ffprobe', '-v', 'quiet',
        '-show_entries', 'format=duration',
        '-of', 'csv=p=0',
        str(video_path)
    ]
    
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        raise Exception(f"Failed to get video duration: {result.stderr}")
    
    duration = float(result.stdout.strip())
    return round(duration)
```

#### Modify VideoProcessor
```python
# app/video_processor.py - Insert between lines 64 and 65
async def process_video(self, request: ProcessVideoRequest) -> None:
    # ... existing code until video download (line 64)
    
    video_path = await self._download_video(request.video_url, work_dir)
    
    # NEW: Extract and update video duration (BEFORE marking step complete)
    try:
        from core.utils.video_info import get_video_duration  # Add import at top of file
        duration = get_video_duration(video_path)  # Synchronous - blocks ~1 second
        await self.callback_service.update_video_duration(video_id, duration)
        print(f"Updated video duration: {duration} seconds")
    except Exception as e:
        print(f"Failed to extract video duration: {e}")
        # Continue processing even if duration extraction fails
    
    progress = progress_tracker.complete_step(ProcessingStep.DOWNLOAD_VIDEO)
    # ... continue with existing audio extraction (line 67)
```

#### Future: AI Content Generation
```python
# Later implementation - after subtitle generation
if config.llm.metadata_generation.enabled:
    # Generate AI title and summary
    ai_title = await generate_ai_title(subtitles_text)
    ai_summary = await generate_ai_summary(subtitles_text)
    
    await self.callback_service.update_ai_content(video_id, {
        "aiTitle": ai_title,
        "aiSummary": ai_summary,
        "subtitlesText": subtitles_text  # For user editing
    })
```

### 4. Implementation Steps

#### Phase 1: Fix Duration Issue (No Auth) ✅ COMPLETED
1. ✅ **Database Schema**: Add `VideoAiContent` model to `backend/prisma/schema.prisma`
2. ✅ **Migration**: Run `cd backend && npx prisma db push` (used instead of migrate dev)
3. ✅ **Generate Client**: Run `cd backend && npx prisma generate` (auto-generated with db push)
4. ✅ **Node Endpoint**: Add duration endpoint to `backend/routes/video.ts`
5. ✅ **Remove Broken Code**: Comment out lines 67-71 in `backend/routes/video.ts` (getVideoDuration call)
6. ✅ **Python Utility**: Create `app/core/utils/video_info.py` with get_video_duration function
7. ✅ **Python Integration**: Add duration extraction to `app/video_processor.py` after line 64
8. ✅ **Python Callback**: Add update_video_duration method to `app/callback.py`
9. ⏳ **Test**: Upload a video and verify duration updates in database

#### Phase 2: AI Metadata (Future)
1. Add AI title/summary generation to Python
2. Store subtitle text in database for editing
3. Create frontend for subtitle review/editing
4. Add search functionality for AI content

#### Phase 3: Security Hardening
1. Add server-to-server authentication middleware
2. Add `SERVER_API_TOKEN` to environment variables
3. Secure all Python-to-Node endpoints
4. Add request validation and rate limiting

### 5. Technical Benefits

#### Immediate (Phase 1) ✅ IMPLEMENTED
- ✅ Fixes undefined file path error in `backend/routes/video.ts:67`
- ✅ More efficient: duration extracted once where file already exists (Python side)
- ✅ Maintains existing upload flow
- ✅ Uses established callback pattern for Python-to-Node communication
- ✅ Database schema prepared for future AI content storage

#### Long-term (Phase 2)  
- Fast search without artifact downloads
- User-friendly subtitle editing
- Centralized AI content management
- Maintains artifact versioning for reliability

### 6. API Flow Summary

```
Phase 1:
1. User uploads video → Node stores in Supabase (duration: 0)
2. Python downloads video → Extract duration → PATCH /api/video/:id/duration (no auth)
3. Python processes subtitles → Generate AI content → PATCH /api/video/:id/ai-content (Phase 2)
4. User can query/edit via frontend (user authentication)
5. Artifacts remain in storage for backup/download

Phase 3 (Security):
- Add SERVER_API_TOKEN authentication between Python and Node services
```

This approach leverages existing infrastructure while adding the flexibility needed for future AI features and user editing capabilities.