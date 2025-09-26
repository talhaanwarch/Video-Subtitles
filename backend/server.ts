import express, { Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cron from 'node-cron';
import { env } from './config/env.js';
import authRoutes from './routes/auth.js';
import videoRoutes from './routes/video.js';
import callbackRoutes from './routes/callback.js';
import analyticsRoutes from './routes/analytics.js';
import quotaRoutes from './routes/quota.js';
import { QuotaService } from './services/quotaService.js';
import { initializeQuotaScheduler } from './schedulers/quotaScheduler.js';
import { connectRedis, disconnectRedis } from './lib/redis.js';

const app = express();

app.use(helmet());

app.use(cors({
    origin: env.NODE_ENV === 'production' ? [env.FRONTEND_URL] : ['http://localhost:3000', 'http://localhost:5173', 'http://localhost:5174'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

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
// 404 handler
app.use((req: Request, res: Response) => {
    res.status(404).json({
        error: "Not Found",
        message: "The requested resource was not found",
        path: req.originalUrl,
        method: req.method,
    });
});

// Error handler
app.use((err: any, req: Request, res: Response, next: any) => {
    console.error('Server error:', err);
    res.status(500).json({
        error: "Internal Server Error",
        message: env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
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

try {
    await connectRedis();
    (global as any).__redisAvailable = true;
    console.log('Redis cache is available');
} catch (error) {
    console.error('Failed to connect to Redis:', error);
    console.warn('Server will continue without Redis caching - all cache operations will fall back to database');
    (global as any).__redisAvailable = false;
}

const server = app.listen(env.PORT, () => {
    console.log(`🚀 Node.js server running on port ${env.PORT}`);
    console.log(`📊 Environment: ${env.NODE_ENV}`);
    console.log(`🔗 Health check available at: http://localhost:${env.PORT}/health`);
});

// Global error handlers to prevent server crashes
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Promise Rejection at:', promise, 'reason:', reason);
  // Don't exit the process, just log the error
  console.error('Server continuing despite unhandled promise rejection');
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  // Don't exit the process, just log the error
  console.error('Server continuing despite uncaught exception');
});

// Graceful shutdown
const gracefulShutdown = async (signal: string) => {
  console.log(`${signal} received, shutting down gracefully`);

  try {
    await disconnectRedis();
    console.log('Redis disconnected successfully');
  } catch (error) {
    console.error('Error during Redis disconnection:', error);
  }

  // Close the server if it's running
  server?.close(() => {
    console.log('HTTP server closed');
    process.exit(0);
  });

  // Force exit after 10 seconds if server doesn't close gracefully
  setTimeout(() => {
    console.error('Could not close connections in time, forcefully shutting down');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));