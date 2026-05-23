import React, { useState, useRef, useEffect } from 'react';
import { Icon } from './icons';
import { useAppStore } from '../hooks/useAppStore';
import { auth } from '../firebase';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

const normalizeLocalEndpoint = (hostInput?: string): string => {
  const raw = (hostInput || '127.0.0.1').trim();

  if (!raw || raw === '0.0.0.0') {
    return 'http://127.0.0.1:11434';
  }

  try {
    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      const parsed = new URL(raw);
      const port = parsed.port || '11434';
      return `${parsed.protocol}//${parsed.hostname}${port ? `:${port}` : ''}`;
    }
  } catch {
    return 'http://127.0.0.1:11434';
  }

  try {
    const parsed = new URL(`http://${raw}`);
    const port = parsed.port || '11434';
    return `${parsed.protocol}//${parsed.hostname}${port ? `:${port}` : ''}`;
  } catch {
    return 'http://127.0.0.1:11434';
  }
};

const normalizeRemoteEndpoint = (remoteEndpoint?: string): string => {
  return (remoteEndpoint || '').trim().replace(/\/+$/, '');
};

const getRemoteChatUrl = (remoteEndpoint: string): string => {
  if (/\/api\/chat$/i.test(remoteEndpoint)) {
    return remoteEndpoint;
  }
  return `${remoteEndpoint}/api/chat`;
};


const normalizeBaseUrl = (url?: string): string => {
  const raw = (url || 'https://api.deepseek.com/v1').trim().replace(/\/+$/, '');
  // Remove /chat/completions suffix and any trailing path segments (e.g., /stream) if user accidentally included them
  let cleaned = raw.replace(/\/chat\/completions(?:\/.*)?$/i, '');
  // Ensure the URL includes /v1 path
  if (!cleaned.endsWith('/v1')) {
    cleaned += '/v1';
  }
  return cleaned;
};

const postJsonWithTimeout = async (
  url: string,
  body: unknown,
  headers: Record<string, string> = {},
  timeoutMs = 120000
): Promise<Response> => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
};

