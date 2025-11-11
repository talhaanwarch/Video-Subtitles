import { Request, Response, NextFunction } from 'express';
import multer from 'multer';

// Chunk size limit: 20MB per chunk (well under Cloudflare's 100MB limit)
const MAX_CHUNK_SIZE = 20 * 1024 * 1024; // 20MB

// Multer configuration for chunk uploads
export const chunkUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_CHUNK_SIZE,
  },
});

/**
 * Middleware to validate chunk upload request
 */
export const validateChunkRequest = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const { chunkIndex } = req.body;
  const uploadId = req.params.uploadId;

  if (!uploadId) {
    res.status(400).json({ error: 'Upload ID is required' });
    return;
  }

  if (chunkIndex === undefined || chunkIndex === null) {
    res.status(400).json({ error: 'Chunk index is required' });
    return;
  }

  const chunkIndexNum = parseInt(chunkIndex, 10);
  if (isNaN(chunkIndexNum) || chunkIndexNum < 0) {
    res.status(400).json({ error: 'Invalid chunk index' });
    return;
  }

  if (!req.file) {
    res.status(400).json({ error: 'Chunk data is required' });
    return;
  }

  // Validate chunk size
  if (req.file.size > MAX_CHUNK_SIZE) {
    res.status(400).json({ error: `Chunk size exceeds maximum of ${MAX_CHUNK_SIZE / (1024 * 1024)}MB` });
    return;
  }

  next();
};


