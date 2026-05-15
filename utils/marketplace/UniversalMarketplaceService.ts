/* eslint-disable @typescript-eslint/no-explicit-any */

import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';
import { HmacSHA256 } from 'crypto-js';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { getMarketplaceWithConfig } from '../../services/firestore/marketplace.service';
import type { MarketplaceConfig, MarketplaceCredentials } from '../../types';

// ──────────────────────────────────────────────
// Public types
// ──────────────────────────────────────────────

export interface UpdateStockPayload {
  productId: string;
  variantId?: string;
  sku?: string;
  quantity: number;
  ecommercePrice?: number;
  salePrice?: number;
}

export interface GetOrdersPayload {
  pageSize?: number;
  cursor?: string;
  createdAfter?: number;
}

export interface PostToFeedPayload {
  message: string;
  imageUrls?: string[];
  pageId?: string;
}

export type TargetAction = 'updateStock' | 'getOrders' | 'postToFeed';

export interface MarketplaceActionResult {
  success: boolean;
  status: 'Posted' | 'Updated' | 'Not Posted';
  error?: string;
  data?: any;
}

// ──────────────────────────────────────────────
// AuthFactory – generates platform-specific auth
// ──────────────────────────────────────────────

class AuthFactory {
  static buildHeaders(
    platform: string,
    config: MarketplaceConfig,
    credentials: MarketplaceCredentials,
    path: string,
    timestamp: number,
  ): Record<string, string> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };

    if (config.authType === 'HMAC_SHA256' && platform === 'Shopee') {
      const signStr = `${credentials.appKey}${path}${timestamp}`;
      const signature = HmacSHA256(signStr, credentials.appSecret || '').toString();
      headers['Authorization'] = `${credentials.appKey}:${signature}`;
    }

    if (config.authType === 'Bearer' || platform === 'Lazada') {
      if (credentials.accessToken) {
        headers['Authorization'] = `Bearer ${credentials.accessToken}`;
      }
    }

    if (platform === 'Lazada' && credentials.appKey) {
      headers['X-Lzd-Target-Merchant'] = credentials.appKey;
    }

    if (platform === 'TikTok') {
      if (config.authType === 'Bearer' && credentials.accessToken) {
        headers['Authorization'] = `Bearer ${credentials.accessToken}`;
        headers['x-tiktok-access-token'] = credentials.accessToken;
      }
    }

    return headers;
  }

  static buildParams(
    platform: string,
    config: MarketplaceConfig,
    credentials: MarketplaceCredentials,
    timestamp: number,
    extra: Record<string, any>,
  ): Record<string, any> {
    const params: Record<string, any> = { ...extra };

    if (config.authType === 'HMAC_SHA256') {
      if (platform === 'Shopee') {
        params['partner_id'] = credentials.appKey;
        params['timestamp'] = timestamp;
        if (credentials.accessToken) params['access_token'] = credentials.accessToken;
        const sorted = Object.keys(params).sort().map(k => `${k}${params[k]}`).join('');
        params['sign'] = HmacSHA256(sorted, credentials.appSecret || '').toString();
      }
      if (platform === 'Lazada') {
        params['app_key'] = credentials.appKey;
        params['timestamp'] = timestamp;
        params['sign_method'] = 'sha256';
        const sorted = Object.keys(params).sort().map(k => `${k}${params[k]}`).join('');
        params['sign'] = HmacSHA256(sorted, credentials.appSecret || '').toString();
      }
    }

    if (config.authType === 'OAuth2' && credentials.accessToken) {
      params['access_token'] = credentials.accessToken;
    }

    return params;
  }
}

// ──────────────────────────────────────────────
// Field mapping helper
// ──────────────────────────────────────────────

