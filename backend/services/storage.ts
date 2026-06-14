import { S3Service } from './s3Service.js';
import { ArtifactType } from '../types/prisma.js';

export class StorageService {
    private s3Service: S3Service;

    constructor() {
        // S3 is now required
        this.s3Service = new S3Service();
    }

    /**
     * Upload any file to S3 storage
     */
    async uploadFile(file: Express.Multer.File, filePath: string) {
        const s3Key = await this.s3Service.uploadFile(file, filePath);
        
        return {
            path: s3Key,
            url: null, // No URLs stored - use signed URLs on demand
        };
    }

    /**
     * Upload a raw buffer to S3 storage
     */
    async uploadBuffer(body: Buffer, filePath: string, contentType: string) {
        const s3Key = await this.s3Service.uploadBuffer(body, filePath, contentType);
        return {
            path: s3Key,
            url: null,
        };
    }

    /**
     * Generate signed URL when needed
     */
    async getSignedUrl(s3Key: string): Promise<string> {
        return await this.s3Service.getSignedUrl(s3Key);
    }

    /**
     * Build path for video uploads
     */
    buildVideoPath(userId: string, videoId: string, originalFilename: string): string {
        const fileExtension = originalFilename.split(".").pop();
        return `videos/${userId}/${videoId}.${fileExtension}`;
    }

    /**
     * Build path for audio uploads
     */
    buildAudioPath(userId: string, videoId: string, originalFilename: string): string {
        const fileExtension = originalFilename.split(".").pop();
        return `audios/${userId}/${videoId}.${fileExtension}`;
    }

    /**
     * Build path for artifact uploads
     */
    buildArtifactPath(userId: string, videoId: string, artifactType: ArtifactType): string {
        const extension = this.getArtifactExtension(artifactType);
        return `artifacts/${userId}/${videoId}/${artifactType.toLowerCase()}_${Date.now()}.${extension}`;
    }

    private getArtifactExtension(artifactType: ArtifactType): string {
        const extensions: Record<ArtifactType, string> = {
            'AUDIO': 'wav',
            'VOCALS': 'wav',

            'SUBTITLES_SRT': 'srt',
            'SUBTITLES_JSON': 'json',

            'SUBTITLES_SRT_ENHANCED': 'srt',
            'SUBTITLES_JSON_ENHANCED': 'json',
            'SUBTITLES_SRT_TRANSLATED': 'srt',
            'SUBTITLES_JSON_TRANSLATED': 'json',

            'FINAL_VIDEO': 'mp4',
            'SUBTITLES_SUMMARY': 'txt'
        };
        return extensions[artifactType] || 'bin';
    }

    async deleteFile(s3Key: string) {
        await this.s3Service.deleteFile(s3Key);
    }
}