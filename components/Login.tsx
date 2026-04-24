import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import type { User } from '../types';
import TwoFactorAuth from './TwoFactorAuth';
import { useAppStore } from '../hooks/useAppStore';
import { Icon } from './icons';
import UniversalLoader from './UniversalLoader';

const preloadErpShell = () =>
    Promise.allSettled([
        import('./ERPWrapper'),
        import('./Dashboard'),
        import('./Inventory'),
        import('./POS'),
    ]);

const Login: React.FC<{ onEnterPublic: () => void }> = ({ onEnterPublic }) => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const [requires2FA, setRequires2FA] = useState(false);
    const [authenticatedUser, setAuthenticatedUser] = useState<User | null>(null);
    const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });
    const [registrationSuccess, setRegistrationSuccess] = useState(false);
    const cardRef = useRef<HTMLDivElement>(null);
    const erpShellPreloadedRef = useRef(false);
    const navigate = useNavigate();
    const location = useLocation();

    const warmErpShell = () => {
        if (erpShellPreloadedRef.current) {
            return;
        }

        erpShellPreloadedRef.current = true;
        void preloadErpShell();
    };
    
    // Check for registration success in navigation state
    useEffect(() => {
        if (location.state?.registrationSuccess) {
            setRegistrationSuccess(true);
            setTimeout(() => setRegistrationSuccess(false), 5000);
        }
    }, [location.state]);

    useEffect(() => {
        const preloadTimer = window.setTimeout(() => {
            warmErpShell();
        }, 250);

        return () => {
            window.clearTimeout(preloadTimer);
        };
    }, []);
    
    const store = useAppStore();
    const { companyInfo, currentUser } = store;

    useEffect(() => {
        const unsubscribe = store.subscribeToCompanyInfo();
        return () => {
            unsubscribe();
        };
    }, [store]);
    
    // Check if user is a customer and redirect accordingly
    useEffect(() => {
        if (currentUser) {
            // Check if user has customer role
            if (currentUser.role === 'customer') {
                navigate('/portal');
            } else {
                navigate('/erp/dashboard');
            }
        }
    }, [currentUser, navigate]);
    // Mouse position tracking for glow effect
    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            if (cardRef.current) {
                const rect = cardRef.current.getBoundingClientRect();
                const x = e.clientX - rect.left;
                const y = e.clientY - rect.top;
                setMousePosition({ x, y });
            }
        };

        const cardElement = cardRef.current;
        if (cardElement) {
            cardElement.addEventListener('mousemove', handleMouseMove);
            cardElement.addEventListener('mouseleave', () => setMousePosition({ x: 0, y: 0 }));
        }

        return () => {
            if (cardElement) {
                cardElement.removeEventListener('mousemove', handleMouseMove);
                cardElement.removeEventListener('mouseleave', () => setMousePosition({ x: 0, y: 0 }));
            }
        };
    }, []);

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setIsLoading(true);

        try {
            const result = await store.login(username, password);

            if (result.requires2FA && result.user) {
                setAuthenticatedUser(result.user);
                setRequires2FA(true);
                return;
            }

            if (!result.success) {
                setError(result.error || 'Invalid email or password');
                return;
            }

            warmErpShell();
            navigate(result.user?.role === 'customer' ? '/portal' : '/erp/dashboard');

        } catch {
            setError('Invalid email or password');
        } finally {
            setIsLoading(false);
        }
    };



    if (requires2FA && authenticatedUser) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 p-4">
                <TwoFactorAuth 
                    user={authenticatedUser} 
                    onBack={() => {
                        setRequires2FA(false);
                        setAuthenticatedUser(null);
                        setUsername('');
                        setPassword('');
                    }}
                    onSuccess={() => {
                        // Reset form and state after successful 2FA
                        setUsername('');
                        setPassword('');
                        setRequires2FA(false);
                        setAuthenticatedUser(null);
                    }}
                />
            </div>
        );
    }

    // Animated button styles
    const animatedButtonStyles = `
        /* Login glow wrapper styles */
        .login-glow-wrapper {
            position: relative;
            border-radius: 16px;
            overflow: hidden;
        }
        
        .login-glow-effect {
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: radial-gradient(
                circle at var(--mouse-x, 50%) var(--mouse-y, 50%),
                rgba(120, 81, 169, 0.6) 0%,
                rgba(75, 45, 114, 0.8) 70%,
                transparent 100%
            );
            opacity: 0;
            transition: opacity 0.3s ease;
            pointer-events: none;
            z-index: 0;
        }
        
        .login-glow-wrapper:hover .login-glow-effect {
            opacity: 1;
        }
        
        .login-card-shell {
            position: relative;
            z-index: 1;
        }
        
        /* Disable glow on touch devices */
        @media (hover: none) and (pointer: coarse) {
            .login-glow-effect {
                display: none;
            }
        }

        .login-signin-btn {
            position: relative;
            padding: 10px 20px;
            border-radius: 7px;
            border: 1px solid rgb(61, 106, 255);
            font-size: 14px;
            text-transform: uppercase;
            font-weight: 600;
            letter-spacing: 2px;
            background: transparent;
            color: #fff;
            overflow: hidden;
            box-shadow: 0 0 0 0 transparent;
            transition: all 0.2s ease-in;
        }

        .login-signin-btn:hover {
            background: rgb(61, 106, 255);
            box-shadow: 0 0 30px 5px rgba(0, 142, 236, 0.815);
            transition: all 0.2s ease-out;
        }

        .login-signin-btn:hover::before {
            animation: sh02 0.5s linear;
        }

        .login-signin-btn::before {
            content: '';
            display: block;
            width: 0px;
            height: 86%;
            position: absolute;
            top: 7%;
            left: 0%;
            opacity: 0;
            background: #fff;
            box-shadow: 0 0 50px 30px #fff;
            transform: skewX(-20deg);
        }

        @keyframes sh02 {
            from { opacity: 0; left: 0%; }
            50% { opacity: 1; }
            to { opacity: 0; left: 100%; }
        }

        .login-signin-btn:active {
            box-shadow: 0 0 0 0 transparent;
            transition: box-shadow 0.2s ease-in;
        }
    `;

    return (
        <div 
            className="min-h-screen flex items-center justify-center bg-cover bg-center bg-no-repeat p-4 relative"
            style={{ 
                backgroundImage: "url('https://images.unsplash.com/photo-1560421683-0ea76ff8e4f6?q=80&w=2070&auto=format&fit=crop')",
                backgroundPosition: "center center",
                backgroundSize: "cover",
                backgroundRepeat: "no-repeat"
            }}
        >
            {/* Inject animated button styles */}
            <style>{animatedButtonStyles}</style>
            
            {/* View Public Catalog button - moved outside login card */}
            <div className="absolute top-4 right-4">
                <button 
                    onClick={onEnterPublic}
                    className="text-white/80 hover:text-white text-sm font-medium py-2 px-4 rounded-lg bg-black/20 backdrop-blur-sm border border-white/20 hover:bg-black/30 transition-all duration-200"
                >
                    View Public Catalog
                </button>
            </div>
            
            {/* Clean glow wrapper approach */}
            <div 
                ref={cardRef}
                className="login-glow-wrapper w-full max-w-md"
                style={{
                    '--mouse-x': `${mousePosition.x}px`,
                    '--mouse-y': `${mousePosition.y}px`
                } as React.CSSProperties}
            >
                <div className="login-glow-effect"></div>
                <div className="login-card-shell">
                    {/* EXISTING LOGIN CARD CONTENT - UNCHANGED */}
                    <div className="bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm rounded-2xl shadow-xl w-full max-w-md overflow-hidden border border-slate-200 dark:border-slate-700">
                        <div className="p-8">
                            <div className="text-center mb-8">
                                <div className="inline-flex items-center justify-center w-20 h-20 mb-4">
                                    {companyInfo.logo ? (
                                        <img src={companyInfo.logo} alt="Logo" className="w-full h-full object-contain rounded-lg" />
                                    ) : (
                                        <div className="w-16 h-16 rounded-full bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 9l3 3m0 0l3-3m-3 3v8m0-13.5a9 9 0 11-18 0 9 9 0 0118 0z" />
                                            </svg>
                                        </div>
                                    )}
                                </div>
                                <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{companyInfo.name}</h1>
                                <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">Sign in to your account</p>
                            </div>

                            <form onSubmit={handleLogin} className="space-y-6">
                                {error && (
                                    <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-300 text-sm p-3 rounded-lg text-center animate-pulse">
                                        {error}
                                    </div>
                                )}
                                
                                {registrationSuccess && (
                                    <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-600 dark:text-green-300 text-sm p-3 rounded-lg text-center">
                                        Registration successful! Your account is pending approval. Please wait for admin approval.
                                    </div>
                                )}
                                
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Username or Email</label>
                                    <input 
                                        type="text" 
                                        value={username} 
                                        onChange={(e) => setUsername(e.target.value)}
                                        className="input-field w-full px-4 py-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                        placeholder="Enter username or email"
                                        required
                                        autoFocus
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Password</label>
                                    <div className="relative">
                                        <input 
                                            type={showPassword ? "text" : "password"}
                                            value={password} 
                                            onChange={(e) => setPassword(e.target.value)}
                                            onFocus={warmErpShell}
                                            className="input-field w-full px-4 py-3 pr-12 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                            placeholder="Enter password"
                                            required
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute inset-y-0 right-0 px-4 flex items-center text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300"
                                        >
                                            <Icon name={showPassword ? 'eye-off' : 'eye'} size={20} />
                                        </button>
                                    </div>
                                </div>

                                <button 
                                    type="submit" 
                                    onMouseEnter={warmErpShell}
                                    onFocus={warmErpShell}
                                    disabled={isLoading}
                                    className={`login-signin-btn w-full py-3 flex justify-center items-center gap-2 ${isLoading ? 'opacity-70 cursor-not-allowed' : ''}`}
                                >
                                    {isLoading && <UniversalLoader size="xs" centered={false} label={null} className="shrink-0" />}
                                    {isLoading ? 'Signing In...' : 'Sign in'}
                                </button>
                            </form>
                            
                            <div className="mt-4 text-center">
                                <p className="text-sm text-slate-600 dark:text-slate-400">
                                    New customer?{' '}
                                    <Link to="/register" className="text-indigo-600 dark:text-indigo-400 hover:underline font-medium">
                                        Register here
                                    </Link>
                                </p>
                            </div>
                        </div>
                        
                        <div className="px-8 py-4 bg-slate-50/80 dark:bg-slate-700/40 border-t border-slate-200 dark:border-slate-700 text-center">
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                © {new Date().getFullYear()} {companyInfo.name}. All rights reserved.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Login;
