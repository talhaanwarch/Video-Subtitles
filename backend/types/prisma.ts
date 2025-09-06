// Re-export Prisma enums (as values) and model types
import { ArtifactType, VideoStatus, type User, type Video, type Artifact } from '@prisma/client';

// Export runtime enums
export { ArtifactType, VideoStatus };

// Export types
export type { User, Video, Artifact };
