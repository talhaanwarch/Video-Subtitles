import { Router, Request, Response ,NextFunction} from "express";
import { authMiddleware } from "../middleware/auth.js";
import { LoginRequest, RegisterRequest, AuthResponse, AuthRequest } from "../types/auth.js";
import prisma from "../lib/prisma.js";
import { supabase } from "../config/supabase.js";
import redisClient from "../lib/redis.js";
import { getAuthKey } from "../utils/cacheKeys.js";

const router = Router();

router.post("/register", async (req: Request, res: Response) => {
    const { email, password, name }: RegisterRequest = req.body;
    
    if (!email || !password || !name) {
        return res.status(400).json({ message: "Missing required fields" });
    }

    // check if user already exists
    const existingUser = await prisma.user.findUnique({where:{email}});
    if (existingUser) {
        return res.status(400).json({ message: "User already exists" });
    }

    // create user in supabase
    const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options:{
            data:{
                name,
            },
        },
    });

    if (error) {
        console.error('Supabase auth error:', error);
        return res.status(500).json({ message: `Failed to create user: ${error.message}` });
    }

    // Handle case where email confirmation is required
    // When email confirmation is enabled, Supabase returns user but no session
    if (!data.user) {
        console.log('Supabase response data:', data);
        return res.status(500).json({ message: "Failed to create user - no user returned" });
    }
    
    // Email confirmation enabled: user exists but no session until email verified
    if (!data.session) {
        console.log('User created but email confirmation required');
        // Still create user in our database for when they confirm
    }

    // create user in database
    // Note: SQLite and PostgreSQL handle unique constraints differently
    // SQLite: Throws immediately on duplicate, PostgreSQL: Allows explicit duplicate handling
    let newUser;
    try {
        newUser = await prisma.user.create({
            data:{
                id: data.user.id,
                email: data.user.email!,
                name: data.user?.user_metadata.name,
                userQuota: {
                    create: {
                        tier: 'FREE', // Default to FREE tier
                    }
                }
            },
            include: {
                userQuota: true,
            }
        });
    } catch (error) {
        console.error('Database error creating user:', error);
        // If database user creation fails but Supabase succeeded,
        // we should clean up the Supabase user to maintain consistency
        return res.status(500).json({ message: "Failed to create user in database" });
    }

    // Handle response based on whether session was created (email confirmation)
    if (data.session) {
        // Email confirmation disabled - user can login immediately
        console.log('Registration successful - no email confirmation required');
        const response:AuthResponse = {
            user: newUser,
            accessToken: data.session.access_token,
            refreshToken: data.session.refresh_token,
        }

        // Cache auth data for the new session
        const cacheSetStart = performance.now();
        const cacheKey = getAuthKey(data.session.access_token);
        const cacheData = {
            supabaseUser: data.user,
            dbUser: newUser
        };
        await redisClient.setEx(cacheKey, 3600, JSON.stringify(cacheData));
        console.log(`Register auth cache set execution time: ${Math.round(performance.now() - cacheSetStart)}ms`);

        return res.status(201).json({ response });
    } else {
        // Email confirmation enabled - user must verify email first
        console.log('Registration successful - email confirmation required');
        return res.status(201).json({
            message: "User created successfully. Please check your email to verify your account.",
            user: {
                id: newUser.id,
                email: newUser.email,
                name: newUser.name
            }
        });
    }
});

router.post("/login", async (req: Request, res: Response) => {
    const { email, password }: LoginRequest = req.body;

    if (!email || !password) {
        return res.status(400).json({ message: "Missing required fields" });
    }

    const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
    });

    if (error) {
        return res.status(500).json({ message: `Failed to login ${error}` });
    }

    if (!data.user || !data.session) {
        return res.status(500).json({ message: "Failed to login" });
    }

    // get user from database
    const user = await prisma.user.findUnique({where:{id:data.user.id}});
    console.log(`User found in database: ${user?.name}`);
    if (!user) {
        return res.status(500).json({ message: "User not found in Database" });
    }

    const response:AuthResponse = {
        user: user,
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
    }

    // Cache auth data for the session
    const cacheSetStart = performance.now();
    const cacheKey = getAuthKey(data.session.access_token);
    const cacheData = {
        supabaseUser: data.user,
        dbUser: user
    };
    await redisClient.setEx(cacheKey, 3600, JSON.stringify(cacheData));
    console.log(`Login auth cache set execution time: ${Math.round(performance.now() - cacheSetStart)}ms`);

    return res.status(200).json({ response });
});

router.post("/logout",authMiddleware, async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    const token = authHeader?.replace("Bearer ", "");

    if (!token) {
        return res.status(401).json({ message: "Unauthorized" });
    }

    // Invalidate auth cache
    const cacheDelStart = performance.now();
    const cacheKey = getAuthKey(token);
    await redisClient.del(cacheKey);
    console.log(`Logout auth cache delete execution time: ${Math.round(performance.now() - cacheDelStart)}ms`);

    const { error } = await supabase.auth.signOut();

    if (error) {
        return res.status(500).json({ message: `Failed to logout ${error}` });
    }

    return res.status(200).json({ message: "Logged out successfully" });
})

router.get('/me', authMiddleware, (req: Request, res: Response) => {
    const { user } = req as AuthRequest;
    res.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        createdAt: user.createdAt,
      }
    });
  });


export default router;