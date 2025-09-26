import { Request, Response, NextFunction } from "express";
import { AuthRequest } from "../types/auth.js";
import prisma from "../lib/prisma.js";
import { supabase, supabaseAdmin } from "../config/supabase.js";
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import redisClient from '../lib/redis.js';

// In-memory cache for ultra-fast access (last 100 users, 30 seconds)
const memoryCache = new Map<string, { user: any; expires: number }>();
const MEMORY_CACHE_TTL = 60 * 1000; // 60 seconds
const MAX_MEMORY_CACHE_SIZE = 100; // Limit memory cache size

// Clean expired entries and maintain cache size
function cleanMemoryCache() {
    const now = Date.now();
    let cleanedCount = 0;

    for (const [key, value] of memoryCache.entries()) {
        if (value.expires <= now || memoryCache.size > MAX_MEMORY_CACHE_SIZE) {
            memoryCache.delete(key);
            cleanedCount++;
        }
    }

    if (cleanedCount > 0) {
        console.log(`Cleaned ${cleanedCount} expired entries from memory cache`);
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
            (req as any).authInfo = { duration: authDurationMs, cacheStatus: 'memory_hit' };
            next();
            return;
        }

        // Clean cache periodically (every 10 cache misses)
        if (Math.random() < 0.1) {
            cleanMemoryCache();
        }

        let supabaseUser;

        try {
            const jwtStart = performance.now();
            // Use Supabase admin client for faster JWT verification (bypasses RLS)
            const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);
            if (error || !user) {
                throw new Error("Invalid or expired token");
            }
            supabaseUser = user;
            const jwtDuration = performance.now() - jwtStart;
            console.log(`[${req.originalUrl}] Supabase JWT verification: ${Math.round(jwtDuration * 100) / 100}ms`);
        } catch (jwtErr) {
            console.error(`[${req.originalUrl}] JWT verification failed:`, jwtErr instanceof Error ? jwtErr.message : String(jwtErr));
            throw new Error("Invalid or expired token");
        }

        // Redis cache check for dbUser
        const cacheKey = `user:${supabaseUser.id}`;
        const cacheStart = performance.now();
        let cachedUserStr = await redisClient.get(cacheKey);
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
            (req as any).authInfo = { duration: authDurationMs, cacheStatus };
            next();
            return;
        }

        // user:supabaseUser is just renaming

        // create user in database
        let dbUser = await prisma.user.findUnique({where:{id:supabaseUser.id}});

        if (!dbUser){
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
        }

        // Cache dbUser with proper TTL
        const payload = jwt.decode(token) as any;
        if (payload && payload.exp) {
            const ttlMs = payload.exp * 1000 - Date.now();
            if (ttlMs > 0) {
                const cacheSetStart = performance.now();
                await redisClient.set(cacheKey, JSON.stringify(dbUser), { EX: Math.ceil(ttlMs / 1000) });
                const cacheSetDuration = performance.now() - cacheSetStart;

                // Also cache in memory for ultra-fast access (by token)
                memoryCache.set(memoryCacheKey, { user: dbUser, expires: Date.now() + MEMORY_CACHE_TTL });

                // Clean cache if it gets too large
                if (memoryCache.size > MAX_MEMORY_CACHE_SIZE) {
                    cleanMemoryCache();
                }

                console.log(`[${req.originalUrl}] User cached with TTL: ${Math.ceil(ttlMs / 1000)}s`);
            }
        }

        (req as AuthRequest).user = dbUser;
        const authDuration = performance.now() - authStart;
        const authDurationMs = Math.round(authDuration * 100) / 100;
        console.log(`[${req.originalUrl}] Auth: ${authDurationMs}ms (${cacheStatus})`);
        (req as any).authInfo = { duration: authDurationMs, cacheStatus };
        next();
    } catch (error) {
        const authDuration = performance.now() - authStart;
        const authDurationMs = Math.round(authDuration * 100) / 100;
        console.log(`[${req.originalUrl}] Auth: ${authDurationMs}ms (error)`);

        if (error instanceof Error) {
            if (error.message === "Invalid authorization header") {
                return res.status(400).json({message: "Invalid authorization header"});
            }
            if (error.message === "Invalid or expired token") {
                return res.status(401).json({message: "Authentication failed"});
            }
        }

        res.status(500).json({message: "Internal server error"});
    }
}