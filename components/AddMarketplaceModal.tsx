import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { collection, addDoc, doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { getEnabledMarketplaces, ensureMarketplacesExist } from '../services/firestore/marketplace.service';
import type { Marketplace } from '../types';
import axios from 'axios';
import { Icon } from './icons';
import toast from 'react-hot-toast';

interface AddMarketplaceModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (marketplaces: Marketplace[]) => void;
  editMarketplace?: Marketplace & { id?: string };
}

type AuthType = 'HMAC_SHA256' | 'OAuth2' | 'Bearer';

const AUTH_OPTIONS: { value: AuthType; label: string }[] = [
  { value: 'HMAC_SHA256', label: 'HMAC-SHA256 (Shopee, Lazada)' },
  { value: 'OAuth2', label: 'OAuth 2.0 (Meta, eBay, Amazon)' },
  { value: 'Bearer', label: 'Bearer Token (TikTok)' },
];

const DEFAULT_ENDPOINTS = { updateStock: '/stock/update', getOrders: '/orders/list' };

interface Template {
  name: string;
  platform: string;
  brand: string;
  baseUrl: string;
  authType: AuthType;
  color: string;
  endpoints: { updateStock: string; getOrders: string };
  fieldMapping: { stock: string; price: string; sku: string };
}

const MARKETPLACE_TEMPLATES: Template[] = [
  {
    name: 'Shopee',
    platform: 'Shopee',
    brand: 'General',
    baseUrl: 'https://open-api.shopee.com',
    authType: 'HMAC_SHA256',
    color: '#F16A25',
    endpoints: { updateStock: '/products/update_stock', getOrders: '/orders/list' },
    fieldMapping: { price: 'original_price', stock: 'normal_stock', sku: 'item_sku' },
  },
  {
    name: 'Lazada',
    platform: 'Lazada',
    brand: 'General',
    baseUrl: 'https://api.lazada.com/rest',
    authType: 'HMAC_SHA256',
    color: '#0066CC',
    endpoints: { updateStock: '/product/stock/update', getOrders: '/orders/get' },
    fieldMapping: { price: 'Price', stock: 'Quantity', sku: 'SellerSku' },
  },
  {
    name: 'TikTok',
    platform: 'TikTok',
    brand: 'General',
    baseUrl: 'https://open-api.tiktok.com',
    authType: 'OAuth2',
    color: '#000000',
    endpoints: { updateStock: '/products/stock/update', getOrders: '/orders/search' },
    fieldMapping: { price: 'sale_price', stock: 'stock_quantity', sku: 'seller_sku' },
  },
  {
    name: 'Meta',
    platform: 'Meta',
    brand: 'General',
    baseUrl: 'https://graph.facebook.com',
    authType: 'Bearer',
    color: '#1877F2',
    endpoints: { updateStock: '/catalog/products/update', getOrders: '' },
    fieldMapping: { price: 'price', stock: 'inventory', sku: 'retailer_id' },
  },
];

const generateColor = () => '#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0');

