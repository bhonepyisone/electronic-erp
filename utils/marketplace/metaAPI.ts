import axios, { AxiosInstance } from 'axios';

interface MetaConfig {
    accessToken: string;
    catalogId: string;
    pageId?: string;
    businessId?: string;
    pixelId?: string;
}

interface RetryConfig {
    maxRetries: number;
    baseDelay: number;
    maxDelay: number;
    backoffMultiplier: number;
}

export class MetaAPI {
    private client: AxiosInstance;
    private config: MetaConfig;
    private retryConfig: RetryConfig;
    private baseUrl = 'https://graph.instagram.com/v18.0';

    constructor(config: MetaConfig, retryConfig?: Partial<RetryConfig>) {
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

    async fetchCatalogProducts(options: { limit?: number; after?: string } = {}): Promise<{
        products: any[];
        nextCursor: string;
        hasMore: boolean;
    }> {
        const limit = options.limit || 100;

        let lastError: any;

        for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
            try {
                const response = await this.client.get(`/${this.config.catalogId}/products`, {
                    params: {
                        access_token: this.config.accessToken,
                        fields: 'id,name,price,availability,image_url,updated_time,description',
                        limit,
                        after: options.after
                    }
                });

                if (response.data?.error) {
                    throw new Error(`Meta API Error: ${response.data.error.message}`);
                }

                const products = response.data?.data || [];
                const nextCursor = response.data?.paging?.cursors?.after || '';
                const hasMore = !!nextCursor;

                return { products, nextCursor, hasMore };
            } catch (error: any) {
                lastError = error;

                // Don't retry on auth errors
                if (error.response?.status === 401 || error.response?.status === 403) {
                    console.error(`Meta Authentication Error: ${error.message}`);
                    return { products: [], nextCursor: null, hasMore: false };
                }

                if (attempt < this.retryConfig.maxRetries) {
                    const backoff = this.calculateBackoff(attempt);
                    console.log(`Meta API retry ${attempt + 1}/${this.retryConfig.maxRetries} after ${backoff}ms`);
                    await this.delay(backoff);
                } else {
                    console.error(`Meta API failed after ${this.retryConfig.maxRetries} retries: ${lastError?.message}`);
                    return { products: [], nextCursor: null, hasMore: false };
                }
            }
        }

        return { products: [], nextCursor: null, hasMore: false };
    }

    async updateProductPrice(productId: string, newPrice: number): Promise<boolean> {
        for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
            try {
                const response = await this.client.post(`/${productId}`, {
                    price: newPrice,
                    access_token: this.config.accessToken
                });

                if (response.data?.error) {
                    throw new Error(`Meta API Error: ${response.data.error.message}`);
                }

                return true;
            } catch (error: any) {
                if (error.response?.status === 401 || error.response?.status === 403) {
                    console.error(`Meta Authentication Error: ${error.message}`);
                    return false;
                }

                if (attempt < this.retryConfig.maxRetries) {
                    await this.delay(this.calculateBackoff(attempt));
                } else {
                    console.error('Meta API Error:', error.message);
                    return false;
                }
            }
        }

