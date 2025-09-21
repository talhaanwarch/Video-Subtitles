import { Request, Response, NextFunction } from "express";
import { env } from "../config/env.js";

/**
 * Middleware to validate internal API key for Python service communication
 * This middleware should be used on endpoints that are called by the Python AI service
 */
export function internalAuthMiddleware(req: Request, res: Response, next: NextFunction) {
    try {
        // Get the internal API key from headers
        const internalApiKey = req.headers['x-internal-api-key'] as string;

        if (!internalApiKey) {
            return res.status(401).json({
                error: 'Internal API key required',
                message: 'X-Internal-API-Key header is missing'
            });
        }

        // Validate against the configured internal API key
        if (internalApiKey !== env.INTERNAL_API_KEY) {
            return res.status(403).json({
                error: 'Invalid internal API key',
                message: 'The provided internal API key is not valid'
            });
        }

        next();
    } catch (error) {
        console.error("Error in internalAuthMiddleware", error);
        res.status(500).json({
            error: 'Internal server error',
            message: 'Authentication failed'
        });
    }
}