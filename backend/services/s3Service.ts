import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, CreateMultipartUploadCommand, UploadPartCommand, CompleteMultipartUploadCommand, AbortMultipartUploadCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../config/env.js';

export class S3Service {
  private client: S3Client;
  private bucketName: string;

  constructor() {
    if (!env.AWS_ACCESS_KEY_ID || !env.AWS_SECRET_ACCESS_KEY || !env.S3_AWS_REGION || !env.AWS_S3_BUCKET_NAME) {
      throw new Error('AWS S3 configuration is required: AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_REGION, AWS_S3_BUCKET_NAME');
    }

    this.bucketName = env.AWS_S3_BUCKET_NAME;
    this.client = new S3Client({
      region: env.S3_AWS_REGION,
      credentials: {
        accessKeyId: env.AWS_ACCESS_KEY_ID,
        secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
      },
    });
  }

  // Upload file to S3
  async uploadFile(file: Express.Multer.File, key: string): Promise<string> {
    // Ensure UTF-8 charset for text-based files
    let contentType = file.mimetype;
    if (contentType.startsWith('text/') || contentType === 'application/json') {
      // Only add charset if not already present
      if (!contentType.includes('charset=')) {
        contentType = `${contentType}; charset=utf-8`;
      }
    }

    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: key,
      Body: file.buffer,
      ContentType: contentType,
    });

    await this.client.send(command);
    return key; // Return S3 key instead of URL
  }

  // Upload buffer to S3
  async uploadBuffer(body: Buffer, key: string, contentType: string): Promise<string> {
    let finalContentType = contentType || 'application/octet-stream';
    if (finalContentType.startsWith('text/') || finalContentType === 'application/json') {
      if (!finalContentType.includes('charset=')) {
        finalContentType = `${finalContentType}; charset=utf-8`;
      }
    }

    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: key,
      Body: body,
      ContentType: finalContentType,
    });

    await this.client.send(command);
    return key;
  }

  // Generate signed URL for downloading
  async getSignedUrl(key: string, expiresIn = 3600): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.bucketName,
      Key: key,
    });

    return await getSignedUrl(this.client, command, { expiresIn });
  }

  // Delete file from S3
  async deleteFile(key: string): Promise<void> {
    const command = new DeleteObjectCommand({
      Bucket: this.bucketName,
      Key: key,
    });

    await this.client.send(command);
  }

  // Create multipart upload
  async createMultipartUpload(key: string, contentType: string): Promise<string> {
    let finalContentType = contentType;
    if (contentType.startsWith('text/') || contentType === 'application/json') {
      if (!contentType.includes('charset=')) {
        finalContentType = `${contentType}; charset=utf-8`;
      }
    }

    const command = new CreateMultipartUploadCommand({
      Bucket: this.bucketName,
      Key: key,
      ContentType: finalContentType,
    });

    const response = await this.client.send(command);
    if (!response.UploadId) {
      throw new Error('Failed to create multipart upload: UploadId not returned');
    }
    return response.UploadId;
  }

  // Upload a part of multipart upload
  async uploadPart(key: string, uploadId: string, partNumber: number, body: Buffer): Promise<string> {
    const command = new UploadPartCommand({
      Bucket: this.bucketName,
      Key: key,
      UploadId: uploadId,
      PartNumber: partNumber,
      Body: body,
    });

    const response = await this.client.send(command);
    if (!response.ETag) {
      throw new Error(`Failed to upload part ${partNumber}: ETag not returned`);
    }
    return response.ETag;
  }

  // Complete multipart upload
  async completeMultipartUpload(key: string, uploadId: string, parts: Array<{ PartNumber: number; ETag: string }>): Promise<string> {
    const command = new CompleteMultipartUploadCommand({
      Bucket: this.bucketName,
      Key: key,
      UploadId: uploadId,
      MultipartUpload: {
        Parts: parts.sort((a, b) => a.PartNumber - b.PartNumber),
      },
    });

    await this.client.send(command);
    return key;
  }

  // Abort multipart upload
  async abortMultipartUpload(key: string, uploadId: string): Promise<void> {
    const command = new AbortMultipartUploadCommand({
      Bucket: this.bucketName,
      Key: key,
      UploadId: uploadId,
    });

    await this.client.send(command);
  }
}