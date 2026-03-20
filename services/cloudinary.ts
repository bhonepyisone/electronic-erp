import { cloudinaryConfig } from '../firebase';

export interface CloudinaryUploadResult {
  public_id: string;
  secure_url: string;
  url: string;
  format: string;
  width: number;
  height: number;
  bytes: number;
  original_filename: string;
  resource_type: string;
}

export interface CloudinaryUploadOptions {
  folder?: string;
  publicId?: string;
  transformation?: string;
  maxFileSize?: number;
  maxImageWidth?: number;
  maxImageHeight?: number;
  eager?: string;
  tags?: string[];
}

const DEFAULT_OPTIONS = {
  folder: 'erp-uploads',
  maxFileSize: 10 * 1024 * 1024,
  maxImageWidth: 1920,
  maxImageHeight: 1920,
};

export const cloudinaryService = {
  isConfigured(): boolean {
    return !!(
      cloudinaryConfig.cloudName &&
      cloudinaryConfig.cloudName !== 'your_cloudinary_cloud_name' &&
      cloudinaryConfig.apiKey &&
      cloudinaryConfig.apiKey !== 'your_cloudinary_api_key'
    );
  },

  getConfig() {
    return {
      cloudName: cloudinaryConfig.cloudName,
      apiKey: cloudinaryConfig.apiKey,
    };
  },

  async uploadImage(
    file: File,
    options: CloudinaryUploadOptions = {}
  ): Promise<CloudinaryUploadResult> {
    if (!this.isConfigured()) {
      throw new Error('Cloudinary is not configured. Please add your credentials to .env file.');
    }

    const config = { ...DEFAULT_OPTIONS, ...options };
    const { cloudName, apiKey, apiSecret } = cloudinaryConfig;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('api_key', apiKey);
    formData.append('folder', config.folder);
    
    if (config.publicId) {
      formData.append('public_id', config.publicId);
    }

    const transformationParts: string[] = [];
    
    if (config.maxImageWidth) {
      transformationParts.push(`w_${config.maxImageWidth}`);
    }
    if (config.maxImageHeight) {
      transformationParts.push(`h_${config.maxImageHeight}`);
    }
    
    transformationParts.push('c_limit');
    transformationParts.push('q_auto');
    transformationParts.push('f_auto');

    const transformation = transformationParts.join(',');
    formData.append('transformation', transformation);

    if (config.tags && config.tags.length > 0) {
      formData.append('tags', config.tags.join(','));
    }

    const url = `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`;

    try {
      const response = await fetch(url, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error?.message || 'Upload failed');
      }

      return await response.json();
    } catch (error) {
      console.error('Cloudinary upload error:', error);
      throw error;
    }
  },

  async uploadLogo(file: File, companyId: string = 'default'): Promise<CloudinaryUploadResult> {
    return this.uploadImage(file, {
      folder: `erp/logos`,
      publicId: `${companyId}_logo`,
      maxImageWidth: 500,
      maxImageHeight: 500,
      tags: ['logo', 'company'],
    });
  },

  async uploadProductImage(
    file: File,
    branchId: string,
    productName?: string
  ): Promise<CloudinaryUploadResult> {
    const slugifiedName = productName 
      ? productName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      : '';
    
    const publicId = slugifiedName 
      ? `${branchId}/${slugifiedName}`
      : `${branchId}/${Date.now()}`;

    return this.uploadImage(file, {
      folder: slugifiedName ? `erp/products/${branchId}/${slugifiedName}` : `erp/products/${branchId}`,
      publicId,
      maxImageWidth: 1920,
      maxImageHeight: 1920,
      tags: ['product', 'erp', slugifiedName || 'unassigned'],
    });
  },

  async uploadIcon(file: File, iconName: string): Promise<CloudinaryUploadResult> {
    return this.uploadImage(file, {
      folder: `erp/icons`,
      publicId: iconName.replace(/[^a-zA-Z0-9]/g, '_'),
      maxImageWidth: 256,
      maxImageHeight: 256,
      tags: ['icon', 'erp'],
    });
  },

  getOptimizedUrl(publicId: string, options: {
    width?: number;
    height?: number;
    crop?: string;
    quality?: string;
    format?: string;
  } = {}): string {
    if (!this.isConfigured()) {
      return '';
    }

    const {
      width,
      height,
      crop = 'limit',
      quality = 'auto',
      format = 'auto',
    } = options;

    const transformations: string[] = [];
    
    if (width) transformations.push(`w_${width}`);
    if (height) transformations.push(`h_${height}`);
    transformations.push(`c_${crop}`);
    transformations.push(`q_${quality}`);
    transformations.push(`f_${format}`);

    const transformationStr = transformations.join(',');

    return `https://res.cloudinary.com/${cloudinaryConfig.cloudName}/image/upload/${transformationStr}/${publicId}`;
  },

  getThumbnailUrl(publicId: string, size: number = 150): string {
    return this.getOptimizedUrl(publicId, {
      width: size,
      height: size,
      crop: 'fill',
    });
  },

  getResponsiveUrl(publicId: string): string {
    return `https://res.cloudinary.com/${cloudinaryConfig.cloudName}/image/upload/c_scale,w_1920,q_auto,f_auto/${publicId}`;
  },

  async deleteImage(publicId: string): Promise<boolean> {
    if (!this.isConfigured()) {
      throw new Error('Cloudinary is not configured');
    }

    const { cloudName, apiKey, apiSecret } = cloudinaryConfig;
    const timestamp = Math.floor(Date.now() / 1000);

    const signaturePayload = `public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
    const signature = await this.generateSignature(signaturePayload);

    const formData = new FormData();
    formData.append('public_id', publicId);
    formData.append('timestamp', timestamp.toString());
    formData.append('api_key', apiKey);
    formData.append('signature', signature);

    const url = `https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`;

    try {
      const response = await fetch(url, {
        method: 'POST',
        body: formData,
      });

      return response.ok;
    } catch (error) {
      console.error('Cloudinary delete error:', error);
      return false;
    }
  },

  async generateSignature(payload: string): Promise<string> {
    const encoder = new TextEncoder();
    const data = encoder.encode(payload);
    const hashBuffer = await crypto.subtle.digest('SHA-1', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    return hashHex;
  },
};

export default cloudinaryService;