function sanitizeSku(sku: string | undefined): string | undefined {
  if (!sku) return sku;
  // Strip characters rejected by Shopee, TikTok, Lazada: / # % & + spaces and non-ASCII
  return sku.replace(/[\/#%&\s+]/g, '_').replace(/[^\x20-\x7E]/g, '');
}

function applyFieldMapping(
  payload: Record<string, any>,
  mapping: MarketplaceConfig['fieldMapping'],
): Record<string, any> {
  if (!mapping) return { ...payload };

  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(payload)) {
    if (v == null) continue;
    if (k === 'quantity' && mapping.quantity) {
      out[mapping.quantity] = v;
    } else if (k === 'ecommercePrice' && mapping.ecommercePrice) {
      out[mapping.ecommercePrice] = v;
    } else if (k === 'sku') {
      out[k] = sanitizeSku(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

// ──────────────────────────────────────────────
// Marketplace status updater (Firestore)
// ──────────────────────────────────────────────

async function setMarketplaceStatus(
  productId: string,
  marketplaceKey: string,
  status: 'Posted' | 'Updated' | 'Not Posted',
): Promise<void> {
  try {
    const productRef = doc(db, 'products', productId);
    await updateDoc(productRef, {
      [`marketplaceStatus.${marketplaceKey}`]: status,
    });
  } catch (err) {
    console.error(`[UniversalMarketplace] Failed to update marketplaceStatus for ${productId}:`, err);
  }
}

// ──────────────────────────────────────────────
// Delay helper
// ──────────────────────────────────────────────

const delay = (ms: number) => new Promise(r => setTimeout(r, ms));

// ──────────────────────────────────────────────
// HTTP client
// ──────────────────────────────────────────────

const client: AxiosInstance = axios.create({ timeout: 15000 });

// ──────────────────────────────────────────────
// executeRequest – main entry point
// ──────────────────────────────────────────────

export async function executeRequest(
  marketplaceId: string,
  targetAction: TargetAction,
  payload: UpdateStockPayload | GetOrdersPayload | PostToFeedPayload,
): Promise<MarketplaceActionResult> {
  // 1. Fetch marketplace config from Firestore
  const marketplace = await getMarketplaceWithConfig(marketplaceId);
  if (!marketplace) {
    return { success: false, status: 'Not Posted', error: `Marketplace "${marketplaceId}" not found` };
  }

  const { config, credentials } = marketplace;
  if (!config || !credentials) {
    return { success: false, status: 'Not Posted', error: `Marketplace "${marketplaceId}" missing config or credentials` };
  }

  const platform = marketplace.platform;
  const endpoint = config.endpoints[targetAction];
  if (!endpoint) {
    return { success: false, status: 'Not Posted', error: `No endpoint for action "${targetAction}"` };
  }

  // 2. Transform ERP fields using fieldMapping
  const mapped = applyFieldMapping(payload as Record<string, any>, config.fieldMapping);
  const stockPayload = 'productId' in payload ? (payload as UpdateStockPayload) : null;
  const timestamp = Math.floor(Date.now() / 1000);

  // 3. Build URL (substitute path params like {productId}, {sku})
  let url = `${config.baseUrl}${endpoint}`;
  if (stockPayload) {
    url = url.replace(/\{productId\}/g, stockPayload.productId || '');
    if (stockPayload.variantId) url = url.replace(/\{variantId\}/g, stockPayload.variantId);
    if (stockPayload.sku) url = url.replace(/\{sku\}/g, stockPayload.sku);
  }

  // 4. Build platform-specific request body / params
  let requestBody: Record<string, any> | undefined;
  let requestParams: Record<string, any> | undefined;
  let headers: Record<string, string>;

  switch (platform) {
    case 'Shopee': {
      if (!stockPayload) break;
      headers = AuthFactory.buildHeaders(platform, config, credentials, endpoint, timestamp);
      const signed = AuthFactory.buildParams(platform, config, credentials, timestamp, {});
      requestParams = signed;
      requestBody = {
        variant_id: stockPayload.variantId,
        [config.fieldMapping.quantity]: stockPayload.quantity,
      };
      if (stockPayload.ecommercePrice != null) {
        requestBody[config.fieldMapping.ecommercePrice] = stockPayload.ecommercePrice;
      }
      break;
    }

    case 'Lazada': {
      if (!stockPayload) break;
      const price = stockPayload.ecommercePrice != null && stockPayload.ecommercePrice > 0
        ? stockPayload.ecommercePrice
        : stockPayload.salePrice;
      const body: Record<string, any> = {
        sku_id: stockPayload.sku || stockPayload.variantId,
        [config.fieldMapping.quantity]: stockPayload.quantity,
      };
      if (price != null && price > 0) {
        body[config.fieldMapping.ecommercePrice] = price;
      }
      const signed = AuthFactory.buildParams(platform, config, credentials, timestamp, body);
      headers = AuthFactory.buildHeaders(platform, config, credentials, endpoint, timestamp);
      requestParams = signed;
      requestBody = body;
      break;
    }

    case 'TikTok': {
      if (!stockPayload) break;
      headers = AuthFactory.buildHeaders(platform, config, credentials, endpoint, timestamp);
      const tiktokBody: Record<string, any> = { quantity: stockPayload.quantity };
      if (stockPayload.ecommercePrice != null) {
        tiktokBody[config.fieldMapping.ecommercePrice] = stockPayload.ecommercePrice;
      }
      requestBody = tiktokBody;
      break;
    }

    default: {
      // Generic for OAuth2 platforms (Meta, eBay, Amazon)
      headers = AuthFactory.buildHeaders(platform, config, credentials, endpoint, timestamp);
      const signed = AuthFactory.buildParams(platform, config, credentials, timestamp, {});
      requestBody = mapped;
      if (Object.keys(signed).length > 0) requestParams = signed;
      break;
    }
  }

  // Special handling for postToFeed (Facebook page post)
  if (targetAction === 'postToFeed') {
    const feedPayload = payload as PostToFeedPayload;
    const pageId = feedPayload.pageId || 'me';
    url = `${config.baseUrl}/${pageId}/photos`;
    requestParams = {
      access_token: credentials.accessToken || '',
      message: feedPayload.message,
      ...(feedPayload.imageUrls?.length ? { url: feedPayload.imageUrls[0] } : {}),
    };
    requestBody = undefined;
    headers = AuthFactory.buildHeaders(platform, config, credentials, endpoint, timestamp);
  }

  // 5. Send request with retry (exponential backoff + jitter)
  const maxRetries = 3;
  const baseDelay = 1000;
  const maxDelay = 15000;
  const rateLimitDelay = 30000;
  let lastError: any;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const axiosConfig: AxiosRequestConfig = {
        method: 'POST',
        url,
        headers,
        params: requestParams && Object.keys(requestParams).length > 0 ? requestParams : undefined,
        data: requestBody && Object.keys(requestBody).length > 0 ? requestBody : undefined,
      };

      const response = await client.request(axiosConfig);

      // 6. Determine success per platform
      let isSuccess = true;
      if (platform === 'Lazada') {
        isSuccess = String(response.data?.code) === '0';
      } else if (response.data?.error) {
        isSuccess = false;
      } else if (platform === 'TikTok') {
        isSuccess = response.data?.success !== false;
      }

      const newStatus = isSuccess ? 'Updated' : 'Posted';

      // 7. Log result to product's marketplaceStatus
      if (targetAction === 'updateStock' && 'productId' in payload) {
        await setMarketplaceStatus((payload as UpdateStockPayload).productId, marketplaceId, newStatus);
      }

      return { success: isSuccess, status: newStatus, data: response.data };
    } catch (error: any) {
      lastError = error;
      const status = error.response?.status;

      // Auth errors — don't retry
      if (status === 401 || status === 403) break;

      // Rate limited — wait 30s with jitter
      if (status === 429) {
        const jitter = Math.random() * 5000;
        await delay(rateLimitDelay + jitter);
        continue;
      }

      if (attempt < maxRetries) {
        const exponential = baseDelay * Math.pow(2, attempt);
        const jitter = Math.random() * 1000;
        const backoff = Math.min(exponential + jitter, maxDelay);
        await delay(backoff);
      }
    }
  }

  // All retries exhausted – mark as Not Posted
  if (targetAction === 'updateStock' && 'productId' in payload) {
    await setMarketplaceStatus((payload as UpdateStockPayload).productId, marketplaceId, 'Not Posted');
  }

  return {
    success: false,
    status: 'Not Posted',
    error: lastError?.message || 'Request failed after retries',
  };
}

export default { executeRequest };
