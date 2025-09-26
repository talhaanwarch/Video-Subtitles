import { createClient } from 'redis';
import { env } from '../config/env.js';

const redisClient = createClient({
  url: env.REDIS_URL,
});

redisClient.on('error', (err: any) => {
  console.error('Redis Client Error:', err);
  // Don't exit the process, but log that Redis is unavailable
  console.warn('Redis is unavailable - operations will fall back to database');
});

redisClient.on('connect', () => {
  console.log('Redis Client Connected');
});

redisClient.on('ready', () => {
  console.log('Redis Client Ready');
});

redisClient.on('end', () => {
  console.log('Redis Client Disconnected');
});

redisClient.on('reconnecting', () => {
  console.log('Redis Client Reconnecting...');
});

export const connectRedis = async (): Promise<void> => {
  if (!redisClient.isOpen) {
    try {
      await redisClient.connect();
      console.log('Redis connected successfully');
    } catch (error) {
      console.error('Failed to connect to Redis:', error);
      console.warn('Continuing without Redis cache - operations will fall back to database');
      // Mark that Redis is unavailable for the rest of the application
      (global as any).__redisAvailable = false;
      throw error; // Re-throw to let the caller handle it appropriately
    }
  }
};

export const disconnectRedis = async (): Promise<void> => {
  if (redisClient.isOpen) {
    await redisClient.quit();
  }
};

export default redisClient;