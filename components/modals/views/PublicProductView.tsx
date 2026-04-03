import React, { useEffect, useState } from 'react';
import { db } from '../../../firebase';
import { doc, getDoc } from 'firebase/firestore';
import type { Product } from '../../../types';
import { Icon } from '../../icons';
import UniversalLoader from '../../UniversalLoader';

interface PublicProductViewProps {
  productId: string;
}

export const PublicProductView: React.FC<PublicProductViewProps> = ({ productId }) => {
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        setLoading(true);
        setError(null);
        
        const productDoc = await getDoc(doc(db, 'publicProducts', productId));
        
        if (productDoc.exists()) {
          setProduct({ id: productDoc.id, ...productDoc.data() } as Product);
        } else {
          setError('Product not found');
        }
      } catch (err) {
        console.error('Error fetching public product:', err);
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
        <UniversalLoader size="md" label={null} />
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
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">Product Information</h3>
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Name</label>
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
              <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Price</label>
              <p className="text-slate-900 dark:text-slate-100 text-2xl font-bold text-green-600">
                {product.sellingPrice ? `₱${product.sellingPrice.toFixed(2)}` : 'N/A'}
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Availability</label>
              <p className={`text-slate-900 dark:text-slate-100 font-medium ${
                (product.stock || 0) > 0 ? 'text-green-600' : 'text-red-600'
              }`}>
                {(product.stock || 0) > 0 ? 'In Stock' : 'Out of Stock'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {product.description && (
        <div>
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">Description</h3>
          <div className="bg-slate-50 dark:bg-slate-700 p-4 rounded-lg">
            <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{product.description}</p>
          </div>
        </div>
      )}

      <div className="pt-4 border-t border-slate-200 dark:border-slate-700">
        <div className="text-sm text-slate-500 dark:text-slate-400">
          ID: {product.id}
        </div>
      </div>
    </div>
  );
};
