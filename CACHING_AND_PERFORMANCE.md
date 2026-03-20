# Caching and Performance Optimization System

## Overview

This document describes the caching and performance optimization system implemented in the JM505 ERP platform. The system includes multiple caching strategies to improve application performance, reduce API calls, and optimize component rendering.

## Cache Utilities

### 1. AppCache Class

The `AppCache` class provides a generic caching mechanism with time-based expiration and size limits:

```typescript
import { AppCache } from '../utils/cacheUtils';

// Create a cache with custom configuration
const myCache = new AppCache({
  maxAge: 10 * 60 * 1000, // 10 minutes
  maxSize: 500, // Maximum 500 entries
  enableLogging: false
});

// Set a value
myCache.set('key', data, 5 * 60 * 1000); // Optional TTL of 5 minutes

// Get a value
const data = myCache.get('key'); // Returns null if not found or expired

// Delete a value
myCache.delete('key');
```

### 2. Specialized Caches

The system includes pre-configured caches for different data types:

- `productCache` - For product data (10 minute TTL)
- `salesCache` - For sales data (5 minute TTL)
- `customerCache` - For customer data (15 minute TTL)
- `inventoryCache` - For inventory data (2 minute TTL, changes frequently)
- `settingsCache` - For application settings (persistent with localStorage)

### 3. Persistent Cache

The `PersistentCache` class extends `AppCache` to store data in localStorage:

```typescript
import { PersistentCache } from '../utils/cacheUtils';

const persistentCache = new PersistentCache('my_cache_key', {
  maxAge: 24 * 60 * 60 * 1000, // 24 hours
  maxSize: 50
});
```

### 4. API Cache

The `ApiCache` class prevents duplicate API requests and caches responses:

```typescript
import { apiCache } from '../utils/cacheUtils';

const result = await apiCache.getOrFetch(
  'api_key',
  () => fetch('/api/data').then(r => r.json()),
  2 * 60 * 1000 // 2 minute TTL
);
```

### 5. Computation Cache

The `ComputationCache` class caches expensive computations:

```typescript
import { computationCache } from '../utils/cacheUtils';

const result = computationCache.compute(
  'computation_key',
  () => expensiveComputation(),
  30 * 60 * 1000 // 30 minute TTL
);
```

## React Hooks

### 1. useCache Hook

The `useCache` hook provides caching functionality in components:

```typescript
import { useCache } from '../hooks/useCache';

function MyComponent() {
  const [cachedValue, setCachedValue] = useCache('my-key', initialValue);
  
  return (
    <div>
      {/* Component using cached value */}
    </div>
  );
}
```

### 2. useApiCache Hook

The `useApiCache` hook handles API request caching with loading/error states:

```typescript
import { useApiCache } from '../hooks/useCache';

function MyComponent() {
  const { data, loading, error, invalidate } = useApiCache(
    'api-key',
    () => fetch('/api/data').then(r => r.json()),
    5 * 60 * 1000 // 5 minute TTL
  );
  
  if (loading) return <div>Loading...</div>;
  if (error) return <div>Error: {error.message}</div>;
  
  return <div>{JSON.stringify(data)}</div>;
}
```

### 3. useComputationCache Hook

The `useComputationCache` hook caches expensive computations:

```typescript
import { useComputationCache } from '../hooks/useCache';

function MyComponent() {
  const [computedValue, updateComputation] = useComputationCache(
    'computation-key',
    () => expensiveComputation(),
    30 * 60 * 1000 // 30 minute TTL
  );
  
  return <div>{computedValue}</div>;
}
```

### 4. useAutoRefreshCache Hook

The `useAutoRefreshCache` hook automatically refreshes cached data:

