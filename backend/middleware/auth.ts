import { Request, Response, NextFunction } from "express";
import { AuthRequest } from "../types/auth.js";
import prisma from "../lib/prisma.js";
import { supabase, supabaseAdmin } from "../config/supabase.js";
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import redisClient from '../lib/redis.js';
import { User } from "../types/prisma.js";

// JWT payload interface
interface JwtPayload {
  exp: number;
  iat: number;
  sub: string;
  email?: string;
  [key: string]: unknown;
}

// Auth info interface for request timing data
interface AuthInfo {
  duration: number;
  cacheStatus: string;
}

// In-memory cache for ultra-fast access (last 100 users, 30 seconds)
const memoryCache = new Map<string, { user: User; expires: number }>();
const MEMORY_CACHE_TTL = 60 * 1000; // 60 seconds
const MAX_MEMORY_CACHE_SIZE = 100; // Limit memory cache size

// Track ongoing auth requests to prevent race conditions
// Always use object format for consistency
const ongoingAuthRequests = new Map<string, { promise: Promise<any>; startTime: number; cleanup: () => void }>();
const MAX_ONGOING_AUTH_REQUESTS = 1000; // Prevent memory leaks from too many concurrent requests

// Atomic counter for ongoing requests to prevent race conditions
let ongoingRequestCount = 0;
const MAX_CONCURRENT_REQUESTS = 1000;

// Clean up failed auth requests periodically to prevent memory leaks
setInterval(() => {
    const now = Date.now();
    let cleanedCount = 0;
    const keysToRemove: string[] = [];

    for (const [key, value] of ongoingAuthRequests.entries()) {
        // If request is still pending after 30 seconds, it's likely stuck
        if (now - value.startTime > 30000) {
            console.warn(`Cleaning up stuck auth request for key: ${key} (running for ${now - value.startTime}ms)`);
            ongoingRequestCount--; // Decrement counter for stuck request
            keysToRemove.push(key);
            cleanedCount++;
        }
    }

    // Remove all stuck requests in a separate loop to avoid iterator issues
    keysToRemove.forEach(key => {
        const request = ongoingAuthRequests.get(key);
        if (request) {
            request.cleanup();
        }
    });

    if (cleanedCount > 0) {
        console.log(`Cleaned ${cleanedCount} stuck auth requests`);
    }

    // Log memory usage periodically
    if (ongoingAuthRequests.size > 0) {
        console.log(`Active auth requests: ${ongoingAuthRequests.size}, Counter: ${ongoingRequestCount}`);
    }
}, 30000); // Run every 30 seconds for more responsive cleanup

// Clean expired entries and maintain cache size
function cleanMemoryCache() {
    const now = Date.now();
    let cleanedCount = 0;

    // First pass: remove only expired entries
    for (const [key, value] of memoryCache.entries()) {
        if (value.expires <= now) {
            memoryCache.delete(key);
            cleanedCount++;
        }
    }

    // Second pass: if cache is still too large, remove oldest entries until we're under the limit
    if (memoryCache.size > MAX_MEMORY_CACHE_SIZE) {
        const entries = Array.from(memoryCache.entries());
        // Sort by expiration time (oldest first)
        entries.sort((a, b) => a[1].expires - b[1].expires);

        while (memoryCache.size > MAX_MEMORY_CACHE_SIZE && entries.length > 0) {
            const [key] = entries.shift()!;
            memoryCache.delete(key);
            cleanedCount++;
        }
    }

    if (cleanedCount > 0) {
        console.log(`Cleaned ${cleanedCount} entries from memory cache`);
    }
}

