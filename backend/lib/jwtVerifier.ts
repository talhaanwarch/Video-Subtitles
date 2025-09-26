import { jwtVerify, importJWK } from 'jose';
import { getJWKS } from './jwksCache.js';
import { env } from '../config/env.js';

const SUPABASE_ISSUER = env.SUPABASE_URL;

export interface VerifiedToken {
  userId: string;
  email: string;
  exp: number;
  // Add other claims as needed
}

export async function verifyJWT(token: string): Promise<VerifiedToken> {
  const verificationStart = performance.now();

  try {
    // Get the header to extract kid
    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new Error('Invalid JWT format');
    }
    const header = JSON.parse(atob(parts[0]!));
    const { kid } = header;

    if (!kid) {
      throw new Error('Missing kid in JWT header');
    }

    // Fetch JWKS (cached)
    const jwks = await getJWKS();
    const key = jwks.keys.find((k: any) => k.kid === kid);

    if (!key) {
      throw new Error(`No matching key found for kid: ${kid}`);
    }

    // Import the key for verification (Supabase uses RS256)
    const publicKey = await importJWK(key, 'RS256');

    // Verify the token
    const { payload } = await jwtVerify(token, publicKey, {
      issuer: SUPABASE_ISSUER,
      audience: 'authenticated', // Supabase default audience
    });

    const verificationTime = performance.now() - verificationStart;
    console.log(`JWT verification time: ${Math.round(verificationTime)}ms`);

    if (!payload.sub || typeof payload.email !== 'string') {
      throw new Error('Invalid token payload');
    }

    return {
      userId: payload.sub,
      email: payload.email,
      exp: payload.exp as number,
      // Include other relevant claims
      ...payload,
    };
  } catch (error) {
    const verificationTime = performance.now() - verificationStart;
    console.error(`JWT verification failed after ${Math.round(verificationTime)}ms:`, error);
    throw error;
  }
}

// Helper to import JWK (JSON Web Key) - not needed as it's imported from jose