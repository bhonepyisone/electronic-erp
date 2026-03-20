/**
 * Advanced Caching Utilities for ERP Platform
 * Provides multiple caching strategies for performance optimization
 */

import type React from 'react';

// Cache entry interface
interface CacheEntry<T> {
  data: T;
  timestamp: number;
  expiry: number; // milliseconds since epoch
}

// Cache configuration interface
export interface CacheConfig {
  maxAge?: number; // in milliseconds
  maxSize?: number; // maximum number of entries
  enableLogging?: boolean;
}

// Main cache class
export class AppCache<T = any> {
  private cache: Map<string, CacheEntry<T>> = new Map();
  private config: CacheConfig;

  constructor(config: CacheConfig = {}) {
    this.config = {
      maxAge: 5 * 60 * 1000, // 5 minutes default
      maxSize: 1000, // 1000 entries default
      enableLogging: false,
      ...config
    };
  }

  /**
   * Get a value from cache
   * @param key Cache key
   * @returns Cached value or null if not found/expired
   */
  get(key: string): T | null {
    const entry = this.cache.get(key);
    
    if (!entry) {
      this.log(`Cache miss for key: ${key}`);
      return null;
    }

    // Check if entry is expired
    if (Date.now() > entry.expiry) {
      this.log(`Cache entry expired for key: ${key}`);
      this.delete(key);
      return null;
    }

    this.log(`Cache hit for key: ${key}`);
    return entry.data;
  }

  /**
   * Set a value in cache
   * @param key Cache key
   * @param value Value to cache
   * @param ttl Time to live in milliseconds (optional, overrides default maxAge)
   */
  set(key: string, value: T, ttl?: number): void {
    const now = Date.now();
    const expiry = now + (ttl || this.config.maxAge!);
    
    // Check if we need to evict entries based on max size
    if (this.cache.size >= this.config.maxSize!) {
      // Simple LRU: remove the oldest entry
      const firstKey = this.cache.keys().next().value;
      if (firstKey) {
        this.cache.delete(firstKey);
      }
    }
    
    this.cache.set(key, { data: value, timestamp: now, expiry });
    this.log(`Cached value for key: ${key}`);
  }

  /**
   * Delete a value from cache
   * @param key Cache key to delete
   */
  delete(key: string): boolean {
    this.log(`Deleting cache entry for key: ${key}`);
    return this.cache.delete(key);
  }

  /**
   * Clear all cache entries
   */
  clear(): void {
    this.log('Clearing all cache entries');
    this.cache.clear();
  }

  /**
   * Get cache size
   */
  size(): number {
    return this.cache.size;
  }

  /**
   * Check if a key exists in cache
   */
  has(key: string): boolean {
    const entry = this.cache.get(key);
    if (!entry) return false;
    
    // Check if expired
    if (Date.now() > entry.expiry) {
      this.delete(key);
      return false;
    }
    
    return true;
  }

  /**
   * Clean expired entries
   */
  clean(): void {
    const now = Date.now();
    let cleaned = 0;
    
    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.expiry) {
        this.cache.delete(key);
        cleaned++;
      }
    }
    
    if (cleaned > 0) {
      this.log(`Cleaned ${cleaned} expired entries`);
    }
  }

  private log(message: string): void {
    if (this.config.enableLogging) {
      console.log(`[Cache] ${message}`);
    }
  }
}

// Create specific caches for different data types
export const productCache = new AppCache<any>({ 
  maxAge: 10 * 60 * 1000, // 10 minutes for products
  maxSize: 500,
  enableLogging: false
});

export const salesCache = new AppCache<any>({ 
  maxAge: 5 * 60 * 1000, // 5 minutes for sales
  maxSize: 300,
  enableLogging: false
});

export const customerCache = new AppCache<any>({ 
  maxAge: 15 * 60 * 1000, // 15 minutes for customers
  maxSize: 200,
  enableLogging: false
});

export const inventoryCache = new AppCache<any>({ 
  maxAge: 2 * 60 * 1000, // 2 minutes for inventory (changes frequently)
  maxSize: 1000,
  enableLogging: false
});

// Cache with localStorage persistence
export class PersistentCache<T = any> {
  private cache: AppCache<T>;
  private storageKey: string;

  constructor(storageKey: string, config: CacheConfig = {}) {
    this.storageKey = storageKey;
    this.cache = new AppCache<T>(config);
    
    // Load from localStorage on initialization
    this.loadFromStorage();
  }

  private loadFromStorage(): void {
    try {
      const stored = localStorage.getItem(this.storageKey);
      if (stored) {
        const entries: [string, CacheEntry<T>][] = JSON.parse(stored);
        entries.forEach(([key, entry]) => {
          // Only load non-expired entries
          if (Date.now() < entry.expiry) {
            this.cache.set(key, entry.data, entry.expiry - Date.now());
          }
        });
      }
    } catch (e) {
      console.warn(`Failed to load persistent cache from ${this.storageKey}:`, e);
    }
  }

