import { env } from "../config/env.js";

interface CachedJWKS {
  keys: any[]; // JSON Web Key Set
  expiry: number; // Timestamp when it expires
}

const TTL_SECONDS = 3600; // 1 hour
const cache = new Map<string, CachedJWKS>();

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
  const cached = cache.get("jwks");

  if (cached && now < cached.expiry) {
    console.log("JWKS cache hit");
    return cached.keys;
  }

  console.log("JWKS cache miss - fetching fresh JWKS");
  const jwks = await fetchJWKS();
  const expiry = now + (TTL_SECONDS * 1000);
  cache.set("jwks", { keys: jwks, expiry });

  console.log(`JWKS cached with TTL: ${TTL_SECONDS}s`);
  return jwks;
}

// Function to invalidate cache manually (e.g., on demand)
export function invalidateJWKS() {
  cache.delete("jwks");
  console.log("JWKS cache invalidated");
}

// Function to check if cache is valid
export function isJWKSValid(): boolean {
  const now = Date.now();
  const cached = cache.get("jwks");
  return cached ? now < cached.expiry : false;
}