import {z} from "zod";
import dotenv from "dotenv";

dotenv.config();

const envSchema  = z.object({
    SUPABASE_URL: z.string().min(1,"Supabase URL Required"),
    SUPABASE_ANON_KEY: z.string().min(1,"Supabase Annon Key Required"),
    SUPABASE_SERVICE_KEY: z.string().min(1,"Supabase Service Key Required"),
    DATABASE_URL: z.string().min(1, "Database URL required"),

    PORT: z.string().transform(Number).default(4000),
    NODE_ENV: z.enum(['development','production','test']).default("development"),
    PYTHON_API_URL: z.string().min(1, "Python API URL required"),
    CLOUD_PYTHON_API_URL: z.string().min(1, "Cloud Python API URL required"),
    FRONTEND_URL: z.string().min(1, "Frontend URL required"),

    // AWS S3 Configuration (now required)
    AWS_ACCESS_KEY_ID: z.string().min(1, "AWS Access Key ID required"),
    AWS_SECRET_ACCESS_KEY: z.string().min(1, "AWS Secret Access Key required"),
    S3_AWS_REGION: z.string().min(1, "AWS Region required",).default("us-east-1"),
    SES_AWS_REGION: z.string().min(1, "AWS Region required",).default("eu-north-1"),
    AWS_S3_BUCKET_NAME: z.string().min(1, "AWS S3 Bucket Name required"),

    // Redis Configuration
    REDIS_URL: z.string().min(1, "Redis URL required"),
    // RunPod Configuration
    RUNPOD_API_KEY: z.string().min(1, "RunPod API Key required"),
    RUNPOD_ENDPOINT_URL: z.string().min(1, "RunPod Endpoint URL required"),
    
    // Internal API Configuration
    INTERNAL_API_KEY: z.string().min(1, "Internal API Key required"),
    // Processing Mode Configuration

    // Email Configuration
    SUPPORT_EMAIL: z.string().email().optional().default("support@autovidify.com"),
    
    // Sentry Configuration
    SENTRY_DSN: z.string().optional(),
});

export const env = envSchema.parse(process.env);

console.log(`🌍 Environment: ${env.NODE_ENV}`);
console.log(`🚀 Port: ${env.PORT}`);  
console.log(`Python Server API: ${env.CLOUD_PYTHON_API_URL}`);      