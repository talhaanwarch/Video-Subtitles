import { env } from "../config/env.js";
import redisClient from './redis.js';


const TTL_SECONDS = 3600; // 1 hour

const JWKS_URL = `${env.SUPABASE_URL}/auth/v1/.well-known/jwks.json`;

async function fetchJWKS(): Promise<any> {
  try {
    const response = await fetch(JWKS_URL);
    if (!response.ok) {
      throw new Error(`Failed to fetch JWKS: ${response.statusText}`);
    }
    return await response.json();
  } catch (error) {
    console.error("Error fetching JWKS:", error);
    throw error;
  }
}

export async function getJWKS(): Promise<any> {
  const now = Date.now();
  const key = "jwks";
  let cachedJson = await redisClient.get(key);

  if (cachedJson) {
    const cached = JSON.parse(cachedJson);
    if (now < cached.expiry) {
      // log commented for production: console.log("JWKS cache hit");
      return cached.keys;
    }
  }

  // log commented for production: console.log("JWKS cache miss - fetching fresh JWKS");
  const jwks = await fetchJWKS();
  const expiry = now + (TTL_SECONDS * 1000);
  await redisClient.set(key, JSON.stringify({ keys: jwks, expiry }), { EX: TTL_SECONDS });

  // log commented for production: console.log(`JWKS cached with TTL: ${TTL_SECONDS}s`);
  return jwks;
}

// Function to invalidate cache manually (e.g., on demand)
export async function invalidateJWKS() {
  await redisClient.del("jwks");
  // log commented for production: console.log("JWKS cache invalidated");
}

// Function to check if cache is valid
export async function isJWKSValid(): Promise<boolean> {
  const now = Date.now();
  const key = "jwks";
  const cachedJson = await redisClient.get(key);
  if (!cachedJson) return false;
  const cached = JSON.parse(cachedJson);
  return now < cached.expiry;
}