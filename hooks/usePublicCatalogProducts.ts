import { useEffect, useState } from 'react';
import type { Product } from '../types';
import { fetchPublicProductsSnapshot } from '../services/publicSnapshot';

const PUBLIC_PRODUCTS_CACHE_KEY = 'jm505-public-products-cache';
const PUBLIC_PRODUCTS_LOADING_TIMEOUT_MS = 8000;
const REALTIME_BOOTSTRAP_DELAY_MS = 1200;

const readCachedPublicProducts = (): Product[] => {
  if (typeof window === 'undefined') {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(PUBLIC_PRODUCTS_CACHE_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeCachedPublicProducts = (products: Product[]) => {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(PUBLIC_PRODUCTS_CACHE_KEY, JSON.stringify(products));
  } catch {
    // Ignore cache write failures so live rendering can continue.
  }
};

export const usePublicCatalogProducts = () => {
  const cachedProducts = readCachedPublicProducts();
  const [publicProducts, setPublicProducts] = useState<Product[]>(cachedProducts);
  const [productsLoaded, setProductsLoaded] = useState(cachedProducts.length > 0);
  const [loadingTimeout, setLoadingTimeout] = useState(false);

  useEffect(() => {
    let disposed = false;
    let resolvedWithServerData = cachedProducts.length > 0;
    let snapshotSettled = false;
    let realtimeReady = false;
    let unsubscribeRealtime = () => {};
    let realtimeTimer: number | undefined;

    const applyProducts = (products: Product[], source: 'snapshotFetch' | 'firestoreFetch' | 'realtime') => {
      if (disposed) {
        return;
      }

      if (products.length === 0) {
        if (source === 'realtime' && (!snapshotSettled || !realtimeReady) && !resolvedWithServerData) {
          return;
        }

        if (source === 'snapshotFetch') {
          snapshotSettled = true;
        }

        if (source === 'firestoreFetch') {
          realtimeReady = true;
        }

        setPublicProducts([]);
        writeCachedPublicProducts([]);
        setProductsLoaded(true);
        setLoadingTimeout(false);
        return;
      }

      if (source === 'snapshotFetch') {
        snapshotSettled = true;
      }

      if (source === 'firestoreFetch' || source === 'realtime') {
        realtimeReady = true;
      }

      resolvedWithServerData = true;
      setPublicProducts(products);
      writeCachedPublicProducts(products);
      setProductsLoaded(true);
      setLoadingTimeout(false);
    };

    const bootstrapRealtime = async () => {
      try {
        const { fetchPublicProductsOnce, subscribeToPublicProducts } = await import('../services/firestore/public.service');

        if (disposed) {
          return;
        }

        unsubscribeRealtime = subscribeToPublicProducts((products) => {
          applyProducts(products, 'realtime');
        });

        if (!resolvedWithServerData) {
          const products = await fetchPublicProductsOnce();
          applyProducts(products, 'firestoreFetch');
        }
      } catch (error) {
        console.error('Public catalog: realtime bootstrap failed', error);
      }
    };

    void fetchPublicProductsSnapshot()
      .then((products) => {
        applyProducts(products, 'snapshotFetch');
      })
      .catch((error) => {
        snapshotSettled = true;
        console.error('Public catalog: snapshotFetch failed', error);
      });

    realtimeTimer = window.setTimeout(() => {
      void bootstrapRealtime();
    }, REALTIME_BOOTSTRAP_DELAY_MS);

    return () => {
      disposed = true;
      if (realtimeTimer !== undefined) {
        window.clearTimeout(realtimeTimer);
      }
      unsubscribeRealtime();
    };
  }, []);

  useEffect(() => {
    if (productsLoaded || publicProducts.length > 0) {
      return;
    }

    const timer = window.setTimeout(() => {
      setLoadingTimeout(true);
    }, PUBLIC_PRODUCTS_LOADING_TIMEOUT_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [productsLoaded, publicProducts.length]);

  return {
    publicProducts,
    productsLoaded,
    loadingTimeout,
  };
};