```typescript
import { useAutoRefreshCache } from '../hooks/useCache';

function MyComponent() {
  const { data, loading, error, refresh } = useAutoRefreshCache(
    'refresh-key',
    () => fetch('/api/data').then(r => r.json()),
    5 * 60 * 1000, // Refresh every 5 minutes
    2 * 60 * 1000  // Cache TTL of 2 minutes
  );
  
  return <div>{JSON.stringify(data)}</div>;
}
```

### 5. useComponentCache Hook

The `useComponentCache` hook caches rendered React components:

```typescript
import { useComponentCache } from '../hooks/useCache';

function MyComponent() {
  const [cachedComponent, updateCache] = useComponentCache(
    'component-key',
    () => <ExpensiveComponent />,
    30 * 1000 // 30 second TTL
  );
  
  return <div>{cachedComponent}</div>;
}
```

## Cache Management

### Global Cache Manager

The `useCacheManager` hook provides global cache management functions:

```typescript
import { useCacheManager } from '../hooks/useCache';

function MyComponent() {
  const { invalidateCache, clearAllCaches, cleanupCaches } = useCacheManager();
  
  return (
    <div>
      <button onClick={() => invalidateCache('key')}>Invalidate</button>
      <button onClick={clearAllCaches}>Clear All</button>
      <button onClick={cleanupCaches}>Cleanup</button>
    </div>
  );
}
```

## Performance Best Practices

### 1. Use Appropriate Cache TTLs

- Short-lived data (e.g., inventory): 2-5 minutes
- Medium-lived data (e.g., products): 5-15 minutes
- Long-lived data (e.g., settings): 1+ hours

### 2. Cache API Responses

Always use `useApiCache` or `apiCache` for API requests to prevent duplicate calls:

```typescript
// Good
const { data } = useApiCache('products', fetchProducts, 5 * 60 * 1000);

// Avoid
const [data, setData] = useState();
useEffect(() => {
  fetchProducts().then(setData);
}, []);
```

### 3. Memoize Expensive Computations

Use `useComputationCache` for expensive calculations:

```typescript
// Good
const [result] = useComputationCache('expensive-calc', expensiveCalc, 30 * 60 * 1000);

// Avoid
const result = expensiveCalc(); // Runs on every render
```

### 4. Component Memoization

For expensive components, use `useComponentCache`:

```typescript
// Good
const [cachedComponent] = useComponentCache('expensive-component', 
  () => <ExpensiveComponent data={data} />, 
  30 * 1000
);

// Consider using React.memo for frequently updated components
const MemoizedComponent = React.memo(ExpensiveComponent);
```

## Cache Cleanup

The system automatically cleans expired entries every 5 minutes. You can also manually trigger cleanup:

```typescript
import { cleanupCaches } from '../utils/cacheUtils';

// Manual cleanup
cleanupCaches();

// Stop automatic cleanup (typically not needed)
import { stopCacheCleanup } from '../utils/cacheUtils';
stopCacheCleanup();
```

## Integration with useAppStore

The caching utilities are integrated with the global state management system. The `useAppStore` now includes:

- Automatic caching of frequently accessed data
- Integration with Firebase for real-time updates
- Cache invalidation when data changes

## Performance Monitoring

Monitor the effectiveness of caching by tracking:

- Cache hit rates
- API call reduction
- Component rendering improvements
- Memory usage

Use the development tools to verify caching is working as expected:

```typescript
// Enable logging for debugging
const debugCache = new AppCache({ enableLogging: true });
```

## Troubleshooting

### Common Issues

1. **Cache not updating**: Ensure you're using the correct cache key and TTL
2. **Memory leaks**: Regularly clean up caches in component unmount effects
3. **Stale data**: Use appropriate TTL values and invalidate when needed

### Debugging

Enable logging in development:

```typescript
// In development environment
const cache = new AppCache({ enableLogging: process.env.NODE_ENV === 'development' });
```

## Conclusion

The caching system provides multiple layers of performance optimization for the ERP platform. Use the appropriate caching strategy based on your specific use case, data volatility, and performance requirements.