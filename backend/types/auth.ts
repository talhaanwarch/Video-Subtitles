import { Request } from "express";
import { User } from "./prisma.js";

// Multer can populate `req.files` in two shapes depending on how the
// middleware is configured:
// 1) As a map of field name -> array of files when using `.fields([...])`
// 2) As a flat array of files when using `.array(...)`
// We define an explicit map type to avoid using `any` in routes that rely on
// field-based uploads (e.g., separate `video` and `audio` fields), improving
// type safety and readability.
export type MulterFilesMap = { [fieldname: string]: Express.Multer.File[] };

export interface AuthRequest extends Request {
    // Set by auth middleware after token verification
    user: User;
    // Optionally set by multer upload middleware. Supports both shapes so
    // routes can narrow safely without casting to `any`.
    files?: MulterFilesMap | Express.Multer.File[];
}

export interface LoginRequest {
    email: string;
    password: string;
}

export interface RegisterRequest {
    email: string;
    password: string;
    name: string;
}

export interface AuthResponse {
    user: User;
    accessToken: string;
    refreshToken: string;
}