        return false;
    }

    async updateProductAvailability(productId: string, availability: 'in stock' | 'out of stock'): Promise<boolean> {
        for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
            try {
                const response = await this.client.post(`/${productId}`, {
                    availability,
                    access_token: this.config.accessToken
                });

                if (response.data?.error) {
                    throw new Error(`Meta API Error: ${response.data.error.message}`);
                }

                return true;
            } catch (error: any) {
                if (error.response?.status === 401 || error.response?.status === 403) {
                    console.error(`Meta Authentication Error: ${error.message}`);
                    return false;
                }

                if (attempt < this.retryConfig.maxRetries) {
                    await this.delay(this.calculateBackoff(attempt));
                }
            }
        }

        return false;
    }

    async updateProductDetails(productId: string, details: {
        name?: string;
        description?: string;
        price?: number;
        image_url?: string;
    }): Promise<boolean> {
        for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
            try {
                const response = await this.client.post(`/${productId}`, {
                    ...details,
                    access_token: this.config.accessToken
                });

                if (response.data?.error) {
                    throw new Error(`Meta API Error: ${response.data.error.message}`);
                }

                return true;
            } catch (error: any) {
                if (error.response?.status === 401 || error.response?.status === 403) {
                    console.error(`Meta Authentication Error: ${error.message}`);
                    return false;
                }

                if (attempt < this.retryConfig.maxRetries) {
                    await this.delay(this.calculateBackoff(attempt));
                }
            }
        }

        return false;
    }

    async fetchPageInsights(options: { metric?: string; period?: string } = {}): Promise<any> {
        if (!this.config.pageId) {
            throw new Error('Page ID not configured');
        }

        const metric = options.metric || 'page_impressions';
        const period = options.period || 'day';

        for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
            try {
                const response = await this.client.get(`/${this.config.pageId}/insights`, {
                    params: {
                        access_token: this.config.accessToken,
                        metric,
                        period
                    }
                });

                if (response.data?.error) {
                    throw new Error(`Meta API Error: ${response.data.error.message}`);
                }

                return response.data?.data || [];
            } catch (error: any) {
                if (error.response?.status === 401 || error.response?.status === 403) {
                    console.error(`Meta Authentication Error: ${error.message}`);
                    return false;
                }

                if (attempt < this.retryConfig.maxRetries) {
                    await this.delay(this.calculateBackoff(attempt));
                } else {
                    console.error('Meta API Error: Failed to fetch page insights');
                    return [];
                }
            }
        }

        return [];
    }

    async verifyWebhookSignature(payload: string, signature: string, appSecret: string): Promise<boolean> {
        if (!globalThis.crypto?.subtle) {
            return false;
        }

        const encoder = new TextEncoder();
        const key = await globalThis.crypto.subtle.importKey(
            'raw',
            encoder.encode(appSecret),
            { name: 'HMAC', hash: 'SHA-256' },
            false,
            ['sign']
        );

        const signatureBytes = await globalThis.crypto.subtle.sign('HMAC', key, encoder.encode(payload));
        const expectedSignature = Array.from(new Uint8Array(signatureBytes))
            .map((b) => b.toString(16).padStart(2, '0'))
            .join('');

        const normalizedSignature = signature.replace(/^sha256=/, '');
        return normalizedSignature === expectedSignature;
    }

    async handleWebhookEvent(event: any): Promise<void> {
        // Handle different webhook events from Meta
        if (event.entry) {
            for (const entry of event.entry) {
                if (entry.changes) {
                    for (const change of entry.changes) {
                        if (change.field === 'catalog_product_updates') {
                            console.log('Catalog product updated:', change.value);
                            // Trigger sync or update in your system
                        } else if (change.field === 'orders') {
                            console.log('Order update:', change.value);
                            // Handle order updates
                        }
                    }
                }
            }
        }
    }

    async updateProductMarketing(productId: string, marketingData: {
        name?: string;
        description?: string;
        tags?: string[];
    }): Promise<boolean> {
        for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
            try {
                const requestBody: any = {
                    access_token: this.config.accessToken
                };

                if (marketingData.name) {
                    requestBody.name = marketingData.name;
                }

                if (marketingData.description) {
                    requestBody.description = marketingData.description;
                }

                // Meta doesn't have native tag support, so we'll add them to description
                if (marketingData.tags && marketingData.tags.length > 0) {
                    const tagsString = marketingData.tags.map(tag => `#${tag}`).join(' ');
                    requestBody.description = requestBody.description ? 
                        `${requestBody.description}\n\n${tagsString}` : 
                        tagsString;
                }

                const response = await this.client.post(`/${productId}`, requestBody);

                if (response.data?.error) {
                    throw new Error(`Meta API Error: ${response.data.error.message}`);
                }

                return true;
            } catch (error: any) {
                if (error.response?.status === 401 || error.response?.status === 403) {
                    console.error(`Meta Authentication Error: ${error.message}`);
                    return false;
                }

                if (attempt < this.retryConfig.maxRetries) {
                    await this.delay(this.calculateBackoff(attempt));
                }
            }
        }

        return false;
    }
}

export default MetaAPI;
