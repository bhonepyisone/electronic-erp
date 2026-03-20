import React, { useState, useEffect } from 'react';
import type { AppStore, User } from '../types';
import { httpsCallable, getFunctions } from "firebase/functions";
import { auth } from '../firebase';

interface TwoFactorAuthProps {
  store: AppStore;
  user: User;
  onVerify: (isValid: boolean) => void;
  onCancel: () => void;
}

const TwoFactorAuth: React.FC<TwoFactorAuthProps> = ({ store, user, onVerify, onCancel }) => {
  const [code, setCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // Get the session ID from the store's pending 2FA session
  const sessionId = store.pending2FASession?.sessionId;

  const handleVerify = async () => {
    if (!code) {
      setError('Please enter the verification code');
      return;
    }
    
    if (code.length !== 6) {
      setError('Code must be 6 digits');
      return;
    }
    
    if (!sessionId) {
      setError('No 2FA session found. Please try logging in again.');
      return;
    }
    
    setIsLoading(true);
    setError('');
    
    try {
      // Call the store's complete2FALogin function which handles the Firebase Cloud Function call
      const result = await store.complete2FALogin(sessionId, code);
      
      if (result.success) {
        onVerify(true);
      } else {
        setError(result.error || 'Invalid or expired code. Please try again.');
        setIsLoading(false);
      }
    } catch (err: any) {
      setError(err.message || 'Verification failed. Please try again.');
      setIsLoading(false);
      console.error('Error validating 2FA code:', err);
    }
  };

  const handleResend = () => {
    // Resending is typically handled by restarting the login flow
    onCancel();
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 dark:bg-slate-900 p-4">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-md overflow-hidden border border-slate-200 dark:border-slate-700">
        <div className="p-8">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-20 h-20 mb-4">
              <div className="w-16 h-16 rounded-full bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Two-Factor Authentication</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
              Enter the 6-digit code from your authenticator app
            </p>
          </div>

          <div className="space-y-6">
            {error && (
              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-300 text-sm p-3 rounded-lg text-center animate-pulse">
                {error}
              </div>
            )}
            
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Verification Code
              </label>
              <input 
                type="text" 
                value={code} 
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="input-field text-center text-2xl tracking-widest font-mono"
                placeholder="000000"
                maxLength={6}
                autoFocus
                disabled={isLoading}
                onKeyPress={(e) => {
                  if (e.key === 'Enter') {
                    handleVerify();
                  }
                }}
              />
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                Enter the 6-digit code from your authenticator app
              </p>
            </div>

            <div className="flex gap-3">
              <button 
                onClick={handleVerify}
                disabled={isLoading || code.length !== 6}
                className={`btn btn-primary flex-1 py-3 shadow-lg shadow-indigo-200 dark:shadow-none flex justify-center items-center gap-2 ${(isLoading || code.length !== 6) ? 'opacity-70 cursor-not-allowed' : ''}`}
              >
                {isLoading && (
                  <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                )}
                {isLoading ? 'Verifying...' : 'Verify'}
              </button>
              
              <button 
                onClick={onCancel}
                disabled={isLoading}
                className="btn btn-secondary py-3 flex-1"
              >
                Cancel
              </button>
            </div>
            
            <div className="relative my-4">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200 dark:border-slate-700"></div>
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-white dark:bg-slate-800 text-slate-500">Having trouble?</span>
              </div>
            </div>
            
            <button 
              onClick={handleResend}
              className="btn btn-ghost w-full py-3 flex justify-center items-center gap-2"
            >
              Back to Login
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TwoFactorAuth;