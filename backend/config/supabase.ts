import { createClient } from "@supabase/supabase-js";
import { env } from "./env.js";

// Regular Supabase client for auth operations
// Uses anon key - limited to Row Level Security (RLS) permissions
export const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY,
    {
        auth: {
            autoRefreshToken: true,
            persistSession: false, // We handle sessions via JWT tokens instead
            // Note: If email confirmation is enabled in Supabase Auth settings,
            // signUp() won't return a session immediately - user must verify email first
        },
    }
);

// Admin Supabase client for server-side operations  
// Uses service key - bypasses RLS, has full database access
export const supabaseAdmin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_KEY,
    {
        auth: {
            autoRefreshToken: true,
            persistSession: false,
        },
    }
);