import type { Product } from '../types';

const env = (import.meta as any).env || {};

const buildSnapshotUrl = () => {
  const projectId = env.VITE_FIREBASE_PROJECT_ID;
  if (!projectId) {
    return null;
  }

  return `https://us-central1-${projectId}.cloudfunctions.net/getPublicProductsSnapshot`;
};

export const fetchPublicProductsSnapshot = async (signal?: AbortSignal): Promise<Product[]> => {
  const snapshotUrl = buildSnapshotUrl();
  if (!snapshotUrl) {
    return [];
  }

  const response = await fetch(snapshotUrl, {
    method: 'GET',
    signal,
    headers: {
      Accept: 'application/json'
    }
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch public product snapshot: ${response.status}`);
  }

  const payload = await response.json();
  return Array.isArray(payload?.products) ? payload.products as Product[] : [];
};
