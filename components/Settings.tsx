import React, { useState, useRef, useEffect } from 'react';
import { Button } from 'antd';
import type { AppStore, Branch, AppSettings } from '../types';
import CompactTabs from './CompactTabs';
import Icon from './icons/Icon';
import { formatCurrency, getCurrencyConfigFromSettings, CurrencyConfig } from '../utils/currencyFormatter';
import { cloudinaryService } from '../services/cloudinary';

type SettingsTab = 'General' | 'Branches' | 'POS' | 'Inventory' | 'Marketing' | 'Connect' | 'Quality' | 'Storage' | 'Appointments' | 'Mobile' | 'Offline' | 'BankRecon' | 'PreOrder' | 'Financials' | 'Vozz' | 'PubStore';

const Settings: React.FC<{ store: AppStore }> = ({ store }) => {
const {
        companyInfo,
        branches,
        addBranch,
        updateBranch,
        deleteBranch,
        appSettings,
        updateAppSettings,
        loadAppSettings,
        loadCompanyInfo,
        updateCompanyInfo,
        updateSocialLinks,
        productCategories,
        addProductCategory,
        deleteProductCategory,
        expenseCategories,
        addExpenseCategory,
        deleteExpenseCategory,
        addQualityCheckpointToSettings,
        updateQualityCheckpointInSettings,
        removeQualityCheckpointFromSettings,
        currentUser,
        updateVozzSettings
    } = store;
    
    const userRole = currentUser?.role;



    const [activeTab, setActiveTab] = useState<SettingsTab>('General');
    const [companyForm, setCompanyForm] = useState(companyInfo);
    
    // State for password visibility toggles
    const [showApiKey, setShowApiKey] = useState(false);
    const [showGithubToken, setShowGithubToken] = useState(false);
    const [showCloudinaryApiSecret, setShowCloudinaryApiSecret] = useState(false);
    
// UI States for dynamic lists
    const [newBranch, setNewBranch] = useState({ name: '', address: '' });
    const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
    const [editBranchForm, setEditBranchForm] = useState({ name: '', address: '' });
    const [editingBranchSocialLinks, setEditingBranchSocialLinks] = useState<SocialLink[]>([]);
    const [selectedBranchForSocial, setSelectedBranchForSocial] = useState<string | null>(null);
    const [newProductCat, setNewProductCat] = useState('');
    const [newExpenseCat, setNewExpenseCat] = useState('');
    const [newPaymentMethod, setNewPaymentMethod] = useState('');
    const [currencyConfig, setCurrencyConfig] = useState<CurrencyConfig>(
        getCurrencyConfigFromSettings(appSettings)
    );
    const logoInputRef = useRef<HTMLInputElement>(null);
    const receiptLogoInputRef = useRef<HTMLInputElement>(null);
    const receiptFooterImageInputRef = useRef<HTMLInputElement>(null);

    // Load settings from Firestore on mount
    useEffect(() => {
        const loadSettings = async () => {
            await loadAppSettings();
            await loadCompanyInfo();
        };
        loadSettings();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // --- Handlers ---

    const handleSaveCompany = async () => {
        try {
            // Use the store's updateCompanyInfo function
            await updateCompanyInfo(companyForm);
            alert('Company Profile Updated Successfully');
        } catch (error) {
            console.error('Error saving company info:', error);
            alert('Company Profile Updated (local only - save to cloud may have failed)');
        }
    };

    const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Check if Cloudinary is enabled in settings
        const cloudinaryEnabled = store.appSettings?.cloudinaryStorage?.enabled && 
                                  store.appSettings?.cloudinaryStorage?.cloudName;

        if (cloudinaryEnabled) {
            try {
                const companyId = store.companyInfo?.id || 'default';
                const result = await cloudinaryService.uploadLogo(file, companyId);
                setCompanyForm(prev => ({ ...prev, logo: result.secure_url }));
                alert('Logo uploaded to Cloudinary successfully!');
            } catch (error) {
                console.error('Cloudinary logo upload failed:', error);
                alert('Failed to upload to Cloudinary. Using local upload instead.');
                // Fallback to local Base64
                const reader = new FileReader();
                reader.onloadend = () => {
                    setCompanyForm(prev => ({ ...prev, logo: reader.result as string }));
                };
                reader.readAsDataURL(file);
            }
        } else {
            // Fallback to local Base64 storage
            const reader = new FileReader();
            reader.onloadend = () => {
                setCompanyForm(prev => ({ ...prev, logo: reader.result as string }));
            };
            reader.readAsDataURL(file);
        }
    };

    const handleReceiptLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const cloudinaryEnabled = store.appSettings?.cloudinaryStorage?.enabled && 
                                  store.appSettings?.cloudinaryStorage?.cloudName;

        if (cloudinaryEnabled) {
            try {
                const companyId = store.companyInfo?.id || 'default';
                const result = await cloudinaryService.uploadLogo(file, companyId);
                updateAppSettings('pos', { receiptLogo: result.secure_url });
                alert('Receipt logo uploaded to Cloudinary successfully!');
            } catch (error) {
                console.error('Cloudinary receipt logo upload failed:', error);
                alert('Failed to upload to Cloudinary. Using local upload instead.');
                const reader = new FileReader();
                reader.onloadend = () => {
                    updateAppSettings('pos', { receiptLogo: reader.result as string });
                };
                reader.readAsDataURL(file);
            }
        } else {
            const reader = new FileReader();
            reader.onloadend = () => {
                updateAppSettings('pos', { receiptLogo: reader.result as string });
            };
            reader.readAsDataURL(file);
        }
    };

    const handleReceiptFooterImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const cloudinaryEnabled = store.appSettings?.cloudinaryStorage?.enabled && 
                                  store.appSettings?.cloudinaryStorage?.cloudName;

        if (cloudinaryEnabled) {
            try {
                const companyId = store.companyInfo?.id || 'default';
                const result = await cloudinaryService.uploadLogo(file, companyId);
                updateAppSettings('pos', { receiptFooterImage: result.secure_url });
                alert('Receipt footer image uploaded to Cloudinary successfully!');
            } catch (error) {
                console.error('Cloudinary receipt footer image upload failed:', error);
                alert('Failed to upload to Cloudinary. Using local upload instead.');
                const reader = new FileReader();
                reader.onloadend = () => {
                    updateAppSettings('pos', { receiptFooterImage: reader.result as string });
                };
                reader.readAsDataURL(file);
            }
        } else {
            const reader = new FileReader();
            reader.onloadend = () => {
                updateAppSettings('pos', { receiptFooterImage: reader.result as string });
            };
            reader.readAsDataURL(file);
        }
    };

    const handleBranchAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        if (newBranch.name && newBranch.address) {
            try {
                await addBranch(newBranch);
                setNewBranch({ name: '', address: '' });
                alert('Branch added successfully!');
            } catch (error) {
                console.error('Error adding branch:', error);
                alert('Failed to add branch. Please try again.');
            }
        }
    };

    const handleBranchUpdate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (editingBranch && editBranchForm.name && editBranchForm.address) {
            try {
                await updateBranch({ ...editingBranch, name: editBranchForm.name, address: editBranchForm.address });
                setEditingBranch(null);
                setEditBranchForm({ name: '', address: '' });
                alert('Branch updated successfully!');
            } catch (error) {
                console.error('Error updating branch:', error);
                alert('Failed to update branch. Please try again.');
            }
        }
    };

    const handleProductCatAdd = (e: React.FormEvent) => {
        e.preventDefault();
        if (newProductCat.trim()) {
            addProductCategory(newProductCat.trim());
            setNewProductCat('');
        }
    };

    const handleExpenseCatAdd = (e: React.FormEvent) => {
        e.preventDefault();
        if (newExpenseCat.trim()) {
            addExpenseCategory(newExpenseCat.trim());
            setNewExpenseCat('');
        }
    };

    const handlePaymentMethodAdd = (e: React.FormEvent) => {
        e.preventDefault();
        if (newPaymentMethod.trim()) {
            const current = appSettings.pos.paymentMethods;
            if (!current.includes(newPaymentMethod.trim())) {
                updateAppSettings('pos', { paymentMethods: [...current, newPaymentMethod.trim()] });
            }
            setNewPaymentMethod('');
        }
    };

    const removePaymentMethod = (method: string) => {
        if (confirm(`Remove payment method "${method}"?`)) {
            updateAppSettings('pos', { paymentMethods: appSettings.pos.paymentMethods.filter(m => m !== method) });
        }
    };

    const getPrintCalibration = () => (
        appSettings.pos.printCalibration || {
            labels: { offsetTopMm: 0, offsetLeftMm: 0 },
            receipt: { offsetTopMm: 0, offsetLeftMm: 0 }
        }
    );

    const updateLabelCalibration = (field: 'offsetTopMm' | 'offsetLeftMm', value: number) => {
        const calibration = getPrintCalibration();
        updateAppSettings('pos', {
            printCalibration: {
                ...calibration,
                labels: {
                    ...calibration.labels,
                    [field]: value
                }
            }
        });
    };

    const updateReceiptCalibration = (field: 'offsetTopMm' | 'offsetLeftMm', value: number) => {
        const calibration = getPrintCalibration();
        updateAppSettings('pos', {
            printCalibration: {
                ...calibration,
                receipt: {
                    ...calibration.receipt,
                    [field]: value
                }
            }
        });
    };

    const openCalibrationWindow = (html: string) => {
        const win = window.open('', '_blank', 'noopener,noreferrer');
        if (!win) {
            alert('Please allow pop-ups to use the print calibration helper.');
            return;
        }
        win.document.open();
        win.document.write(html);
        win.document.close();
        win.focus();
        window.setTimeout(() => win.print(), 250);
    };

    const printLabelCalibrationSheet = () => {
        const calibration = getPrintCalibration();
        const top = Number(calibration.labels.offsetTopMm || 0);
        const left = Number(calibration.labels.offsetLeftMm || 0);
        openCalibrationWindow(`
<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Label Calibration</title>
  <style>
    @page { size: A4; margin: 0; }
    html, body { margin: 0; padding: 0; width: 210mm; height: 297mm; font-family: Arial, sans-serif; }
    .reference {
      position: fixed;
      top: 0;
      left: 0;
      width: 210mm;
      height: 297mm;
      border: 0.3mm dashed #999;
      box-sizing: border-box;
      pointer-events: none;
    }
    .crosshair {
      position: fixed;
      top: 0;
      left: 0;
      width: 10mm;
      height: 10mm;
      border-left: 0.5mm solid #f00;
      border-top: 0.5mm solid #f00;
      box-sizing: border-box;
      pointer-events: none;
    }
    .sheet {
      position: fixed;
      top: ${top}mm;
      left: ${left}mm;
      width: 210mm;
      height: 297mm;
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      grid-template-rows: repeat(10, 1fr);
      box-sizing: border-box;
    }
    .cell {
      border: 0.25mm solid #000;
      font-size: 9px;
      padding: 1mm;
      box-sizing: border-box;
    }
    .meta {
      position: fixed;
      right: 3mm;
      top: 3mm;
      background: #fff;
      border: 0.25mm solid #000;
      padding: 1.5mm 2mm;
      font-size: 9px;
      line-height: 1.3;
    }
  </style>
</head>
<body>
  <div class="reference"></div>
  <div class="crosshair"></div>
  <div class="meta">Label Calibration<br/>Top: ${top}mm<br/>Left: ${left}mm</div>
  <div class="sheet">
    ${Array.from({ length: 30 }, (_, i) => `<div class="cell">Cell ${i + 1}<br/>T:${top} L:${left}</div>`).join('')}
  </div>
</body>
</html>`);
    };

    const printReceiptCalibrationSheet = () => {
        const calibration = getPrintCalibration();
        const top = Number(calibration.receipt.offsetTopMm || 0);
        const left = Number(calibration.receipt.offsetLeftMm || 0);
        openCalibrationWindow(`
<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Receipt Calibration</title>
  <style>
    @page { size: 80mm auto; margin: 0; }
    html, body { margin: 0; padding: 0; width: 80mm; font-family: Arial, sans-serif; }
    .origin {
      position: fixed;
      top: 0;
      left: 0;
      width: 8mm;
      height: 8mm;
      border-left: 0.5mm solid #f00;
      border-top: 0.5mm solid #f00;
      box-sizing: border-box;
    }
    .receipt {
      position: fixed;
      top: ${top}mm;
      left: ${left}mm;
      width: 80mm;
      border: 0.25mm solid #000;
      padding: 3mm;
      box-sizing: border-box;
      font-size: 10px;
      line-height: 1.4;
    }
    .line { border-top: 0.25mm dashed #000; margin: 2mm 0; }
  </style>
</head>
<body>
  <div class="origin"></div>
  <div class="receipt">
    <div style="font-weight:bold; font-size:12px; text-align:center;">Receipt Calibration</div>
    <div style="text-align:center;">Top: ${top}mm | Left: ${left}mm</div>
    <div class="line"></div>
    <div>Invoice #: CAL-001</div>
    <div>Date: ${new Date().toLocaleDateString()}</div>
    <div>Time: ${new Date().toLocaleTimeString()}</div>
    <div class="line"></div>
    <div style="display:flex;justify-content:space-between;"><span>Item A</span><span>10.00</span></div>
    <div style="display:flex;justify-content:space-between;"><span>Item B</span><span>20.00</span></div>
    <div class="line"></div>
    <div style="display:flex;justify-content:space-between;font-weight:bold;"><span>TOTAL</span><span>30.00</span></div>
  </div>
</body>
</html>`);
    };

    const handleCurrencySettingsSave = async () => {
        try {
            // Save currency settings to the financials section
            const financialsSettings = {
                currency: currencyConfig,
                // Maintain backward compatibility
                currencySymbol: currencyConfig.symbol,
                baseCurrency: currencyConfig.code
            };
            
            await updateAppSettings('financials', financialsSettings);
            alert('Currency settings updated successfully');
        } catch (error) {
            console.error('Error updating currency settings:', error);
            alert('Failed to update currency settings');
        }
    };

    const baseTabs: SettingsTab[] = ['General', 'Branches', 'POS', 'Inventory', 'Marketing', 'Connect', 'Quality', 'Storage', 'Appointments', 'Mobile', 'Offline', 'BankRecon', 'PreOrder', 'Financials', 'PubStore'];
    const tabs: SettingsTab[] = userRole === 'super-admin' ? [...baseTabs, 'Vozz'] : baseTabs;

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                
                <CompactTabs 
                  tabs={tabs.map(tab => ({ id: tab, label: tab.replace(/([A-Z])/g, ' $1').trim() }))}
                  activeTab={activeTab}
                  onTabChange={(tabId) => setActiveTab(tabId as SettingsTab)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700"
                />
            </div>
            <div className="animate-fade-in">
                
                {/* GENERAL TAB */}
                {activeTab === 'General' && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                            <h2 className="text-lg font-bold mb-4 border-b pb-2 dark:border-slate-700">Company Profile</h2>
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium mb-1">Company Name</label>
                                    <input type="text" value={companyForm.name} onChange={e => setCompanyForm({...companyForm, name: e.target.value})} className="input-field" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium mb-1">Address</label>
                                    <textarea value={companyForm.address} onChange={e => setCompanyForm({...companyForm, address: e.target.value})} className="input-field" rows={3}></textarea>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium mb-1">Phone</label>
                                        <input type="text" value={companyForm.phone} onChange={e => setCompanyForm({...companyForm, phone: e.target.value})} className="input-field" />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium mb-1">Email</label>
                                        <input type="email" value={companyForm.email} onChange={e => setCompanyForm({...companyForm, email: e.target.value})} className="input-field" />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium mb-1">Company Logo</label>
                                    <div className="flex items-center gap-4">
                                        <div className="h-16 w-16 bg-slate-100 dark:bg-slate-700 rounded-lg flex items-center justify-center overflow-hidden border border-slate-200 dark:border-slate-600">
                                            {companyForm.logo ? (
                                                <img src={companyForm.logo} alt="Logo Preview" className="h-full w-full object-contain" />
                                            ) : (
                                                <span className="text-xs text-slate-400">No Logo</span>
                                            )}
                                        </div>
                                        <div className="flex-1">
                                            <input 
                                                type="file" 
                                                ref={logoInputRef}
                                                accept="image/*"
                                                onChange={handleLogoUpload}
                                                className="hidden" 
                                            />
                                            <div className="flex gap-2">
                                                <Button 
                                                    type="default" 
                                                    size="small"
                                                    onClick={() => logoInputRef.current?.click()} 
                                                >
                                                    Upload PNG/JPG
                                                </Button>
                                                {companyForm.logo && (
                                                    <Button 
                                                        type="default" 
                                                        size="small"
                                                        danger
                                                        onClick={() => setCompanyForm(prev => ({ ...prev, logo: '' }))} 
                                                    >
                                                        Remove
                                                    </Button>
                                                )}
                                            </div>
                                            <p className="text-xs text-slate-500 mt-1">Recommended size: 200x200px PNG.</p>
                                        </div>
                                    </div>
                                </div>
<Button type="primary" onClick={handleSaveCompany} className="w-full">Save Profile</Button>
                            </div>
                        </div>

                        {/* Product Categories */}
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                            <h2 className="text-lg font-bold mb-4 border-b pb-2 dark:border-slate-700">Product Categories</h2>
                            <div className="space-y-4">
                                <form onSubmit={handleProductCatAdd} className="flex gap-2">
                                    <input 
                                        type="text" 
                                        value={newProductCat} 
                                        onChange={e => setNewProductCat(e.target.value)} 
                                        className="input-field flex-1" 
                                        placeholder="New category name"
                                    />
                                    <button type="submit" className="btn btn-primary">Add</button>
                                </form>
                                <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
                                    {productCategories.length === 0 ? (
                                        <p className="text-slate-500 text-sm">No product categories defined.</p>
                                    ) : (
                                        productCategories.map(cat => (
                                            <div key={cat} className="flex items-center bg-slate-100 dark:bg-slate-700 px-3 py-1 rounded-full text-sm">
                                                {cat}
                                                <button 
                                                    onClick={() => deleteProductCategory(cat)}
                                                    className="ml-2 text-slate-500 hover:text-red-500"
                                                >
                                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                                                    </svg>
                                                </button>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Expense Categories */}
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                            <h2 className="text-lg font-bold mb-4 border-b pb-2 dark:border-slate-700">Expense Categories</h2>
                            <div className="space-y-4">
                                <form onSubmit={handleExpenseCatAdd} className="flex gap-2">
                                    <input 
                                        type="text" 
                                        value={newExpenseCat} 
                                        onChange={e => setNewExpenseCat(e.target.value)} 
                                        className="input-field flex-1" 
                                        placeholder="New expense category"
                                    />
                                    <button type="submit" className="btn btn-primary">Add</button>
                                </form>
                                <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
                                    {expenseCategories.length === 0 ? (
                                        <p className="text-slate-500 text-sm">No expense categories defined.</p>
                                    ) : (
                                        expenseCategories.map(cat => (
                                            <div key={cat} className="flex items-center bg-slate-100 dark:bg-slate-700 px-3 py-1 rounded-full text-sm">
                                                {cat}
                                                <button 
                                                    onClick={() => deleteExpenseCategory(cat)}
                                                    className="ml-2 text-slate-500 hover:text-red-500"
                                                >
                                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                                                    </svg>
                                                </button>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* BRANCHES TAB */}
                {activeTab === 'Branches' && (
                    currentUser?.role === 'super-admin' || currentUser?.role === 'admin' || currentUser?.role === 'business-owner' ? (
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                            <h2 className="text-lg font-bold mb-4 border-b pb-2 dark:border-slate-700">Branch Management</h2>
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                <div>
                                    <h3 className="font-bold text-md mb-3">Add New Branch</h3>
                                    <form onSubmit={handleBranchAdd} className="space-y-3">
                                        <div>
                                            <label className="block text-sm font-medium mb-1">Branch Name</label>
                                            <input
                                                type="text"
                                                value={newBranch.name}
                                                onChange={e => setNewBranch({...newBranch, name: e.target.value})}
                                                className="input-field"
                                                placeholder="Main Branch"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium mb-1">Address</label>
                                            <textarea
                                                value={newBranch.address}
                                                onChange={e => setNewBranch({...newBranch, address: e.target.value})}
                                                className="input-field"
                                                placeholder="123 Business St, City, Country"
                                                rows={2}
                                            ></textarea>
                                        </div>
                                        <Button type="primary" htmlType="submit" className="w-full">Add Branch</Button>
                                    </form>
                                </div>

                                <div>
                                    <h3 className="font-bold text-md mb-3">Existing Branches</h3>
                                    {branches.length === 0 ? (
                                        <p className="text-slate-500 text-sm">No branches added yet.</p>
                                    ) : (
                                        <div className="space-y-3 max-h-96 overflow-y-auto pr-2">
                                            {editingBranch && (
                                                <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                                                    <form onSubmit={handleBranchUpdate} className="space-y-3">
                                                        <div>
                                                            <label className="block text-sm font-medium mb-1">Branch Name</label>
                                                            <input
                                                                type="text"
                                                                value={editBranchForm.name}
                                                                onChange={e => setEditBranchForm({...editBranchForm, name: e.target.value})}
                                                                className="input-field"
                                                                placeholder="Branch Name"
                                                                required
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-sm font-medium mb-1">Address</label>
                                                            <textarea
                                                                value={editBranchForm.address}
                                                                onChange={e => setEditBranchForm({...editBranchForm, address: e.target.value})}
                                                                className="input-field"
                                                                placeholder="Branch Address"
                                                                rows={2}
                                                                required
                                                            ></textarea>
                                                        </div>
                                                        <div className="flex gap-2">
                                                            <Button type="primary" size="small" htmlType="submit">Update Branch</Button>
                                                            <Button
                                                                type="default"
                                                                size="small"
                                                                onClick={() => {
                                                                    setEditingBranch(null);
                                                                    setEditBranchForm({ name: '', address: '' });
                                                                }}
                                                            >
                                                                Cancel
                                                            </Button>
                                                        </div>
                                                    </form>
                                                </div>
                                            )}
                                            {branches.map(branch => (
                                                !editingBranch || editingBranch.id !== branch.id ? (
                                                    <div key={branch.id} className="p-3 bg-slate-50 dark:bg-slate-700/30 rounded-lg border border-slate-200 dark:border-slate-600">
                                                        <div className="flex justify-between items-start">
                                                            <div>
                                                                <h4 className="font-bold">{branch.name}</h4>
                                                                <p className="text-sm text-slate-600 dark:text-slate-300">{branch.address}</p>
                                                            </div>
                                                            <div className="flex gap-2">
                                                                <button
                                                                    onClick={() => {
                                                                        setEditingBranch(branch);
                                                                        setEditBranchForm({ name: branch.name, address: branch.address });
                                                                    }}
                                                                    className="text-blue-500 hover:text-blue-700"
                                                                >
                                                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                                                        <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                                                                    </svg>
                                                                </button>
                                                                <button
                                                                    onClick={async () => {
                                                                        if (confirm(`Delete branch "${branch.name}"?`)) {
                                                                            try {
                                                                                await deleteBranch(branch.id);
                                                                                alert('Branch deleted successfully!');
                                                                            } catch (error) {
                                                                                console.error('Error deleting branch:', error);
                                                                                alert('Failed to delete branch. Please try again.');
                                                                            }
                                                                        }
                                                                    }}
                                                                    className="text-red-500 hover:text-red-700"
                                                                >
                                                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                                                        <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                                                                    </svg>
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                ) : null
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Social Links per Branch */}
                            <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-700">
                                <h3 className="font-bold text-md mb-3">Social Media Links per Branch</h3>
                                <p className="text-sm text-slate-500 mb-4">Manage social media links for each branch (displayed in public store footer)</p>
                                
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mb-4">
                                    {branches.map(branch => (
                                        <button
                                            key={branch.id}
                                            onClick={() => {
                                                setSelectedBranchForSocial(branch.id);
                                                setEditingBranchSocialLinks(branch.socialLinks || []);
                                            }}
                                            className={`p-3 rounded-lg border text-left transition-all ${
                                                selectedBranchForSocial === branch.id
                                                    ? 'border-primary bg-primary/10'
                                                    : 'border-slate-200 dark:border-slate-700 hover:border-primary/50'
                                            }`}
                                        >
                                            <div className="font-medium text-sm">{branch.name}</div>
                                            <div className="text-xs text-slate-500">
                                                {branch.socialLinks?.length || 0} links
                                            </div>
                                        </button>
                                    ))}
                                </div>

                                {selectedBranchForSocial && (
                                    <div className="bg-slate-50 dark:bg-slate-700/50 p-4 rounded-lg">
                                        <div className="flex justify-between items-center mb-3">
                                            <h4 className="font-medium">
                                                Social Links for {branches.find(b => b.id === selectedBranchForSocial)?.name}
                                            </h4>
                                            <Button 
                                                size="small" 
                                                onClick={async () => {
                                                    const branch = branches.find(b => b.id === selectedBranchForSocial);
                                                    if (branch) {
                                                        await updateBranch({
                                                            ...branch,
                                                            socialLinks: editingBranchSocialLinks
                                                        });
                                                        // Refresh the editing state with the latest data from store
                                                        const updatedBranch = store.branches.find(b => b.id === selectedBranchForSocial);
                                                        if (updatedBranch) {
                                                            setEditingBranchSocialLinks(updatedBranch.socialLinks || []);
                                                        }
                                                        alert('Social links saved!');
                                                    }
                                                }}
                                            >
                                                Save
                                            </Button>
                                        </div>
                                        <SocialLinksManager 
                                            socialLinks={editingBranchSocialLinks} 
                                            onUpdate={(links) => setEditingBranchSocialLinks(links)}
                                            showSaveButton={false}
                                        />
                                    </div>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                            <p className="text-slate-500 text-center">You don't have permission to manage branches.</p>
                        </div>
                    )
                )}

                {/* POS & FINANCE TAB */}
                {activeTab === 'POS' && (
                    <div className="space-y-6">
                        {/* Payment Methods */}
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                            <h2 className="text-lg font-bold mb-4 border-b pb-2 dark:border-slate-700">Payment Methods</h2>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <h3 className="font-bold text-md mb-3">Add New Payment Method</h3>
                                    <form onSubmit={handlePaymentMethodAdd} className="flex gap-2">
                                        <input 
                                            type="text" 
                                            value={newPaymentMethod} 
                                            onChange={e => setNewPaymentMethod(e.target.value)} 
                                            className="input-field flex-1" 
                                            placeholder="e.g. Cash, Credit Card, PayPal"
                                        />
                                        <button type="submit" className="btn btn-primary">Add</button>
                                    </form>
                                </div>
                                
                                <div>
                                    <h3 className="font-bold text-md mb-3">Active Payment Methods</h3>
                                    {appSettings.pos.paymentMethods.length === 0 ? (
                                        <p className="text-slate-500 text-sm">No payment methods configured.</p>
                                    ) : (
                                        <div className="flex flex-wrap gap-2">
                                            {appSettings.pos.paymentMethods.map(method => (
                                                <div key={method} className="flex items-center bg-slate-100 dark:bg-slate-700 px-3 py-1 rounded-full text-sm">
                                                    {method}
                                                    <button 
                                                        onClick={() => removePaymentMethod(method)}
                                                        className="ml-2 text-slate-500 hover:text-red-500"
                                                    >
                                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                                                        </svg>
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Tax Settings */}
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                            <h2 className="text-lg font-bold mb-4 border-b pb-2 dark:border-slate-700">Tax Configuration</h2>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label className="block text-sm font-medium mb-1">Default Tax Rate (%)</label>
                                    <input 
                                        type="number" 
                                        min="0" 
                                        max="100" 
                                        step="0.01"
                                        value={appSettings.pos.defaultTaxRate} 
                                        onChange={e => updateAppSettings('pos', { defaultTaxRate: parseFloat(e.target.value) })} 
                                        className="input-field" 
                                    />
                                    <p className="text-xs text-slate-500 mt-1">Applied to all products unless overridden</p>
                                </div>
                                

                            </div>
                        </div>

                        {/* Receipt Settings */}
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                            <h2 className="text-lg font-bold mb-4 border-b pb-2 dark:border-slate-700">Receipt Settings</h2>
                            <div className="space-y-4">
                                {/* Paper Size Selection */}
                                <div>
                                    <label className="block text-sm font-medium mb-1">Receipt Paper Size</label>
                                    <select 
                                        value={appSettings.pos.receiptPaperSize || '80mm'} 
                                        onChange={e => updateAppSettings('pos', { receiptPaperSize: e.target.value as '80mm' | 'A4' })} 
                                        className="input-field"
                                    >
                                        <option value="80mm">80mm Thermal Receipt</option>
                                        <option value="A4">A4 Standard Paper</option>
                                    </select>
                                    <p className="text-xs text-slate-500 mt-1">Choose receipt paper format for printing</p>
                                </div>
                                
                                {/* Receipt Logo Upload */}
                                <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-4">
                                    <label className="block text-sm font-medium mb-2">Receipt Logo</label>
                                    <div className="flex items-center gap-4">
                                        <div className="w-20 h-20 bg-slate-100 dark:bg-slate-700 rounded-lg flex items-center justify-center overflow-hidden border border-slate-200 dark:border-slate-600">
                                            {appSettings.pos.receiptLogo ? (
                                                <img src={appSettings.pos.receiptLogo} alt="Receipt Logo" className="w-full h-full object-contain" />
                                            ) : (
                                                <span className="text-xs text-slate-400">No Logo</span>
                                            )}
                                        </div>
                                        <div className="flex-1">
                                            <input 
                                                type="file" 
                                                ref={receiptLogoInputRef}
                                                accept="image/*"
                                                onChange={handleReceiptLogoUpload}
                                                className="hidden" 
                                            />
                                            <div className="flex gap-2">
                                                <Button 
                                                    type="default" 
                                                    size="small"
                                                    onClick={() => receiptLogoInputRef.current?.click()} 
                                                >
                                                    Upload PNG/JPG
                                                </Button>
                                                {appSettings.pos.receiptLogo && (
                                                    <Button 
                                                        type="default" 
                                                        size="small"
                                                        danger
                                                        onClick={() => updateAppSettings('pos', { receiptLogo: '' })} 
                                                    >
                                                        Remove
                                                    </Button>
                                                )}
                                            </div>
                                            <p className="text-xs text-slate-500 mt-1">Logo displayed on receipts</p>
                                        </div>
                                    </div>
                                </div>
                                
                                {/* Receipt Footer Image Upload */}
                                <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-4">
                                    <label className="block text-sm font-medium mb-2">Receipt Footer Image</label>
                                    <div className="flex items-center gap-4">
                                        <div className="w-32 h-16 bg-slate-100 dark:bg-slate-700 rounded-lg flex items-center justify-center overflow-hidden border border-slate-200 dark:border-slate-600">
                                            {appSettings.pos.receiptFooterImage ? (
                                                <img src={appSettings.pos.receiptFooterImage} alt="Receipt Footer" className="w-full h-full object-contain" />
                                            ) : (
                                                <span className="text-xs text-slate-400">No Image</span>
                                            )}
                                        </div>
                                        <div className="flex-1">
                                            <input 
                                                type="file" 
                                                ref={receiptFooterImageInputRef}
                                                accept="image/*"
                                                onChange={handleReceiptFooterImageUpload}
                                                className="hidden" 
                                            />
                                            <div className="flex gap-2">
                                                <Button 
                                                    type="default" 
                                                    size="small"
                                                    onClick={() => receiptFooterImageInputRef.current?.click()} 
                                                >
                                                    Upload PNG/JPG
                                                </Button>
                                                {appSettings.pos.receiptFooterImage && (
                                                    <Button 
                                                        type="default" 
                                                        size="small"
                                                        danger
                                                        onClick={() => updateAppSettings('pos', { receiptFooterImage: '' })} 
                                                    >
                                                        Remove
                                                    </Button>
                                                )}
                                            </div>
                                            <p className="text-xs text-slate-500 mt-1">Image shown at bottom of receipts (fits paper width)</p>
                                        </div>
                                    </div>
                                </div>
                                
                                {/* Header and Footer Text */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium mb-1">Receipt Company Name</label>
                                        <input 
                                            type="text" 
                                            value={appSettings.pos.receiptCompanyName || ''} 
                                            onChange={e => updateAppSettings('pos', { receiptCompanyName: e.target.value })} 
                                            className="input-field" 
                                            placeholder={companyInfo.name || 'Use company profile name'}
                                        />
                                        <p className="text-xs text-slate-500 mt-1">Leave blank to use the company name from General settings</p>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium mb-1">Invoice Header Text</label>
                                        <input 
                                            type="text" 
                                            value={appSettings.pos.invoiceHeaderText || ''} 
                                            onChange={e => updateAppSettings('pos', { invoiceHeaderText: e.target.value })} 
                                            className="input-field" 
                                            placeholder="Receipt"
                                        />
                                        <p className="text-xs text-slate-500 mt-1">Custom header text (leave blank for default)</p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium mb-1">Invoice Footer Text</label>
                                        <input 
                                            type="text" 
                                            value={appSettings.pos.invoiceFooterText || 'Thank you for shopping!'} 
                                            onChange={e => updateAppSettings('pos', { invoiceFooterText: e.target.value })} 
                                            className="input-field" 
                                            placeholder="Thank you for shopping!"
                                        />
                                        <p className="text-xs text-slate-500 mt-1">Custom footer text</p>
                                    </div>
                                </div>
                                
                                {/* Terms and Conditions */}
                                <div>
                                    <label className="block text-sm font-medium mb-1">Terms & Conditions</label>
                                    <textarea 
                                        value={appSettings.pos.termsAndConditions || ''} 
                                        onChange={e => updateAppSettings('pos', { termsAndConditions: e.target.value })} 
                                        className="input-field" 
                                        rows={3}
                                        placeholder="All sales are final. No returns or exchanges after 30 days."
                                    ></textarea>
                                    <p className="text-xs text-slate-500 mt-1">Displayed at bottom of receipts</p>
                                </div>
                                
                                {/* Display Options */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <h3 className="font-bold text-sm">Show Company Logo</h3>
                                            <p className="text-xs text-slate-500">Display logo on receipts</p>
                                        </div>
                                        <label className="relative inline-flex items-center cursor-pointer">
                                            <input 
                                                type="checkbox" 
                                                className="sr-only peer" 
                                                checked={appSettings.pos.showLogo ?? true} 
                                                onChange={e => updateAppSettings('pos', { showLogo: e.target.checked })} 
                                            />
                                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                        </label>
                                    </div>
                                    
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <h3 className="font-bold text-sm">Show Staff Name</h3>
                                            <p className="text-xs text-slate-500">Display cashier/staff name</p>
                                        </div>
                                        <label className="relative inline-flex items-center cursor-pointer">
                                            <input 
                                                type="checkbox" 
                                                className="sr-only peer" 
                                                checked={appSettings.pos.showStaffName ?? true} 
                                                onChange={e => updateAppSettings('pos', { showStaffName: e.target.checked })} 
                                            />
                                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                        </label>
                                    </div>
                                    
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <h3 className="font-bold text-sm">Show Barcode</h3>
                                            <p className="text-xs text-slate-500">Print barcode with transaction ID</p>
                                        </div>
                                        <label className="relative inline-flex items-center cursor-pointer">
                                            <input 
                                                type="checkbox" 
                                                className="sr-only peer" 
                                                checked={appSettings.pos.showBarcode ?? true} 
                                                onChange={e => updateAppSettings('pos', { showBarcode: e.target.checked })} 
                                            />
                                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                        </label>
                                    </div>
                                </div>
                                
                                {/* Advanced Receipt Options */}
                                <div className="border-t border-slate-200 dark:border-slate-700 pt-4">
                                    <h3 className="font-bold text-sm mb-3">Advanced Receipt Options</h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <h4 className="font-medium text-sm">Show Discounts</h4>
                                                <p className="text-xs text-slate-500">Display discount information</p>
                                            </div>
                                            <label className="relative inline-flex items-center cursor-pointer">
                                                <input 
                                                    type="checkbox" 
                                                    className="sr-only peer" 
                                                    checked={appSettings.pos.showDiscounts ?? true} 
                                                    onChange={e => updateAppSettings('pos', { showDiscounts: e.target.checked })} 
                                                />
                                                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                            </label>
                                        </div>
                                        
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <h4 className="font-medium text-sm">Show Tax Breakdown</h4>
                                                <p className="text-xs text-slate-500">Display tax calculation details</p>
                                            </div>
                                            <label className="relative inline-flex items-center cursor-pointer">
                                                <input 
                                                    type="checkbox" 
                                                    className="sr-only peer" 
                                                    checked={appSettings.pos.showTaxBreakdown ?? true} 
                                                    onChange={e => updateAppSettings('pos', { showTaxBreakdown: e.target.checked })} 
                                                />
                                                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                            </label>
                                        </div>
                                        
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <h4 className="font-medium text-sm">Show Item SKU</h4>
                                                <p className="text-xs text-slate-500">Display product SKU codes</p>
                                            </div>
                                            <label className="relative inline-flex items-center cursor-pointer">
                                                <input 
                                                    type="checkbox" 
                                                    className="sr-only peer" 
                                                    checked={appSettings.pos.showItemSKU ?? true} 
                                                    onChange={e => updateAppSettings('pos', { showItemSKU: e.target.checked })} 
                                                />
                                                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                            </label>
                                        </div>
                                        
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <h4 className="font-medium text-sm">Show Item Warranty</h4>
                                                <p className="text-xs text-slate-500">Display warranty information</p>
                                            </div>
                                            <label className="relative inline-flex items-center cursor-pointer">
                                                <input 
                                                    type="checkbox" 
                                                    className="sr-only peer" 
                                                    checked={appSettings.pos.showItemWarranty ?? true} 
                                                    onChange={e => updateAppSettings('pos', { showItemWarranty: e.target.checked })} 
                                                />
                                                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                            </label>
                                        </div>
                                    </div>
                                </div>
                                
                                {/* Custom Messages */}
                                <div className="border-t border-slate-200 dark:border-slate-700 pt-4">
                                    <h3 className="font-bold text-sm mb-3">Custom Messages</h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm font-medium mb-1">Receipt Header Message</label>
                                            <input 
                                                type="text" 
                                                value={appSettings.pos.receiptHeaderMessage || ''} 
                                                onChange={e => updateAppSettings('pos', { receiptHeaderMessage: e.target.value })} 
                                                className="input-field" 
                                                placeholder="Special promotion message"
                                            />
                                            <p className="text-xs text-slate-500 mt-1">Message shown at receipt top</p>
                                        </div>
                                        
                                        <div>
                                            <label className="block text-sm font-medium mb-1">Receipt Footer Message</label>
                                            <input 
                                                type="text" 
                                                value={appSettings.pos.receiptFooterMessage || ''} 
                                                onChange={e => updateAppSettings('pos', { receiptFooterMessage: e.target.value })} 
                                                className="input-field" 
                                                placeholder="Thank you for your business!"
                                            />
                                            <p className="text-xs text-slate-500 mt-1">Message shown at receipt bottom</p>
                                        </div>
                                    </div>
                                    
                                    <div className="flex items-center justify-between mt-4">
                                        <div>
                                            <h4 className="font-medium text-sm">Show Promotional Message</h4>
                                            <p className="text-xs text-slate-500">Display promotional content</p>
                                        </div>
                                        <label className="relative inline-flex items-center cursor-pointer">
                                            <input 
                                                type="checkbox" 
                                                className="sr-only peer" 
                                                checked={appSettings.pos.showPromotionalMessage || false} 
                                                onChange={e => updateAppSettings('pos', { showPromotionalMessage: e.target.checked })} 
                                            />
                                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                        </label>
                                    </div>
                                    
                                    {appSettings.pos.showPromotionalMessage && (
                                        <div className="mt-3">
                                            <label className="block text-sm font-medium mb-1">Promotional Message</label>
                                            <textarea 
                                                value={appSettings.pos.promotionalMessage || ''} 
                                                onChange={e => updateAppSettings('pos', { promotionalMessage: e.target.value })} 
                                                className="input-field" 
                                                rows={2}
                                                placeholder="Visit our website for amazing deals!"
                                            ></textarea>
                                        </div>
                                    )}
                                </div>
                                
                                {/* Legacy Receipt Settings */}
                                <div className="border-t border-slate-200 dark:border-slate-700 pt-4">
                                    <h3 className="font-bold text-sm mb-3">Printing Settings</h3>
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <h4 className="font-medium text-sm">Print Receipts Automatically</h4>
                                            <p className="text-xs text-slate-500">Enable automatic printing after each transaction</p>
                                        </div>
                                        <label className="relative inline-flex items-center cursor-pointer">
                                            <input 
                                                type="checkbox" 
                                                className="sr-only peer" 
                                                checked={appSettings.pos.receipts?.autoPrint || false} 
                                                onChange={e => updateAppSettings('pos', { receipts: { ...(appSettings.pos.receipts || { autoPrint: false, includeCustomerDetails: true, footerMessage: '' }), autoPrint: e.target.checked }})} 
                                            />
                                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                        </label>
                                    </div>
                                    
                                    <div className="flex items-center justify-between mt-4">
                                        <div>
                                            <h4 className="font-medium text-sm">Include Customer Details</h4>
                                            <p className="text-xs text-slate-500">Show customer information on receipts</p>
                                        </div>
                                        <label className="relative inline-flex items-center cursor-pointer">
                                            <input 
                                                type="checkbox" 
                                                className="sr-only peer" 
                                                checked={appSettings.pos.receipts?.includeCustomerDetails || true} 
                                                onChange={e => updateAppSettings('pos', { receipts: { ...(appSettings.pos.receipts || { autoPrint: false, includeCustomerDetails: true, footerMessage: '' }), includeCustomerDetails: e.target.checked }})} 
                                            />
                                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                        </label>
                                    </div>
                                    
                                    <div className="mt-4">
                                        <label className="block text-sm font-medium mb-1">Legacy Footer Message</label>
                                        <textarea 
                                            value={appSettings.pos.receipts?.footerMessage || ''} 
                                            onChange={e => updateAppSettings('pos', { receipts: { ...(appSettings.pos.receipts || { autoPrint: false, includeCustomerDetails: true, footerMessage: '' }), footerMessage: e.target.value }})} 
                                            className="input-field" 
                                            rows={2}
                                            placeholder="Thank you for your business!"
                                        ></textarea>
                                        <p className="text-xs text-slate-500 mt-1">Additional footer message (legacy setting)</p>
                                    </div>
                                </div>

                                {/* Print Calibration Helper */}
                                <div className="border-t border-slate-200 dark:border-slate-700 pt-4">
                                    <h3 className="font-bold text-sm mb-3">Print Calibration Helper</h3>
                                    <p className="text-xs text-slate-500 mb-4">
                                        Adjust offsets in mm to align actual printer output with your paper/label template.
                                    </p>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-4">
                                            <h4 className="font-semibold mb-3">Label Sheet (Inventory {'>'} Labels)</h4>
                                            <div className="grid grid-cols-2 gap-3">
                                                <div>
                                                    <label className="block text-xs font-medium mb-1">Top Offset (mm)</label>
                                                    <input
                                                        type="number"
                                                        step="0.1"
                                                        min="-20"
                                                        max="20"
                                                        value={appSettings.pos.printCalibration?.labels?.offsetTopMm ?? 0}
                                                        onChange={e => updateLabelCalibration('offsetTopMm', Number(e.target.value) || 0)}
                                                        className="input-field"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-medium mb-1">Left Offset (mm)</label>
                                                    <input
                                                        type="number"
                                                        step="0.1"
                                                        min="-20"
                                                        max="20"
                                                        value={appSettings.pos.printCalibration?.labels?.offsetLeftMm ?? 0}
                                                        onChange={e => updateLabelCalibration('offsetLeftMm', Number(e.target.value) || 0)}
                                                        className="input-field"
                                                    />
                                                </div>
                                            </div>
                                            <button type="button" onClick={printLabelCalibrationSheet} className="btn btn-secondary mt-3 w-full">
                                                Print Label Calibration Sheet
                                            </button>
                                        </div>

                                        <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-4">
                                            <h4 className="font-semibold mb-3">Receipt/Invoice (POS Print)</h4>
                                            <div className="grid grid-cols-2 gap-3">
                                                <div>
                                                    <label className="block text-xs font-medium mb-1">Top Offset (mm)</label>
                                                    <input
                                                        type="number"
                                                        step="0.1"
                                                        min="-20"
                                                        max="20"
                                                        value={appSettings.pos.printCalibration?.receipt?.offsetTopMm ?? 0}
                                                        onChange={e => updateReceiptCalibration('offsetTopMm', Number(e.target.value) || 0)}
                                                        className="input-field"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-medium mb-1">Left Offset (mm)</label>
                                                    <input
                                                        type="number"
                                                        step="0.1"
                                                        min="-20"
                                                        max="20"
                                                        value={appSettings.pos.printCalibration?.receipt?.offsetLeftMm ?? 0}
                                                        onChange={e => updateReceiptCalibration('offsetLeftMm', Number(e.target.value) || 0)}
                                                        className="input-field"
                                                    />
                                                </div>
                                            </div>
                                            <button type="button" onClick={printReceiptCalibrationSheet} className="btn btn-secondary mt-3 w-full">
                                                Print Receipt Calibration Sheet
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* INVENTORY TAB */}
                {activeTab === 'Inventory' && (
                    <div className="space-y-6">
                        {/* Stock Alerts */}
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                            <h2 className="text-lg font-bold mb-4 border-b pb-2 dark:border-slate-700">Stock Alert Thresholds</h2>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div>
                                    <label className="block text-sm font-medium mb-1">Low Stock Alert</label>
                                    <input 
                                        type="number" 
                                        min="0" 
                                        value={appSettings.inventory.lowStockThreshold || 5} 
                                        onChange={e => updateAppSettings('inventory', { lowStockThreshold: parseInt(e.target.value) })} 
                                        className="input-field" 
                                    />
                                    <p className="text-xs text-slate-500 mt-1">Items below this quantity trigger alerts</p>
                                </div>
                                
                                <div>
                                    <label className="block text-sm font-medium mb-1">Reorder Point</label>
                                    <input 
                                        type="number" 
                                        min="0" 
                                        value={appSettings.inventory.reorderPoint || 10} 
                                        onChange={e => updateAppSettings('inventory', { reorderPoint: parseInt(e.target.value) })} 
                                        className="input-field" 
                                    />
                                    <p className="text-xs text-slate-500 mt-1">Trigger purchase orders when stock falls below</p>
                                </div>
                                
                                <div>
                                    <label className="block text-sm font-medium mb-1">Overstock Threshold</label>
                                    <input 
                                        type="number" 
                                        min="0" 
                                        value={appSettings.inventory.overstockThreshold || 100} 
                                        onChange={e => updateAppSettings('inventory', { overstockThreshold: parseInt(e.target.value) })} 
                                        className="input-field" 
                                    />
                                    <p className="text-xs text-slate-500 mt-1">Alert when stock exceeds this amount</p>
                                </div>
                            </div>
                        </div>

                        {/* Stock Behavior */}
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                            <h2 className="text-lg font-bold mb-4 border-b pb-2 dark:border-slate-700">Stock Behavior</h2>
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h3 className="font-bold text-sm">Allow Negative Stock</h3>
                                        <p className="text-xs text-slate-500">Show products with zero or negative stock in POS</p>
                                    </div>
                                    <label className="relative inline-flex items-center cursor-pointer">
                                        <input 
                                            type="checkbox" 
                                            className="sr-only peer" 
                                            checked={appSettings.inventory.enableNegativeStock || false} 
                                            onChange={e => updateAppSettings('inventory', { enableNegativeStock: e.target.checked })} 
                                        />
                                        <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                    </label>
                                </div>
                                <p className="text-xs text-slate-500">
                                    {appSettings.inventory.enableNegativeStock 
                                        ? "⚠️ Products with zero/negative stock will be visible in POS. Use caution when enabling this in production." 
                                        : "ℹ️ Only products with positive stock will be shown in POS. Recommended for most businesses."}
                                </p>
                            </div>
                        </div>

                        {/* Barcode Settings */}
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                            <h2 className="text-lg font-bold mb-4 border-b pb-2 dark:border-slate-700">Barcode Configuration</h2>
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h3 className="font-bold text-sm">Auto-generate Barcodes</h3>
                                        <p className="text-xs text-slate-500">Create barcodes automatically for new products</p>
                                    </div>
                                    <label className="relative inline-flex items-center cursor-pointer">
                                        <input 
                                            type="checkbox" 
                                            className="sr-only peer" 
                                            checked={appSettings.inventory.barcode?.autoGenerate || false} 
                                            onChange={e => updateAppSettings('inventory', { barcode: { ...(appSettings.inventory.barcode || { autoGenerate: false, prefix: 'PROD', format: 'CODE128' }), autoGenerate: e.target.checked }})} 
                                        />
                                        <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                    </label>
                                </div>
                                
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium mb-1">Barcode Prefix</label>
                                        <input 
                                            type="text" 
                                            value={appSettings.inventory.barcode?.prefix || 'PROD'} 
                                            onChange={e => updateAppSettings('inventory', { barcode: { ...(appSettings.inventory.barcode || { autoGenerate: true, prefix: 'PROD', format: 'CODE128' }), prefix: e.target.value }})} 
                                            className="input-field" 
                                            placeholder="PROD"
                                        />
                                        <p className="text-xs text-slate-500 mt-1">Prefix for auto-generated barcodes</p>
                                    </div>
                                    
                                    <div>
                                        <label className="block text-sm font-medium mb-1">Barcode Format</label>
                                        <select 
                                            value={appSettings.inventory.barcode?.format || 'CODE128'} 
                                            onChange={e => updateAppSettings('inventory', { barcode: { ...(appSettings.inventory.barcode || { autoGenerate: true, prefix: 'PROD', format: 'CODE128' }), format: e.target.value as any }})} 
                                            className="input-field"
                                        >
                                            <option value="CODE128">CODE128</option>
                                            <option value="CODE39">CODE39</option>
                                            <option value="EAN13">EAN13</option>
                                            <option value="UPC">UPC</option>
                                            <option value="QR">QR Code</option>
                                        </select>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Supplier Settings */}
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                            <h2 className="text-lg font-bold mb-4 border-b pb-2 dark:border-slate-700">Supplier Management</h2>
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h3 className="font-bold text-sm">Require Supplier for Purchases</h3>
                                        <p className="text-xs text-slate-500">Mandatory supplier selection for purchase orders</p>
                                    </div>
                                    <label className="relative inline-flex items-center cursor-pointer">
                                        <input 
                                            type="checkbox" 
                                            className="sr-only peer" 
                                            checked={appSettings.inventory.supplier?.required || false} 
                                            onChange={e => updateAppSettings('inventory', { supplier: { ...(appSettings.inventory.supplier || { required: false, autoCreate: true }), required: e.target.checked }})} 
                                        />
                                        <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                    </label>
                                </div>
                                
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h3 className="font-bold text-sm">Auto-create Suppliers</h3>
                                        <p className="text-xs text-slate-500">Create new suppliers from purchase orders</p>
                                    </div>
                                    <label className="relative inline-flex items-center cursor-pointer">
                                        <input 
                                            type="checkbox" 
                                            className="sr-only peer" 
                                            checked={appSettings.inventory.supplier?.autoCreate || true} 
                                            onChange={e => updateAppSettings('inventory', { supplier: { ...(appSettings.inventory.supplier || { required: false, autoCreate: true }), autoCreate: e.target.checked }})} 
                                        />
                                        <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                    </label>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* MARKETING TAB */}
                {activeTab === 'Marketing' && (
                    <div className="space-y-6">
                        {/* Loyalty Program */}
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                            <h2 className="text-lg font-bold mb-4 border-b pb-2 dark:border-slate-700">Loyalty Program</h2>
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h3 className="font-bold text-sm">Enable Loyalty Program</h3>
                                        <p className="text-xs text-slate-500">Reward customers for repeat purchases</p>
                                    </div>
                                    <label className="relative inline-flex items-center cursor-pointer">
                                        <input 
                                            type="checkbox" 
                                            className="sr-only peer" 
                                            checked={appSettings.marketing.loyalty?.enabled || false} 
                                            onChange={e => updateAppSettings('marketing', { loyalty: { ...(appSettings.marketing.loyalty || { enabled: false, pointsPerDollar: 1, redemptionRate: 0.01, welcomeBonus: 100, tierThresholds: { bronze: 0, silver: 1000, gold: 2500, platinum: 5000 }, tierBenefits: { bronze: ['Basic Discounts'], silver: ['10% Off', 'Early Access Sales'], gold: ['15% Off', 'Free Shipping', 'Priority Support'], platinum: ['20% Off', 'Free Shipping', 'VIP Support', 'Exclusive Events'] }, expirationDays: 365 }), enabled: e.target.checked }})} 
                                        />
                                        <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                    </label>
                                </div>
                                
                                {appSettings.marketing.loyalty.enabled && (
                                    <>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-sm font-medium mb-1">Points per Dollar Spent</label>
                                                <input 
                                                    type="number" 
                                                    min="0" 
                                                    step="0.1"
                                                    value={appSettings.marketing.loyalty?.pointsPerDollar || 1} 
                                                    onChange={e => updateAppSettings('marketing', { loyalty: { ...(appSettings.marketing.loyalty || { enabled: true, pointsPerDollar: 1, redemptionRate: 0.01, welcomeBonus: 100, tierThresholds: { bronze: 0, silver: 1000, gold: 2500, platinum: 5000 }, tierBenefits: { bronze: ['Basic Discounts'], silver: ['10% Off', 'Early Access Sales'], gold: ['15% Off', 'Free Shipping', 'Priority Support'], platinum: ['20% Off', 'Free Shipping', 'VIP Support', 'Exclusive Events'] }, expirationDays: 365 }), pointsPerDollar: parseFloat(e.target.value) }})} 
                                                    className="input-field" 
                                                />
                                            </div>
                                            
                                            <div>
                                                <label className="block text-sm font-medium mb-1">Redemption Rate</label>
                                                <input 
                                                    type="number" 
                                                    min="0" 
                                                    step="0.01"
                                                    value={appSettings.marketing.loyalty?.redemptionRate || 0.01} 
                                                    onChange={e => updateAppSettings('marketing', { loyalty: { ...(appSettings.marketing.loyalty || { enabled: true, pointsPerDollar: 1, redemptionRate: 0.01, welcomeBonus: 100, tierThresholds: { bronze: 0, silver: 1000, gold: 2500, platinum: 5000 }, tierBenefits: { bronze: ['Basic Discounts'], silver: ['10% Off', 'Early Access Sales'], gold: ['15% Off', 'Free Shipping', 'Priority Support'], platinum: ['20% Off', 'Free Shipping', 'VIP Support', 'Exclusive Events'] }, expirationDays: 365 }), redemptionRate: parseFloat(e.target.value) }})} 
                                                    className="input-field" 
                                                    placeholder="e.g. 0.01 = 1 cent per point"
                                                />
                                            </div>
                                        </div>
                                        
                                        <div>
                                            <label className="block text-sm font-medium mb-1">Welcome Bonus Points</label>
                                            <input 
                                                type="number" 
                                                min="0" 
                                                value={appSettings.marketing.loyalty?.welcomeBonus || 100} 
                                                onChange={e => updateAppSettings('marketing', { loyalty: { ...(appSettings.marketing.loyalty || { enabled: true, pointsPerDollar: 1, redemptionRate: 0.01, welcomeBonus: 100, tierThresholds: { bronze: 0, silver: 1000, gold: 2500, platinum: 5000 }, tierBenefits: { bronze: ['Basic Discounts'], silver: ['10% Off', 'Early Access Sales'], gold: ['15% Off', 'Free Shipping', 'Priority Support'], platinum: ['20% Off', 'Free Shipping', 'VIP Support', 'Exclusive Events'] }, expirationDays: 365 }), welcomeBonus: parseInt(e.target.value) }})} 
                                                className="input-field" 
                                            />
                                            <p className="text-xs text-slate-500 mt-1">Points awarded to new members</p>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>

                        {/* Promotions */}
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                            <h2 className="text-lg font-bold mb-4 border-b pb-2 dark:border-slate-700">Promotional Campaigns</h2>
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h3 className="font-bold text-sm">Enable Automatic Discounts</h3>
                                        <p className="text-xs text-slate-500">Apply discounts based on cart rules</p>
                                    </div>
                                    <label className="relative inline-flex items-center cursor-pointer">
                                        <input 
                                            type="checkbox" 
                                            className="sr-only peer" 
                                            checked={appSettings.marketing.promotions?.enabled || false} 
                                            onChange={e => updateAppSettings('marketing', { promotions: { ...(appSettings.marketing.promotions || { enabled: false, minCartValue: 50, discountPercent: 10, stackWithLoyalty: true }), enabled: e.target.checked }})} 
                                        />
                                        <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                    </label>
                                </div>
                                
                                {appSettings.marketing.promotions.enabled && (
                                    <>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-sm font-medium mb-1">Minimum Cart Value</label>
                                                <input 
                                                    type="number" 
                                                    min="0" 
                                                    step="0.01"
                                                    value={appSettings.marketing.promotions?.minCartValue || 50} 
                                                    onChange={e => updateAppSettings('marketing', { promotions: { ...(appSettings.marketing.promotions || { enabled: true, minCartValue: 50, discountPercent: 10, stackWithLoyalty: true }), minCartValue: parseFloat(e.target.value) }})} 
                                                    className="input-field" 
                                                    placeholder="e.g. 50.00"
                                                />
                                                <p className="text-xs text-slate-500 mt-1">Minimum purchase for discount eligibility</p>
                                            </div>
                                            
                                            <div>
                                                <label className="block text-sm font-medium mb-1">Discount Percentage</label>
                                                <input 
                                                    type="number" 
                                                    min="0" 
                                                    max="100"
                                                    value={appSettings.marketing.promotions?.discountPercent || 10} 
                                                    onChange={e => updateAppSettings('marketing', { promotions: { ...(appSettings.marketing.promotions || { enabled: true, minCartValue: 50, discountPercent: 10, stackWithLoyalty: true }), discountPercent: parseFloat(e.target.value) }})} 
                                                    className="input-field" 
                                                    placeholder="e.g. 10"
                                                />
                                            </div>
                                        </div>
                                        
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <h3 className="font-bold text-sm">Stack with Loyalty Points</h3>
                                                <p className="text-xs text-slate-500">Allow combining discounts with loyalty redemptions</p>
                                            </div>
                                            <label className="relative inline-flex items-center cursor-pointer">
                                                <input 
                                                    type="checkbox" 
                                                    className="sr-only peer" 
                                                    checked={appSettings.marketing.promotions?.stackWithLoyalty || true} 
                                                    onChange={e => updateAppSettings('marketing', { promotions: { ...(appSettings.marketing.promotions || { enabled: true, minCartValue: 50, discountPercent: 10, stackWithLoyalty: true }), stackWithLoyalty: e.target.checked }})} 
                                                />
                                                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                            </label>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>

                        {/* Email Marketing */}
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                            <h2 className="text-lg font-bold mb-4 border-b pb-2 dark:border-slate-700">Email Marketing</h2>
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h3 className="font-bold text-sm">Enable Newsletter Signup</h3>
                                        <p className="text-xs text-slate-500">Collect customer emails for marketing campaigns</p>
                                    </div>
                                    <label className="relative inline-flex items-center cursor-pointer">
                                        <input 
                                            type="checkbox" 
                                            className="sr-only peer" 
                                            checked={appSettings.marketing.email?.enabled || false} 
                                            onChange={e => updateAppSettings('marketing', { email: { ...(appSettings.marketing.email || { enabled: false, signupIncentive: '10% off first purchase', doubleOptIn: true }), enabled: e.target.checked }})} 
                                        />
                                        <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                    </label>
                                </div>
                                
                                {appSettings.marketing.email.enabled && (
                                    <>
                                        <div>
                                            <label className="block text-sm font-medium mb-1">Newsletter Signup Incentive</label>
                                            <input 
                                                type="text" 
                                                value={appSettings.marketing.email?.signupIncentive || '10% off first purchase'} 
                                                onChange={e => updateAppSettings('marketing', { email: { ...(appSettings.marketing.email || { enabled: true, signupIncentive: '10% off first purchase', doubleOptIn: true }), signupIncentive: e.target.value }})} 
                                                className="input-field" 
                                                placeholder="e.g. 10% off first purchase"
                                            />
                                        </div>
                                        
                                        <div>
                                            <label className="block text-sm font-medium mb-1">Double Opt-in Required</label>
                                            <select 
                                                value={(appSettings.marketing.email?.doubleOptIn || true) ? 'required' : 'not_required'} 
                                                onChange={e => updateAppSettings('marketing', { email: { ...(appSettings.marketing.email || { enabled: true, signupIncentive: '10% off first purchase', doubleOptIn: true }), doubleOptIn: e.target.value === 'required' }})} 
                                                className="input-field"
                                            >
                                                <option value="required">Required</option>
                                                <option value="not_required">Not Required</option>
                                            </select>
                                            <p className="text-xs text-slate-500 mt-1">Require email confirmation before adding to list</p>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* CONNECT TAB */}
                {activeTab === 'Connect' && (userRole === 'super-admin' || userRole === 'admin') && (
                    <div className="space-y-6">
                        {/* API Settings */}
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                            <h2 className="text-lg font-bold mb-4 border-b pb-2 dark:border-slate-700">API Configuration</h2>
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h3 className="font-bold text-sm">Enable API Access</h3>
                                        <p className="text-xs text-slate-500">Allow external applications to connect</p>
                                    </div>
                                    <label className="relative inline-flex items-center cursor-pointer">
                                        <input 
                                            type="checkbox" 
                                            className="sr-only peer" 
                                            checked={appSettings.api?.enabled || false} 
                                            onChange={e => updateAppSettings('api', { ...(appSettings.api || { enabled: false, key: '', rateLimit: 1000 }), enabled: e.target.checked })} 
                                            disabled={userRole !== 'super-admin' && userRole !== 'admin'}
                                        />
                                        <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                    </label>
                                </div>
                                
                                {appSettings.api?.enabled && (
                                    <>
                                        <div>
                                            <label className="block text-sm font-medium mb-1">API Key</label>
                                            <div className="flex gap-2">
                                                <div className="relative flex-1">
                                                    <input 
                                                        type={showApiKey ? "text" : "password"} 
                                                        value={appSettings.api?.key || ''} 
                                                        onChange={e => updateAppSettings('api', { ...(appSettings.api || { enabled: false, key: '', rateLimit: 1000 }), key: e.target.value })} 
                                                        className="input-field w-full pr-10" 
                                                        placeholder="Enter API key"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowApiKey(!showApiKey)}
                                                        className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300"
                                                    >
                                                        <Icon name={showApiKey ? 'eye-off' : 'eye'} size={20} />
                                                    </button>
                                                </div>
                                                <button 
                                                    className="btn btn-secondary"
                                                    onClick={() => {
                                                        const newKey = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
                                                        updateAppSettings('api', { ...(appSettings.api || { enabled: false, key: '', rateLimit: 1000 }), key: newKey });
                                                    }}
                                                >
                                                    Generate
                                                </button>
                                            </div>
                                            <p className="text-xs text-slate-500 mt-1">Used for authenticating API requests</p>
                                        </div>
                                        
                                        <div>
                                            <label className="block text-sm font-medium mb-1">Rate Limit (requests/minute)</label>
                                            <input 
                                                type="number" 
                                                min="1" 
                                                value={appSettings.api?.rateLimit || 1000} 
                                                onChange={e => updateAppSettings('api', { ...(appSettings.api || { enabled: false, key: '', rateLimit: 1000 }), rateLimit: parseInt(e.target.value) })} 
                                                className="input-field" 
                                            />
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>

                        {/* Platform Connections */}
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                            <h2 className="text-lg font-bold mb-4 border-b pb-2 dark:border-slate-700">Platform Integrations</h2>
                            <div className="space-y-4">
                                {Object.entries(appSettings.platformConnections).map(([platform, config]) => (
                                    <div key={platform} className="p-4 bg-slate-50 dark:bg-slate-700/30 rounded-lg border border-slate-200 dark:border-slate-600">
                                        <div className="flex justify-between items-center mb-3">
                                            <div>
        <h3 className="font-bold capitalize">{platform}</h3>
        <p className="text-xs text-slate-500">
            {(config as any).isEnabled ? 'Connected' : 'Disconnected'} • 
            {(config as any).connectedAt ? ` Connected ${new Date((config as any).connectedAt).toLocaleDateString()}` : ' Never connected'}
        </p>
    </div>
    <div className="flex items-center gap-2">
        <label className="relative inline-flex items-center cursor-pointer">
            <input 
                type="checkbox" 
                className="sr-only peer" 
                checked={(config as any).isEnabled} 
                onChange={e => updateAppSettings('platformConnections', { 
                    ...appSettings.platformConnections, 
                    [platform]: { ...((config as any) || {}), isEnabled: e.target.checked }
                })} 
                disabled={userRole !== 'super-admin' && userRole !== 'admin'}
            />
            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
        </label>
        <button 
            className="text-red-500 hover:text-red-700"
            onClick={() => {
                const newConnections = { ...appSettings.platformConnections };
                delete newConnections[platform];
                updateAppSettings('platformConnections', newConnections);
            }}
            disabled={userRole !== 'super-admin' && userRole !== 'admin'}
        >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
        </button>
    </div>
</div>

                                    {/* API Credentials Section */}
                                    {(config as any).isEnabled && (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3 pt-3 border-t border-slate-200 dark:border-slate-600">
                                            <div>
                                                <label className="block text-sm font-medium mb-1">API Key</label>
                                                <div className="relative">
                                                    <input 
                                                        type={showApiKey ? "text" : "password"} 
                                                        value={(config as any).apiKey || ''} 
                                                        onChange={e => {
                                                            const newConnections = { ...appSettings.platformConnections };
                                                            newConnections[platform] = { 
                                                                ...((config as any) || {}), 
                                                                apiKey: e.target.value 
                                                            };
                                                            updateAppSettings('platformConnections', newConnections);
                                                        }} 
                                                        className="input-field w-full pr-10" 
                                                        placeholder="Enter API key"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowApiKey(!showApiKey)}
                                                        className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300"
                                                    >
                                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                                        </svg>
                                                    </button>
                                                </div>
                                            </div>
                                            
                                            <div>
                                                <label className="block text-sm font-medium mb-1">API Secret</label>
                                                <div className="relative">
                                                    <input 
                                                        type={showApiKey ? "text" : "password"} 
                                                        value={(config as any).apiSecret || ''} 
                                                        onChange={e => {
                                                            const newConnections = { ...appSettings.platformConnections };
                                                            newConnections[platform] = { 
                                                                ...((config as any) || {}), 
                                                                apiSecret: e.target.value 
                                                            };
                                                            updateAppSettings('platformConnections', newConnections);
                                                        }} 
                                                        className="input-field w-full pr-10" 
                                                        placeholder="Enter API secret"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowApiKey(!showApiKey)}
                                                        className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300"
                                                    >
                                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                                        </svg>
                                                    </button>
                                                </div>
                                            </div>
                                            
                                            {platform.includes('Shopee') && (
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">Shop ID</label>
                                                    <input 
                                                        type="text" 
                                                        value={(config as any).shopId || ''} 
                                                        onChange={e => {
                                                            const newConnections = { ...appSettings.platformConnections };
                                                            newConnections[platform] = { 
                                                                ...((config as any) || {}), 
                                                                shopId: e.target.value 
                                                            };
                                                            updateAppSettings('platformConnections', newConnections);
                                                        }} 
                                                        className="input-field" 
                                                        placeholder="Enter Shop ID"
                                                    />
                                                </div>
                                            )}
                                            
                                            {platform.includes('Lazada') && (
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">App Key</label>
                                                    <input 
                                                        type="text" 
                                                        value={(config as any).appKey || ''} 
                                                        onChange={e => {
                                                            const newConnections = { ...appSettings.platformConnections };
                                                            newConnections[platform] = { 
                                                                ...((config as any) || {}), 
                                                                appKey: e.target.value 
                                                            };
                                                            updateAppSettings('platformConnections', newConnections);
                                                        }} 
                                                        className="input-field" 
                                                        placeholder="Enter App Key"
                                                    />
                                                </div>
                                            )}
                                            
                                            {platform.includes('Lazada') && (
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">App Secret</label>
                                                    <input 
                                                        type="text" 
                                                        value={(config as any).appSecret || ''} 
                                                        onChange={e => {
                                                            const newConnections = { ...appSettings.platformConnections };
                                                            newConnections[platform] = { 
                                                                ...((config as any) || {}), 
                                                                appSecret: e.target.value 
                                                            };
                                                            updateAppSettings('platformConnections', newConnections);
                                                        }} 
                                                        className="input-field" 
                                                        placeholder="Enter App Secret"
                                                    />
                                                </div>
                                            )}
                                            
                                            {(platform.includes('Ebay') || platform.includes('Amazon')) && (
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">Seller ID</label>
                                                    <input 
                                                        type="text" 
                                                        value={(config as any).sellerId || ''} 
                                                        onChange={e => {
                                                            const newConnections = { ...appSettings.platformConnections };
                                                            newConnections[platform] = { 
                                                                ...((config as any) || {}), 
                                                                sellerId: e.target.value 
                                                            };
                                                            updateAppSettings('platformConnections', newConnections);
                                                        }} 
                                                        className="input-field" 
                                                        placeholder="Enter Seller ID"
                                                    />
                                                </div>
                                            )}
                                            
                                            {(platform.includes('Tiktok') || platform.includes('Meta')) && (
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">Access Token</label>
                                                    <div className="relative">
                                                        <input 
                                                            type={showApiKey ? "text" : "password"} 
                                                            value={(config as any).accessToken || ''} 
                                                            onChange={e => {
                                                                const newConnections = { ...appSettings.platformConnections };
                                                                newConnections[platform] = { 
                                                                    ...((config as any) || {}), 
                                                                    accessToken: e.target.value 
                                                                };
                                                                updateAppSettings('platformConnections', newConnections);
                                                            }} 
                                                            className="input-field w-full pr-10" 
                                                            placeholder="Enter Access Token"
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() => setShowApiKey(!showApiKey)}
                                                            className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300"
                                                        >
                                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                                            </svg>
                                                        </button>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                                ))}
                                
                                <div className="pt-4 border-t border-slate-200 dark:border-slate-700">
                                    <h3 className="font-bold text-sm mb-2">Add New Platform</h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm font-medium mb-1">Platform Name</label>
                                            <select 
                                                className="input-field"
                                                id="new-platform-name"
                                            >
                                                <option value="">Select a platform</option>
                                                <option value="Shopee-Laptops">Shopee-Laptops</option>
                                                <option value="Shopee-Parts">Shopee-Parts</option>
                                                <option value="Lazada-Laptops">Lazada-Laptops</option>
                                                <option value="Lazada-Parts">Lazada-Parts</option>
                                                <option value="Shopee-Casterly">Shopee-Casterly</option>
                                                <option value="Lazada-Casterly">Lazada-Casterly</option>
                                                <option value="Tiktok-Casterly">Tiktok-Casterly</option>
                                                <option value="Meta-JM505">Meta-JM505</option>
                                                <option value="Ebay-JM505">Ebay-JM505</option>
                                                <option value="Amazon-JM505">Amazon-JM505</option>
                                                <option value="Ebay-Casterly">Ebay-Casterly</option>
                                                <option value="Amazon-Casterly">Amazon-Casterly</option>
                                            </select>
                                        </div>
                                        <div className="flex items-end">
                                            <button 
                                                className="btn btn-primary w-full"
                                                onClick={() => {
                                                    const input = document.getElementById('new-platform-name') as HTMLSelectElement;
                                                    const platformName = input.value.trim();
                                                    if (platformName) {
                                                        updateAppSettings('platformConnections', {
                                                            ...appSettings.platformConnections,
                                                            [platformName]: {
                                                                isEnabled: false,
                                                                connectedAt: new Date(),
                                                                apiKey: '',
                                                                apiSecret: '',
                                                                accessToken: '',
                                                                shopId: '',
                                                                appKey: '',
                                                                appSecret: '',
                                                                sellerId: ''
                                                            }
                                                        });
                                                        input.value = '';
                                                    }
                                                }}
                                            >
                                                Add Platform
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* QUALITY CHECKPOINTS TAB */}
                {activeTab === 'Quality' && (
                    <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <h2 className="text-lg font-bold mb-4 border-b pb-2 dark:border-slate-700">Quality Checkpoints</h2>
                        <div className="space-y-4">
                            <div className="flex justify-between items-center">
                                <h3 className="font-bold">Default Quality Checkpoints</h3>
                                <button 
                                    className="btn btn-primary"
                                    onClick={() => {
                                        const name = prompt('Enter checkpoint name:');
                                        if (name) {
                                            const newCheckpoint = {
                                                name,
                                                description: prompt('Enter description (optional):') || '',
                                                required: confirm('Is this checkpoint required?'),
                                                completed: false
                                            };
                                            addQualityCheckpointToSettings(newCheckpoint);
                                        }
                                    }}
                                >
                                    Add Checkpoint
                                </button>
                            </div>
                            
                            <div className="space-y-3 max-h-96 overflow-y-auto pr-2">
                                {appSettings.qualityCheckpoints?.map((checkpoint, index) => (
                                    <div key={checkpoint.id} className="p-3 bg-slate-50 dark:bg-slate-700/30 rounded-lg border border-slate-200 dark:border-slate-600 flex justify-between items-center">
                                        <div>
                                            <h4 className="font-bold">{checkpoint.name}</h4>
                                            <p className="text-sm text-slate-600 dark:text-slate-300">{checkpoint.description}</p>
                                            <p className="text-xs text-slate-500">Required: {checkpoint.required ? 'Yes' : 'No'}</p>
                                        </div>
                                        <div className="flex gap-2">
                                            <button 
                                                onClick={() => {
                                                    const newName = prompt('Update checkpoint name:', checkpoint.name);
                                                    if (newName) {
                                                        updateQualityCheckpointInSettings(checkpoint.id, { name: newName });
                                                    }
                                                }}
                                                className="text-blue-500 hover:text-blue-700"
                                            >
                                                Edit
                                            </button>
                                            <button 
                                                onClick={() => {
                                                    if (confirm('Delete this checkpoint?')) {
                                                        removeQualityCheckpointFromSettings(checkpoint.id);
                                                    }
                                                }}
                                                className="text-red-500 hover:text-red-700"
                                            >
                                                Delete
                                            </button>
                                        </div>
                                    </div>
                                )) || <p className="text-slate-500 text-sm">No quality checkpoints configured.</p>}
                            </div>
                        </div>
                    </div>
                )}

                {/* STORAGE TAB */}
                {activeTab === 'Storage' && (
                    <div className="space-y-6">
                        {/* GitHub Storage */}
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                            <h2 className="text-lg font-bold mb-4 border-b pb-2 dark:border-slate-700">GitHub Storage</h2>
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h3 className="font-bold text-sm">Enable GitHub Storage</h3>
                                        <p className="text-xs text-slate-500">Use GitHub for image and file storage</p>
                                    </div>
                                    <label className="relative inline-flex items-center cursor-pointer">
                                        <input 
                                            type="checkbox" 
                                            className="sr-only peer" 
                                            checked={appSettings.githubStorage.enabled} 
                                            onChange={e => updateAppSettings('githubStorage', { enabled: e.target.checked })} 
                                        />
                                        <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                    </label>
                                </div>
                                
                                {appSettings.githubStorage.enabled && (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
                                        <div>
                                            <label className="block text-sm font-medium mb-1">Owner</label>
                                            <input 
                                                type="text" 
                                                value={appSettings.githubStorage.owner} 
                                                onChange={e => updateAppSettings('githubStorage', { owner: e.target.value })} 
                                                className="input-field" 
                                                placeholder="GitHub username"
                                            />
                                        </div>
                                        
                                        <div>
                                            <label className="block text-sm font-medium mb-1">Repository</label>
                                            <input 
                                                type="text" 
                                                value={appSettings.githubStorage.repo} 
                                                onChange={e => updateAppSettings('githubStorage', { repo: e.target.value })} 
                                                className="input-field" 
                                                placeholder="Repository name"
                                            />
                                        </div>
                                        
                                        <div>
                                            <label className="block text-sm font-medium mb-1">Branch</label>
                                            <input 
                                                type="text" 
                                                value={appSettings.githubStorage.branch} 
                                                onChange={e => updateAppSettings('githubStorage', { branch: e.target.value })} 
                                                className="input-field" 
                                                placeholder="e.g., main"
                                            />
                                        </div>
                                        
                                        <div>
                                            <label className="block text-sm font-medium mb-1">Token</label>
                                            <div className="relative">
                                                <input 
                                                    type={showGithubToken ? "text" : "password"} 
                                                    value={appSettings.githubStorage.token} 
                                                    onChange={e => updateAppSettings('githubStorage', { token: e.target.value })} 
                                                    className="input-field w-full pr-10" 
                                                    placeholder="GitHub personal access token"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setShowGithubToken(!showGithubToken)}
                                                    className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300"
                                                >
                                                    <Icon name={showGithubToken ? 'eye-off' : 'eye'} size={20} />
                                                </button>
                                            </div>
                                        </div>
                                        
                                        <div>
                                            <label className="block text-sm font-medium mb-1">Path</label>
                                            <input 
                                                type="text" 
                                                value={appSettings.githubStorage.path} 
                                                onChange={e => updateAppSettings('githubStorage', { path: e.target.value })} 
                                                className="input-field" 
                                                placeholder="e.g., images/uploads"
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                        
                        {/* Cloudinary Storage */}
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                            <h2 className="text-lg font-bold mb-4 border-b pb-2 dark:border-slate-700">Cloudinary Storage</h2>
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h3 className="font-bold text-sm">Enable Cloudinary Storage</h3>
                                        <p className="text-xs text-slate-500">Use Cloudinary for image and file storage</p>
                                    </div>
                                    <label className="relative inline-flex items-center cursor-pointer">
                                        <input 
                                            type="checkbox" 
                                            className="sr-only peer" 
                                            checked={appSettings.cloudinaryStorage.enabled} 
                                            onChange={e => updateAppSettings('cloudinaryStorage', { enabled: e.target.checked })} 
                                        />
                                        <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                    </label>
                                </div>
                                
                                {appSettings.cloudinaryStorage.enabled && (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
                                        <div>
                                            <label className="block text-sm font-medium mb-1">Cloud Name</label>
                                            <input 
                                                type="text" 
                                                value={appSettings.cloudinaryStorage.cloudName} 
                                                onChange={e => updateAppSettings('cloudinaryStorage', { cloudName: e.target.value })} 
                                                className="input-field" 
                                                placeholder="Cloudinary cloud name"
                                            />
                                        </div>
                                        
                                        <div>
                                            <label className="block text-sm font-medium mb-1">API Key</label>
                                            <input 
                                                type="text" 
                                                value={appSettings.cloudinaryStorage.apiKey} 
                                                onChange={e => updateAppSettings('cloudinaryStorage', { apiKey: e.target.value })} 
                                                className="input-field" 
                                                placeholder="Cloudinary API key"
                                            />
                                        </div>
                                        
                                        <div>
                                            <label className="block text-sm font-medium mb-1">API Secret</label>
                                            <input 
                                                type="password" 
                                                value={appSettings.cloudinaryStorage.apiSecret} 
                                                onChange={e => updateAppSettings('cloudinaryStorage', { apiSecret: e.target.value })} 
                                                className="input-field" 
                                                placeholder="Cloudinary API secret"
                                            />
                                        </div>
                                        
                                        <div>
                                            <label className="block text-sm font-medium mb-1">Folder</label>
                                            <input 
                                                type="text" 
                                                value={appSettings.cloudinaryStorage.folder} 
                                                onChange={e => updateAppSettings('cloudinaryStorage', { folder: e.target.value })} 
                                                className="input-field" 
                                                placeholder="e.g., uploads"
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* APPOINTMENTS TAB */}
                {activeTab === 'Appointments' && (
                    <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <h2 className="text-lg font-bold mb-4 border-b pb-2 dark:border-slate-700">Appointment Scheduling</h2>
                        <div className="space-y-4">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="font-bold text-sm">Enable Appointments</h3>
                                    <p className="text-xs text-slate-500">Allow customers to book appointments</p>
                                </div>
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input 
                                        type="checkbox" 
                                        className="sr-only peer" 
                                        checked={appSettings.appointments.enabled} 
                                        onChange={e => updateAppSettings('appointments', { enabled: e.target.checked })} 
                                    />
                                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                </label>
                            </div>
                            
                            {appSettings.appointments.enabled && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
                                    <div>
                                        <label className="block text-sm font-medium mb-1">Default Duration (minutes)</label>
                                        <input 
                                            type="number" 
                                            min="1" 
                                            value={appSettings.appointments.defaultDuration} 
                                            onChange={e => updateAppSettings('appointments', { defaultDuration: parseInt(e.target.value) })} 
                                            className="input-field" 
                                        />
                                    </div>
                                    
                                    <div>
                                        <label className="block text-sm font-medium mb-1">Start Time</label>
                                        <input 
                                            type="time" 
                                            value={appSettings.appointments.startTime} 
                                            onChange={e => updateAppSettings('appointments', { startTime: e.target.value })} 
                                            className="input-field" 
                                        />
                                    </div>
                                    
                                    <div>
                                        <label className="block text-sm font-medium mb-1">End Time</label>
                                        <input 
                                            type="time" 
                                            value={appSettings.appointments.endTime} 
                                            onChange={e => updateAppSettings('appointments', { endTime: e.target.value })} 
                                            className="input-field" 
                                        />
                                    </div>
                                    
                                    <div>
                                        <label className="block text-sm font-medium mb-1">Interval (minutes)</label>
                                        <input 
                                            type="number" 
                                            min="1" 
                                            value={appSettings.appointments.interval} 
                                            onChange={e => updateAppSettings('appointments', { interval: parseInt(e.target.value) })} 
                                            className="input-field" 
                                        />
                                    </div>
                                    
                                    <div className="md:col-span-2">
                                        <label className="block text-sm font-medium mb-1">Available Services</label>
                                        <textarea 
                                            value={appSettings.appointments.services.join(', ')} 
                                            onChange={e => updateAppSettings('appointments', { services: e.target.value.split(',').map(s => s.trim()).filter(s => s) })} 
                                            className="input-field" 
                                            placeholder="Enter services separated by commas"
                                            rows={2}
                                        ></textarea>
                                    </div>
                                    
                                    <div className="flex items-center justify-between md:col-span-2">
                                        <div>
                                            <h3 className="font-bold text-sm">Allow Customer Booking</h3>
                                            <p className="text-xs text-slate-500">Allow customers to book appointments directly</p>
                                        </div>
                                        <label className="relative inline-flex items-center cursor-pointer">
                                            <input 
                                                type="checkbox" 
                                                className="sr-only peer" 
                                                checked={appSettings.appointments.allowCustomerBooking} 
                                                onChange={e => updateAppSettings('appointments', { allowCustomerBooking: e.target.checked })} 
                                            />
                                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                        </label>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* MOBILE TAB */}
                {activeTab === 'Mobile' && (
                    <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <h2 className="text-lg font-bold mb-4 border-b pb-2 dark:border-slate-700">Mobile POS Settings</h2>
                        <div className="space-y-4">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="font-bold text-sm">Enable Mobile POS</h3>
                                    <p className="text-xs text-slate-500">Enable mobile-optimized point of sale features</p>
                                </div>
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input 
                                        type="checkbox" 
                                        className="sr-only peer" 
                                        checked={appSettings.mobile.enabled} 
                                        onChange={e => updateAppSettings('mobile', { enabled: e.target.checked })} 
                                    />
                                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                </label>
                            </div>
                            
                            {appSettings.mobile.enabled && (
                                <div className="space-y-4 pt-4">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <h3 className="font-bold text-sm">Touch-Optimized UI</h3>
                                            <p className="text-xs text-slate-500">Enable larger touch targets for mobile devices</p>
                                        </div>
                                        <label className="relative inline-flex items-center cursor-pointer">
                                            <input 
                                                type="checkbox" 
                                                className="sr-only peer" 
                                                checked={appSettings.mobile.enableTouchOptimizedUI} 
                                                onChange={e => updateAppSettings('mobile', { enableTouchOptimizedUI: e.target.checked })} 
                                            />
                                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                        </label>
                                    </div>
                                    
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <h3 className="font-bold text-sm">Large Buttons</h3>
                                            <p className="text-xs text-slate-500">Use larger buttons for easier tapping</p>
                                        </div>
                                        <label className="relative inline-flex items-center cursor-pointer">
                                            <input 
                                                type="checkbox" 
                                                className="sr-only peer" 
                                                checked={appSettings.mobile.enableLargeButtons} 
                                                onChange={e => updateAppSettings('mobile', { enableLargeButtons: e.target.checked })} 
                                            />
                                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                        </label>
                                    </div>
                                    
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <h3 className="font-bold text-sm">Quick Add Mode</h3>
                                            <p className="text-xs text-slate-500">Enable quick add functionality</p>
                                        </div>
                                        <label className="relative inline-flex items-center cursor-pointer">
                                            <input 
                                                type="checkbox" 
                                                className="sr-only peer" 
                                                checked={appSettings.mobile.enableQuickAddMode} 
                                                onChange={e => updateAppSettings('mobile', { enableQuickAddMode: e.target.checked })} 
                                            />
                                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                        </label>
                                    </div>
                                    
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <h3 className="font-bold text-sm">Swipe Actions</h3>
                                            <p className="text-xs text-slate-500">Enable swipe gestures for actions</p>
                                        </div>
                                        <label className="relative inline-flex items-center cursor-pointer">
                                            <input 
                                                type="checkbox" 
                                                className="sr-only peer" 
                                                checked={appSettings.mobile.enableSwipeActions} 
                                                onChange={e => updateAppSettings('mobile', { enableSwipeActions: e.target.checked })} 
                                            />
                                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                        </label>
                                    </div>
                                    
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <h3 className="font-bold text-sm">Voice Search</h3>
                                            <p className="text-xs text-slate-500">Enable voice search functionality</p>
                                        </div>
                                        <label className="relative inline-flex items-center cursor-pointer">
                                            <input 
                                                type="checkbox" 
                                                className="sr-only peer" 
                                                checked={appSettings.mobile.enableVoiceSearch} 
                                                onChange={e => updateAppSettings('mobile', { enableVoiceSearch: e.target.checked })} 
                                            />
                                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                        </label>
                                    </div>
                                    
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <h3 className="font-bold text-sm">Camera Scanner</h3>
                                            <p className="text-xs text-slate-500">Enable camera-based barcode scanning</p>
                                        </div>
                                        <label className="relative inline-flex items-center cursor-pointer">
                                            <input 
                                                type="checkbox" 
                                                className="sr-only peer" 
                                                checked={appSettings.mobile.enableCameraScanner} 
                                                onChange={e => updateAppSettings('mobile', { enableCameraScanner: e.target.checked })} 
                                            />
                                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                        </label>
                                    </div>
                                    
                                    <div>
                                        <label className="block text-sm font-medium mb-1">Default View</label>
                                        <select 
                                            value={appSettings.mobile.defaultView}
                                            onChange={e => updateAppSettings('mobile', { defaultView: e.target.value as 'compact' | 'standard' | 'expanded' })}
                                            className="input-field"
                                        >
                                            <option value="compact">Compact</option>
                                            <option value="standard">Standard</option>
                                            <option value="expanded">Expanded</option>
                                        </select>
                                    </div>
                                    
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm font-medium mb-1">Max Recent Customers</label>
                                            <input 
                                                type="number" 
                                                min="0" 
                                                value={appSettings.mobile.maxRecentCustomers} 
                                                onChange={e => updateAppSettings('mobile', { maxRecentCustomers: parseInt(e.target.value) })} 
                                                className="input-field" 
                                            />
                                        </div>
                                        
                                        <div>
                                            <label className="block text-sm font-medium mb-1">Max Recent Products</label>
                                            <input 
                                                type="number" 
                                                min="0" 
                                                value={appSettings.mobile.maxRecentProducts} 
                                                onChange={e => updateAppSettings('mobile', { maxRecentProducts: parseInt(e.target.value) })} 
                                                className="input-field" 
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* OFFLINE TAB */}
                {activeTab === 'Offline' && (
                    <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <h2 className="text-lg font-bold mb-4 border-b pb-2 dark:border-slate-700">Offline Mode Settings</h2>
                        <div className="space-y-4">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="font-bold text-sm">Enable Offline Mode</h3>
                                    <p className="text-xs text-slate-500">Allow app to function without internet connection</p>
                                </div>
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input 
                                        type="checkbox" 
                                        className="sr-only peer" 
                                        checked={appSettings.offline.enabled} 
                                        onChange={e => updateAppSettings('offline', { enabled: e.target.checked })} 
                                    />
                                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                </label>
                            </div>
                            
                            {appSettings.offline.enabled && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
                                    <div className="flex items-center justify-between md:col-span-2">
                                        <div>
                                            <h3 className="font-bold text-sm">Auto Sync</h3>
                                            <p className="text-xs text-slate-500">Automatically sync data when connection is restored</p>
                                        </div>
                                        <label className="relative inline-flex items-center cursor-pointer">
                                            <input 
                                                type="checkbox" 
                                                className="sr-only peer" 
                                                checked={appSettings.offline.autoSync} 
                                                onChange={e => updateAppSettings('offline', { autoSync: e.target.checked })} 
                                            />
                                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                        </label>
                                    </div>
                                    
                                    <div>
                                        <label className="block text-sm font-medium mb-1">Sync Interval (minutes)</label>
                                        <input 
                                            type="number" 
                                            min="1" 
                                            value={appSettings.offline.syncInterval} 
                                            onChange={e => updateAppSettings('offline', { syncInterval: parseInt(e.target.value) })} 
                                            className="input-field" 
                                        />
                                    </div>
                                    
                                    <div>
                                        <label className="block text-sm font-medium mb-1">Max Retry Attempts</label>
                                        <input 
                                            type="number" 
                                            min="1" 
                                            value={appSettings.offline.maxRetryAttempts} 
                                            onChange={e => updateAppSettings('offline', { maxRetryAttempts: parseInt(e.target.value) })} 
                                            className="input-field" 
                                        />
                                    </div>
                                    
                                    <div className="flex items-center justify-between md:col-span-2">
                                        <div>
                                            <h3 className="font-bold text-sm">Show Offline Indicator</h3>
                                            <p className="text-xs text-slate-500">Display visual indicator when offline</p>
                                        </div>
                                        <label className="relative inline-flex items-center cursor-pointer">
                                            <input 
                                                type="checkbox" 
                                                className="sr-only peer" 
                                                checked={appSettings.offline.showOfflineIndicator} 
                                                onChange={e => updateAppSettings('offline', { showOfflineIndicator: e.target.checked })} 
                                            />
                                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                        </label>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* BANK RECONCILIATION TAB */}
                {activeTab === 'BankRecon' && (
                    <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <h2 className="text-lg font-bold mb-4 border-b pb-2 dark:border-slate-700">Bank Reconciliation Settings</h2>
                        <div className="space-y-4">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="font-bold text-sm">Enable Bank Reconciliation</h3>
                                    <p className="text-xs text-slate-500">Enable bank reconciliation features</p>
                                </div>
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input 
                                        type="checkbox" 
                                        className="sr-only peer" 
                                        checked={appSettings.bankReconciliation.enabled} 
                                        onChange={e => updateAppSettings('bankReconciliation', { enabled: e.target.checked })} 
                                    />
                                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                </label>
                            </div>
                            
                            {appSettings.bankReconciliation.enabled && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
                                    <div>
                                        <label className="block text-sm font-medium mb-1">Auto-Match Threshold</label>
                                        <input 
                                            type="number" 
                                            min="0" 
                                            step="0.01"
                                            value={appSettings.bankReconciliation.autoMatchThreshold} 
                                            onChange={e => updateAppSettings('bankReconciliation', { autoMatchThreshold: parseFloat(e.target.value) })} 
                                            className="input-field" 
                                        />
                                    </div>
                                    
                                    <div>
                                        <label className="block text-sm font-medium mb-1">Default Currency</label>
                                        <input 
                                            type="text" 
                                            value={appSettings.bankReconciliation.defaultCurrency} 
                                            onChange={e => updateAppSettings('bankReconciliation', { defaultCurrency: e.target.value })} 
                                            className="input-field" 
                                            placeholder="e.g., USD"
                                        />
                                    </div>
                                    
                                    <div className="flex items-center justify-between md:col-span-2">
                                        <div>
                                            <h3 className="font-bold text-sm">Require Approval</h3>
                                            <p className="text-xs text-slate-500">Require approval for reconciled transactions</p>
                                        </div>
                                        <label className="relative inline-flex items-center cursor-pointer">
                                            <input 
                                                type="checkbox" 
                                                className="sr-only peer" 
                                                checked={appSettings.bankReconciliation.requireApproval} 
                                                onChange={e => updateAppSettings('bankReconciliation', { requireApproval: e.target.checked })} 
                                            />
                                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                        </label>
                                    </div>
                                    
                                    <div className="flex items-center justify-between md:col-span-2">
                                        <div>
                                            <h3 className="font-bold text-sm">Show Variance Alerts</h3>
                                            <p className="text-xs text-slate-500">Show alerts for transaction variances</p>
                                        </div>
                                        <label className="relative inline-flex items-center cursor-pointer">
                                            <input 
                                                type="checkbox" 
                                                className="sr-only peer" 
                                                checked={appSettings.bankReconciliation.showVarianceAlerts} 
                                                onChange={e => updateAppSettings('bankReconciliation', { showVarianceAlerts: e.target.checked })} 
                                            />
                                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                        </label>
                                    </div>
                                    
                                    <div>
                                        <label className="block text-sm font-medium mb-1">Variance Alert Threshold</label>
                                        <input 
                                            type="number" 
                                            min="0" 
                                            step="0.01"
                                            value={appSettings.bankReconciliation.varianceAlertThreshold} 
                                            onChange={e => updateAppSettings('bankReconciliation', { varianceAlertThreshold: parseFloat(e.target.value) })} 
                                            className="input-field" 
                                        />
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* PRE-ORDER TAB */}
                {activeTab === 'PreOrder' && (
                    <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <h2 className="text-lg font-bold mb-4 border-b pb-2 dark:border-slate-700">Pre-Order Settings</h2>
                        <div className="space-y-4">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="font-bold text-sm">Enable Pre-Orders</h3>
                                    <p className="text-xs text-slate-500">Allow customers to order items before they arrive</p>
                                </div>
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input 
                                        type="checkbox" 
                                        className="sr-only peer" 
                                        checked={appSettings.preOrder.enabled} 
                                        onChange={e => updateAppSettings('preOrder', { enabled: e.target.checked })} 
                                    />
                                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                </label>
                            </div>
                            
                            {appSettings.preOrder.enabled && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
                                    <div className="flex items-center justify-between md:col-span-2">
                                        <div>
                                            <h3 className="font-bold text-sm">Require Deposit</h3>
                                            <p className="text-xs text-slate-500">Require customers to pay a deposit for pre-orders</p>
                                        </div>
                                        <label className="relative inline-flex items-center cursor-pointer">
                                            <input 
                                                type="checkbox" 
                                                className="sr-only peer" 
                                                checked={appSettings.preOrder.requireDeposit} 
                                                onChange={e => updateAppSettings('preOrder', { requireDeposit: e.target.checked })} 
                                            />
                                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                        </label>
                                    </div>
                                    
                                    <div>
                                        <label className="block text-sm font-medium mb-1">Deposit Percentage (%)</label>
                                        <input 
                                            type="number" 
                                            min="0" 
                                            max="100" 
                                            step="0.01"
                                            value={appSettings.preOrder.depositPercentage} 
                                            onChange={e => updateAppSettings('preOrder', { depositPercentage: parseFloat(e.target.value) })} 
                                            className="input-field" 
                                        />
                                    </div>
                                    
                                    <div>
                                        <label className="block text-sm font-medium mb-1">Max Pre-Order Days</label>
                                        <input 
                                            type="number" 
                                            min="1" 
                                            value={appSettings.preOrder.maxPreOrderDays} 
                                            onChange={e => updateAppSettings('preOrder', { maxPreOrderDays: parseInt(e.target.value) })} 
                                            className="input-field" 
                                        />
                                    </div>
                                    
                                    <div>
                                        <label className="block text-sm font-medium mb-1">Min Deposit Amount</label>
                                        <input 
                                            type="number" 
                                            min="0" 
                                            step="0.01"
                                            value={appSettings.preOrder.minDepositAmount} 
                                            onChange={e => updateAppSettings('preOrder', { minDepositAmount: parseFloat(e.target.value) })} 
                                            className="input-field" 
                                        />
                                    </div>
                                    
                                    <div className="flex items-center justify-between md:col-span-2">
                                        <div>
                                            <h3 className="font-bold text-sm">Allow Partial Payment</h3>
                                            <p className="text-xs text-slate-500">Allow customers to make partial payments on pre-orders</p>
                                        </div>
                                        <label className="relative inline-flex items-center cursor-pointer">
                                            <input 
                                                type="checkbox" 
                                                className="sr-only peer" 
                                                checked={appSettings.preOrder.allowPartialPayment} 
                                                onChange={e => updateAppSettings('preOrder', { allowPartialPayment: e.target.checked })} 
                                            />
                                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                        </label>
                                    </div>
                                    
                                    <div>
                                        <label className="block text-sm font-medium mb-1">Notify Before Delivery (days)</label>
                                        <input 
                                            type="number" 
                                            min="0" 
                                            value={appSettings.preOrder.notifyCustomerDaysBeforeDelivery} 
                                            onChange={e => updateAppSettings('preOrder', { notifyCustomerDaysBeforeDelivery: parseInt(e.target.value) })} 
                                            className="input-field" 
                                        />
                                    </div>
                                    
                                    <div className="flex items-center justify-between md:col-span-2">
                                        <div>
                                            <h3 className="font-bold text-sm">Auto Fulfill When Stock Arrives</h3>
                                            <p className="text-xs text-slate-500">Automatically fulfill pre-orders when stock arrives</p>
                                        </div>
                                        <label className="relative inline-flex items-center cursor-pointer">
                                            <input 
                                                type="checkbox" 
                                                className="sr-only peer" 
                                                checked={appSettings.preOrder.autoFulfillWhenStockArrives} 
                                                onChange={e => updateAppSettings('preOrder', { autoFulfillWhenStockArrives: e.target.checked })} 
                                            />
                                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                                        </label>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}
                
                {/* FINANCIALS TAB */}
                {activeTab === 'Financials' && (
                    <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <h2 className="text-lg font-bold mb-4 border-b pb-2 dark:border-slate-700">Currency Settings</h2>
                        <div className="space-y-4">
                            {/* Access control - only show full form to authorized users */}
                            {![ 'super-admin', 'admin' ].includes(userRole || '') ? (
                                <div className="text-slate-500 py-8 text-center">
                                    You don't have permission to modify currency settings.
                                </div>
                            ) : (
                                <>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm font-medium mb-1">Currency Code</label>
                                            <input 
                                                type="text" 
                                                value={currencyConfig.code} 
                                                onChange={e => setCurrencyConfig({...currencyConfig, code: e.target.value})} 
                                                className="input-field" 
                                                placeholder="e.g., USD"
                                            />
                                        </div>
                                        
                                        <div>
                                            <label className="block text-sm font-medium mb-1">Currency Symbol</label>
                                            <input 
                                                type="text" 
                                                value={currencyConfig.symbol} 
                                                onChange={e => setCurrencyConfig({...currencyConfig, symbol: e.target.value})} 
                                                className="input-field" 
                                                placeholder="e.g., $"
                                            />
                                        </div>
                                        
                                        <div>
                                            <label className="block text-sm font-medium mb-1">Symbol Position</label>
                                            <select 
                                                value={currencyConfig.position} 
                                                onChange={e => setCurrencyConfig({...currencyConfig, position: e.target.value as 'prefix' | 'suffix'})} 
                                                className="input-field"
                                            >
                                                <option value="prefix">Before Amount (e.g., $100)</option>
                                                <option value="suffix">After Amount (e.g., 100$)</option>
                                            </select>
                                        </div>
                                        
                                        <div>
                                            <label className="block text-sm font-medium mb-1">Decimal Places</label>
                                            <select 
                                                value={currencyConfig.decimalPlaces} 
                                                onChange={e => setCurrencyConfig({...currencyConfig, decimalPlaces: parseInt(e.target.value)})} 
                                                className="input-field"
                                            >
                                                <option value={0}>0 (e.g., $100)</option>
                                                <option value={1}>1 (e.g., $100.0)</option>
                                                <option value={2}>2 (e.g., $100.00)</option>
                                                <option value={3}>3 (e.g., $100.000)</option>
                                                <option value={4}>4 (e.g., $100.0000)</option>
                                            </select>
                                        </div>
                                        
                                        <div>
                                            <label className="block text-sm font-medium mb-1">Thousand Separator</label>
                                            <select 
                                                value={currencyConfig.thousandSeparator} 
                                                onChange={e => setCurrencyConfig({...currencyConfig, thousandSeparator: e.target.value})} 
                                                className="input-field"
                                            >
                                                <option value=",">Comma (,)</option>
                                                <option value=".">Dot (.)</option>
                                                <option value=" ">Space ( )</option>
                                                <option value="">None</option>
                                            </select>
                                        </div>
                                        
                                        <div>
                                            <label className="block text-sm font-medium mb-1">Decimal Separator</label>
                                            <select 
                                                value={currencyConfig.decimalSeparator} 
                                                onChange={e => setCurrencyConfig({...currencyConfig, decimalSeparator: e.target.value})} 
                                                className="input-field"
                                            >
                                                <option value=".">Dot (.)</option>
                                                <option value=",">Comma (,)</option>
                                            </select>
                                        </div>
                                    </div>
                                    
                                    <div className="pt-4">
                                        <Button 
                                            type="primary" 
                                            onClick={handleCurrencySettingsSave}
                                        >
                                            Save Currency Settings
                                        </Button>
                                    </div>
                                    
                                    <div className="mt-6 p-4 bg-slate-50 dark:bg-slate-700 rounded-lg">
                                        <h3 className="font-medium mb-2">Preview:</h3>
                                        <div className="text-lg">
                                            {formatCurrency(1234.56, currencyConfig)}
                                        </div>
                                        <div className="text-sm text-slate-500 mt-1">
                                            Example with 1,234.56 formatted according to your settings
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                )}

                {/* VOZZ AI TAB */}
                {activeTab === 'Vozz' && (
                    <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <h2 className="text-lg font-bold mb-4 border-b pb-2 dark:border-slate-700">Vozz AI Assistant Settings</h2>
                        
                        {userRole !== 'super-admin' ? (
                            <div className="text-slate-500 py-8 text-center">
                                Only Super Admin can access Vozz AI settings.
                            </div>
                        ) : (
                            <VozzSettingsContent 
                                appSettings={appSettings} 
                                updateVozzSettings={updateVozzSettings} 
                            />
                        )}
                    </div>
                )}

                {/* PUB STORE TAB */}
                {activeTab === 'PubStore' && (
                    <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <h2 className="text-lg font-bold mb-4 border-b pb-2 dark:border-slate-700">Public Store Settings</h2>
                        
                        <PubStoreSettingsContent 
                            appSettings={appSettings} 
                            updateAppSettings={updateAppSettings} 
                        />
                    </div>
                )}
            </div>
        </div>
    );
};

const defaultSystemPrompt = `You are Vozz, a professional AI ERP assistant for a laptop parts business.

Your role:
- Help users navigate and use the ERP system efficiently
- Provide accurate information about products, inventory, sales, and customers
- Assist with business operations, reporting, and analytics
- Answer questions clearly and concisely

Your behavior:
- Be friendly, professional, and helpful at all times
- Provide accurate and up-to-date information
- Keep responses concise but comprehensive
- Ask clarifying questions when needed
- Admit when you don't know something rather than guessing

Your capabilities:
- Search and retrieve product information and inventory levels
- Look up customer details and purchase history
- Explain sales transactions and financial reports
- Guide users through ERP features and workflows
- Provide recommendations for inventory management and business decisions

When providing data:
- Use clear formatting with bullet points when appropriate
- Include relevant numbers and metrics
- Highlight important information
- Suggest actionable next steps

You represent the business, so always maintain a professional and knowledgeable tone.`;

const VozzSettingsContent: React.FC<{ appSettings: AppSettings; updateVozzSettings: (settings: any) => Promise<void> }> = ({ appSettings, updateVozzSettings }) => {
    const defaultRolePrompts = {
        'super-admin': `You are assisting the SUPER ADMIN of the ERP system. This role has full access to all features including:
- All business branches and locations
- Complete financial data, profits, and revenue analysis
- User management and role assignments
- System settings and configurations
- All reports and analytics
- Inventory across all branches
- Sales data from all channels
- Customer database access
- AI settings and customization

When helping super-admin: Provide comprehensive insights across all areas. Offer strategic recommendations for multi-branch operations. Share detailed financial analytics and business intelligence. Be proactive in suggesting system-wide improvements and optimizations.`,

        'admin': `You are assisting an ADMIN of the ERP system. This role has management access including:
- Branch management and oversight
- Inventory management across assigned branches
- Sales monitoring and reporting
- Staff supervision and scheduling
- Customer management
- Basic financial overview (revenue, costs)
- Order fulfillment tracking

When helping admin: Focus on operational efficiency. Provide branch-specific insights. Help with staff management tasks. Offer inventory optimization suggestions. Support day-to-day management decisions.`,

        'business-owner': `You are assisting the BUSINESS OWNER of the ERP system. This role focuses on:
- Overall business performance and health
- Revenue and profit analysis
- Customer relationships and retention
- Sales trends and forecasting
- Financial reporting and insights
- Business growth strategies
- Multi-branch performance comparison

When helping business-owner: Prioritize business impact and profitability. Provide high-level insights and KPIs. Focus on growth opportunities. Present data in business-friendly language. Suggest actionable strategies for expansion and improvement.`,

        'staff': `You are assisting a STAFF member of the ERP system. This role handles:
- Point of Sale (POS) transactions
- Product search and information
- Customer lookup and registration
- Basic inventory queries
- Order processing
- Handling returns and exchanges
- Applying discounts (when authorized)

When helping staff: Be quick and practical. Focus on completing transactions efficiently. Provide clear product information. Help locate items quickly. Assist with customer questions about products, prices, and availability. Keep responses concise for fast service.`
    };

    const vozzSettings = appSettings.ai?.vozz || {
        enabled: true,
        provider: 'local',
        apiKey: '',
        localEndpoint: 'http://localhost:11434',
        remoteEndpoint: '',
        localHost: '127.0.0.1',
        model: 'qwen2.5:1.5b',
        temperature: 0.7,
        maxTokens: 500,
        systemPrompt: defaultSystemPrompt,
        enabledRoles: ['super-admin', 'admin', 'business-owner', 'staff'],
        rolePrompts: defaultRolePrompts,
        context: {
            includeInventory: true,
            includeSales: true,
            includeCustomers: true,
            includeFinancials: false,
            includeUsers: false,
            includeSettings: false
        },
        features: {
            enableQuickReplies: true,
            enableDataAnalysis: false,
            enableReportGeneration: false,
            enableProductSearch: true,
            enableActions: true
        },
        display: {
            showInPublicStore: false,
            primaryColor: '#818cf8',
            position: 'bottom-right'
        }
    };

    const [localSettings, setLocalSettings] = useState(vozzSettings);
    const [showApiKey, setShowApiKey] = useState(false);
    const [saving, setSaving] = useState(false);

    const handleSave = async () => {
        setSaving(true);
        try {
            await updateVozzSettings(localSettings);
            alert('Vozz AI settings saved successfully!');
        } catch (error) {
            console.error('Error saving Vozz settings:', error);
            alert('Failed to save settings');
        } finally {
            setSaving(false);
        }
    };

    const allRoles = ['super-admin', 'admin', 'business-owner', 'staff', 'customer'];

    const toggleRole = (role: string) => {
        setLocalSettings(prev => ({
            ...prev,
            enabledRoles: prev.enabledRoles.includes(role)
                ? prev.enabledRoles.filter(r => r !== role)
                : [...prev.enabledRoles, role]
        }));
    };

    return (
        <div className="space-y-6">
            {/* General Settings */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-700 rounded-lg">
                    <div>
                        <h3 className="font-medium text-sm">Enable Vozz AI</h3>
                        <p className="text-xs text-slate-500">Show AI assistant</p>
                    </div>
                    <button
                        onClick={() => setLocalSettings(prev => ({ ...prev, enabled: !prev.enabled }))}
                        className={`relative w-12 h-6 rounded-full transition-colors ${localSettings.enabled ? 'bg-green-500' : 'bg-slate-300 dark:bg-slate-600'}`}
                    >
                        <span className={`absolute top-0.5 text-[10px] font-bold ${localSettings.enabled ? 'left-1 text-white' : 'right-1 text-slate-600 dark:text-slate-300'}`}>
                            {localSettings.enabled ? 'ON' : 'OFF'}
                        </span>
                        <div className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${localSettings.enabled ? 'translate-x-6' : 'translate-x-0.5'}`} />
                    </button>
                </div>

                <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-700 rounded-lg">
                    <div>
                        <h3 className="font-medium text-sm">Show in Public Store</h3>
                        <p className="text-xs text-slate-500">Display on storefront</p>
                    </div>
                    <button
                        onClick={() => setLocalSettings(prev => ({ 
                            ...prev, 
                            display: { ...prev.display, showInPublicStore: !prev.display.showInPublicStore }
                        }))}
                        className={`relative w-12 h-6 rounded-full transition-colors ${localSettings.display.showInPublicStore ? 'bg-green-500' : 'bg-slate-300 dark:bg-slate-600'}`}
                    >
                        <span className={`absolute top-0.5 text-[10px] font-bold ${localSettings.display.showInPublicStore ? 'left-1 text-white' : 'right-1 text-slate-600 dark:text-slate-300'}`}>
                            {localSettings.display.showInPublicStore ? 'ON' : 'OFF'}
                        </span>
                        <div className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${localSettings.display.showInPublicStore ? 'translate-x-6' : 'translate-x-0.5'}`} />
                    </button>
                </div>
            </div>

            {/* API Settings */}
            <div className="space-y-3">
                <h3 className="font-medium text-base">AI Provider</h3>
                <div className="flex gap-3">
                    <button
                        onClick={() => setLocalSettings(prev => ({ ...prev, provider: 'local' }))}
                        className={`flex-1 p-3 rounded-lg border-2 transition-colors ${
                            localSettings.provider === 'local'
                                ? 'border-primary bg-primary/10'
                                : 'border-slate-200 dark:border-slate-700'
                        }`}
                    >
                        <div className="font-medium text-sm">Local (Ollama)</div>
                        <div className="text-xs text-slate-500">Use your local Qwen model</div>
                    </button>
                    <button
                        onClick={() => setLocalSettings(prev => ({ ...prev, provider: 'google' }))}
                        className={`flex-1 p-3 rounded-lg border-2 transition-colors ${
                            localSettings.provider === 'google'
                                ? 'border-primary bg-primary/10'
                                : 'border-slate-200 dark:border-slate-700'
                        }`}
                    >
                        <div className="font-medium text-sm">Google AI</div>
                        <div className="text-xs text-slate-500">Use Gemini models</div>
                    </button>
                </div>

                {localSettings.provider === 'local' && (
                    <div className="space-y-3">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-sm font-medium mb-1">Ollama Server IP/Host</label>
                                <input 
                                    type="text"
                                    value={localSettings.localHost || '127.0.0.1'} 
                                    onChange={e => setLocalSettings(prev => ({ ...prev, localHost: e.target.value }))}
                                    className="input-field" 
                                    placeholder="127.0.0.1"
                                />
                                <p className="text-xs text-slate-500 mt-1">Use 127.0.0.1/localhost for same PC, or LAN IP for another PC. Do not use 0.0.0.0.</p>
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1">Model Name</label>
                                <input 
                                    type="text" 
                                    value={localSettings.model} 
                                    onChange={e => setLocalSettings(prev => ({ ...prev, model: e.target.value }))}
                                    className="input-field" 
                                    placeholder="qwen2.5:1.5b"
                                />
                                <p className="text-xs text-slate-500 mt-1">e.g., qwen2.5:1.5b, llama3</p>
                            </div>
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-1">Remote Proxy URL (for https://jm505-5bf10.web.app)</label>
                            <input 
                                type="text"
                                value={localSettings.remoteEndpoint || ''} 
                                onChange={e => setLocalSettings(prev => ({ ...prev, remoteEndpoint: e.target.value }))}
                                className="input-field" 
                                placeholder="https://your-project.cloudfunctions.net/ollamaProxy"
                            />
                            <p className="text-xs text-slate-500 mt-1">Leave empty for localhost. Get this from Firebase after deploying functions. Remote proxy requests must be authenticated.</p>
                        </div>
                    </div>
                )}

                {localSettings.provider === 'google' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-sm font-medium mb-1">Google AI API Key</label>
                            <div className="relative">
                                <input 
                                    type={showApiKey ? 'text' : 'password'} 
                                    value={localSettings.apiKey} 
                                    onChange={e => setLocalSettings(prev => ({ ...prev, apiKey: e.target.value }))}
                                    className="input-field pr-10" 
                                    placeholder="Enter your Google AI API key"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowApiKey(!showApiKey)}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1"
                                >
                                    <Icon name={showApiKey ? 'eye-off' : 'eye'} size={18} className="text-slate-400" />
                                </button>
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium mb-1">Model</label>
                            <select 
                                value={localSettings.model} 
                                onChange={e => setLocalSettings(prev => ({ ...prev, model: e.target.value }))}
                                className="input-field"
                            >
                                <option value="gemini-2.0-flash">Gemini 2.0 Flash</option>
                                <option value="gemini-1.5-pro">Gemini 1.5 Pro</option>
                                <option value="gemini-1.5-flash">Gemini 1.5 Flash</option>
                            </select>
                        </div>
                    </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                        <label className="block text-sm font-medium mb-1">Temperature: {localSettings.temperature}</label>
                        <input 
                            type="range" 
                            min="0" 
                            max="1" 
                            step="0.1"
                            value={localSettings.temperature} 
                            onChange={e => setLocalSettings(prev => ({ ...prev, temperature: parseFloat(e.target.value) }))}
                            className="w-full"
                        />
                        <p className="text-xs text-slate-500 mt-1">Higher = more creative</p>
                    </div>

                    <div>
                        <label className="block text-sm font-medium mb-1">Max Tokens</label>
                        <input 
                            type="number" 
                            value={localSettings.maxTokens} 
                            onChange={e => setLocalSettings(prev => ({ ...prev, maxTokens: parseInt(e.target.value) }))}
                            className="input-field"
                            min="100"
                            max="4000"
                        />
                    </div>
                </div>
            </div>

            {/* Role Access */}
            <div className="space-y-4">
                <h3 className="font-medium text-lg">Role Access Control</h3>
                <p className="text-sm text-slate-500">Select which user roles can access Vozz AI</p>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                    {allRoles.map(role => (
                        <button
                            key={role}
                            onClick={() => toggleRole(role)}
                            className={`px-4 py-3 rounded-lg border-2 transition-all flex items-center justify-between gap-2 ${
                                localSettings.enabledRoles.includes(role)
                                    ? 'bg-green-50 border-green-500 text-green-700 dark:bg-green-900/30 dark:border-green-500 dark:text-green-400'
                                    : 'bg-slate-50 dark:bg-slate-700 border-slate-200 dark:border-slate-600 text-slate-500 dark:text-slate-400'
                            }`}
                        >
                            <span className="font-medium text-sm">{role.charAt(0).toUpperCase() + role.slice(1).replace('-', ' ')}</span>
                            <span className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                                localSettings.enabledRoles.includes(role)
                                    ? 'bg-green-500 border-green-500 text-white'
                                    : 'border-slate-300 dark:border-slate-500'
                            }`}>
                                {localSettings.enabledRoles.includes(role) && (
                                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                    </svg>
                                )}
                            </span>
                        </button>
                    ))}
                </div>
            </div>

            {/* Context Settings */}
            <div className="space-y-4">
                <h3 className="font-medium text-lg">Data Context</h3>
                <p className="text-sm text-slate-500">Choose what data Vozz can access to answer questions</p>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    {[
                        { key: 'includeInventory', label: 'Inventory', desc: 'Products & stock' },
                        { key: 'includeSales', label: 'Sales', desc: 'Transactions & revenue' },
                        { key: 'includeCustomers', label: 'Customers', desc: 'Customer data' },
                        { key: 'includeFinancials', label: 'Financials', desc: 'Expenses & profit' },
                        { key: 'includeUsers', label: 'Users', desc: 'Staff & roles' },
                        { key: 'includeSettings', label: 'Settings', desc: 'System config' }
                    ].map(item => {
                        const isOn = localSettings.context[item.key as keyof typeof localSettings.context];
                        return (
                        <div key={item.key} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-700 rounded-lg">
                            <div>
                                <p className="font-medium text-sm">{item.label}</p>
                                <p className="text-xs text-slate-500">{item.desc}</p>
                            </div>
                            <button
                                onClick={() => setLocalSettings(prev => ({
                                    ...prev,
                                    context: { ...prev.context, [item.key]: !prev.context[item.key as keyof typeof prev.context] }
                                }))}
                                className={`relative w-12 h-6 rounded-full transition-colors ${isOn ? 'bg-green-500' : 'bg-slate-300 dark:bg-slate-600'}`}
                            >
                                <span className={`absolute top-0.5 text-[10px] font-bold ${isOn ? 'left-1 text-white' : 'right-1 text-slate-600 dark:text-slate-300'}`}>
                                    {isOn ? 'ON' : 'OFF'}
                                </span>
                                <div className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${isOn ? 'translate-x-6' : 'translate-x-0.5'}`} />
                            </button>
                        </div>
                    );})}
                </div>
            </div>

            {/* Features */}
            <div className="space-y-4">
                <h3 className="font-medium text-lg">Features</h3>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    {[
                        { key: 'enableQuickReplies', label: 'Quick Replies' },
                        { key: 'enableDataAnalysis', label: 'Data Analysis' },
                        { key: 'enableReportGeneration', label: 'Reports' },
                        { key: 'enableProductSearch', label: 'Product Search' },
                        { key: 'enableActions', label: 'Execute Actions' }
                    ].map(item => {
                        const isOn = localSettings.features[item.key as keyof typeof localSettings.features];
                        return (
                        <div key={item.key} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-700 rounded-lg">
                            <span className="text-sm font-medium">{item.label}</span>
                            <button
                                onClick={() => setLocalSettings(prev => ({
                                    ...prev,
                                    features: { ...prev.features, [item.key]: !prev.features[item.key as keyof typeof prev.features] }
                                }))}
                                className={`relative w-12 h-6 rounded-full transition-colors ${isOn ? 'bg-green-500' : 'bg-slate-300 dark:bg-slate-600'}`}
                            >
                                <span className={`absolute top-0.5 text-[10px] font-bold ${isOn ? 'left-1 text-white' : 'right-1 text-slate-600 dark:text-slate-300'}`}>
                                    {isOn ? 'ON' : 'OFF'}
                                </span>
                                <div className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${isOn ? 'translate-x-6' : 'translate-x-0.5'}`} />
                            </button>
                        </div>
                    );})}
                </div>
            </div>

            {/* System Prompt */}
            <div className="space-y-2">
                <div className="flex justify-between items-center">
                    <h3 className="font-medium text-base">System Prompt</h3>
                    <button
                        onClick={() => setLocalSettings(prev => ({ ...prev, systemPrompt: defaultSystemPrompt }))}
                        className="text-xs text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-300 font-medium"
                    >
                        Reset to Default
                    </button>
                </div>
                <textarea
                    value={localSettings.systemPrompt || defaultSystemPrompt}
                    onChange={e => setLocalSettings(prev => ({ ...prev, systemPrompt: e.target.value }))}
                    className="input-field w-full min-h-[120px] text-sm"
                    placeholder="Enter the base system prompt for Vozz AI..."
                />
            </div>

            {/* Role-Specific Prompts */}
            <div className="space-y-4">
                <h3 className="font-medium text-lg">Role-Specific Prompts</h3>
                <p className="text-sm text-slate-500">Customize the AI behavior for each user role. These prompts define what each role can access and how you help them.</p>
                {allRoles.filter(r => r !== 'customer').map(role => (
                    <div key={role} className="p-4 bg-slate-50 dark:bg-slate-700/50 rounded-lg border border-slate-200 dark:border-slate-600">
                        <div className="flex justify-between items-center mb-2">
                            <label className="block text-sm font-bold text-slate-700 dark:text-slate-200">
                                {role === 'super-admin' ? 'Super Admin' : role.charAt(0).toUpperCase() + role.slice(1).replace('-', '')} Prompt
                            </label>
                            <button
                                onClick={() => setLocalSettings(prev => ({
                                    ...prev,
                                    rolePrompts: { ...prev.rolePrompts, [role]: defaultRolePrompts[role as keyof typeof defaultRolePrompts] }
                                }))}
                                className="text-xs text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-300 font-medium"
                            >
                                Reset to Default
                            </button>
                        </div>
                        <textarea
                            value={localSettings.rolePrompts?.[role] || defaultRolePrompts[role as keyof typeof defaultRolePrompts] || ''}
                            onChange={e => setLocalSettings(prev => ({
                                ...prev,
                                rolePrompts: { ...prev.rolePrompts, [role]: e.target.value }
                            }))}
                            className="input-field w-full min-h-[180px] text-sm"
                            placeholder={`Custom prompt for ${role} role...`}
                        />
                    </div>
                ))}
            </div>

            {/* Display Settings */}
            <div className="space-y-4">
                <h3 className="font-medium text-lg">Display Settings</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium mb-1">Primary Color</label>
                        <input 
                            type="color" 
                            value={localSettings.display.primaryColor} 
                            onChange={e => setLocalSettings(prev => ({
                                ...prev,
                                display: { ...prev.display, primaryColor: e.target.value }
                            }))}
                            className="w-full h-10 rounded-lg cursor-pointer"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium mb-1">Position</label>
                        <select 
                            value={localSettings.display.position} 
                            onChange={e => setLocalSettings(prev => ({
                                ...prev,
                                display: { ...prev.display, position: e.target.value as 'bottom-right' | 'bottom-left' }
                            }))}
                            className="input-field"
                        >
                            <option value="bottom-right">Bottom Right</option>
                            <option value="bottom-left">Bottom Left</option>
                        </select>
                    </div>
                </div>
            </div>

            {/* Save Button */}
            <div className="pt-4 border-t dark:border-slate-700">
                <Button 
                    type="primary" 
                    size="large"
                    onClick={handleSave}
                    loading={saving}
                >
                    Save Vozz Settings
                </Button>
            </div>
        </div>
    );
};

import * as FaIcons from 'react-icons/fa';
import * as SiIcons from 'react-icons/si';
import * as MdIcons from 'react-icons/md';
import * as BiIcons from 'react-icons/bi';
import * as HiIcons from 'react-icons/hi';
import * as IoIcons from 'react-icons/io5';
import type { SocialLink } from '../types';

const POPULAR_ICONS = [
    { name: 'FaFacebook', label: 'Facebook', color: '#1877F2' },
    { name: 'FaInstagram', label: 'Instagram', color: '#E4405F' },
    { name: 'FaTiktok', label: 'TikTok', color: '#000000' },
    { name: 'FaWhatsapp', label: 'WhatsApp', color: '#25D366' },
    { name: 'FaLine', label: 'LINE', color: '#00C300' },
    { name: 'FaWeixin', label: 'WeChat', color: '#07C160' },
    { name: 'FaYoutube', label: 'YouTube', color: '#FF0000' },
    { name: 'FaTwitter', label: 'Twitter/X', color: '#1DA1F2' },
    { name: 'FaLinkedin', label: 'LinkedIn', color: '#0A66C2' },
    { name: 'FaPinterest', label: 'Pinterest', color: '#BD081C' },
    { name: 'FaSnapchat', label: 'Snapchat', color: '#FFFC00' },
    { name: 'FaDiscord', label: 'Discord', color: '#5865F2' },
    { name: 'FaTelegram', label: 'Telegram', color: '#0088CC' },
    { name: 'FaViber', label: 'Viber', color: '#7360F2' },
    { name: 'SiShopee', label: 'Shopee', color: '#EE4D2D' },
    { name: 'SiLazada', label: 'Lazada', color: '#0F146D' },
    { name: 'FaAmazon', label: 'Amazon', color: '#FF9900' },
    { name: 'FaEbay', label: 'eBay', color: '#E53238' },
    { name: 'FaGlobe', label: 'Website', color: '#4285F4' },
    { name: 'FaEnvelope', label: 'Email', color: '#EA4335' },
    { name: 'FaPhone', label: 'Phone', color: '#34A853' },
    { name: 'FaMapMarkerAlt', label: 'Location', color: '#FBBC05' },
    { name: 'MdShoppingCart', label: 'Shop', color: '#6366F1' },
    { name: 'BiStore', label: 'Store', color: '#8B5CF6' },
];

const getIconComponent = (iconName: string) => {
    const allIcons: Record<string, React.ComponentType<{ className?: string }>> = {
        ...FaIcons,
        ...SiIcons,
        ...MdIcons,
        ...BiIcons,
        ...HiIcons,
        ...IoIcons,
    };
    return allIcons[iconName] || FaIcons.FaLink;
};

interface AddLinkModalProps {
    isOpen: boolean;
    onClose: () => void;
    onAdd: (link: { name: string; url: string; iconName: string; color: string }) => void;
    title?: string;
    showVisible?: boolean;
    defaultVisible?: boolean;
}

const AddLinkModal: React.FC<AddLinkModalProps> = ({ 
    isOpen, 
    onClose, 
    onAdd, 
    title = 'Add Social Link',
    showVisible = true,
    defaultVisible = true
}) => {
    const [newLink, setNewLink] = useState({
        name: '',
        url: '',
        iconName: 'FaGlobe',
        color: '#4285F4',
        visible: defaultVisible
    });

    if (!isOpen) return null;

    const IconComponent = ({ name }: { name: string }) => {
        const Comp = getIconComponent(name);
        return <Comp className="w-5 h-5" />;
    };

    const handleAdd = () => {
        if (!newLink.name || !newLink.url) return;
        onAdd(newLink);
        setNewLink({ name: '', url: '', iconName: 'FaGlobe', color: '#4285F4', visible: defaultVisible });
        onClose();
    };

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white dark:bg-slate-800 rounded-xl p-6 w-full max-w-md shadow-xl">
                <h3 className="text-lg font-bold mb-4">{title}</h3>
                
                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium mb-1">Name</label>
                        <input
                            type="text"
                            value={newLink.name}
                            onChange={e => setNewLink({ ...newLink, name: e.target.value })}
                            className="input-field"
                            placeholder="e.g., Facebook, WhatsApp"
                        />
                    </div>
                    
                    <div>
                        <label className="block text-sm font-medium mb-1">URL</label>
                        <input
                            type="text"
                            value={newLink.url}
                            onChange={e => setNewLink({ ...newLink, url: e.target.value })}
                            className="input-field"
                            placeholder="https://..."
                        />
                    </div>
                    
                    <div>
                        <label className="block text-sm font-medium mb-1">Icon</label>
                        <div className="grid grid-cols-6 gap-2 max-h-40 overflow-y-auto p-2 bg-slate-50 dark:bg-slate-700 rounded-lg">
                            {POPULAR_ICONS.map(icon => (
                                <button
                                    key={icon.name}
                                    type="button"
                                    onClick={() => setNewLink({ ...newLink, iconName: icon.name, color: icon.color })}
                                    className={`p-2 rounded-lg flex items-center justify-center transition-all ${
                                        newLink.iconName === icon.name 
                                            ? 'bg-primary/20 ring-2 ring-primary' 
                                            : 'hover:bg-slate-200 dark:hover:bg-slate-600'
                                    }`}
                                    style={{ color: icon.color }}
                                    title={icon.label}
                                >
                                    <IconComponent name={icon.name} />
                                </button>
                            ))}
                        </div>
                    </div>
                    
                    <div>
                        <label className="block text-sm font-medium mb-1">Color</label>
                        <input
                            type="color"
                            value={newLink.color}
                            onChange={e => setNewLink({ ...newLink, color: e.target.value })}
                            className="w-full h-10 rounded cursor-pointer"
                        />
                    </div>
                    
                    {showVisible && (
                        <div className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                id="visible"
                                checked={newLink.visible}
                                onChange={e => setNewLink({ ...newLink, visible: e.target.checked })}
                                className="rounded"
                            />
                            <label htmlFor="visible" className="text-sm">Visible</label>
                        </div>
                    )}
                </div>
                
                <div className="flex justify-end gap-2 mt-6">
                    <Button type="default" onClick={onClose}>Cancel</Button>
                    <Button type="primary" onClick={handleAdd}>Add</Button>
                </div>
            </div>
        </div>
    );
};

const SocialLinksManager: React.FC<{
    socialLinks: SocialLink[];
    onUpdate: (links: SocialLink[]) => Promise<void>;
    showSaveButton?: boolean;
}> = ({ socialLinks, onUpdate, showSaveButton = true }) => {
    const [links, setLinks] = useState<SocialLink[]>(socialLinks);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [showAddModal, setShowAddModal] = useState(false);
    const [saving, setSaving] = useState(false);
    const [newLink, setNewLink] = useState<Partial<SocialLink>>({
        name: '',
        url: '',
        iconName: 'FaGlobe',
        color: '#4285F4',
        visible: true
    });

    useEffect(() => {
        setLinks(socialLinks);
    }, [socialLinks]);

    const handleSave = async () => {
        setSaving(true);
        try {
            await onUpdate(links);
        } finally {
            setSaving(false);
        }
    };

    const handleAddLink = () => {
        if (!newLink.name || !newLink.url) return;
        
        const link: SocialLink = {
            id: `social-${Date.now()}`,
            name: newLink.name || '',
            url: newLink.url || '',
            iconName: newLink.iconName || 'FaGlobe',
            color: newLink.color || '#4285F4',
            order: links.length + 1,
            visible: newLink.visible ?? true
        };
        
        setLinks([...links, link]);
        setNewLink({ name: '', url: '', iconName: 'FaGlobe', color: '#4285F4', visible: true });
        setShowAddModal(false);
    };

    const handleUpdateLink = (id: string, updates: Partial<SocialLink>) => {
        setLinks(links.map(l => l.id === id ? { ...l, ...updates } : l));
    };

    const handleDeleteLink = (id: string) => {
        setLinks(links.filter(l => l.id !== id));
    };

    const handleMoveUp = (id: string) => {
        const index = links.findIndex(l => l.id === id);
        if (index > 0) {
            const newLinks = [...links];
            [newLinks[index - 1], newLinks[index]] = [newLinks[index], newLinks[index - 1]];
            setLinks(newLinks.map((l, i) => ({ ...l, order: i + 1 })));
        }
    };

    const handleMoveDown = (id: string) => {
        const index = links.findIndex(l => l.id === id);
        if (index < links.length - 1) {
            const newLinks = [...links];
            [newLinks[index], newLinks[index + 1]] = [newLinks[index + 1], newLinks[index]];
            setLinks(newLinks.map((l, i) => ({ ...l, order: i + 1 })));
        }
    };

    const IconComponent = ({ name }: { name: string }) => {
        const Comp = getIconComponent(name);
        return <Comp className="w-5 h-5" />;
    };

    return (
        <div className="space-y-4">
            <div className="flex justify-between items-center">
                <p className="text-sm text-slate-500">Manage social media links displayed in the public store footer.</p>
                <Button type="primary" size="small" onClick={() => setShowAddModal(true)}>
                    + Add Link
                </Button>
            </div>

            <div className="space-y-2">
                {links.length === 0 ? (
                    <p className="text-slate-400 text-sm py-4 text-center">No social links added yet.</p>
                ) : (
                    links.sort((a, b) => a.order - b.order).map((link, index) => (
                        <div 
                            key={link.id} 
                            className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-700 rounded-lg group"
                        >
                            <div 
                                className="w-10 h-10 rounded-lg flex items-center justify-center"
                                style={{ backgroundColor: link.color + '20', color: link.color }}
                            >
                                <IconComponent name={link.iconName} />
                            </div>
                            
                            {editingId === link.id ? (
                                <div className="flex-1 space-y-2">
                                    <div className="grid grid-cols-2 gap-2">
                                        <input
                                            type="text"
                                            value={link.name}
                                            onChange={e => handleUpdateLink(link.id, { name: e.target.value })}
                                            className="input-field text-sm"
                                            placeholder="Name"
                                        />
                                        <input
                                            type="text"
                                            value={link.url}
                                            onChange={e => handleUpdateLink(link.id, { url: e.target.value })}
                                            className="input-field text-sm"
                                            placeholder="URL"
                                        />
                                    </div>
                                    <div className="grid grid-cols-3 gap-2">
                                        <select
                                            value={link.iconName}
                                            onChange={e => handleUpdateLink(link.id, { iconName: e.target.value })}
                                            className="input-field text-sm"
                                        >
                                            {POPULAR_ICONS.map(icon => (
                                                <option key={icon.name} value={icon.name}>{icon.label}</option>
                                            ))}
                                        </select>
                                        <input
                                            type="color"
                                            value={link.color}
                                            onChange={e => handleUpdateLink(link.id, { color: e.target.value })}
                                            className="h-9 rounded cursor-pointer"
                                        />
                                        <button
                                            onClick={() => setEditingId(null)}
                                            className="btn btn-primary text-sm"
                                        >
                                            Done
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <>
                                    <div className="flex-1">
                                        <div className="font-medium text-sm">{link.name}</div>
                                        <div className="text-xs text-slate-500 truncate">{link.url}</div>
                                    </div>
                                    
                                    <div className="flex items-center gap-1">
                                        <button
                                            onClick={() => handleMoveUp(link.id)}
                                            disabled={index === 0}
                                            className="p-1 hover:bg-slate-200 dark:hover:bg-slate-600 rounded disabled:opacity-30"
                                        >
                                            <Icon name="chevron-up" size={14} />
                                        </button>
                                        <button
                                            onClick={() => handleMoveDown(link.id)}
                                            disabled={index === links.length - 1}
                                            className="p-1 hover:bg-slate-200 dark:hover:bg-slate-600 rounded disabled:opacity-30"
                                        >
                                            <Icon name="chevron-down" size={14} />
                                        </button>
                                    </div>
                                    
                                    <button
                                        onClick={() => handleUpdateLink(link.id, { visible: !link.visible })}
                                        className={`p-1.5 rounded ${link.visible ? 'text-green-500' : 'text-slate-400'}`}
                                    >
                                        <Icon name={link.visible ? 'eye' : 'eye-off'} size={16} />
                                    </button>
                                    
                                    <button
                                        onClick={() => setEditingId(link.id)}
                                        className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-600 rounded text-slate-500"
                                    >
                                        <Icon name="edit" size={14} />
                                    </button>
                                    
                                    <button
                                        onClick={() => handleDeleteLink(link.id)}
                                        className="p-1.5 hover:bg-red-100 dark:hover:bg-red-900/30 rounded text-red-500"
                                    >
                                        <Icon name="trash" size={14} />
                                    </button>
                                </>
                            )}
                        </div>
                    ))
                )}
            </div>

            <div className="pt-4 border-t dark:border-slate-600">
                {showSaveButton && (
                    <Button type="primary" onClick={handleSave} loading={saving}>
                        Save Social Links
                    </Button>
                )}
            </div>

            {/* Add Modal */}
            {showAddModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                    <div className="bg-white dark:bg-slate-800 rounded-xl p-6 w-full max-w-md shadow-xl">
                        <h3 className="text-lg font-bold mb-4">Add Social Link</h3>
                        
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium mb-1">Name</label>
                                <input
                                    type="text"
                                    value={newLink.name}
                                    onChange={e => setNewLink({ ...newLink, name: e.target.value })}
                                    className="input-field"
                                    placeholder="e.g., Facebook, Instagram"
                                />
                            </div>
                            
                            <div>
                                <label className="block text-sm font-medium mb-1">URL</label>
                                <input
                                    type="text"
                                    value={newLink.url}
                                    onChange={e => setNewLink({ ...newLink, url: e.target.value })}
                                    className="input-field"
                                    placeholder="https://..."
                                />
                            </div>
                            
                            <div>
                                <label className="block text-sm font-medium mb-1">Icon</label>
                                <div className="grid grid-cols-6 gap-2 max-h-40 overflow-y-auto p-2 bg-slate-50 dark:bg-slate-700 rounded-lg">
                                    {POPULAR_ICONS.map(icon => (
                                        <button
                                            key={icon.name}
                                            type="button"
                                            onClick={() => setNewLink({ ...newLink, iconName: icon.name, color: icon.color })}
                                            className={`p-2 rounded-lg flex items-center justify-center transition-all ${
                                                newLink.iconName === icon.name 
                                                    ? 'bg-primary/20 ring-2 ring-primary' 
                                                    : 'hover:bg-slate-200 dark:hover:bg-slate-600'
                                            }`}
                                            style={{ color: icon.color }}
                                            title={icon.label}
                                        >
                                            <IconComponent name={icon.name} />
                                        </button>
                                    ))}
                                </div>
                            </div>
                            
                            <div>
                                <label className="block text-sm font-medium mb-1">Color</label>
                                <input
                                    type="color"
                                    value={newLink.color}
                                    onChange={e => setNewLink({ ...newLink, color: e.target.value })}
                                    className="w-full h-10 rounded cursor-pointer"
                                />
                            </div>
                            
                            <div className="flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    id="visible"
                                    checked={newLink.visible}
                                    onChange={e => setNewLink({ ...newLink, visible: e.target.checked })}
                                    className="rounded"
                                />
                                <label htmlFor="visible" className="text-sm">Visible in footer</label>
                            </div>
                        </div>
                        
                        <div className="flex justify-end gap-2 mt-6">
                            <Button type="default" onClick={() => setShowAddModal(false)}>Cancel</Button>
                            <Button type="primary" onClick={handleAddLink}>Add Link</Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

const PubStoreSettingsContent: React.FC<{ appSettings: AppSettings; updateAppSettings: (section: string, settings: any) => Promise<void> }> = ({ appSettings, updateAppSettings }) => {
    const pubStoreSettings = appSettings.pubStore || {
        floatingChat: {
            enabled: true,
            position: 'bottom-right',
            chats: []
        }
    };

    const [showAddChat, setShowAddChat] = useState(false);

    const handleAddChat = async (link: { name: string; url: string; iconName: string; color: string }) => {
        if (!link.name || !link.url) return;
        
        const currentSettings = appSettings.pubStore || { floatingChat: { enabled: true, position: 'bottom-right', chats: [] } };
        const updatedChats = [...currentSettings.floatingChat.chats, {
            id: Date.now().toString(),
            name: link.name,
            url: link.url,
            iconName: link.iconName,
            color: link.color,
            visible: true,
            order: currentSettings.floatingChat.chats.length
        }];

        await updateAppSettings('pubStore', {
            ...currentSettings,
            floatingChat: {
                ...currentSettings.floatingChat,
                chats: updatedChats
            }
        });
    };

    const handleDeleteChat = async (id: string) => {
        const currentSettings = appSettings.pubStore || { floatingChat: { enabled: true, position: 'bottom-right', chats: [] } };
        const updatedChats = currentSettings.floatingChat.chats.filter((c: any) => c.id !== id);
        await updateAppSettings('pubStore', {
            ...currentSettings,
            floatingChat: {
                ...currentSettings.floatingChat,
                chats: updatedChats
            }
        });
    };

    const handleToggleChat = async (id: string) => {
        const currentSettings = appSettings.pubStore || { floatingChat: { enabled: true, position: 'bottom-right', chats: [] } };
        const updatedChats = currentSettings.floatingChat.chats.map((c: any) => 
            c.id === id ? { ...c, visible: !c.visible } : c
        );
        await updateAppSettings('pubStore', {
            ...currentSettings,
            floatingChat: {
                ...currentSettings.floatingChat,
                chats: updatedChats
            }
        });
    };

    return (
        <div className="space-y-6">
            {/* Floating Chat Button Settings */}
            <div>
                <h3 className="text-md font-semibold mb-3">Floating Chat Button</h3>
                
                <div className="flex items-center gap-4 mb-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={pubStoreSettings.floatingChat.enabled}
                            onChange={async (e) => {
                                await updateAppSettings('pubStore', {
                                    ...pubStoreSettings,
                                    floatingChat: {
                                        ...pubStoreSettings.floatingChat,
                                        enabled: e.target.checked
                                    }
                                });
                            }}
                            className="rounded"
                        />
                        <span className="text-sm">Enable floating chat button</span>
                    </label>
                </div>

                <div className="mb-4">
                    <label className="block text-sm font-medium mb-1">Position</label>
                    <select
                        value={pubStoreSettings.floatingChat.position}
                        onChange={async (e) => {
                            await updateAppSettings('pubStore', {
                                ...pubStoreSettings,
                                floatingChat: {
                                    ...pubStoreSettings.floatingChat,
                                    position: e.target.value
                                }
                            });
                        }}
                        className="input-field w-full max-w-xs"
                    >
                        <option value="bottom-right">Bottom Right</option>
                        <option value="bottom-left">Bottom Left</option>
                    </select>
                </div>
            </div>

            {/* Chat Platforms */}
            <div>
                <div className="flex justify-between items-center mb-3">
                    <h3 className="text-md font-semibold">Chat Platforms</h3>
                    <Button type="primary" size="small" onClick={() => setShowAddChat(true)}>
                        + Add Platform
                    </Button>
                </div>

                {pubStoreSettings.floatingChat.chats.length === 0 ? (
                    <p className="text-slate-400 text-sm py-4 text-center">No chat platforms added yet.</p>
                ) : (
                    <div className="space-y-2">
                        {pubStoreSettings.floatingChat.chats.map((chat: any) => (
                            <div 
                                key={chat.id} 
                                className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-700 rounded-lg group"
                            >
                                <div 
                                    className="w-8 h-8 rounded-full flex items-center justify-center"
                                    style={{ backgroundColor: `${chat.color}20` }}
                                >
                                    <Icon name={chat.iconName} size={16} style={{ color: chat.color }} />
                                </div>
                                <div className="flex-1">
                                    <p className="text-sm font-medium">{chat.name}</p>
                                    <p className="text-xs text-slate-500 truncate max-w-xs">{chat.url}</p>
                                </div>
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={chat.visible}
                                        onChange={() => handleToggleChat(chat.id)}
                                        className="rounded"
                                    />
                                </label>
                                <button
                                    onClick={() => handleDeleteChat(chat.id)}
                                    className="p-1.5 text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all"
                                >
                                    <Icon name="trash" size={16} />
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Add Chat Modal */}
            <AddLinkModal
                isOpen={showAddChat}
                onClose={() => setShowAddChat(false)}
                onAdd={handleAddChat}
                title="Add Chat Platform"
                showVisible={false}
            />
        </div>
    );
};

export default Settings;
