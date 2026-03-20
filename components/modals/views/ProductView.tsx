import React, { useEffect, useState } from 'react';
import { db } from '../../../firebase';
import { doc, getDoc } from 'firebase/firestore';
import type { Product } from '../../../types';
import { Icon } from '../../icons';

interface ProductViewProps {
  productId: string;
}

export const ProductView: React.FC<ProductViewProps> = ({ productId }) => {
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        setLoading(true);
        setError(null);
        
        const productDoc = await getDoc(doc(db, 'products', productId));
        
        if (productDoc.exists()) {
          setProduct({ id: productDoc.id, ...productDoc.data() } as Product);
        } else {
          setError('Product not found');
        }
      } catch (err) {
        console.error('Error fetching product:', err);
        setError('Failed to load product details');
      } finally {
        setLoading(false);
      }
    };

    if (productId) {
      fetchProduct();
    }
  }, [productId]);

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <Icon name="alert-triangle" size={48} className="mx-auto text-red-500 mb-4" />
        <p className="text-red-600 dark:text-red-400">{error}</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="text-center py-12">
        <Icon name="file-x" size={48} className="mx-auto text-slate-400 mb-4" />
        <p className="text-slate-500 dark:text-slate-400">No product data available</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Basic Information */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">Basic Information</h3>
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Product Name</label>
              <p className="text-slate-900 dark:text-slate-100">{product.name}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">SKU</label>
              <p className="text-slate-900 dark:text-slate-100 font-mono">{product.sku || 'N/A'}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Category</label>
              <p className="text-slate-900 dark:text-slate-100">{product.category || 'Uncategorized'}</p>
            </div>
          </div>
        </div>

        <div>
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">Pricing</h3>
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Cost Price</label>
              <p className="text-slate-900 dark:text-slate-100">
                {product.costPrice ? `₱${product.costPrice.toFixed(2)}` : 'N/A'}
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Selling Price</label>
              <p className="text-slate-900 dark:text-slate-100 font-semibold text-green-600">
                {product.sellingPrice ? `₱${product.sellingPrice.toFixed(2)}` : 'N/A'}
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Profit Margin</label>
              <p className="text-slate-900 dark:text-slate-100">
                {product.costPrice && product.sellingPrice && product.costPrice !== 0
                  ? `${(((product.sellingPrice - product.costPrice) / product.costPrice) * 100).toFixed(1)}%`
                  : 'N/A'
                }
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Inventory Information */}
      <div>
        <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">Inventory</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-slate-50 dark:bg-slate-700 p-4 rounded-lg">
            <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Stock Quantity</label>
            <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{product.stock || 0}</p>
          </div>
          <div className="bg-slate-50 dark:bg-slate-700 p-4 rounded-lg">
            <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Minimum Stock</label>
            <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{product.minStock || 0}</p>
          </div>
          <div className="bg-slate-50 dark:bg-slate-700 p-4 rounded-lg">
            <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Status</label>
            <p className={`text-lg font-semibold ${
              (product.stock || 0) > (product.minStock || 0) 
                ? 'text-green-600' 
                : 'text-red-600'
            }`}>
              {(product.stock || 0) > (product.minStock || 0) ? 'In Stock' : 'Low Stock'}
            </p>
          </div>
        </div>
      </div>

      {/* Description */}
      {product.description && (
        <div>
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">Description</h3>
          <div className="bg-slate-50 dark:bg-slate-700 p-4 rounded-lg">
            <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{product.description}</p>
          </div>
        </div>
      )}

      {/* Metadata */}
      <div className="pt-4 border-t border-slate-200 dark:border-slate-700">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-slate-500 dark:text-slate-400">
          <div>ID: {product.id}</div>
          <div>Last Updated: {product.updatedAt ? new Date(product.updatedAt).toLocaleString() : 'N/A'}</div>
        </div>
      </div>
    </div>
  );
};