export async function authMiddleware(req: Request, res: Response, next: NextFunction) {
    const authStart = performance.now();
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader?.startsWith("Bearer ")) {
            throw new Error("Invalid authorization header");
        }

        const token = authHeader.replace("Bearer ", "");

        // Memory cache check by TOKEN (ultra-fast, 30s TTL) - BEFORE JWT verification
        const memoryCacheKey = `mem:${token}`;
        const now = Date.now();
        const memoryCached = memoryCache.get(memoryCacheKey);

        if (memoryCached && memoryCached.expires > now) {
            (req as AuthRequest).user = memoryCached.user;
            const authDuration = performance.now() - authStart;
            const authDurationMs = Math.round(authDuration * 100) / 100;
            console.log(`[${req.originalUrl}] Auth: ${authDurationMs}ms (memory hit)`);
            (req as Request & { authInfo?: AuthInfo }).authInfo = { duration: authDurationMs, cacheStatus: 'memory_hit' };
            next();
            return;
        }

        // Clean cache periodically (every 100 requests)
        if (Math.random() < 0.01) {
            cleanMemoryCache();
        }

        let supabaseUser;

        // Prevent race conditions for concurrent requests with same token
        const userAuthKey = `auth:${token}`;
        let ongoingAuthRequest = ongoingAuthRequests.get(userAuthKey);

        if (!ongoingAuthRequest) {
            // Prevent memory leaks by limiting concurrent auth requests
            if (ongoingRequestCount >= MAX_CONCURRENT_REQUESTS) {
                console.warn(`Too many ongoing auth requests (${ongoingRequestCount}), rejecting request`);
                return res.status(503).json({
                    error: "ServiceUnavailable",
                    message: "Server is temporarily overloaded, please try again",
                    details: "Too many concurrent authentication requests"
                });
            }

            // Atomically increment the counter
            ongoingRequestCount++;

            // Start new auth process
            const startTime = Date.now();
            let cleanupCalled = false;

            const cleanup = () => {
                if (!cleanupCalled) {
                    cleanupCalled = true;
                    ongoingAuthRequests.delete(userAuthKey);
                    ongoingRequestCount--; // Decrement counter
                }
            };

            const authPromise = (async () => {
                try {
                    const jwtStart = performance.now();
                    // Use Supabase admin client for faster JWT verification (bypasses RLS)
                    const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);
                    if (error || !user) {
                        throw new Error("Invalid or expired token");
                    }
                    const jwtDuration = performance.now() - jwtStart;
                    console.log(`[${req.originalUrl}] Supabase JWT verification: ${Math.round(jwtDuration * 100) / 100}ms`);
                    return user;
                } catch (jwtErr) {
                    console.error(`[${req.originalUrl}] JWT verification failed:`, jwtErr instanceof Error ? jwtErr.message : String(jwtErr));
                    throw new Error("Invalid or expired token");
                }
            })();

            // Store the request with cleanup function
            ongoingAuthRequest = { promise: authPromise, startTime, cleanup };
            ongoingAuthRequests.set(userAuthKey, ongoingAuthRequest);

            // Clean up after completion or failure
            authPromise.finally(cleanup);
        }

        supabaseUser = await ongoingAuthRequest.promise;

        // Redis cache check for dbUser
        const cacheKey = `user:${supabaseUser.id}`;
        const cacheStart = performance.now();
        let cachedUserStr: string | null = null;
        try {
            cachedUserStr = await redisClient.get(cacheKey);
        } catch (redisError) {
            console.warn(`[${req.originalUrl}] Redis cache error (continuing with DB):`, redisError instanceof Error ? redisError.message : String(redisError));
            // Continue without cache - this is not a fatal error
        }
        const cacheDuration = performance.now() - cacheStart;
        const cacheStatus = cachedUserStr ? "hit" : "miss";

        if (cachedUserStr) {
            const dbUser = JSON.parse(cachedUserStr);
            // Set in memory cache for ultra-fast subsequent access (by token)
            memoryCache.set(memoryCacheKey, { user: dbUser, expires: now + MEMORY_CACHE_TTL });
            (req as AuthRequest).user = dbUser;
            const authDuration = performance.now() - authStart;
            const authDurationMs = Math.round(authDuration * 100) / 100;
            console.log(`[${req.originalUrl}] Auth: ${authDurationMs}ms (${cacheStatus}) - Cache lookup: ${Math.round(cacheDuration * 100) / 100}ms`);
            (req as Request & { authInfo?: AuthInfo }).authInfo = { duration: authDurationMs, cacheStatus };
            next();
            return;
        }

        // user:supabaseUser is just renaming

        // create user in database
        let dbUser;
        try {
            dbUser = await prisma.user.findUnique({where:{id:supabaseUser.id}});
        } catch (dbError) {
            console.error(`[${req.originalUrl}] Database error finding user:`, dbError instanceof Error ? dbError.message : String(dbError));
            throw new Error("Database connection error");
        }

        if (!dbUser){
            try {
                dbUser = await prisma.user.create({data:{
                    id: supabaseUser.id,
                    email: supabaseUser.email || '',
                    name: supabaseUser?.user_metadata?.name,
                }})

                // Create UserQuota record for new user with FREE tier
                await prisma.userQuota.create({
                    data: {
                        userId: dbUser.id,
                        tier: 'FREE',
                        monthlyVideosUsed: 0,
                        monthlyAudiosUsed: 0,
                    }
                })
            } catch (createError) {
                console.error(`[${req.originalUrl}] Database error creating user:`, createError instanceof Error ? createError.message : String(createError));
                throw new Error("Failed to create user in database");
            }
        }

        // Cache dbUser with proper TTL
        const payload = jwt.decode(token) as JwtPayload | null;
        if (payload && payload.exp) {
            const ttlMs = payload.exp * 1000 - Date.now();
            if (ttlMs > 0) {
                const cacheSetStart = performance.now();
                try {
                    await redisClient.set(cacheKey, JSON.stringify(dbUser), { EX: Math.ceil(ttlMs / 1000) });
                } catch (redisSetError) {
                    console.warn(`[${req.originalUrl}] Redis cache set error:`, redisSetError instanceof Error ? redisSetError.message : String(redisSetError));
                    // Continue without cache - this is not a fatal error
                }
                const cacheSetDuration = performance.now() - cacheSetStart;

                // Also cache in memory for ultra-fast access (by token)
                memoryCache.set(memoryCacheKey, { user: dbUser, expires: Date.now() + MEMORY_CACHE_TTL });

                // Clean cache if it gets too large
                if (memoryCache.size > MAX_MEMORY_CACHE_SIZE) {
                    cleanMemoryCache();
                }

            }
        }

        (req as AuthRequest).user = dbUser;
        const authDuration = performance.now() - authStart;
        const authDurationMs = Math.round(authDuration * 100) / 100;
        console.log(`[${req.originalUrl}] Auth: ${authDurationMs}ms (${cacheStatus})`);
        (req as Request & { authInfo?: AuthInfo }).authInfo = { duration: authDurationMs, cacheStatus };
        next();
    } catch (error) {
        const authDuration = performance.now() - authStart;
        const authDurationMs = Math.round(authDuration * 100) / 100;
        console.log(`[${req.originalUrl}] Auth: ${authDurationMs}ms (error)`);

        if (error instanceof Error) {
            if (error.message === "Invalid authorization header") {
                return res.status(400).json({
                    error: "InvalidAuthorizationHeader",
                    message: "Authorization header must be in format 'Bearer <token>'",
                    details: "Please check your request headers and ensure you include a valid Bearer token"
                });
            }
            if (error.message === "Invalid or expired token") {
                return res.status(401).json({
                    error: "InvalidOrExpiredToken",
                    message: "Your session has expired or the token is invalid",
                    details: "Please log in again to get a new access token"
                });
            }
            if (error.message === "Database connection error") {
                return res.status(503).json({
                    error: "ServiceUnavailable",
                    message: "Database connection error",
                    details: "Please try again in a few moments"
                });
            }
            if (error.message === "Failed to create user in database") {
                return res.status(500).json({
                    error: "UserCreationFailed",
                    message: "Failed to create user account",
                    details: "Please contact support if this issue persists"
                });
            }
        }

        res.status(500).json({
            error: "InternalServerError",
            message: "An unexpected error occurred during authentication",
            details: env.NODE_ENV === 'development' ? (error instanceof Error ? error.message : String(error)) : "Please try again later"
        });
    }
}