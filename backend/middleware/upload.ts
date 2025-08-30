import multer from 'multer';
import { Request } from 'express';

// Define allowed MIME types for different contexts
const MIME_TYPES = {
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
    'audio/mp3'
  ],
  subtitle: [
    'text/plain',           // .srt files
    'application/json',     // .json files
    'text/srt'             // some systems use this for .srt
  ],
  any: [] // No restrictions
};

// Create configurable file filter
const createFileFilter = (allowedTypes: string[] = []) => {
  return (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
    // If no restrictions, allow all files
    if (allowedTypes.length === 0) {
      cb(null, true);
      return;
    }

    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Invalid file type ${file.mimetype}. Allowed types: ${allowedTypes.join(', ')}`));
    }
  };
};

// Create multer instances for different contexts
const createUploadMiddleware = (fileTypes: keyof typeof MIME_TYPES = 'any', maxSize: number = 1024 * 1024 * 100) => {
  const allowedTypes = MIME_TYPES[fileTypes];
  
  return multer({
    storage: multer.memoryStorage(),
    fileFilter: createFileFilter(allowedTypes),
    limits: {
      fileSize: maxSize,
    },
  });
};

// Export specific middleware instances
export const videoUpload = createUploadMiddleware('video', 1024 * 1024 * 50); // 50MB for videos
export const audioUpload = createUploadMiddleware('audio', 1024 * 1024 * 20); // 20MB for audio
export const subtitleUpload = createUploadMiddleware('subtitle', 1024 * 1024); // 1MB for subtitles
export const genericUpload = createUploadMiddleware('any', 1024 * 1024 * 50); // 50MB for any file

// // Legacy export for backward compatibility
// export const uploadMiddleware = videoUpload;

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
    fileSize: 1024 * 1024 * 50  , // 50MB max
  },
});