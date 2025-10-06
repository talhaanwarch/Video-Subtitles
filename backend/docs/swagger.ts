import swaggerJsdoc from 'swagger-jsdoc';
import { env } from '../config/env.js';

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Video Subtitles API',
      version: '1.0.0',
      description: 'RESTful API for video subtitle generation, processing orchestration, and user management. Integrates with Supabase for auth, AWS S3 for storage, and Python AI core for processing.',
    },
    servers: [
      {
        url: `http://localhost:${env.PORT || 4000}`,
        description: 'Development server',
      },
      {
        url: 'https://api.autovidify.com',
        description: 'Production server',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'JWT token from /auth/login or /auth/register',
        },
      },
      schemas: {
        User: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            email: { type: 'string', format: 'email' },
            name: { type: 'string' },
            createdAt: { type: 'string', format: 'date-time' },
          },
          required: ['id', 'email'],
        },
        AuthResponse: {
          type: 'object',
          properties: {
            user: { $ref: '#/components/schemas/User' },
            accessToken: { type: 'string' },
            refreshToken: { type: 'string' },
          },
          required: ['user', 'accessToken'],
        },
        RegisterRequest: {
          type: 'object',
          properties: {
            email: { type: 'string', format: 'email' },
            password: { type: 'string', minLength: 8 },
            name: { type: 'string', minLength: 1 },
          },
          required: ['email', 'password', 'name'],
        },
        LoginRequest: {
          type: 'object',
          properties: {
            email: { type: 'string', format: 'email' },
            password: { type: 'string', minLength: 8 },
          },
          required: ['email', 'password'],
        },
        Video: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            title: { type: 'string' },
            fileName: { type: 'string' },
            fileSize: { type: 'integer', format: 'int64' },
            mimeType: { type: 'string' },
            status: { type: 'string', enum: ['UPLOADING', 'UPLOADED', 'PROCESSING', 'COMPLETED', 'FAILED'] },
            progress: { type: 'integer', minimum: 0, maximum: 100 },
            currentStep: { type: 'string' },
            duration: { type: 'number', format: 'float' },
            createdAt: { type: 'string', format: 'date-time' },
            user: { $ref: '#/components/schemas/User' },
          },
          required: ['id', 'title', 'status', 'progress'],
        },
        Artifact: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            type: { type: 'string', enum: ['SRT', 'VTT', 'JSON', 'VIDEO', 'AUDIO', 'VOCALS', 'SUBTITLES_SRT_ENHANCED', 'SUBTITLES_JSON_ENHANCED', 'SUBTITLES_SRT_TRANSLATED', 'SUBTITLES_JSON_TRANSLATED', 'FINAL_VIDEO', 'SUBTITLES_SUMMARY'] },
            fileSize: { type: 'integer', format: 'int64' },
            executionTimeMinutes: { type: 'number', format: 'float' },
            createdAt: { type: 'string', format: 'date-time' },
          },
          required: ['id', 'type'],
        },
        UploadVideoRequest: {
          type: 'object',
          properties: {
            title: { type: 'string', minLength: 1 },
            description: { type: 'string' },
            config: { type: 'object' }, // Detailed schema from types/video.ts
          },
          required: ['title'],
        },
        ProcessingConfig: {
          type: 'object',
          properties: {
            video: { type: 'object', properties: { input_language: { type: 'string' } } },
            audio: { type: 'object', properties: { separation: { type: 'object', properties: { enabled: { type: 'boolean' } } } } },
            asr: { type: 'object', properties: { backend: { type: 'string', enum: ['local_whisper', 'groq_whisper', 'assemblyai',"runpod_whisper"] } } },
            subtitles: { type: 'object', properties: { mode: { type: 'string', enum: ['burn', 'soft'] } } },
            llm: { type: 'object', properties: { enhancer: { type: 'object', properties: { enabled: { type: 'boolean' } } }, translator: { type: 'object', properties: { enabled: { type: 'boolean' }, target_language: { type: 'string' } } } } },
          },
        },
        SignedUrlResponse: {
          type: 'object',
          properties: {
            url: { type: 'string', format: 'uri' },
            expiresAt: { type: 'string', format: 'date-time' },
          },
          required: ['url', 'expiresAt'],
        },
        AnalyticsSummary: {
          type: 'object',
          properties: {
            totalCompletedTasks: { type: 'integer' },
            totalVideoFileSize: { type: 'integer', format: 'int64' },
            totalArtifactFileSize: { type: 'integer', format: 'int64' },
            totalFileSize: { type: 'integer', format: 'int64' },
            totalDuration: { type: 'number', format: 'float' },
            totalDurationFormatted: { type: 'string' },
            averageTaskDuration: { type: 'number', format: 'float' },
            averageFileSize: { type: 'integer', format: 'int64' },
            totalArtifacts: { type: 'integer' },
          },
        },
        QuotaInfo: {
          type: 'object',
          properties: {
            tier: { type: 'string', enum: ['FREE', 'PRO', 'ENTERPRISE'] },
            limits: {
              type: 'object',
              properties: {
                maxVideosPerMonth: { type: 'integer' },
                maxDurationPerVideo: { type: 'number', format: 'float' },
                maxAudiosPerMonth: { type: 'integer' },
                maxDurationPerAudio: { type: 'number', format: 'float' },
                customModel: { type: 'boolean' },
              },
            },
            usage: {
              type: 'object',
              properties: {
                monthlyVideosUsed: { type: 'integer' },
                monthlyAudiosUsed: { type: 'integer' },
                remainingVideos: { type: 'integer' },
                remainingAudios: { type: 'integer' },
              },
            },
          },
        },
        ErrorResponse: {
          type: 'object',
          properties: {
            error: { type: 'string' },
            message: { type: 'string' },
            details: { type: 'object' },
          },
        },
      },
    },
  },
  apis: [
    './docs/auth.yaml',
    './docs/video.yaml',
    './docs/analytics.yaml',
    './docs/quota.yaml',
    './docs/health.yaml',
    './server.ts'
  ], // Files to extract OpenAPI specs from
};

const swaggerSpec = swaggerJsdoc(options);

export default swaggerSpec;