  private saveToStorage(): void {
    try {
      const entries: [string, CacheEntry<T>][] = Array.from(this.cache['cache'].entries());
      localStorage.setItem(this.storageKey, JSON.stringify(entries));
    } catch (e) {
      console.warn(`Failed to save persistent cache to ${this.storageKey}:`, e);
    }
  }

  get(key: string): T | null {
    const result = this.cache.get(key);
    return result;
  }

  set(key: string, value: T, ttl?: number): void {
    this.cache.set(key, value, ttl);
    this.saveToStorage();
  }

  delete(key: string): boolean {
    const result = this.cache.delete(key);
    this.saveToStorage();
    return result;
  }

  clear(): void {
    this.cache.clear();
    try {
      localStorage.removeItem(this.storageKey);
    } catch (e) {
      console.warn(`Failed to clear persistent cache ${this.storageKey}:`, e);
    }
  }

  clean(): void {
    this.cache.clean();
    this.saveToStorage();
  }
}

// Persistent cache for settings that should survive page reloads
export const settingsCache = new PersistentCache<any>('app_settings', {
  maxAge: 24 * 60 * 60 * 1000, // 24 hours
  maxSize: 50
});

// Cache for expensive computations
export class ComputationCache {
  private cache: AppCache<any>;

  constructor() {
    this.cache = new AppCache<any>({
      maxAge: 30 * 60 * 1000, // 30 minutes for computations
      maxSize: 100
    });
  }

  // Cache an expensive computation
  compute<T>(key: string, computation: () => T, ttl?: number): T {
    const cached = this.cache.get(key);
    if (cached !== null) {
      return cached as T;
    }

    const result = computation();
    this.cache.set(key, result, ttl);
    return result;
  }

  clear(): void {
    this.cache.clear();
  }
}

export const computationCache = new ComputationCache();

// Utility function to create memoized functions with cache
export function memoize<T extends (...args: any[]) => any>(
  fn: T,
  resolver?: (...args: Parameters<T>) => string,
  ttl: number = 5 * 60 * 1000 // 5 minutes default
): T {
  const cache = new AppCache<ReturnType<T>>();
  
  return function (...args: Parameters<T>): ReturnType<T> {
    const key = resolver ? resolver(...args) : JSON.stringify(args);
    
    const cached = cache.get(key);
    if (cached !== null) {
      return cached;
    }
    
    const result = fn.apply(this, args);
    cache.set(key, result, ttl);
    return result;
  } as T;
}

// Cache for API requests
export class ApiCache {
  private cache: AppCache<any>;
  private pendingRequests: Map<string, Promise<any>> = new Map();

  constructor() {
    this.cache = new AppCache<any>({
      maxAge: 2 * 60 * 1000, // 2 minutes for API responses
      maxSize: 200
    });
  }

  async getOrFetch<T>(
    key: string, 
    fetchFn: () => Promise<T>, 
    ttl?: number
  ): Promise<T> {
    // Check if we already have the data cached
    const cached = this.cache.get(key);
    if (cached !== null) {
      return cached as T;
    }

    // Check if we already have a pending request for this key
    if (this.pendingRequests.has(key)) {
      return this.pendingRequests.get(key)!;
    }

    // Make the request
    const promise = fetchFn()
      .then(result => {
        this.cache.set(key, result, ttl);
        this.pendingRequests.delete(key);
        return result;
      })
      .catch(error => {
        this.pendingRequests.delete(key);
        throw error;
      });

    this.pendingRequests.set(key, promise);
    return promise;
  }

  invalidate(key: string): void {
    this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
    this.pendingRequests.clear();
  }
}

export const apiCache = new ApiCache();

// Cache for component rendering optimizations
export class ComponentCache {
  private cache: Map<string, { jsx: React.ReactNode, timestamp: number, expiry: number }>;

  constructor() {
    this.cache = new Map();
  }

  get(key: string): React.ReactNode | null {
    const entry = this.cache.get(key);
    
    if (!entry) {
      return null;
    }

    if (Date.now() > entry.expiry) {
      this.cache.delete(key);
      return null;
    }

    return entry.jsx;
  }

  set(key: string, jsx: React.ReactNode, ttl: number = 30000): void { // 30 seconds default
    const now = Date.now();
    this.cache.set(key, {
      jsx,
      timestamp: now,
      expiry: now + ttl
    });
  }

  delete(key: string): void {
    this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
  }
}

export const componentCache = new ComponentCache();

// Cache cleanup utility - should be called periodically
export function cleanupCaches(): void {
  productCache.clean();
  salesCache.clean();
  customerCache.clean();
  inventoryCache.clean();
  settingsCache.clean();
  computationCache['cache'].clean();
  // Note: We don't clean componentCache as React components handle their own lifecycle
}

// Initialize cache cleanup interval (runs every 5 minutes)
const cacheCleanupInterval = setInterval(cleanupCaches, 5 * 60 * 1000);

// Clear interval on unmount if needed
export function stopCacheCleanup(): void {
  clearInterval(cacheCleanupInterval);
}