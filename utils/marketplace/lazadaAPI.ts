import axios, { AxiosInstance } from 'axios';
import { HmacSHA256 } from 'crypto-js';

interface LazadaConfig {
    appKey: string;
    appSecret: string;
    accessToken: string;
}

interface RetryConfig {
    maxRetries: number;
    baseDelay: number;
    maxDelay: number;
    backoffMultiplier: number;
}

export class LazadaAPI {
    private client: AxiosInstance;
    private config: LazadaConfig;
    private retryConfig: RetryConfig;
    private baseUrl = 'https://api.lazada.com/rest';

    constructor(config: LazadaConfig, retryConfig?: Partial<RetryConfig>) {
        this.config = config;
        this.retryConfig = {
            maxRetries: 3,
            baseDelay: 1000,
            maxDelay: 10000,
            backoffMultiplier: 2,
            ...retryConfig
        };

        this.client = axios.create({
            baseURL: this.baseUrl,
            timeout: 15000
        });
    }

    private generateSignature(params: Record<string, any>): string {
        const sortedParams = Object.keys(params)
            .sort()
            .map(key => `${key}${params[key]}`)
            .join('');

        return HmacSHA256(sortedParams, this.config.appSecret).toString();
    }

    private delay(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    private calculateBackoff(retryCount: number): number {
        const delay = this.retryConfig.baseDelay * Math.pow(this.retryConfig.backoffMultiplier, retryCount);
        return Math.min(delay, this.retryConfig.maxDelay);
    }

    async fetchOrders(options: { createdAfter?: number; limit?: number } = {}): Promise<{
        orders: any[];
        total: number;
    }> {
        const createdAfter = options.createdAfter || Math.floor(Date.now() / 1000) - 86400;
        const limit = options.limit || 100;

        let lastError: any;

        for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
            try {
                const params = {
                    app_key: this.config.appKey,
                    timestamp: Date.now(),
                    sign_method: 'sha256',
                    created_after: createdAfter,
                    limit: limit
                };

                params['sign'] = this.generateSignature(params);

                const response = await this.client.get('/orders/get', {
                    headers: {
                        'Authorization': `Bearer ${this.config.accessToken}`,
                        'X-Lzd-Target-Merchant': this.config.appKey
                    },
                    params
                });

                if (response.data?.success === false) {
                    throw new Error(`Lazada API Error: ${response.data.message}`);
                }

                const orders = response.data?.data || [];
                const total = response.data?.count || 0;

                return { orders, total };
            } catch (error: any) {
                lastError = error;

                // Don't retry on auth errors
                if (error.response?.status === 401 || error.response?.status === 403) {
                    throw new Error(`Lazada Authentication Error: ${error.message}`);
                }

                if (attempt < this.retryConfig.maxRetries) {
                    const backoff = this.calculateBackoff(attempt);
                    console.log(`Lazada API retry ${attempt + 1}/${this.retryConfig.maxRetries} after ${backoff}ms`);
                    await this.delay(backoff);
                }
            }
        }

        throw new Error(`Lazada API failed after ${this.retryConfig.maxRetries} retries: ${lastError?.message}`);
    }

    async fetchOrderDetails(orderId: string): Promise<any> {
        for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
            try {
                const params = {
                    app_key: this.config.appKey,
                    timestamp: Date.now(),
                    sign_method: 'sha256',
                    order_id: orderId
                };

                params['sign'] = this.generateSignature(params);

                const response = await this.client.get('/order/get', {
                    headers: {
                        'Authorization': `Bearer ${this.config.accessToken}`,
                        'X-Lzd-Target-Merchant': this.config.appKey
                    },
                    params
                });

                if (response.data?.success === false) {
                    throw new Error(`Lazada API Error: ${response.data.message}`);
                }

                return response.data?.data;
            } catch (error: any) {
                if (error.response?.status === 401 || error.response?.status === 403) {
                    throw new Error(`Lazada Authentication Error: ${error.message}`);
                }

                if (attempt < this.retryConfig.maxRetries) {
                    await this.delay(this.calculateBackoff(attempt));
                }
            }
        }

