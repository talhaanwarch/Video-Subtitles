// Re-export Prisma types to avoid import issues
// Using require to access runtime enums and generated model types
import prismaClient from '../lib/prisma.js';
// Export enums using runtime access (works with TypeScript)
export type ArtifactType = typeof prismaClient.ArtifactType[keyof typeof prismaClient.ArtifactType];
export type VideoStatus = typeof prismaClient.VideoStatus[keyof typeof prismaClient.VideoStatus];

// Export model types from generated Prisma client
// These are the actual generated types from your schema
export type User = typeof prismaClient.User;
export type Video = typeof prismaClient.Video;
export type Artifact = typeof prismaClient.Artifact;
