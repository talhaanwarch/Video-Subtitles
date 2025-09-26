import { Request, Response, NextFunction } from "express";
import { AuthRequest } from "../types/auth.js";
import prisma from "../lib/prisma.js";
import { supabase } from "../config/supabase.js";
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import redisClient from '../lib/redis.js';

export async function authMiddleware(req: Request, res: Response, next: NextFunction) {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader?.startsWith("Bearer ")) {
            throw new Error("Invalid authorization header");
        }
        
        const token = authHeader.replace("Bearer ", "");

        let supabaseUser;

        try {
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
        } catch (jwtErr) {
            // Fallback to full Supabase verification
            const { data: { user }, error } = await supabase.auth.getUser(token);
            if (error || !user) {
                throw new Error("Invalid or expired token");
            }
            supabaseUser = user;
        }

        // Cache check for dbUser
        const cacheKey = `user:${supabaseUser.id}`;
        let cachedUserStr = await redisClient.get(cacheKey);
        if (cachedUserStr) {
            // console.log('Auth cache hit');
            const dbUser = JSON.parse(cachedUserStr);
            (req as AuthRequest).user = dbUser;
            next();
            return;
        }
        //console.log('Auth cache miss');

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
                await redisClient.set(cacheKey, JSON.stringify(dbUser), { EX: Math.ceil(ttlMs / 1000) });
            }
        }

        (req as AuthRequest).user = dbUser;
        next();
    } catch (error) {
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