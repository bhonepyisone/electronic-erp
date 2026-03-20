import { useState, useEffect, useRef, useCallback } from 'react';
import { 
  AppCache, 
  productCache, 
  salesCache, 
  customerCache, 
  inventoryCache, 
  settingsCache,
  computationCache,
  apiCache,
  componentCache,
  cleanupCaches
} from '../utils/cacheUtils';

/**
 * React Hook for caching data in components
 */
export function useCache<T = any>(key: string, initialValue?: T) {
  const [cachedValue, setCachedValue] = useState<T | null>(() => {
    // Try to get from cache first
    const cached = productCache.get(key) || 
                  salesCache.get(key) || 
                  customerCache.get(key) || 
                  inventoryCache.get(key) || 
                  settingsCache.get(key);
    
    return cached !== null ? cached as T : initialValue || null;
  });

  const setValue = useCallback((value: T, ttl?: number) => {
    // Use the most appropriate cache based on key pattern
    if (key.startsWith('product:')) {
      productCache.set(key, value, ttl);
    } else if (key.startsWith('sale:')) {
      salesCache.set(key, value, ttl);
    } else if (key.startsWith('customer:')) {
      customerCache.set(key, value, ttl);
    } else if (key.startsWith('inventory:')) {
      inventoryCache.set(key, value, ttl);
    } else if (key.startsWith('settings:')) {
      settingsCache.set(key, value, ttl);
    } else {
      // Default to product cache if no specific pattern matches
      productCache.set(key, value, ttl);
    }
    
    setCachedValue(value);
  }, [key]);

  // Update cached value if it changes in the cache
  useEffect(() => {
    const checkCache = () => {
      const cached = productCache.get(key) || 
                    salesCache.get(key) || 
                    customerCache.get(key) || 
                    inventoryCache.get(key) || 
                    settingsCache.get(key);
      
      if (cached !== null && cached !== cachedValue) {
        setCachedValue(cached as T);
      }
    };

    // Check cache periodically
    const interval = setInterval(checkCache, 1000); // Check every second

    return () => clearInterval(interval);
  }, [key, cachedValue]);

  return [cachedValue, setValue] as const;
}

/**
 * Hook for caching API requests
 */
export function useApiCache<T = any>(key: string, fetchFn: () => Promise<T>, ttl?: number) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let isMounted = true;

    const fetchData = async () => {
      try {
        setLoading(true);
        const result = await apiCache.getOrFetch(key, fetchFn, ttl);
        
        if (isMounted) {
          setData(result);
          setError(null);
        }
      } catch (err) {
        if (isMounted) {
          setError(err instanceof Error ? err : new Error('API request failed'));
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchData();

    return () => {
      isMounted = false;
    };
  }, [key, fetchFn, ttl]);

  const invalidate = useCallback(() => {
    apiCache.invalidate(key);
  }, [key]);

  return { data, loading, error, invalidate };
}

/**
 * Hook for caching expensive computations
 */
export function useComputationCache<T = any>(key: string, computation: () => T, ttl?: number) {
  const [computedValue, setComputedValue] = useState<T>(() => {
    return computationCache.compute(key, computation, ttl);
  });

  const updateComputation = useCallback(() => {
    const newValue = computationCache.compute(key, computation, ttl);
    setComputedValue(newValue);
  }, [key, computation, ttl]);

  return [computedValue, updateComputation] as const;
}

/**
 * Hook for caching component render results
 */
export function useComponentCache(key: string, renderFn: () => React.ReactNode, ttl?: number) {
  const [renderedComponent, setRenderedComponent] = useState<React.ReactNode>(() => {
    const cached = componentCache.get(key);
    if (cached) {
      return cached;
    }
    
    const result = renderFn();
    componentCache.set(key, result, ttl);
    return result;
  });

  const updateCache = useCallback(() => {
    const result = renderFn();
    componentCache.set(key, result, ttl);
    setRenderedComponent(result);
  }, [key, renderFn, ttl]);

  return [renderedComponent, updateCache] as const;
}

/**
 * Global cache management hook
 */
export function useCacheManager() {
  const invalidateCache = useCallback((key: string) => {
    // Try to invalidate in all caches
    productCache.delete(key);
    salesCache.delete(key);
    customerCache.delete(key);
    inventoryCache.delete(key);
    settingsCache.delete(key);
    computationCache['cache'].delete(key);
    componentCache.delete(key);
    apiCache.invalidate(key);
  }, []);

  const clearAllCaches = useCallback(() => {
    productCache.clear();
    salesCache.clear();
    customerCache.clear();
    inventoryCache.clear();
    settingsCache.clear();
    computationCache.clear();
    componentCache.clear();
    apiCache.clear();
  }, []);

  const cleanupCachesRef = useRef(cleanupCaches);

  return {
    invalidateCache,
    clearAllCaches,
    cleanupCaches: cleanupCachesRef.current
  };
}

/**
 * Hook for caching data with automatic refresh
 */
export function useAutoRefreshCache<T = any>(
  key: string, 
  fetchFn: () => Promise<T>, 
  refreshInterval: number,
  ttl?: number
) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const result = await apiCache.getOrFetch(key, fetchFn, ttl);
      setData(result);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('API request failed'));
    } finally {
      setLoading(false);
    }
  }, [key, fetchFn, ttl]);

  useEffect(() => {
    // Initial fetch
    fetchData();

    // Set up refresh interval
    const interval = setInterval(fetchData, refreshInterval);

    return () => clearInterval(interval);
  }, [fetchData, refreshInterval]);

  return { data, loading, error, refresh: fetchData };
}

/**
 * Hook for caching form state
 */
export function useFormCache<T = any>(key: string, initialValue?: T) {
  const [formState, setFormState] = useState<T>(() => {
    const cached = settingsCache.get(key);
    return cached !== null ? cached as T : initialValue || {} as T;
  });
  const hasInitializedRef = useRef(false);

  useEffect(() => {
    // Only update from cache on first render after mount
    if (!hasInitializedRef.current) {
      const cached = settingsCache.get(key);
      if (cached !== null) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setFormState(cached as T);
      }
      hasInitializedRef.current = true;
    }
  }, [key]);

  const updateFormState = useCallback((newState: T) => {
    setFormState(newState);
    settingsCache.set(key, newState, 24 * 60 * 60 * 1000); // Store for 24 hours
  }, [key]);

  const resetFormState = useCallback(() => {
    setFormState(initialValue || {} as T);
    settingsCache.delete(key);
  }, [initialValue, key]);

  return [formState, updateFormState, resetFormState] as const;
}

// Export all cache instances for direct access
export {
  productCache,
  salesCache,
  customerCache,
  inventoryCache,
  settingsCache,
  computationCache,
  apiCache,
  componentCache,
  cleanupCaches
};