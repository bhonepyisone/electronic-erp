import axios, { AxiosInstance } from 'axios';
import { HmacSHA256 } from 'crypto-js';

interface ShopeeConfig {
    partnerId: string;
    secretKey: string;
    shopId?: string;
}

interface RetryConfig {
    maxRetries: number;
    baseDelay: number;
    maxDelay: number;
    backoffMultiplier: number;
}

export class ShopeeAPI {
    private client: AxiosInstance;
    private config: ShopeeConfig;
    private retryConfig: RetryConfig;
    private baseUrl = 'https://partner.shopeemall.com/api/v2';

    constructor(config: ShopeeConfig, retryConfig?: Partial<RetryConfig>) {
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

    private generateSignature(path: string, timestamp: number): string {
        const stringToSign = `${this.config.partnerId}${path}${timestamp}`;
        return HmacSHA256(stringToSign, this.config.secretKey).toString();
    }

    private getHeaders(path: string, timestamp: number) {
        return {
            'Authorization': `${this.config.partnerId}:${this.generateSignature(path, timestamp)}`,
            'X-Request-ID': crypto.randomUUID(),
            'Content-Type': 'application/json'
        };
    }

    private async delay(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    private calculateBackoff(retryCount: number): number {
        const delay = this.retryConfig.baseDelay * Math.pow(this.retryConfig.backoffMultiplier, retryCount);
        return Math.min(delay, this.retryConfig.maxDelay);
    }

    async fetchOrders(options: { cursor?: string; pageSize?: number } = {}): Promise<{
        orders: any[];
        cursor: string;
        hasMore: boolean;
    }> {
        const path = '/orders/list';
        const pageSize = options.pageSize || 100;
        let lastError: any;

        for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
            try {
                const timestamp = Math.floor(Date.now() / 1000);
                const response = await this.client.get(path, {
                    headers: this.getHeaders(path, timestamp),
                    params: {
                        timestamp,
                        cursor: options.cursor || '',
                        page_size: pageSize
                    }
                });

                if (response.data?.error) {
                    throw new Error(`Shopee API Error: ${response.data.error}`);
                }

                const orders = response.data?.response?.orders || [];
                const nextCursor = response.data?.response?.next_cursor || '';
                const hasMore = response.data?.response?.has_next_page || false;

                return { orders, cursor: nextCursor, hasMore };
            } catch (error: any) {
                lastError = error;
                
                // Don't retry on auth errors
                if (error.response?.status === 401 || error.response?.status === 403) {
                    throw new Error(`Shopee Authentication Error: ${error.message}`);
                }

                if (attempt < this.retryConfig.maxRetries) {
                    const backoff = this.calculateBackoff(attempt);
                    console.log(`Shopee API retry ${attempt + 1}/${this.retryConfig.maxRetries} after ${backoff}ms`);
                    await this.delay(backoff);
                }
            }
        }

        throw new Error(`Shopee API failed after ${this.retryConfig.maxRetries} retries: ${lastError?.message}`);
    }

    async fetchOrderDetails(orderId: string): Promise<any> {
        const path = `/orders/${orderId}/detail`;
        const timestamp = Math.floor(Date.now() / 1000);

        for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
            try {
                const response = await this.client.get(path, {
                    headers: this.getHeaders(path, timestamp),
                    params: { timestamp }
                });

                if (response.data?.error) {
                    throw new Error(`Shopee API Error: ${response.data.error}`);
                }

                return response.data?.response;
            } catch (error: any) {
                if (error.response?.status === 401 || error.response?.status === 403) {
                    throw new Error(`Shopee Authentication Error: ${error.message}`);
                }

                if (attempt < this.retryConfig.maxRetries) {
                    await this.delay(this.calculateBackoff(attempt));
                }
            }
        }

        throw new Error(`Failed to fetch order details for ${orderId}`);
    }

    async updatePrice(productId: string, newPrice: number): Promise<boolean> {
        const path = '/products/update_price';
        const timestamp = Math.floor(Date.now() / 1000);

        for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
            try {
                const response = await this.client.post(path, {
                    product_id: productId,
                    original_price: newPrice
                }, {
                    headers: this.getHeaders(path, timestamp),
                    params: { timestamp }
                });

                if (response.data?.error) {
                    throw new Error(`Shopee API Error: ${response.data.error}`);
                }

                return true;
            } catch (error: any) {
                if (error.response?.status === 401 || error.response?.status === 403) {
                    throw new Error(`Shopee Authentication Error: ${error.message}`);
                }

                if (attempt < this.retryConfig.maxRetries) {
                    await this.delay(this.calculateBackoff(attempt));
                }
            }
        }

        return false;
    }

    async updateStock(variantId: string, quantity: number): Promise<boolean> {
        const path = '/products/update_stock';
        const timestamp = Math.floor(Date.now() / 1000);

        for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
            try {
                const response = await this.client.post(path, {
                    variant_id: variantId,
                    stock: quantity
                }, {
                    headers: this.getHeaders(path, timestamp),
                    params: { timestamp }
                });

                if (response.data?.error) {
                    throw new Error(`Shopee API Error: ${response.data.error}`);
                }

                return true;
            } catch (error: any) {
                if (error.response?.status === 401 || error.response?.status === 403) {
                    throw new Error(`Shopee Authentication Error: ${error.message}`);
                }

                if (attempt < this.retryConfig.maxRetries) {
                    await this.delay(this.calculateBackoff(attempt));
                }
            }
        }

        return false;
    }

    async markOrderAsShipped(orderId: string, trackingNumber: string, carrier: string): Promise<boolean> {
        const path = `/orders/${orderId}/mark_as_shipped`;
        const timestamp = Math.floor(Date.now() / 1000);

        for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
            try {
                const response = await this.client.post(path, {
                    tracking_number: trackingNumber,
                    carrier: carrier
                }, {
                    headers: this.getHeaders(path, timestamp),
                    params: { timestamp }
                });

                if (response.data?.error) {
                    throw new Error(`Shopee API Error: ${response.data.error}`);
                }

                return true;
            } catch (error: any) {
                if (error.response?.status === 401 || error.response?.status === 403) {
                    throw new Error(`Shopee Authentication Error: ${error.message}`);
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
        const path = '/products/update';
        const timestamp = Math.floor(Date.now() / 1000);

        for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
            try {
                const requestBody: any = {
                    product_id: productId
                };

                if (marketingData.name) {
                    requestBody.product_name = marketingData.name;
                }

                if (marketingData.description) {
                    requestBody.description = marketingData.description;
                }

                if (marketingData.tags && marketingData.tags.length > 0) {
                    requestBody.attributes = [
                        {
                            attribute_name: 'tags',
                            attribute_value: marketingData.tags.join(',')
                        }
                    ];
                }

                const response = await this.client.post(path, requestBody, {
                    headers: this.getHeaders(path, timestamp),
                    params: { timestamp }
                });

                if (response.data?.error) {
                    throw new Error(`Shopee API Error: ${response.data.error}`);
                }

                return true;
            } catch (error: any) {
                if (error.response?.status === 401 || error.response?.status === 403) {
                    throw new Error(`Shopee Authentication Error: ${error.message}`);
                }

                if (attempt < this.retryConfig.maxRetries) {
                    await this.delay(this.calculateBackoff(attempt));
                }
            }
        }

        return false;
    }
}

export default ShopeeAPI;
