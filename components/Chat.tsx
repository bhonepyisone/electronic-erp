import React, { useState, useEffect, useRef, useMemo } from 'react';
import type { AppStore, UserRole } from '../types';
import { Icon } from './icons';
import { useChatMessages } from '../hooks/useChatMessages';

interface ChatMessage {
  id: string;
  platform: string;
  sender: string;
  content: string;
  timestamp: Date;
  isBot?: boolean;
}

const Chat: React.FC<{ store: AppStore }> = ({ store }) => {
  const { currentUser, appSettings } = store;
  const userRole = currentUser?.role;

  const [activeTab, setActiveTab] = useState<'messages' | 'settings'>('messages');
  const [newMessage, setNewMessage] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useChatMessages();
  const messages = useMemo(() => store.chatMessages || [], [store.chatMessages]);

  // Scroll to bottom of messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Check if user has permission to view this page
  const hasPermission = (role: UserRole | undefined) => {
    return role === 'super-admin' || role === 'admin';
  };

  if (!hasPermission(userRole)) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center p-6">
        <div className="bg-red-100 dark:bg-red-500/20 p-4 rounded-full">
          <Icon name="x-circle" className="h-16 w-16 text-red-500 dark:text-red-400" />
        </div>
        <h1 className="text-4xl font-bold text-red-600 dark:text-red-400 mt-6">Access Denied</h1>
        <p className="text-lg text-slate-600 dark:text-slate-400 mt-2">You do not have permission to view this page.</p>
      </div>
    );
  }

  // Get connected platforms from settings
  const connectedPlatforms = Object.entries(appSettings.platformConnections || {})
    .filter(([, config]) => (config as { isEnabled: boolean }).isEnabled)
    .map(([platform]) => platform);

  const handleSendMessage = () => {
    if (newMessage.trim() === '') return;
    
    const newMsg: ChatMessage = {
      id: Date.now().toString(),
      platform: 'admin',
      sender: currentUser?.name || 'Admin',
      content: newMessage,
      timestamp: new Date(),
      isBot: false,
    };
    
    // Update store with new message
    const updatedMessages = [...(store.chatMessages || []), newMsg];
    store.setChatMessages(updatedMessages);
    setNewMessage('');
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
          <button 
            onClick={() => setActiveTab('messages')}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-all duration-200 ${
              activeTab === 'messages' 
                ? 'bg-white dark:bg-slate-700 shadow-sm ring-1 ring-black/5 text-indigo-600 dark:text-white' 
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-700/50'
            }`}
          >
            Messages
          </button>
          <button 
            onClick={() => setActiveTab('settings')}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-all duration-200 ${
              activeTab === 'settings' 
                ? 'bg-white dark:bg-slate-700 shadow-sm ring-1 ring-black/5 text-indigo-600 dark:text-white' 
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-700/50'
            }`}
          >
            AI Settings
          </button>
        </div>
      </div>

      <div className="animate-fade-in">
        {activeTab === 'messages' ? (
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-col h-[calc(100vh-220px)]">
            {/* Chat Header */}
            <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <h2 className="font-bold text-slate-700 dark:text-slate-200">All Platforms</h2>
                <div className="flex gap-1">
                  {connectedPlatforms.map(platform => (
                    <div key={platform} className="p-1.5 bg-slate-100 dark:bg-slate-700 rounded-lg">
                      <Icon name={platform} className="h-4 w-4 text-slate-600 dark:text-slate-300" />
                    </div>
                  ))}
                </div>
              </div>
              <div className="text-xs text-slate-500">
                {messages.length} messages
              </div>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.length > 0 ? (
                messages.map(message => (
                  <div 
                    key={message.id} 
                    className={`flex ${message.isBot ? 'justify-start' : 'justify-end'}`}
                  >
                    <div 
                      className={`max-w-[80%] rounded-2xl p-4 ${
                        message.isBot 
                          ? 'bg-slate-100 dark:bg-slate-700 rounded-tl-none' 
                          : 'bg-indigo-500 text-white rounded-tr-none'
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <Icon 
                          name={message.platform} 
                          className={`h-4 w-4 ${message.isBot ? 'text-slate-500 dark:text-slate-400' : 'text-indigo-200'}`} 
                        />
                        <span className={`text-xs font-bold ${message.isBot ? 'text-slate-500 dark:text-slate-400' : 'text-indigo-100'}`}>
                          {message.sender}
                        </span>
                        <span className={`text-xs ${message.isBot ? 'text-slate-400' : 'text-indigo-200'}`}>
                          {formatTime(message.timestamp)}
                        </span>
                      </div>
                      <p className={message.isBot ? 'text-slate-700 dark:text-slate-200' : 'text-white'}>
                        {message.content}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="flex items-center justify-center h-full text-slate-500 dark:text-slate-400">
                  <p>No messages yet</p>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Message Input */}
            <div className="p-4 border-t border-slate-200 dark:border-slate-700">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                  placeholder="Type your message..."
                  className="flex-1 input-field"
                />
                <button 
                  onClick={handleSendMessage}
                  className="btn btn-primary flex items-center gap-2"
                >
                  <Icon name="send" className="h-4 w-4" />
                  Send
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <h2 className="text-lg font-bold mb-4 border-b pb-2 dark:border-slate-700">AI Chatbot Settings</h2>
            
            <div className="space-y-6">
              <div className="bg-slate-50 dark:bg-slate-700/30 p-4 rounded-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-bold">Enable AI Assistant</h3>
                    <p className="text-sm text-slate-500">Automatically respond to customer inquiries</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input 
                      type="checkbox" 
                      className="sr-only peer" 
                      checked={appSettings.ai?.enabled || false}
                      onChange={(e) => store.updateAppSettings('ai', { ...appSettings.ai, enabled: e.target.checked })}
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                  </label>
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium mb-1">AI Model</label>
                  <select 
                    value={appSettings.ai?.chatModel || 'gemini-pro'}
                    onChange={(e) => store.updateAppSettings('ai', { ...appSettings.ai, chatModel: e.target.value })}
                    className="input-field"
                    disabled={!appSettings.ai?.enabled}
                  >
                    <option value="gemini-pro">Gemini Pro</option>
                    <option value="gpt-3.5-turbo">GPT-3.5 Turbo</option>
                    <option value="gpt-4">GPT-4</option>
                  </select>
                  <p className="text-xs text-slate-500 mt-1">Select the AI model for chat responses</p>
                </div>
                
                <div>
                  <label className="block text-sm font-medium mb-1">Response Tone</label>
                  <select 
                    value={appSettings.ai?.tone || 'professional'}
                    onChange={(e) => store.updateAppSettings('ai', { ...appSettings.ai, tone: e.target.value })}
                    className="input-field"
                    disabled={!appSettings.ai?.enabled}
                  >
                    <option value="professional">Professional</option>
                    <option value="friendly">Friendly</option>
                    <option value="casual">Casual</option>
                  </select>
                  <p className="text-xs text-slate-500 mt-1">Set the tone for AI responses</p>
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-1">System Prompt</label>
                <textarea
                  value={appSettings.ai?.systemPrompt || 'You are a helpful customer service assistant.'}
                  onChange={(e) => store.updateAppSettings('ai', { ...appSettings.ai, systemPrompt: e.target.value })}
                  className="input-field"
                  rows={4}
                  disabled={!appSettings.ai?.enabled}
                />
                <p className="text-xs text-slate-500 mt-1">Instructions for how the AI should behave</p>
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-1">API Key</label>
                <input
                  type="password"
                  value={appSettings.ai?.apiKey || ''}
                  onChange={(e) => store.updateAppSettings('ai', { ...appSettings.ai, apiKey: e.target.value })}
                  className="input-field"
                  placeholder="Enter your AI API key"
                  disabled={!appSettings.ai?.enabled}
                />
                <p className="text-xs text-slate-500 mt-1">API key for the selected AI service</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Chat;