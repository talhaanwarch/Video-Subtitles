import { Router, Request, Response ,NextFunction} from "express";
import { authMiddleware } from "../middleware/auth.js";
import { LoginRequest, RegisterRequest, AuthResponse, AuthRequest } from "../types/auth.js";
import prisma from "../lib/prisma.js";
import { supabase, supabaseAdmin } from "../config/supabase.js";
import redisClient from "../lib/redis.js";
import { getAuthKey } from "../utils/cacheKeys.js";
import { CaptchaService } from "../services/captchaService.js";

const router = Router();

router.post("/register", async (req: Request, res: Response) => {
    const { email, password, name, captchaToken }: RegisterRequest & { captchaToken?: string } = req.body;

    if (!email || !password || !name) {
        return res.status(400).json({ message: "Missing required fields" });
    }

    // Skip CAPTCHA verification in development environment
    const skipCaptcha = process.env.NODE_ENV === 'dev';
    if (!skipCaptcha) {
        // Verify CAPTCHA token
        if (!captchaToken) {
            return res.status(400).json({ message: "CAPTCHA verification required" });
        }

        const captchaValidation = await CaptchaService.validateCaptchaMiddleware(
            captchaToken,
            req.ip || req.connection.remoteAddress || 'unknown'
        );
        if (!captchaValidation.isValid) {
            // Return a generic error message to avoid leaking implementation details
            return res.status(400).json({ message: captchaValidation.error || "CAPTCHA verification failed" });
        }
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
        // log commented for production: console.log(`Register auth cache set execution time: ${Math.round(performance.now() - cacheSetStart)}ms`);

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
    const { email, password, captchaToken }: LoginRequest & { captchaToken?: string } = req.body;

    if (!email || !password) {
        return res.status(400).json({ message: "Missing required fields" });
    }

    // Skip CAPTCHA verification in development environment or for API testing
    const skipCaptcha = process.env.NODE_ENV === 'development';
    if (!skipCaptcha) {
        // Verify CAPTCHA token
        if (!captchaToken) {
            return res.status(400).json({ message: "CAPTCHA verification required" });
        }

        const captchaValidation = await CaptchaService.validateCaptchaMiddleware(
            captchaToken,
            req.ip || req.connection.remoteAddress || 'unknown'
        );
        if (!captchaValidation.isValid) {
            // Return a generic error message to avoid leaking implementation details
            return res.status(400).json({ message: captchaValidation.error || "CAPTCHA verification failed" });
        }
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
    // log commented for production: console.log(`Login auth cache set execution time: ${Math.round(performance.now() - cacheSetStart)}ms`);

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
    // log commented for production: console.log(`Logout auth cache delete execution time: ${Math.round(performance.now() - cacheDelStart)}ms`);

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

// Resend verification email endpoint
router.post("/resend-verification", async (req: Request, res: Response) => {
    const { email } = req.body;

    if (!email) {
        return res.status(400).json({ message: "Email is required" });
    }

    try {
        // Check if user exists
        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) {
            // Don't reveal if user exists or not for security
            return res.status(200).json({ 
                message: "If an account exists with this email, a verification email has been sent." 
            });
        }

        // Resend verification email via Supabase (using admin client for proper permissions)
        const { error } = await supabaseAdmin.auth.resend({
            type: 'signup',
            email: email,
        });

        if (error) {
            console.error('Error resending verification email:', error);
            return res.status(500).json({ 
                message: "Failed to resend verification email. Please try again later." 
            });
        }

        return res.status(200).json({ 
            message: "Verification email sent successfully. Please check your inbox." 
        });
    } catch (error) {
        console.error('Error in resend verification:', error);
        return res.status(500).json({ 
            message: "Failed to resend verification email. Please try again later." 
        });
    }
});

// OAuth callback endpoint for Google/other providers
router.post("/oauth/callback", async (req: Request, res: Response) => {
    const { access_token, refresh_token, captchaToken } = req.body;

    if (!access_token || !refresh_token) {
        return res.status(400).json({ message: "Missing required tokens" });
    }

    // Verify CAPTCHA token for OAuth flow as well
    if (!captchaToken) {
        return res.status(400).json({ message: "CAPTCHA verification required" });
    }

    const captchaValidation = await CaptchaService.validateCaptchaMiddleware(
        captchaToken,
        req.ip || req.connection.remoteAddress || 'unknown'
    );
    if (!captchaValidation.isValid) {
        return res.status(400).json({ message: captchaValidation.error || "CAPTCHA verification failed" });
    }

    try {
        // Set the session using the provided tokens
        const { data: { user: supabaseUser }, error: userError } = await supabase.auth.setSession({
            access_token,
            refresh_token
        });

        if (userError || !supabaseUser) {
            console.error('Supabase user error:', userError);
            return res.status(401).json({ message: "Invalid token" });
        }

        // Get the user to verify the token is valid
        const { data: { user: verifiedUser }, error: verifyError } = await supabase.auth.getUser();

        if (verifyError || !verifiedUser) {
            console.error('Token verification error:', verifyError);
            return res.status(401).json({ message: "Token verification failed" });
        }

        // Check if user exists in our database
        let user = await prisma.user.findUnique({ where: { id: verifiedUser.id } });

        // If user doesn't exist, create them (OAuth user)
        if (!user) {
            console.log('Creating new OAuth user in database');
            try {
                user = await prisma.user.create({
                    data: {
                        id: verifiedUser.id,
                        email: verifiedUser.email!,
                        name: verifiedUser.user_metadata?.name ||
                              verifiedUser.user_metadata?.full_name ||
                              verifiedUser.email?.split('@')[0] ||
                              'User',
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
                console.error('Database error creating OAuth user:', error);
                return res.status(500).json({ message: "Failed to create user in database" });
            }
        }

        const response: AuthResponse = {
            user: user,
            accessToken: access_token,
            refreshToken: refresh_token,
        };

        // Cache auth data for the session
        const cacheSetStart = performance.now();
        const cacheKey = getAuthKey(access_token);
        const cacheData = {
            supabaseUser: verifiedUser,
            dbUser: user
        };
        await redisClient.setEx(cacheKey, 3600, JSON.stringify(cacheData));
        // log commented for production: console.log(`OAuth callback auth cache set execution time: ${Math.round(performance.now() - cacheSetStart)}ms`);

        return res.status(200).json({ response });
    } catch (error) {
        console.error('OAuth callback error:', error);
        return res.status(500).json({ message: "Failed to process OAuth callback" });
    }
});

export default router;