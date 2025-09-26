import { Request, Response, NextFunction } from "express";
import { AuthRequest } from "../types/auth.js";
import prisma from "../lib/prisma.js";
import { supabase } from "../config/supabase.js";
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import redisClient from '../lib/redis.js';

export async function authMiddleware(req: Request, res: Response, next: NextFunction) {
    const authStart = performance.now();
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader?.startsWith("Bearer ")) {
            throw new Error("Invalid authorization header");
        }

        const token = authHeader.replace("Bearer ", "");

        let supabaseUser;

        try {
            const jwtStart = performance.now();
            const payload = jwt.verify(token, env.SUPABASE_JWT_SECRET) as any;
            if (payload.sub && Date.now() < payload.exp * 1000) {
                supabaseUser = {
                    id: payload.sub,
                    email: payload.email || '',
                    user_metadata: payload.user_metadata || {}
                };
            } else {
                throw new Error('Invalid token');
            }
            const jwtDuration = performance.now() - jwtStart;
        } catch (jwtErr) {
            // Fallback to full Supabase verification
            const supabaseStart = performance.now();
            const { data: { user }, error } = await supabase.auth.getUser(token);
            if (error || !user) {
                throw new Error("Invalid or expired token");
            }
            supabaseUser = user;
            const supabaseDuration = performance.now() - supabaseStart;
        }

        // Cache check for dbUser
        const cacheKey = `user:${supabaseUser.id}`;
        const cacheStart = performance.now();
        let cachedUserStr = await redisClient.get(cacheKey);
        const cacheDuration = performance.now() - cacheStart;
        const cacheStatus = cachedUserStr ? "hit" : "miss";

        if (cachedUserStr) {
            const dbUser = JSON.parse(cachedUserStr);
            (req as AuthRequest).user = dbUser;
            const authDuration = performance.now() - authStart;
            const authDurationMs = Math.round(authDuration * 100) / 100;
            console.log(`[${req.originalUrl}] Auth: ${authDurationMs}ms (${cacheStatus})`);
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

        // Cache dbUser
        const payload = jwt.decode(token) as any;
        if (payload && payload.exp) {
            const ttlMs = payload.exp * 1000 - Date.now();
            if (ttlMs > 0) {
                const cacheSetStart = performance.now();
                await redisClient.set(cacheKey, JSON.stringify(dbUser), { EX: Math.ceil(ttlMs / 1000) });
                const cacheSetDuration = performance.now() - cacheSetStart;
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