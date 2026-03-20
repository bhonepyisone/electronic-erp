import axios, { AxiosInstance } from 'axios';

interface TikTokConfig {
    appKey: string;
    appSecret: string;
    accessToken: string;
    shopId?: string;
}

interface RetryConfig {
    maxRetries: number;
    baseDelay: number;
    maxDelay: number;
    backoffMultiplier: number;
}

export class TikTokAPI {
    private client: AxiosInstance;
    private config: TikTokConfig;
    private retryConfig: RetryConfig;
    private baseUrl = 'https://open-api.tiktokshop.com/v202312';

    constructor(config: TikTokConfig, retryConfig?: Partial<RetryConfig>) {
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

    private delay(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    private calculateBackoff(retryCount: number): number {
        const delay = this.retryConfig.baseDelay * Math.pow(this.retryConfig.backoffMultiplier, retryCount);
        return Math.min(delay, this.retryConfig.maxDelay);
    }

    private getHeaders() {
        return {
            'Authorization': `Bearer ${this.config.accessToken}`,
            'Content-Type': 'application/json',
            'x-tiktok-access-token': this.config.accessToken
        };
    }

    async fetchOrders(options: { statuses?: string[]; pageSize?: number; cursor?: string } = {}): Promise<{
        orders: any[];
        nextCursor: string;
        hasMore: boolean;
    }> {
        const statuses = options.statuses || ['UNPAID', 'ON_PROCESSING', 'AWAITING_SHIPMENT', 'IN_TRANSIT', 'DELIVERED'];
        const pageSize = options.pageSize || 100;

        let lastError: any;

        for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
            try {
                const response = await this.client.post('/orders/search', {
                    page_size: pageSize,
                    cursor: options.cursor,
                    order_status: statuses
                }, {
                    headers: this.getHeaders()
                });

                if (!response.data?.success) {
                    throw new Error(`TikTok API Error: ${response.data?.message || 'Unknown error'}`);
                }

                const orders = response.data?.data?.orders || [];
                const nextCursor = response.data?.data?.pagination?.cursor || '';
                const hasMore = !!nextCursor;

                return { orders, nextCursor, hasMore };
            } catch (error: any) {
                lastError = error;

                // Don't retry on auth errors
                if (error.response?.status === 401 || error.response?.status === 403) {
                    throw new Error(`TikTok Authentication Error: ${error.message}`);
                }

                if (attempt < this.retryConfig.maxRetries) {
                    const backoff = this.calculateBackoff(attempt);
                    console.log(`TikTok API retry ${attempt + 1}/${this.retryConfig.maxRetries} after ${backoff}ms`);
                    await this.delay(backoff);
                }
            }
        }

        throw new Error(`TikTok API failed after ${this.retryConfig.maxRetries} retries: ${lastError?.message}`);
    }

    async fetchOrderDetails(orderId: string): Promise<any> {
        for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
            try {
                const response = await this.client.get(`/orders/${orderId}`, {
                    headers: this.getHeaders()
                });

                if (!response.data?.success) {
                    throw new Error(`TikTok API Error: ${response.data?.message || 'Unknown error'}`);
                }

                return response.data?.data;
            } catch (error: any) {
                if (error.response?.status === 401 || error.response?.status === 403) {
                    throw new Error(`TikTok Authentication Error: ${error.message}`);
                }

                if (attempt < this.retryConfig.maxRetries) {
                    await this.delay(this.calculateBackoff(attempt));
                }
            }
        }

        throw new Error(`Failed to fetch order details for ${orderId}`);
    }

    async updatePrice(productId: string, newPrice: number): Promise<boolean> {
        for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
            try {
                const response = await this.client.post(`/products/${productId}/pricing`, {
                    price: newPrice
                }, {
                    headers: this.getHeaders()
                });

                if (!response.data?.success) {
                    throw new Error(`TikTok API Error: ${response.data?.message || 'Unknown error'}`);
                }

                return true;
            } catch (error: any) {
                if (error.response?.status === 401 || error.response?.status === 403) {
                    throw new Error(`TikTok Authentication Error: ${error.message}`);
                }

                if (attempt < this.retryConfig.maxRetries) {
                    await this.delay(this.calculateBackoff(attempt));
                }
            }
        }

        return false;
    }

    async updateStock(productId: string, quantity: number): Promise<boolean> {
        for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
            try {
                const response = await this.client.post(`/products/${productId}/inventory`, {
                    quantity: quantity
                }, {
                    headers: this.getHeaders()
                });

                if (!response.data?.success) {
                    throw new Error(`TikTok API Error: ${response.data?.message || 'Unknown error'}`);
                }

                return true;
            } catch (error: any) {
                if (error.response?.status === 401 || error.response?.status === 403) {
                    throw new Error(`TikTok Authentication Error: ${error.message}`);
                }

                if (attempt < this.retryConfig.maxRetries) {
                    await this.delay(this.calculateBackoff(attempt));
                }
            }
        }

        return false;
    }

    async fulfillOrder(orderId: string, trackingNumber: string, carrier: string): Promise<boolean> {
        for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
            try {
                const response = await this.client.post(`/orders/${orderId}/fulfillment`, {
                    tracking_number: trackingNumber,
                    shipping_provider: carrier
                }, {
                    headers: this.getHeaders()
                });

                if (!response.data?.success) {
                    throw new Error(`TikTok API Error: ${response.data?.message || 'Unknown error'}`);
                }

                return true;
            } catch (error: any) {
                if (error.response?.status === 401 || error.response?.status === 403) {
                    throw new Error(`TikTok Authentication Error: ${error.message}`);
                }

                if (attempt < this.retryConfig.maxRetries) {
                    await this.delay(this.calculateBackoff(attempt));
                }
            }
        }

        return false;
    }

    async getProductDetails(productId: string): Promise<any> {
        for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
            try {
                const response = await this.client.get(`/products/${productId}`, {
                    headers: this.getHeaders()
                });

                if (!response.data?.success) {
                    throw new Error(`TikTok API Error: ${response.data?.message || 'Unknown error'}`);
                }

                return response.data?.data;
            } catch (error: any) {
                if (error.response?.status === 401 || error.response?.status === 403) {
                    throw new Error(`TikTok Authentication Error: ${error.message}`);
                }

                if (attempt < this.retryConfig.maxRetries) {
                    await this.delay(this.calculateBackoff(attempt));
                }
            }
        }

        throw new Error(`Failed to fetch product details for ${productId}`);
    }

    async updateProductMarketing(productId: string, marketingData: {
        name?: string;
        description?: string;
        tags?: string[];
    }): Promise<boolean> {
        for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
            try {
                const requestBody: any = {};

                if (marketingData.name) {
                    requestBody.title = marketingData.name;
                }

                if (marketingData.description) {
                    requestBody.description = marketingData.description;
                }

                if (marketingData.tags && marketingData.tags.length > 0) {
                    requestBody.tags = marketingData.tags;
                }

                const response = await this.client.put(`/products/${productId}`, requestBody, {
                    headers: this.getHeaders()
                });

                if (!response.data?.success) {
                    throw new Error(`TikTok API Error: ${response.data?.message || 'Unknown error'}`);
                }

                return true;
            } catch (error: any) {
                if (error.response?.status === 401 || error.response?.status === 403) {
                    throw new Error(`TikTok Authentication Error: ${error.message}`);
                }

                if (attempt < this.retryConfig.maxRetries) {
                    await this.delay(this.calculateBackoff(attempt));
                }
            }
        }

        return false;
    }
}

export default TikTokAPI;
