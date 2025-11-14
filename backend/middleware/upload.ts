import multer from 'multer';
import { Request } from 'express';
import { QuotaService } from '../services/quotaService.js';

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

// Default fallback values (used when userId is not available or as safety net)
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

/**
 * Get max bytes for a MIME type, optionally using user's tier limits from database
 * @param mime - MIME type of the file
 * @param userId - Optional user ID to fetch tier-specific limits from database
 * @returns Maximum file size in bytes
 */
export async function getMaxBytesForMime(mime: string, userId?: string): Promise<number> {
  const cat = getMediaCategory(mime);
  
  // If userId is provided, fetch tier-specific limits from database
  if (userId) {
    try {
      const quotaInfo = await QuotaService.getUserQuota(userId);
      if (quotaInfo) {
        if (cat === 'video') {
          return quotaInfo.maxVideoSize;
        } else if (cat === 'audio') {
          return quotaInfo.maxAudioSize;
        }
        // For subtitle and unknown, use defaults
      }
    } catch (error) {
      console.error('Error fetching quota for max bytes:', error);
      // Fall through to defaults
    }
  }
  
  // Fallback to defaults
  return MAX_BYTES[cat] ?? MAX_BYTES.unknown;
}

/**
 * Map artifact types to a size budget; fall back to media-based if unknown
 * @param artifactType - Type of artifact (e.g., 'FINAL_VIDEO', 'AUDIO')
 * @param mime - Optional MIME type for fallback
 * @param userId - Optional user ID to fetch tier-specific limits from database
 * @returns Maximum file size in bytes
 */
export async function getMaxBytesForArtifactType(
  artifactType?: string, 
  mime?: string, 
  userId?: string
): Promise<number> {
  // If userId is provided, fetch tier-specific limits from database
  if (userId) {
    try {
      const quotaInfo = await QuotaService.getUserQuota(userId);
      if (quotaInfo) {
        switch (artifactType) {
          case 'FINAL_VIDEO':
            return quotaInfo.maxVideoSize;
          case 'AUDIO':
          case 'VOCALS':
            return quotaInfo.maxAudioSize;
          case 'SUBTITLES_SRT':
          case 'SUBTITLES_JSON':
          case 'SUBTITLES_SRT_ENHANCED':
          case 'SUBTITLES_JSON_ENHANCED':
          case 'SUBTITLES_SRT_TRANSLATED':
          case 'SUBTITLES_JSON_TRANSLATED':
          case 'SUBTITLES_SUMMARY':
            return MAX_BYTES.subtitle; // Subtitle size doesn't vary by tier
          default:
            if (mime) {
              return getMaxBytesForMime(mime, userId);
            }
            return quotaInfo.maxVideoSize; // Default to video size for unknown
        }
      }
    } catch (error) {
      console.error('Error fetching quota for artifact max bytes:', error);
      // Fall through to defaults
    }
  }
  
  // Fallback to defaults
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