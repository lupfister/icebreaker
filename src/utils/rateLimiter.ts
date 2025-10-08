// Cookie utilities for rate limiting and caching
export interface CachedIcebreakers {
  icebreakers: string[];
  generatedAt: number;
  expiresAt: number;
}

export interface RateLimitInfo {
  canGenerate: boolean;
  nextGenerationTime?: number;
  hoursUntilReset?: number;
}

const COOKIE_NAMES = {
  ICEBREAKERS_CACHE: 'icebreakers_cache',
  LAST_GENERATION: 'last_generation_date',
} as const;

const RATE_LIMIT_HOURS = 24; // 24 hours between generations
const CACHE_EXPIRY_HOURS = 24; // Cache expires after 24 hours

// Cookie utility functions
export const setCookie = (name: string, value: string, hours: number = 24): void => {
  if (typeof document === 'undefined') return;
  
  const expires = new Date();
  expires.setTime(expires.getTime() + hours * 60 * 60 * 1000);
  document.cookie = `${name}=${encodeURIComponent(value)};expires=${expires.toUTCString()};path=/;SameSite=Lax`;
};

export const getCookie = (name: string): string | null => {
  if (typeof document === 'undefined') return null;
  
  const nameEQ = name + "=";
  const ca = document.cookie.split(';');
  
  for (let i = 0; i < ca.length; i++) {
    let c = ca[i];
    while (c.charAt(0) === ' ') c = c.substring(1, c.length);
    if (c.indexOf(nameEQ) === 0) return decodeURIComponent(c.substring(nameEQ.length, c.length));
  }
  return null;
};

export const deleteCookie = (name: string): void => {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 UTC;path=/;`;
};

// Rate limiting functions
export const checkRateLimit = (): RateLimitInfo => {
  const lastGeneration = getCookie(COOKIE_NAMES.LAST_GENERATION);
  
  if (!lastGeneration) {
    return { canGenerate: true };
  }
  
  const lastGenerationTime = parseInt(lastGeneration);
  const now = Date.now();
  const timeSinceLastGeneration = now - lastGenerationTime;
  const hoursSinceLastGeneration = timeSinceLastGeneration / (1000 * 60 * 60);
  
  if (hoursSinceLastGeneration >= RATE_LIMIT_HOURS) {
    return { canGenerate: true };
  }
  
  const hoursUntilReset = RATE_LIMIT_HOURS - hoursSinceLastGeneration;
  const nextGenerationTime = lastGenerationTime + (RATE_LIMIT_HOURS * 60 * 60 * 1000);
  
  return {
    canGenerate: false,
    nextGenerationTime,
    hoursUntilReset: Math.ceil(hoursUntilReset)
  };
};

export const recordGeneration = (): void => {
  const now = Date.now();
  setCookie(COOKIE_NAMES.LAST_GENERATION, now.toString(), RATE_LIMIT_HOURS);
};

// Cache management functions
export const getCachedIcebreakers = (): CachedIcebreakers | null => {
  const cached = getCookie(COOKIE_NAMES.ICEBREAKERS_CACHE);
  
  if (!cached) return null;
  
  try {
    const parsed: CachedIcebreakers = JSON.parse(cached);
    const now = Date.now();
    
    // Check if cache is expired
    if (now > parsed.expiresAt) {
      deleteCookie(COOKIE_NAMES.ICEBREAKERS_CACHE);
      return null;
    }
    
    return parsed;
  } catch (error) {
    console.error('Error parsing cached icebreakers:', error);
    deleteCookie(COOKIE_NAMES.ICEBREAKERS_CACHE);
    return null;
  }
};

export const setCachedIcebreakers = (icebreakers: string[]): void => {
  const now = Date.now();
  const expiresAt = now + (CACHE_EXPIRY_HOURS * 60 * 60 * 1000);
  
  const cacheData: CachedIcebreakers = {
    icebreakers,
    generatedAt: now,
    expiresAt
  };
  
  setCookie(COOKIE_NAMES.ICEBREAKERS_CACHE, JSON.stringify(cacheData), CACHE_EXPIRY_HOURS);
};

export const clearCache = (): void => {
  deleteCookie(COOKIE_NAMES.ICEBREAKERS_CACHE);
  deleteCookie(COOKIE_NAMES.LAST_GENERATION);
};
