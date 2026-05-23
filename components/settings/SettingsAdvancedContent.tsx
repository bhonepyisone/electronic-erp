import React, { useState } from 'react';
import type { AppSettings, SocialLink } from '../../types';
import Icon from '../icons/Icon';
import UniversalLoader from '../UniversalLoader';

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
    type?: 'default' | 'primary';
    size?: 'small' | 'middle' | 'large';
    loading?: boolean;
    danger?: boolean;
    htmlType?: 'button' | 'submit' | 'reset';
};

const Button: React.FC<ButtonProps> = ({
    type = 'default',
    size = 'middle',
    loading = false,
    danger = false,
    htmlType = 'button',
    className = '',
    children,
    disabled,
    ...props
}) => {
    const sizeClass = size === 'small'
        ? 'px-3 py-1.5 text-xs'
        : size === 'large'
            ? 'px-5 py-2.5 text-sm'
            : 'px-4 py-2 text-sm';
    const variantClass = danger
        ? 'bg-red-600 text-white hover:bg-red-700'
        : type === 'primary'
            ? 'bg-indigo-600 text-white hover:bg-indigo-700'
            : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600';

    return (
        <button
            {...props}
            type={htmlType}
            disabled={disabled || loading}
            className={`inline-flex items-center justify-center rounded-lg font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${sizeClass} ${variantClass} ${className}`.trim()}
        >
            {loading ? <UniversalLoader size="xs" centered={false} label={null} /> : children}
        </button>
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

export const VozzSettingsContent: React.FC<{ appSettings: AppSettings; updateVozzSettings: (settings: any) => Promise<void> }> = ({ appSettings, updateVozzSettings }) => {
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
        baseUrl: 'https://api.deepseek.com/v1',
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
                    <button
                        onClick={() => setLocalSettings(prev => ({ ...prev, provider: 'openai-compatible' }))}
                        className={`flex-1 p-3 rounded-lg border-2 transition-colors ${
                            localSettings.provider === 'openai-compatible'
                                ? 'border-primary bg-primary/10'
                                : 'border-slate-200 dark:border-slate-700'
                        }`}
                    >
                        <div className="font-medium text-sm">OpenAI Compatible</div>
                        <div className="text-xs text-slate-500">Use OpenAI-compatible API</div>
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

                {localSettings.provider === 'openai-compatible' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-sm font-medium mb-1">Base URL</label>
                            <input 
                                type="text"
                                value={localSettings.baseUrl || 'https://api.deepseek.com/v1'} 
                                onChange={e => setLocalSettings(prev => ({ ...prev, baseUrl: e.target.value }))}
                                className="input-field" 
                                placeholder="https://api.deepseek.com/v1"
                            />
                            <p className="text-xs text-slate-500 mt-1">The base URL for the OpenAI-compatible API endpoint.</p>
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-1">API Key</label>
                            <div className="relative">
                                <input 
                                    type={showApiKey ? 'text' : 'password'} 
                                    value={localSettings.apiKey} 
                                    onChange={e => setLocalSettings(prev => ({ ...prev, apiKey: e.target.value }))}
                                    className="input-field pr-10" 
                                    placeholder="Enter your API key"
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
                            <label className="block text-sm font-medium mb-1">Model Name</label>
                            <input 
                                type="text" 
                                value={localSettings.model} 
                                onChange={e => setLocalSettings(prev => ({ ...prev, model: e.target.value }))}
                                className="input-field" 
                                placeholder="deepseek-chat"
                            />
                            <p className="text-xs text-slate-500 mt-1">e.g., deepseek-chat, gpt-3.5-turbo</p>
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
                                    <Icon name={icon.name} className="w-5 h-5" />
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

export const PubStoreSettingsContent: React.FC<{ appSettings: AppSettings; updateAppSettings: (section: string, settings: any) => Promise<void> }> = ({ appSettings, updateAppSettings }) => {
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



