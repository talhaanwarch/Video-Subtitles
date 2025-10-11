import { Request, Response, NextFunction } from "express";
import { AuthRequest } from "../types/auth.js";
import prisma from "../lib/prisma.js";
import { supabase } from "../config/supabase.js";
import redisClient from "../lib/redis.js";
import { getAuthKey } from "../utils/cacheKeys.js";
import { verifyJWT, VerifiedToken } from "../lib/jwtVerifier.js";

// Local JWT verification system: Implements sub-second token validation using cached Supabase JWKS
// to avoid direct API calls on every request, mitigating auth bypass risks during Redis cache hits.
// Falls back to full Supabase auth flow on JWKS errors, cache invalidation, token expiration, or signature failures.
// Ensures modularity: Core logic in dedicated modules (jwtVerifier.js, jwksCache.js) for testability and maintainability.

export async function authMiddleware(req: Request, res: Response, next: NextFunction) {
    const authStart = performance.now();
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader?.startsWith("Bearer ")) {
            throw new Error("Invalid authorization header");
        }
        
        const token = authHeader.replace("Bearer ", "");
        const cacheKey = getAuthKey(token);
        const cacheCheckStart = performance.now();

        // Check Redis cache first (prevents redundant verification on valid sessions)
        const cached = await redisClient.get(cacheKey);
        const cacheTime = performance.now() - cacheCheckStart;

        if (cached) {
            // log commented for production: console.log(`auth cache hit execution time: ${Math.round(cacheTime)}ms`);
            const { dbUser } = JSON.parse(cached);
            (req as AuthRequest).user = dbUser;
            const totalTime = performance.now() - authStart;
            // log commented for production: console.log(`auth total execution time: ${Math.round(totalTime)}ms (cached)`);
            return next();
        }

        // log commented for production: console.log(`auth cache miss execution time: ${Math.round(cacheTime)}ms`);

        // Cache miss: Try local JWT verification first for sub-sec latency without Supabase API hit
        // Rationale: Direct Supabase calls on every request introduce latency/vuln; local sig check + cached JWKS ensures security/speed.
        const localVerifyStart = performance.now();
        let verifiedToken: VerifiedToken | undefined;
        let fallbackReason = '';

        try {
            verifiedToken = await verifyJWT(token);
            const localDuration = performance.now() - localVerifyStart;
            console.log(`Local JWT verification execution time: ${Math.round(localDuration)}ms`);
        } catch (localError) {
            fallbackReason = localError instanceof Error ? localError.message : 'Unknown local verification error';
            const localDuration = performance.now() - localVerifyStart;
            console.log(`Local JWT verification failed after ${Math.round(localDuration)}ms: ${fallbackReason}`);
            console.log(`Falling back to Supabase due to: ${fallbackReason}`);
        }

        let supabaseUser;
        let dbUser;

        if (verifiedToken) {
            // Local verification succeeded - use payload (avoids Supabase API for routine checks)
            const { userId, email } = verifiedToken;
            // Explicitly check expiration (JWKS doesn't validate exp; done here for security)
            if (Date.now() >= verifiedToken.exp * 1000) {
                fallbackReason = 'Token expired';
                throw new Error('Token expired');
            }

            // Fetch/create dbUser using token claims (consistent with Supabase flow)
            dbUser = await prisma.user.findUnique({ where: { id: userId } });

            if (!dbUser) {
                // Create user if not exists (minimal info from token; name may be incomplete)
                dbUser = await prisma.user.create({
                    data: {
                        id: userId,
                        email: email || '',
                        name: '', // Name not in token, can be updated later via profile API
                    }
                });

                // Create UserQuota record for new user with FREE tier (matches original flow)
                await prisma.userQuota.create({
                    data: {
                        userId: dbUser.id,
                        tier: 'FREE',
                        monthlyVideosUsed: 0,
                        monthlyAudiosUsed: 0,
                    }
                });
            }

            // Mock supabaseUser for downstream caching compatibility (original code expects this shape)
            supabaseUser = { id: userId, email, user_metadata: {} };
        } else {
            // Fallback to full Supabase auth: Used for JWKS fetch failures, signature invalidation, or first-time users
            // Ensures complete verification including metadata not in JWT (e.g., name)
            const supabaseStart = performance.now();
            const { data: { user }, error } = await supabase.auth.getUser(token);
            supabaseUser = user;
            if (error || !supabaseUser) {
                throw new Error("Invalid or expired token");
            }
            const supabaseDuration = performance.now() - supabaseStart;
            console.log(`Supabase getUser execution time: ${Math.round(supabaseDuration)}ms`);

            // create user in database (original logic preserved)
            dbUser = await prisma.user.findUnique({where:{id:supabaseUser.id}});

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
        }

        // Cache the result: Respects token exp for security; prevents stale auth on expiration
        // Rationale: Caching verified sessions reduces load; TTL ensures re-verification on expiry/JWKS rotation
        const cacheSetStart = performance.now();
        let cacheTTL = 3600;
        if (verifiedToken) {
            cacheTTL = Math.min(3600, Math.floor(verifiedToken.exp * 1000 - Date.now()) / 1000);
        } else if (supabaseUser) {
            // Note: supabaseUser from getUser doesn't have exp, so use default TTL (conservative)
            cacheTTL = 3600;
        }
        const cacheData = {
            supabaseUser: verifiedToken ? { id: verifiedToken.userId, email: verifiedToken.email, user_metadata: {} } : supabaseUser,
            dbUser
        };
        await redisClient.setEx(cacheKey, cacheTTL, JSON.stringify(cacheData));
        // log commented for production: console.log(`Auth cache set execution time: ${Math.round(performance.now() - cacheSetStart)}ms`);

        const authTime = performance.now() - authStart;
        console.log(`auth execution time: ${Math.round(authTime)}ms`);
        (req as AuthRequest).user = dbUser;
        next();
    } catch(error){
        const authTime = performance.now() - authStart;
        console.log(`auth execution time: ${Math.round(authTime)}ms (error)`);
        console.error("Error in authMiddleware", error);
        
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