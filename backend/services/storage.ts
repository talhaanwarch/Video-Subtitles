import { supabaseAdmin } from "../config/supabase.js";
import { ArtifactType } from '../types/prisma.js';

export class StorageService {
    private bucketName: string = "upload-bucket";

    /**
     * Upload any file to storage with specified path
     */
    async uploadFile(file: Express.Multer.File, filePath: string) {
        const { data, error } = await supabaseAdmin.storage
            .from(this.bucketName)
            .upload(filePath, file.buffer, {
                contentType: file.mimetype,
                duplex: "half",
            });

        if (error) {
            throw new Error(`Upload failed: ${error.message}`);
        }

        const { data: urlData } = supabaseAdmin.storage
            .from(this.bucketName)
            .getPublicUrl(filePath);
        
        return {
            path: filePath,
            url: urlData.publicUrl,
        };
    }

    /**
     * Build path for video uploads
     */
    buildVideoPath(userId: string, videoId: string, originalFilename: string): string {
        const fileExtension = originalFilename.split(".").pop();
        return `videos/${userId}/${videoId}.${fileExtension}`;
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
            
            'FINAL_VIDEO': 'mp4'
        };
        return extensions[artifactType] || 'bin';
    }

    async deleteFile(path: string) {
        const { error } = await supabaseAdmin.storage
            .from(this.bucketName)
            .remove([path]);

        if (error) {
            throw new Error(`Delete failed: ${error.message}`);
        }
    }
}