export const AddMarketplaceModal: React.FC<AddMarketplaceModalProps> = ({
  open,
  onClose,
  onSave,
  editMarketplace,
}) => {
  const isEditing = !!editMarketplace;

  const [key, setKey] = useState('');
  const [label, setLabel] = useState('');
  const [platform, setPlatform] = useState('');
  const [brand, setBrand] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [color, setColor] = useState(generateColor());
  const [authType, setAuthType] = useState<AuthType>('Bearer');
  const [appKey, setAppKey] = useState('');
  const [appSecret, setAppSecret] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [tokenExpiresAt, setTokenExpiresAt] = useState('');
  const [stockField, setStockField] = useState('stock');
  const [priceField, setPriceField] = useState('price');
  const [skuField, setSkuField] = useState('sku');
  const [stockEndpoint, setStockEndpoint] = useState(DEFAULT_ENDPOINTS.updateStock);
  const [ordersEndpoint, setOrdersEndpoint] = useState(DEFAULT_ENDPOINTS.getOrders);
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  // Populate form when editing
  useEffect(() => {
    if (editMarketplace) {
      setKey(editMarketplace.key);
      setLabel(editMarketplace.label);
      setPlatform(editMarketplace.platform);
      setBrand(editMarketplace.brand);
      setBaseUrl(editMarketplace.config?.baseUrl || '');
      setColor(editMarketplace.color || generateColor());
      setAuthType((editMarketplace.config?.authType as AuthType) || 'Bearer');
      setAppKey(editMarketplace.credentials?.appKey || '');
      setAppSecret(editMarketplace.credentials?.appSecret || '');
      setAccessToken(editMarketplace.credentials?.accessToken || '');
      setTokenExpiresAt(editMarketplace.credentials?.tokenExpiresAt || '');
      setStockField(editMarketplace.config?.fieldMapping?.quantity || 'stock');
      setPriceField(editMarketplace.config?.fieldMapping?.ecommercePrice || 'price');
      setSkuField(editMarketplace.config?.fieldMapping?.sku || 'sku');
      setStockEndpoint(editMarketplace.config?.endpoints?.updateStock || DEFAULT_ENDPOINTS.updateStock);
      setOrdersEndpoint(editMarketplace.config?.endpoints?.getOrders || DEFAULT_ENDPOINTS.getOrders);
      setSelectedTemplate('');
    } else {
      resetForm();
    }
  }, [editMarketplace, open]);

  const resetForm = () => {
    setKey('');
    setLabel('');
    setPlatform('');
    setBrand('');
    setBaseUrl('');
    setColor(generateColor());
    setAuthType('Bearer');
    setAppKey('');
    setAppSecret('');
    setAccessToken('');
    setTokenExpiresAt('');
    setStockField('stock');
    setPriceField('price');
    setSkuField('sku');
    setStockEndpoint(DEFAULT_ENDPOINTS.updateStock);
    setOrdersEndpoint(DEFAULT_ENDPOINTS.getOrders);
    setSelectedTemplate('');
  };

  const applyTemplate = (templateName: string) => {
    setSelectedTemplate(templateName);
    const tpl = MARKETPLACE_TEMPLATES.find(t => t.name === templateName);
    if (!tpl) return;

    setKey('');
    setLabel('');
    setPlatform(tpl.platform);
    setBrand(tpl.brand);
    setBaseUrl(tpl.baseUrl);
    setColor(tpl.color);
    setAuthType(tpl.authType);
    setStockEndpoint(tpl.endpoints.updateStock);
    setOrdersEndpoint(tpl.endpoints.getOrders);
    setStockField(tpl.fieldMapping.stock);
    setPriceField(tpl.fieldMapping.price);
    setSkuField(tpl.fieldMapping.sku);
  };

  const handleClose = useCallback(() => {
    if (saving) return;
    onClose();
  }, [saving, onClose]);

  const handleEsc = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Escape' && open && !saving) handleClose();
  }, [open, saving, handleClose]);

  useEffect(() => {
    if (open) {
      document.addEventListener('keydown', handleEsc);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleEsc);
      document.body.style.overflow = 'unset';
    };
  }, [open, handleEsc]);

  const handleBackdrop = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) handleClose();
  };

  const buildMarketplaceObject = (): Omit<Marketplace, 'enabled'> => ({
    key,
    label: label || key,
    platform,
    brand: brand || platform,
    color,
    config: {
      baseUrl,
      authType,
      endpoints: { updateStock: stockEndpoint, getOrders: ordersEndpoint },
      fieldMapping: { quantity: stockField, ecommercePrice: priceField, sku: skuField },
    },
    credentials: { appKey, appSecret, accessToken, tokenExpiresAt: tokenExpiresAt || undefined },
  });

  const handleSave = async () => {
    if (!key.trim() || !platform.trim() || !baseUrl.trim()) {
      toast.error('Name, Platform, and Base URL are required.');
      return;
    }

    setSaving(true);
    try {
      const mp = {
        ...buildMarketplaceObject(),
        enabled: true,
      };

      if (isEditing && editMarketplace?.id) {
        await updateDoc(doc(db, 'marketplaces', editMarketplace.id), mp);
      } else {
        await addDoc(collection(db, 'marketplaces'), mp);
      }

      await ensureMarketplacesExist();
      const updated = await getEnabledMarketplaces();
      onSave(updated);
      toast.success(isEditing ? 'Marketplace updated.' : 'Marketplace added.');
      onClose();
    } catch (err: any) {
      toast.error(`Failed to save: ${err?.message || 'Unknown error'}`);
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async () => {
    if (!baseUrl) {
      toast.error('Enter a Base API URL first.');
      return;
    }

    setTesting(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const params: Record<string, any> = {};

      if (accessToken) {
        if (authType === 'Bearer') {
          headers['Authorization'] = `Bearer ${accessToken}`;
        } else {
          params['access_token'] = accessToken;
        }
      }
      if (authType === 'HMAC_SHA256' && appKey && appSecret) {
        headers['X-API-Key'] = appKey;
        headers['X-API-Secret'] = appSecret;
      }

      const response = await axios.get(baseUrl, {
        headers,
        params,
        timeout: 10000,
        validateStatus: () => true,
      });

      toast.success(`Connected! HTTP ${response.status}${response.statusText ? ` (${response.statusText})` : ''}`);
    } catch (err: any) {
      toast.error(`Connection failed: ${err?.message || 'Unknown error'}`);
    } finally {
      setTesting(false);
    }
  };

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60"
      onClick={handleBackdrop}
    >
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-700">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Marketplace Configuration
          </h2>
          <button
            onClick={handleClose}
            disabled={saving}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors disabled:opacity-50"
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Template Picker */}
          {!isEditing && (
            <div className="bg-indigo-50 dark:bg-indigo-950/30 rounded-lg p-4 border border-indigo-200 dark:border-indigo-800">
              <label className="block text-sm font-bold mb-2 text-indigo-800 dark:text-indigo-200">
                Select Template
              </label>
              <select
                value={selectedTemplate}
                onChange={e => applyTemplate(e.target.value)}
                className="custom-select w-full"
              >
                <option value="">-- Manual Configuration --</option>
                {MARKETPLACE_TEMPLATES.map(t => (
                  <option key={t.name} value={t.name}>{t.name}</option>
                ))}
              </select>
              <p className="text-xs text-indigo-600 dark:text-indigo-400 mt-1">
                Choosing a template auto-fills Base URL, Auth Type, and Field Mappings. You can still edit any field afterwards.
              </p>
            </div>
          )}

          {/* General Section */}
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-3">General</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Marketplace Name *</label>
                <input
                  type="text"
                  value={key}
                  onChange={e => setKey(e.target.value)}
                  className="input-field w-full px-3 py-2"
                  placeholder="e.g. Shopee-MyStore"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Display Label</label>
                <input
                  type="text"
                  value={label}
                  onChange={e => setLabel(e.target.value)}
                  className="input-field w-full px-3 py-2"
                  placeholder="e.g. Shopee - My Store"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Platform *</label>
                <input
                  type="text"
                  value={platform}
                  onChange={e => setPlatform(e.target.value)}
                  className="input-field w-full px-3 py-2"
                  placeholder="e.g. Shopee, Lazada, TikTok"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Brand</label>
                <input
                  type="text"
                  value={brand}
                  onChange={e => setBrand(e.target.value)}
                  className="input-field w-full px-3 py-2"
                  placeholder="e.g. Laptops, Parts"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium mb-1">Base API URL *</label>
                <input
                  type="url"
                  value={baseUrl}
                  onChange={e => setBaseUrl(e.target.value)}
                  className="input-field w-full px-3 py-2"
                  placeholder="https://api.example.com/v1"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Accent Color</label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={color}
                    onChange={e => setColor(e.target.value)}
                    className="w-10 h-10 rounded-lg cursor-pointer border border-slate-300 dark:border-slate-600"
                  />
                  <input
                    type="text"
                    value={color}
                    onChange={e => setColor(e.target.value)}
                    className="input-field flex-1 px-3 py-2 font-mono text-sm"
                    placeholder="#6366f1"
                  />
                  <button
                    type="button"
                    onClick={() => setColor(generateColor())}
                    className="px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-700 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
                  >
                    Random
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Auth Section */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-700">
            <h3 className="text-sm font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-3">Authentication</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Auth Type</label>
                <select
                  value={authType}
                  onChange={e => setAuthType(e.target.value as AuthType)}
                  className="custom-select w-full"
                >
                  {AUTH_OPTIONS.map(o => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>

              {authType === 'HMAC_SHA256' && (
                <>
                  <div>
                    <label className="block text-sm font-medium mb-1">App Key / Partner ID</label>
                    <input
                      type="text"
                      value={appKey}
                      onChange={e => setAppKey(e.target.value)}
                      className="input-field w-full px-3 py-2"
                      placeholder="Your app key or partner ID"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">App Secret / Secret Key</label>
                    <input
                      type="password"
                      value={appSecret}
                      onChange={e => setAppSecret(e.target.value)}
                      className="input-field w-full px-3 py-2"
                      placeholder="Your app secret"
                    />
                  </div>
                </>
              )}

              {authType === 'OAuth2' && (
                <>
                  <div>
                    <label className="block text-sm font-medium mb-1">App Key / Client ID</label>
                    <input
                      type="text"
                      value={appKey}
                      onChange={e => setAppKey(e.target.value)}
                      className="input-field w-full px-3 py-2"
                      placeholder="Client ID"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">App Secret / Client Secret</label>
                    <input
                      type="password"
                      value={appSecret}
                      onChange={e => setAppSecret(e.target.value)}
                      className="input-field w-full px-3 py-2"
                      placeholder="Client secret"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium mb-1">Access Token</label>
                    <input
                      type="password"
                      value={accessToken}
                      onChange={e => setAccessToken(e.target.value)}
                      className="input-field w-full px-3 py-2"
                      placeholder="OAuth2 access token"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium mb-1">Token Expiry Date</label>
                    <input
                      type="date"
                      value={tokenExpiresAt ? tokenExpiresAt.slice(0, 10) : ''}
                      onChange={e => setTokenExpiresAt(e.target.value ? new Date(e.target.value).toISOString() : '')}
                      className="input-field w-full px-3 py-2"
                    />
                    <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                      A dashboard alert will fire 3 days before this date.
                    </p>
                  </div>
                </>
              )}

              {authType === 'Bearer' && (
                <>
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium mb-1">Access Token (Bearer Token)</label>
                    <input
                      type="password"
                      value={accessToken}
                      onChange={e => setAccessToken(e.target.value)}
                      className="input-field w-full px-3 py-2"
                      placeholder="Your bearer token"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium mb-1">Token Expiry Date</label>
                    <input
                      type="date"
                      value={tokenExpiresAt ? tokenExpiresAt.slice(0, 10) : ''}
                      onChange={e => setTokenExpiresAt(e.target.value ? new Date(e.target.value).toISOString() : '')}
                      className="input-field w-full px-3 py-2"
                    />
                    <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                      A dashboard alert will fire 3 days before this date.
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Mapping Section */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-700">
            <h3 className="text-sm font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-3">Field Mappings</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
              Map ERP fields to the platform&apos;s API field names. ERP fields are fixed; enter the platform&apos;s equivalent for each.
            </p>
            <div className="space-y-3">
              {/* Stock Mapping */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-end">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">ERP Stock Field</label>
                  <input
                    type="text"
                    value="quantity"
                    className="input-field w-full px-3 py-2 bg-slate-100 dark:bg-slate-700/50 font-mono text-sm cursor-not-allowed"
                    readOnly
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Platform Stock Field</label>
                  <input
                    type="text"
                    value={stockField}
                    onChange={e => setStockField(e.target.value)}
                    className="input-field w-full px-3 py-2"
                    placeholder="e.g. normal_stock, Quantity, stock_quantity"
                  />
                </div>
              </div>

              {/* Price Mapping */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-end">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">ERP Price Field</label>
                  <input
                    type="text"
                    value="ecommercePrice"
                    className="input-field w-full px-3 py-2 bg-slate-100 dark:bg-slate-700/50 font-mono text-sm cursor-not-allowed"
                    readOnly
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Platform Price Field</label>
                  <input
                    type="text"
                    value={priceField}
                    onChange={e => setPriceField(e.target.value)}
                    className="input-field w-full px-3 py-2"
                    placeholder="e.g. original_price, Price, sale_price"
                  />
                </div>
              </div>

              {/* SKU Mapping */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-end">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">ERP SKU Field</label>
                  <input
                    type="text"
                    value="sku"
                    className="input-field w-full px-3 py-2 bg-slate-100 dark:bg-slate-700/50 font-mono text-sm cursor-not-allowed"
                    readOnly
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Platform SKU Field</label>
                  <input
                    type="text"
                    value={skuField}
                    onChange={e => setSkuField(e.target.value)}
                    className="input-field w-full px-3 py-2"
                    placeholder="e.g. item_sku, SellerSku, seller_sku"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Endpoints Section */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-700">
            <h3 className="text-sm font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-3">API Endpoints</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Update Stock Endpoint</label>
                <input
                  type="text"
                  value={stockEndpoint}
                  onChange={e => setStockEndpoint(e.target.value)}
                  className="input-field w-full px-3 py-2"
                  placeholder="/products/update_stock"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Get Orders Endpoint</label>
                <input
                  type="text"
                  value={ordersEndpoint}
                  onChange={e => setOrdersEndpoint(e.target.value)}
                  className="input-field w-full px-3 py-2"
                  placeholder="/orders/list"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80">
          <button
            onClick={handleTestConnection}
            disabled={testing || !baseUrl}
            className="px-4 py-2 text-sm font-medium text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/30 rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors disabled:opacity-50 inline-flex items-center gap-2"
          >
            {testing ? (
              <>
                <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Testing...
              </>
            ) : (
              'Test Connection'
            )}
          </button>
          <div className="flex items-center gap-3">
            <button
              onClick={handleClose}
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-700 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving || !key.trim() || !platform.trim() || !baseUrl.trim()}
              className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50 inline-flex items-center gap-2"
            >
              {saving ? (
                <>
                  <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Saving...
                </>
              ) : (
                'Save Connection'
              )}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default AddMarketplaceModal;