        throw new Error(`Failed to fetch order details for ${orderId}`);
    }

    async updatePrice(skuId: string, newPrice: number): Promise<boolean> {
        for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
            try {
                const params = {
                    app_key: this.config.appKey,
                    timestamp: Date.now(),
                    sign_method: 'sha256'
                };

                params['sign'] = this.generateSignature(params);

                const response = await this.client.post('/product/price/update', {
                    sku_id: skuId,
                    price: newPrice
                }, {
                    headers: {
                        'Authorization': `Bearer ${this.config.accessToken}`,
                        'X-Lzd-Target-Merchant': this.config.appKey,
                        'Content-Type': 'application/json'
                    },
                    params
                });

                if (response.data?.success === false) {
                    throw new Error(`Lazada API Error: ${response.data.message}`);
                }

                return true;
            } catch (error: any) {
                if (error.response?.status === 401 || error.response?.status === 403) {
                    throw new Error(`Lazada Authentication Error: ${error.message}`);
                }

                if (attempt < this.retryConfig.maxRetries) {
                    await this.delay(this.calculateBackoff(attempt));
                }
            }
        }

        return false;
    }

    async updateStock(skuId: string, quantity: number): Promise<boolean> {
        for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
            try {
                const params = {
                    app_key: this.config.appKey,
                    timestamp: Date.now(),
                    sign_method: 'sha256'
                };

                params['sign'] = this.generateSignature(params);

                const response = await this.client.post('/product/stock/update', {
                    sku_id: skuId,
                    quantity: quantity
                }, {
                    headers: {
                        'Authorization': `Bearer ${this.config.accessToken}`,
                        'X-Lzd-Target-Merchant': this.config.appKey,
                        'Content-Type': 'application/json'
                    },
                    params
                });

                if (response.data?.success === false) {
                    throw new Error(`Lazada API Error: ${response.data.message}`);
                }

                return true;
            } catch (error: any) {
                if (error.response?.status === 401 || error.response?.status === 403) {
                    throw new Error(`Lazada Authentication Error: ${error.message}`);
                }

                if (attempt < this.retryConfig.maxRetries) {
                    await this.delay(this.calculateBackoff(attempt));
                }
            }
        }

        return false;
    }

    async shipOrder(orderId: string, trackingNumber: string, carrier: string): Promise<boolean> {
        for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
            try {
                const params = {
                    app_key: this.config.appKey,
                    timestamp: Date.now(),
                    sign_method: 'sha256'
                };

                params['sign'] = this.generateSignature(params);

                const response = await this.client.post('/order/ship', {
                    order_id: orderId,
                    tracking_number: trackingNumber,
                    shipping_provider: carrier
                }, {
                    headers: {
                        'Authorization': `Bearer ${this.config.accessToken}`,
                        'X-Lzd-Target-Merchant': this.config.appKey,
                        'Content-Type': 'application/json'
                    },
                    params
                });

                if (response.data?.success === false) {
                    throw new Error(`Lazada API Error: ${response.data.message}`);
                }

                return true;
            } catch (error: any) {
                if (error.response?.status === 401 || error.response?.status === 403) {
                    throw new Error(`Lazada Authentication Error: ${error.message}`);
                }

                if (attempt < this.retryConfig.maxRetries) {
                    await this.delay(this.calculateBackoff(attempt));
                }
            }
        }

        return false;
    }

    async updateProductMarketing(productId: string, marketingData: {
        name?: string;
        description?: string;
        tags?: string[];
    }): Promise<boolean> {
        for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
            try {
                const params = {
                    app_key: this.config.appKey,
                    timestamp: Date.now(),
                    sign_method: 'sha256'
                };

                params['sign'] = this.generateSignature(params);

                const requestBody: any = {
                    product_id: productId
                };

                if (marketingData.name) {
                    requestBody.name = marketingData.name;
                }

                if (marketingData.description) {
                    requestBody.description = marketingData.description;
                }

                if (marketingData.tags && marketingData.tags.length > 0) {
                    requestBody.tags = marketingData.tags.join(',');
                }

                const response = await this.client.post('/product/update', requestBody, {
                    headers: {
                        'Authorization': `Bearer ${this.config.accessToken}`,
                        'X-Lzd-Target-Merchant': this.config.appKey,
                        'Content-Type': 'application/json'
                    },
                    params
                });

                if (response.data?.success === false) {
                    throw new Error(`Lazada API Error: ${response.data.message}`);
                }

                return true;
            } catch (error: any) {
                if (error.response?.status === 401 || error.response?.status === 403) {
                    throw new Error(`Lazada Authentication Error: ${error.message}`);
                }

                if (attempt < this.retryConfig.maxRetries) {
                    await this.delay(this.calculateBackoff(attempt));
                }
            }
        }

        return false;
    }
}

export default LazadaAPI;
