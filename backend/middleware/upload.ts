import multer from 'multer';
import { Request } from 'express';

// Define allowed MIME types for different contexts
export const MIME_TYPES = {
  video: [
    'video/mp4',
    'video/mpeg', 
    'video/quicktime',
    'video/x-msvideo', // .avi
    'video/x-ms-wmv'   // .wmv
  ],
  audio: [
    'audio/wav',
    'audio/wave',
    'audio/x-wav',
    'audio/mpeg',
    'audio/mp3',
    'audio/aac',
    'audio/flac',
    'audio/ogg',
    'audio/opus',
    'audio/webm',
    'audio/mp4',
    'audio/x-m4a',
    'audio/x-ms-wma'
  ],
  subtitle: [
    'text/plain',           // .srt files
    'application/json',     // .json files
    'text/srt'             // some systems use this for .srt
  ],
  any: [] // No restrictions
};



export type MediaCategory = 'video' | 'audio' | 'subtitle' | 'unknown';

export const MAX_BYTES = {
  video: 1024 * 1024 * 250,   // 250MB
  audio: 1024 * 1024 * 100,   // 100MB
  subtitle: 1024 * 1024 * 50, // 50MB
  unknown: 1024 * 1024 * 250, // fallback
};

export function getMediaCategory(mime: string): MediaCategory {
  if (MIME_TYPES.audio.includes(mime)) return 'audio';
  if (MIME_TYPES.video.includes(mime)) return 'video';
  if (MIME_TYPES.subtitle.includes(mime)) return 'subtitle';
  return 'unknown';
}

export function getMaxBytesForMime(mime: string): number {
  const cat = getMediaCategory(mime);
  return MAX_BYTES[cat] ?? MAX_BYTES.unknown;
}

// Map artifact types to a size budget; fall back to media-based if unknown
export function getMaxBytesForArtifactType(artifactType?: string, mime?: string): number {
  switch (artifactType) {
    case 'FINAL_VIDEO':
      return MAX_BYTES.video;
    case 'AUDIO':
    case 'VOCALS':
      return MAX_BYTES.audio;
    case 'SUBTITLES_SRT':
    case 'SUBTITLES_JSON':
    case 'SUBTITLES_SRT_ENHANCED':
    case 'SUBTITLES_JSON_ENHANCED':
    case 'SUBTITLES_SRT_TRANSLATED':
    case 'SUBTITLES_JSON_TRANSLATED':
    case 'SUBTITLES_SUMMARY':
      return MAX_BYTES.subtitle;
    default:
      return mime ? getMaxBytesForMime(mime) : MAX_BYTES.unknown;
  }
}

// Smart upload middleware that accepts multiple file types
export const artifactUpload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
    // Combine all allowed types for artifacts
    const allArtifactTypes = [
      ...MIME_TYPES.video,
      ...MIME_TYPES.audio, 
      ...MIME_TYPES.subtitle
    ];

    if (allArtifactTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Invalid artifact file type: ${file.mimetype}. Allowed: ${allArtifactTypes.join(', ')}`));
    }
  },
  limits: {
    // Upper bound safety net; per-type limits are enforced in routes via helpers above
    fileSize: MAX_BYTES.video, // 250MB max
  },
});