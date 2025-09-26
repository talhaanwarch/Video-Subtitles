import { Request, Response, NextFunction } from "express";
import { AuthRequest } from "../types/auth.js";
import prisma from "../lib/prisma.js";
import { supabase } from "../config/supabase.js";
import redisClient from "../lib/redis.js";
import { getAuthKey } from "../utils/cacheKeys.js";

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

        // Check Redis cache first
        const cached = await redisClient.get(cacheKey);
        const cacheTime = performance.now() - cacheCheckStart;

        if (cached) {
            console.log(`auth cache hit execution time: ${Math.round(cacheTime)}ms`);
            const { dbUser } = JSON.parse(cached);
            (req as AuthRequest).user = dbUser;
            const totalTime = performance.now() - authStart;
            console.log(`auth total execution time: ${Math.round(totalTime)}ms (cached)`);
            return next();
        }

        // Cache miss: Proceed with Supabase verification
        console.log(`auth cache miss execution time: ${Math.round(cacheTime)}ms`);
        const supabaseStart = performance.now();

        const { data: { user: supabaseUser }, error } = await supabase.auth.getUser(token);
        // user:supabaseUser is just renaming
        if (error || !supabaseUser) {
            throw new Error("Invalid or expired token");
        }

        console.log(`Supabase getUser execution time: ${Math.round(performance.now() - supabaseStart)}ms`);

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

        // Cache the result for future requests (TTL 3600s = 1h)
        const cacheSetStart = performance.now();
        const cacheData = {
            supabaseUser,
            dbUser
        };
        await redisClient.setEx(cacheKey, 3600, JSON.stringify(cacheData));
        console.log(`Auth cache set execution time: ${Math.round(performance.now() - cacheSetStart)}ms`);

        const authTime = performance.now() - authStart;
        console.log(`auth execution time: ${Math.round(authTime)}ms`);
        (req as AuthRequest).user = dbUser;
        next();
    }
catch(error){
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