const AIAssistant: React.FC = () => {
  const store = useAppStore();
  const vozzSettings = store.appSettings?.ai?.vozz as {
    enabled?: boolean;
    provider?: 'local' | 'google' | 'openai-compatible';
    apiKey?: string;
    baseUrl?: string;
    localEndpoint?: string;
    remoteEndpoint?: string;
    localHost?: string;
    model?: string;
    temperature?: number;
    maxTokens?: number;
    systemPrompt?: string;
    enabledRoles?: string[];
    rolePrompts?: Record<string, string>;
    context?: {
      includeInventory?: boolean;
      includeSales?: boolean;
      includeCustomers?: boolean;
      includeFinancials?: boolean;
      includeUsers?: boolean;
      includeSettings?: boolean;
    };
    features?: {
      enableQuickReplies?: boolean;
      enableDataAnalysis?: boolean;
      enableReportGeneration?: boolean;
      enableProductSearch?: boolean;
      enableActions?: boolean;
    };
    display?: {
      showInPublicStore?: boolean;
      primaryColor?: string;
      position?: 'bottom-right' | 'bottom-left';
    };
  } | undefined;
  
  const userRole = store.currentUser?.role || 'staff';
  const isEnabled = vozzSettings?.enabled ?? true;
  const isRoleAllowed = vozzSettings?.enabledRoles?.includes(userRole) ?? true;
  const provider = vozzSettings?.provider || 'local';
  const isLocalProvider = provider === 'local';
  
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'assistant',
      content: `Hello! I'm Vozz, your professional ERP assistant for JM505. How can I help you today?`,
      timestamp: new Date()
    }
  ]);
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isTyping]);

  if (!isEnabled || !isRoleAllowed) {
    return null;
  }

  const getSystemPrompt = () => {
    const basePrompt = vozzSettings?.systemPrompt || 'You are a helpful AI assistant for a laptop parts ERP system called JM505.';
    const rolePrompt = vozzSettings?.rolePrompts?.[userRole] || getDefaultRolePrompt(userRole);
    const contextInfo = getContextInfo();
    
    return `${basePrompt}\n\n${rolePrompt}\n\n${contextInfo}`;
  };

  const getDefaultRolePrompt = (role: string) => {
    const prompts: Record<string, string> = {
      'super-admin': 'You have full access to all features including user management, all reports, financials, and system settings. You can answer any question about the entire platform.',
      'admin': 'You have access to most admin features including inventory management, sales, customers, reports, and basic settings. Focus on operational guidance.',
      'business-owner': 'You have access to business overview, financials, sales reports, inventory, and customers. Focus on business insights and profitability.',
      'staff': 'You have access to POS, inventory viewing, and basic customer management. Help with sales transactions and product information.',
    };
    return prompts[role] || prompts.staff;
  };

  const getContextInfo = () => {
    const context = vozzSettings?.context || {};
    let info = '\n\n';
    
    if (context.includeInventory) {
      const products = store.products || [];
      const totalProducts = products.length;
      const lowStock = products.filter((p: any) => (p.stock || 0) < 10).length;
      const outOfStock = products.filter((p: any) => (p.stock || 0) === 0).length;
      
      info += `INVENTORY DATA:\n`;
      info += `- Total Products: ${totalProducts}\n`;
      info += `- Low Stock Items: ${lowStock}\n`;
      info += `- Out of Stock: ${outOfStock}\n`;
      if (totalProducts > 0) {
        info += `- Sample Products: ${products.slice(0, 5).map((p: any) => p.name).join(', ')}\n`;
      }
      info += '\n';
    }

    if (context.includeSales) {
      const sales = store.sales || [];
      const todaySales = sales.filter((s: any) => {
        const saleDate = s.createdAt ? new Date(s.createdAt) : null;
        const today = new Date();
        return saleDate && saleDate.toDateString() === today.toDateString();
      });
      const totalRevenue = sales.reduce((sum: number, s: any) => sum + (s.total || 0), 0);
      
      info += `SALES DATA:\n`;
      info += `- Total Transactions: ${sales.length}\n`;
      info += `- Today's Transactions: ${todaySales.length}\n`;
      info += `- Total Revenue: ${totalRevenue.toFixed(2)}\n`;
      info += '\n';
    }

    if (context.includeCustomers) {
      const customers = store.customers || [];
      info += `CUSTOMER DATA:\n`;
      info += `- Total Customers: ${customers.length}\n`;
      if (customers.length > 0) {
        info += `- Recent Customers: ${customers.slice(0, 3).map((c: any) => c.name || c.email).join(', ')}\n`;
      }
      info += '\n';
    }

    if (context.includeFinancials) {
      const expenses = store.expenses || [];
      const totalExpenses = expenses.reduce((sum: number, e: any) => sum + (e.amount || 0), 0);
      info += `FINANCIALS DATA:\n`;
      info += `- Total Expenses: ${totalExpenses.toFixed(2)}\n`;
      info += '\n';
    }

    if (context.includeUsers) {
      const users = store.users || [];
      info += `USER DATA:\n`;
      info += `- Total Users: ${users.length}\n`;
      info += '\n';
    }

    info += `When users ask about inventory, sales, customers, or any data, use the actual numbers above. \n`;
    info += `Be specific and give real numbers from the data provided.\n\n`;
    
    info += 'User permissions:\n';
    
    if (context.includeInventory) {
      info += '- Can access inventory data (products, stock levels, categories)\n';
    }
    if (context.includeSales) {
      info += '- Can access sales data (transactions, revenue, trends)\n';
    }
    if (context.includeCustomers) {
      info += '- Can access customer data (profiles, history)\n';
    }
    if (context.includeFinancials) {
      info += '- Can access financials (expenses, profit margins)\n';
    }
    if (context.includeUsers) {
      info += '- Can access user/staff information\n';
    }
    if (context.includeSettings) {
      info += '- Can access system settings\n';
    }

    const features = vozzSettings?.features || {};
    info += '\nEnabled features:\n';
    if (features.enableQuickReplies) info += '- Quick replies\n';
    if (features.enableDataAnalysis) info += '- Data analysis\n';
    if (features.enableReportGeneration) info += '- Report generation\n';
    if (features.enableProductSearch) info += '- Product search\n';

    return info;
  };

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input.trim(),
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsTyping(true);

    const apiKey = vozzSettings?.apiKey || 'AIzaSyD7bz_lKbwL2H3r3vS1fF3bG2W1x0yZ4';
    const defaultModel = provider === 'local' ? 'qwen2.5:1.5b'
                       : provider === 'google' ? 'gemini-2.0-flash'
                       : 'deepseek-chat';
    const model = vozzSettings?.model || defaultModel;
    const temperature = vozzSettings?.temperature ?? 0.7;
    const maxTokens = vozzSettings?.maxTokens || 500;
    const systemPrompt = getSystemPrompt();

    let assistantContent = 'I apologize, but I encountered an issue processing your request. Please try again.';

    try {
      if (isLocalProvider) {
        const localEndpoint = normalizeLocalEndpoint(vozzSettings?.localHost);
        const remoteEndpoint = normalizeRemoteEndpoint(vozzSettings?.remoteEndpoint);
        
        const ollamaBody = {
          model: model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userMessage.content }
          ],
          stream: false,
          options: {
            temperature,
            num_predict: maxTokens,
          }
        };

        let response: Response;
        
        if (remoteEndpoint) {
          const isFirebaseProxy = remoteEndpoint.includes('cloudfunctions.net') || remoteEndpoint.includes('.run.app');
          if (isFirebaseProxy) {
            const currentUser = (auth as any)?.currentUser;
            if (!currentUser || typeof currentUser.getIdToken !== 'function') {
              throw new Error('You must be signed in to use the remote AI proxy.');
            }

            const idToken = await currentUser.getIdToken();
            response = await postJsonWithTimeout(
              remoteEndpoint,
              {
                endpoint: localEndpoint,
                ...ollamaBody
              },
              {
                'Authorization': `Bearer ${idToken}`,
              }
            );
          } else {
            response = await postJsonWithTimeout(getRemoteChatUrl(remoteEndpoint), ollamaBody);
          }
        } else {
          response = await postJsonWithTimeout(`${localEndpoint}/api/chat`, ollamaBody);
        }

        if (response.ok) {
          const data = await response.json();
          if (data.message?.content) {
            assistantContent = data.message.content;
          }
        } else {
          const errorText = await response.text();
          console.error('Ollama error:', errorText);
          assistantContent = `I'm having trouble connecting to your local AI model. Please check that Ollama is running at ${localEndpoint} and the model "${model}" is installed.\n\nError: ${response.status}`;
        }
      } else if (provider === 'openai-compatible') {
        const baseUrl = normalizeBaseUrl(vozzSettings?.baseUrl || 'https://api.deepseek.com/v1');

        const headers = {
          'Content-Type': 'application/json',
        };
        if (apiKey) {
          headers['Authorization'] = `Bearer ${apiKey}`;
        }

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 120000);

        let response;
        try {
          response = await fetch(`${baseUrl}/chat/completions`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              model: model,
              messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userMessage.content }
              ],
              temperature: temperature,
              max_tokens: maxTokens,
              stream: false,
            }),
            signal: controller.signal,
          });
        } finally {
          clearTimeout(timeout);
        }

        if (response.ok) {
          const data = await response.json();
          if (data.choices && data.choices[0]?.message) {
            const responseContent = data.choices[0].message.content;
            if (responseContent) {
              assistantContent = responseContent;
            } else {
              assistantContent = "The AI model returned an empty or blocked response.";
            }
          }
        } else {
          const errorText = await response.text();
          console.error('OpenAI API error:', errorText);
          assistantContent = `API error (${response.status}). Check your base URL and API key.`;
        }
      } else {
      } else {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            contents: [{
              parts: [{
                text: `${systemPrompt}\n\nUser question: ${userMessage.content}`
              }]
            }],
            generationConfig: {
              temperature,
              maxOutputTokens: maxTokens,
            }
          })
        });

        if (response.ok) {
          const data = await response.json();
          if (data.candidates && data.candidates[0]?.content?.parts?.[0]?.text) {
            assistantContent = data.candidates[0].content.parts[0].text;
          }
        }
      }

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: assistantContent,
        timestamp: new Date()
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (error) {
      console.error('Error calling AI:', error);
      const errorText = error instanceof Error ? error.message : '';
      const isTimeout = error instanceof Error && error.name === 'AbortError';
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: isTimeout
          ? 'The request timed out after 120 seconds. Please try again or check your model/server load.'
          : (errorText || 'I\'m sorry, I\'m having trouble connecting right now. Please try again later.'),
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const primaryColor = vozzSettings?.display?.primaryColor || '#818cf8';
  const position = vozzSettings?.display?.position || 'bottom-right';
  const positionClass = position === 'bottom-left' ? 'bottom-6 left-6' : 'bottom-6 right-6';

  return (
    <div className={`fixed ${positionClass} z-50`}>
      {isOpen && (
        <div className="absolute bottom-16 right-0 w-80 sm:w-96 bg-slate-900/95 backdrop-blur-md border border-primary/30 rounded-xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200">
          <div className="bg-primary/20 px-4 py-3 border-b border-primary/20 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-primary/30 rounded-full flex items-center justify-center">
                <Icon name="ai" size={18} className="text-primary" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">Vozz</h3>
                <p className="text-xs text-primary">Online</p>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
            >
              <Icon name="close" size={16} className="text-slate-400" />
            </button>
          </div>

          <div className="h-80 overflow-y-auto p-4 space-y-4 custom-scrollbar">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] px-4 py-2.5 rounded-2xl text-sm ${
                    msg.role === 'user'
                      ? 'bg-primary text-white rounded-br-md'
                      : 'bg-slate-800/80 text-slate-100 rounded-bl-md border border-primary/10'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}
            {isTyping && (
              <div className="flex justify-start">
                <div className="bg-slate-800/80 border border-primary/10 px-4 py-2.5 rounded-2xl rounded-bl-md">
                  <div className="flex gap-1">
                    <div className="w-2 h-2 bg-primary/60 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <div className="w-2 h-2 bg-primary/60 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <div className="w-2 h-2 bg-primary/60 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="p-3 border-t border-primary/20">
            <div className="flex gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Ask me anything..."
                className="flex-1 bg-slate-800/80 border border-primary/20 text-white text-sm px-4 py-2.5 rounded-xl focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/30 placeholder-slate-500"
              />
              <button
                onClick={handleSend}
                disabled={!input.trim() || isTyping}
                className="p-2.5 bg-primary hover:bg-primary/80 disabled:bg-primary/30 disabled:cursor-not-allowed text-white rounded-xl transition-colors"
              >
                <Icon name="send" size={18} />
              </button>
            </div>
          </div>
        </div>
      )}

      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-14 h-14 bg-primary/20 hover:bg-primary/30 border border-primary/40 rounded-full flex items-center justify-center shadow-lg hover:shadow-primary/20 transition-all duration-300 group"
        style={{
          backgroundColor: `${primaryColor}20`,
          borderColor: `${primaryColor}40`,
          animation: 'float 3s ease-in-out infinite',
        }}
      >
        <Icon
          name="ai"
          size={28}
          className="group-hover:scale-110 transition-transform duration-300"
          style={{ color: primaryColor }}
        />
      </button>

      <style>{`
        @keyframes float {
          0%, 100% {
            transform: translateY(0);
          }
          50% {
            transform: translateY(-8px);
          }
        }
      `}</style>
    </div>
  );
};

export default AIAssistant;
