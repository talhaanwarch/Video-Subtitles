import {z} from "zod";
import dotenv from "dotenv";

dotenv.config();

const envSchema  = z.object({
    SUPABASE_URL: z.string().min(1,"Supabase URL Required"),
    SUPABASE_ANON_KEY: z.string().min(1,"Supabase Annon Key Required"),
    SUPABASE_SERVICE_KEY: z.string().min(1,"Supabase Service Key Required"),

    DATABASE_URL: z.string().min(1, "Database URL required"),

    PORT: z.string().transform(Number).default("4000"),
    NODE_ENV: z.enum(['development','production','test']).default("development"),
    PYTHON_API_URL: z.string().min(1, "Python API URL required"),

});

export const env = envSchema.parse(process.env);

console.log(`🌍 Environment: ${env.NODE_ENV}`);
console.log(`🚀 Port: ${env.PORT}`);        