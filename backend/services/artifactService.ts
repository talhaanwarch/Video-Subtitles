import prisma from '../lib/prisma.js';
import { StorageService } from './storage.js';
import { ArtifactType } from '../types/prisma.js';

export class ArtifactService {
  private storageService = new StorageService();

  async uploadArtifact(
    file: Express.Multer.File,
    videoId: string,
    artifactType: ArtifactType
  ) {
    try {
      // Get video to get user ID
      const video = await prisma.video.findUnique({
        where: { id: videoId }
      });

      if (!video) {
        throw new Error('Video not found');
      }

      // Build path and upload file
      const filePath = this.storageService.buildArtifactPath(
        video.userId, 
        videoId, 
        artifactType
      );
      
      const { path, url } = await this.storageService.uploadFile(file, filePath);

      // Create artifact record
      const artifact = await prisma.artifact.create({
        data: {
          videoId,
          type: artifactType,
          supabaseUrl: url,
          supabasePath: path,
          fileSize: file.size
        }
      });

      console.log(`Created artifact ${artifactType} for video ${videoId}`);

      return {
        id: artifact.id,
        url: artifact.supabaseUrl,
        type: artifact.type,
        fileSize: artifact.fileSize
      };

    } catch (error) {
      console.error(`Failed to upload artifact:`, error);
      throw error;
    }
  }

  async getVideoArtifacts(videoId: string) {
    return await prisma.artifact.findMany({
      where: { videoId },
      orderBy: { createdAt: 'desc' }
    });
  }
}

export const artifactService = new ArtifactService();