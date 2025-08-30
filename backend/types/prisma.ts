// Re-export Prisma types to avoid import issues
// Using require to access runtime enums and generated model types
import { ArtifactType, VideoStatus, User, Video, Artifact } from '@prisma/client';

// Re-export Prisma types for easier importing
export type { ArtifactType, VideoStatus, User, Video, Artifact };
