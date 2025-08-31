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
    fileSize: 1024 * 1024 * 250, // 250MB max
  },
});