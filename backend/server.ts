// Import Sentry initialization FIRST (before any other imports)
import './utils/sentry.js';

import express, { Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cron from 'node-cron';
import swaggerUi from 'swagger-ui-express';
import swaggerSpec from './docs/swagger.js';
import { env } from './config/env.js';
import authRoutes from './routes/auth.js';
import videoRoutes from './routes/video.js';
import callbackRoutes from './routes/callback.js';
import analyticsRoutes from './routes/analytics.js';
import quotaRoutes from './routes/quota.js';
import contactRoutes from './routes/contact.js';
import feedbackRoutes from './routes/feedback.js';
import { QuotaService } from './services/quotaService.js';
import { initializeQuotaScheduler } from './schedulers/quotaScheduler.js';
import { connectRedis, disconnectRedis } from './lib/redis.js';

// Sentry is already imported and initialized above

const app = express();

app.use(helmet());

app.use(cors({
    origin: env.NODE_ENV === 'production' ? [env.FRONTEND_URL] : [ 'http://localhost:5173', 'http://localhost:5174'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Swagger UI Documentation
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  explorer: true,
  customCss: '.swagger-ui .topbar { display: none }',
  customSiteTitle: "Video Subtitles API Docs"
}));


// Health check
app.get('/health', (req: Request, res: Response) => {
    res.json({
        status: "ok",
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        environment: env.NODE_ENV,
    });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/video', videoRoutes);
app.use('/api/callback', callbackRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/quota', quotaRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/feedback', feedbackRoutes);



// Sentry Express error handler is now automatically set up via expressIntegration in utils/sentry.ts

// 404 handler
app.use((req: Request, res: Response) => {
    res.status(404).json({
        error: "Not Found",
        message: "The requested resource was not found",
        path: req.originalUrl,
        method: req.method,
    });
});

// Error handler (with optional Sentry integration in production)
app.use((err: any, req: Request, res: Response, next: any) => {
    console.error('Server error:', err);
    
    // The error id is attached to `res.sentry` to be returned (only in production with Sentry)
    // Use type guard to safely access the sentry property
    let errorId: string | undefined;
    if (env.NODE_ENV === 'production' && res && typeof res === 'object' && 'sentry' in res) {
        errorId = (res as { sentry?: string }).sentry;
    }
    
    res.status(500).json({
        error: "Internal Server Error",
        message: env.NODE_ENV === 'development' ? err.message : 'Something went wrong',
        ...(errorId && { errorId })
    });
});

// Schedule monthly quota reset on the 1st of each month at midnight
cron.schedule('0 0 1 * *', async () => {
    console.log('Running monthly quota reset...');
    try {
        await QuotaService.resetMonthlyUsage();
        console.log('Monthly quota reset completed successfully');
    } catch (error) {
        console.error('Failed to reset monthly quotas:', error);
    }
});
// Initialize schedulers
initializeQuotaScheduler();

// Initialize Redis with fallback
try {
  await connectRedis();
  console.log('Redis connected successfully');
} catch (error) {
  console.error('Failed to connect to Redis:', error);
  console.log('Starting server in degraded mode without caching');
}

app.listen(env.PORT, () => {
    console.log(`🚀 Node.js server running on port ${env.PORT}`);
});
// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully');
  await disconnectRedis();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully');
  await disconnectRedis();
  process.exit(0);
});