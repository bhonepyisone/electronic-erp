import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { onAuthStateChanged } from 'firebase/auth';
import type { AppSettings, CompanyInfo, Product } from '../types';
import { auth } from '../firebase';
import PublicCatalogLoader from './PublicCatalogLoader';
import { fetchPublicConfigOnce, subscribeToPublicConfig } from '../services/firestore/public-config.service';
import { usePublicCatalogProducts } from '../hooks/usePublicCatalogProducts';
import { formatCurrency, getCurrencyConfigFromSettings } from '../utils/currencyFormatter';

// Launch button styles
const launchButtonStyles = `
  .launch-button {
    display: flex;
    align-items: center;
    font-family: inherit;
    cursor: pointer;
    font-weight: 500;
    font-size: 17px;
    padding: 0.08em 0.28em 0.08em 0.18em;
    color: white;
    background: linear-gradient(to right, #0f0c29, #302b63, #24243e);
    border: none;
    letter-spacing: 0.05em;
    border-radius: 16px;
  }

  .launch-button svg {
    margin-right: 6px;
    transform: rotate(30deg);
    transition: transform 0.5s cubic-bezier(0.76, 0, 0.24, 1);
  }

  .launch-button span {
    transition: transform 0.5s cubic-bezier(0.76, 0, 0.24, 1);
  }

  .launch-button:hover svg {
    transform: translateX(5px) rotate(90deg);
  }

  .launch-button:hover span {
    transform: translateX(7px);
  }
`;

const DEFAULT_PUBLIC_COMPANY_INFO: CompanyInfo = {
    name: 'My Company',
    address: '',
    phone: '',
    email: '',
    website: '',
    logo: '',
    socials: {},
    socialLinks: [],
};
const DEFAULT_PUBLIC_APP_SETTINGS = {
    financials: {
        baseCurrency: 'USD',
        currencySymbol: '$',
        currency: {
            code: 'USD',
            symbol: '$',
            position: 'prefix',
            decimalPlaces: 2,
            thousandSeparator: ',',
            decimalSeparator: '.',
        },
        taxRate: 0,
    },
    pubStore: {
        floatingChat: {
            enabled: false,
            chats: [],
            position: 'bottom-right',
        },
    },
} as AppSettings;

const mergePublicAppSettings = (incoming?: Partial<AppSettings>): AppSettings => ({
    ...DEFAULT_PUBLIC_APP_SETTINGS,
    ...(incoming || {}),
    financials: {
        ...DEFAULT_PUBLIC_APP_SETTINGS.financials,
        ...(incoming?.financials || {}),
        currency: {
            ...DEFAULT_PUBLIC_APP_SETTINGS.financials.currency,
            ...(incoming?.financials?.currency || {}),
        },
    },
    pubStore: {
        ...DEFAULT_PUBLIC_APP_SETTINGS.pubStore,
        ...(incoming?.pubStore || {}),
        floatingChat: {
            ...DEFAULT_PUBLIC_APP_SETTINGS.pubStore.floatingChat,
            ...(incoming?.pubStore?.floatingChat || {}),
        },
    },
}) as AppSettings;

const LandingPage: React.FC = () => {
    const [scrolled, setScrolled] = useState(false);
    const { publicProducts, productsLoaded, loadingTimeout } = usePublicCatalogProducts();
    const [companyInfo, setCompanyInfo] = useState<CompanyInfo>(DEFAULT_PUBLIC_COMPANY_INFO);
    const [appSettings, setAppSettings] = useState<AppSettings>(DEFAULT_PUBLIC_APP_SETTINGS);
    const navigate = useNavigate();

    // Inject launch button styles
    useEffect(() => {
        const style = document.createElement('style');
        style.innerHTML = launchButtonStyles;
        document.head.appendChild(style);
        
        // Cleanup function to remove styles when component unmounts
        return () => {
            document.head.removeChild(style);
        };
    }, []);

    // Check if user is authenticated and redirect to ERP if they are
    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
            if (firebaseUser) {
                navigate('/erp/dashboard');
            }
        });

        return () => {
            unsubscribe();
        };
    }, [navigate]);

    useEffect(() => {
        let hasLiveConfig = false;

        void fetchPublicConfigOnce()
            .then((config) => {
                if (hasLiveConfig) {
                    return;
                }

                setCompanyInfo(config.companyInfo || DEFAULT_PUBLIC_COMPANY_INFO);
                setAppSettings(mergePublicAppSettings(config.appSettings));
            })
            .catch((error) => {
                console.error('LandingPage: failed to fetch public config', error);
            });

        const unsubscribe = subscribeToPublicConfig((config) => {
            hasLiveConfig = true;
            setCompanyInfo(config.companyInfo || DEFAULT_PUBLIC_COMPANY_INFO);
            setAppSettings(mergePublicAppSettings(config.appSettings));
        });

        return () => {
            unsubscribe();
        };
    }, []);

    useEffect(() => {
        const handleScroll = () => setScrolled(window.scrollY > 20);
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    const scrollToSection = (id: string) => {
        const element = document.getElementById(id);
        if (element) {
            element.scrollIntoView({ behavior: 'smooth' });
        }
    };

    // Function to get display price (using retail price by default)
    const getDisplayPrice = (product: Product) => {
        if (product.variants && product.variants.length > 0) {
            return product.variants[0]?.salePrice || product.variants[0]?.wholesalePrice || 0;
        }
        return 0;
    };

    // Function to get total stock
    const getTotalStock = (product: Product) => {
        if (product.variants && product.variants.length > 0) {
            return product.variants.reduce((acc, variant) => acc + (variant.quantity || 0), 0);
        }
        return 0;
    };

    const currencyConfig = getCurrencyConfigFromSettings(appSettings);
    const formatMoney = (amount: number) => formatCurrency(amount, currencyConfig);

    // Function to render product card
    const ProductCard = ({ product }: { product: Product }) => {
        const displayPrice = getDisplayPrice(product);
        const totalStock = getTotalStock(product);
        const hasStock = totalStock > 0;
        const salesType = product.salesType || 'Retail';
        
        const salesTypeLabel = salesType === 'Both' ? 'Retail & Wholesale' : salesType;

        return (
            <div 
                className="group bg-white dark:bg-slate-900 rounded-xl overflow-hidden border border-slate-100 dark:border-slate-800 hover:border-indigo-500 dark:hover:border-indigo-500 hover:shadow-lg hover:shadow-indigo-500/10 transition-all duration-300 flex flex-col h-full relative"
            >
                <div className="aspect-square bg-slate-100 dark:bg-slate-800 relative overflow-hidden">
                    {product.images && product.images.length > 0 ? (
                        <img 
                            src={product.images[0]} 
                            alt={product.name} 
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                            loading="lazy"
                        />
                    ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-300">
                            <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
                        </div>
                    )}
                    
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
                        <Link to="/public-store" className="px-5 py-1.5 bg-white text-slate-900 rounded-full font-semibold text-xs transform translate-y-4 group-hover:translate-y-0 transition-transform duration-300">
                            Quick View
                        </Link>
                    </div>

                    <div className="absolute top-2 left-2 flex flex-col gap-1">
                        {product.variants && product.variants[0]?.warranty && (
                            <span className="bg-slate-900/80 backdrop-blur-sm text-white text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wide shadow-sm">
                                {product.variants[0]?.warranty}
                            </span>
                        )}
                    </div>
                    
                    <div className="absolute top-2 right-2">
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${hasStock ? 'bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-400' : 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-400'}`}>
                            {hasStock ? `${totalStock} in stock` : 'Out of stock'}
                        </span>
                    </div>
                </div>

                <div className="p-3 flex flex-col flex-1">
                    <div className="flex justify-between items-center mb-1">
                        <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">{product.brand}</span>
                        <span className="text-[9px] text-slate-400 dark:text-slate-500 font-medium">
                            {salesTypeLabel}
                        </span>
                    </div>
                    
                    <div className="text-[10px] text-slate-400 dark:text-slate-500 font-mono mb-1">
                        {product.model}
                    </div>
                    
                    <div className="mt-auto pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                        <p className="text-base font-bold text-slate-900 dark:text-white">
                            {formatMoney(displayPrice || 0)}
                        </p>
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-sans selection:bg-indigo-500 selection:text-white overflow-x-hidden">
            {/* Premium Navbar */}
            <header 
                className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${
                    scrolled 
                    ? 'bg-white/90 dark:bg-slate-900/90 backdrop-blur-md shadow-lg py-3' 
                    : 'bg-transparent py-6'
                }`}
            >
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
                    <div className="flex items-center gap-3 cursor-pointer group" onClick={() => scrollToSection('home')}>
                        <div className="h-10 w-10 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-xl flex items-center justify-center text-white font-bold text-lg shadow-lg group-hover:shadow-indigo-500/50 transition-all duration-300">
                            J
                        </div>
                        <span className={`font-bold text-xl tracking-tight transition-colors ${scrolled ? 'text-slate-900 dark:text-white' : 'text-white mix-blur-difference'}`}>
                            {companyInfo.name}
                        </span>
                    </div>

                    <nav className={`hidden md:flex items-center gap-8 text-sm font-medium ${scrolled ? 'text-slate-600 dark:text-slate-300' : 'text-white/90'}`}>
                        {['Home', 'Features', 'Catalog', 'Contact'].map((item) => (
                            <button 
                                key={item}
                                onClick={() => scrollToSection(item.toLowerCase())} 
                                className="relative group py-2"
                            >
                                {item}
                                <span className="absolute bottom-0 left-0 w-0 h-0.5 bg-indigo-500 transition-all duration-300 group-hover:w-full"></span>
                            </button>
                        ))}
                    </nav>

                    <div className="flex items-center gap-4">
                        <button 
                            className="launch-button"
                            onClick={() => navigate("/login")}
                        >
                            <svg
                                height="24"
                                width="24"
                                viewBox="0 0 24 24"
                                xmlns="http://www.w3.org/2000/svg"
                            >
                                <path d="M0 0h24v24H0z" fill="none" />
                                <path
                                    d="M5 13c0-5.088 2.903-9.436 7-11.182C16.097 3.564 19 7.912 19 13c0 .823-.076 1.626-.22 2.403l1.94 1.832a.5.5 0 0 1 .095.603l-2.495 4.575a.5.5 0 0 1-.793.114l-2.234-2.234a1 1 0 0 0-.707-.293H9.414a1 1 0 0 0-.707.293l-2.234 2.234a.5.5 0 0 1-.793-.114l-2.495-4.575a.5.5 0 0 1 .095-.603l1.94-1.832C5.077 14.626 5 13.823 5 13zm1.476 6.696l.817-.817A3 3 0 0 1 9.414 18h5.172a3 3 0 0 1 2.121.879l.817.817.982-1.8-1.1-1.04a2 2 0 0 1-.593-1.82c.124-.664.187-1.345.187-2.036 0-3.87-1.995-7.3-5-8.96C8.995 5.7 7 9.13 7 13c0 .691.063 1.372.187 2.037a2 2 0 0 1-.593 1.82l-1.1 1.039.982 1.8zM12 13a2 2 0 1 1 0-4 2 2 0 0 1 0 4z"
                                    fill="currentColor"
                                />
                            </svg>
                            <span>Launch</span>
                        </button>
                    </div>
                </div>
            </header>

            {/* Hero Slideshow */}
            <HeroSlider scrollToCatalog={() => scrollToSection('catalog')} />

            {/* Full Width Video Section */}
            <section id="experience" className="relative w-full h-[70vh] overflow-hidden bg-black z-10">
                <video 
                    className="absolute inset-0 w-full h-full object-cover opacity-60"
                    autoPlay 
                    muted 
                    loop 
                    playsInline
                    poster="https://images.unsplash.com/photo-1588508065123-287b28e013da?q=80&w=2000&auto=format&fit=crop"
                >
                    <source src="https://assets.mixkit.co/videos/preview/mixkit-hands-typing-on-a-laptop-keyboard-1731-large.mp4" type="video/mp4" />
                    Your browser does not support the video tag.
                </video>
                <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/80"></div>
                
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
                    <Reveal>
                        <span className="px-3 py-1 rounded-full border border-white/30 text-white/80 text-xs font-bold uppercase tracking-widest mb-4 backdrop-blur-md inline-block">
                            Precision Engineering
                        </span>
                    </Reveal>
                    <Reveal delay={200}>
                        <h2 className="text-4xl md:text-6xl font-extrabold text-white tracking-tight mb-6 drop-shadow-xl max-w-4xl">
                            Where Technology Meets <br/>
                            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-cyan-400">Expertise</span>
                        </h2>
                    </Reveal>
                    <Reveal delay={400}>
                        <p className="text-lg md:text-xl text-slate-200 max-w-2xl leading-relaxed drop-shadow-md">
                            Explore our curated collection of high-performance laptops and certified components. Restored to perfection, ready for anything.
                        </p>
                    </Reveal>
                </div>
            </section>

            {/* Features / Trust Section */}
            <section id="features" className="py-24 bg-white dark:bg-slate-950 relative overflow-hidden z-20">
                <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-slate-200 dark:via-slate-700 to-transparent"></div>
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center mb-16">
                        <Reveal>
                            <span className="text-indigo-600 dark:text-indigo-400 font-bold uppercase tracking-widest text-xs mb-2 block">Why Choose Us</span>
                            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 dark:text-white">Refurbished Excellence</h2>
                        </Reveal>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-12">
                        <Reveal delay={100}>
                            <FeatureCard 
                                icon={<ShieldCheckIcon className="w-8 h-8" />}
                                title="Certified Quality"
                                description="Every device undergoes a rigorous 50-point inspection process by certified technicians."
                                delay={0}
                            />
                        </Reveal>
                        <Reveal delay={300}>
                            <FeatureCard 
                                icon={<GlobeIcon className="w-8 h-8" />}
                                title="Wholesale Network"
                                description="Join our global network of partners. Bulk pricing and dedicated support for business clients."
                                delay={0}
                            />
                        </Reveal>
                        <Reveal delay={500}>
                            <FeatureCard 
                                icon={<SparklesIcon className="w-8 h-8" />}
                                title="Eco-Friendly Choice"
                                description="Reduce e-waste by choosing premium refurbished tech. Sustainable performance for the future."
                                delay={0}
                            />
                        </Reveal>
                    </div>
                </div>
            </section>

            {/* Catalog Section */}
            <section id="catalog" className="py-24 bg-slate-50 dark:bg-slate-950 z-20">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <Reveal>
                        <div className="flex flex-col md:flex-row justify-between items-end mb-12 gap-6">
                            <div>
                                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-100/50 dark:bg-indigo-500/20 border border-indigo-200 dark:border-indigo-500/30 text-indigo-600 dark:text-indigo-300 text-xs font-medium mb-4 backdrop-blur-md">
                                    <span className="relative flex h-2 w-2">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
                                    </span>
                                    Live Inventory Sync
                                </div>
                                <h2 className="text-3xl font-bold text-slate-900 dark:text-white mb-4">Current Inventory</h2>
                                <p className="text-slate-500 dark:text-slate-400">
                                    Live stock from all branches. Updated in real-time.
                                </p>
                            </div>
                            
                            <Link 
                                to="/public-store" 
                                className="group relative inline-flex items-center justify-center p-4 px-8 py-3 overflow-hidden font-medium text-indigo-600 transition duration-300 ease-out border-2 border-indigo-500 rounded-full shadow-md"
                            >
                                <span className="absolute inset-0 flex items-center justify-center w-full h-full text-white duration-300 -translate-x-full bg-indigo-500 group-hover:translate-x-0 ease">
                                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
                                </span>
                                <span className="absolute flex items-center justify-center w-full h-full text-indigo-500 transition-all duration-300 transform group-hover:translate-x-full ease">Browse Full Catalog</span>
                                <span className="relative invisible">Browse Full Catalog</span>
                            </Link>
                        </div>
                    </Reveal>

                    {/* Product Grid - Top 6 products with most stock */}
                    {!productsLoaded && !loadingTimeout ? (
                        <PublicCatalogLoader compact companyName={companyInfo.name} companyLogo={companyInfo.logo} />
                    ) : publicProducts.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                            {/* Sort products by stock quantity and show top 6 */}
                            {publicProducts
                                .filter(p => p.live !== false)  // Ensure only live products are shown
                                .slice() // Create a copy to avoid mutating original array
                                .sort((a, b) => {
                                    const stockA = getTotalStock(a);
                                    const stockB = getTotalStock(b);
                                    return stockB - stockA; // Descending order (most stock first)
                                })
                                .slice(0, 6) // Take top 6 products
                                .map((product, idx) => (
                                    <Reveal key={product.id} delay={idx * 50}>
                                        <ProductCard product={product} />
                                    </Reveal>
                                ))
                            }
                        </div>
                    ) : (
                        <div className="text-center py-12">
                            <div className="inline-block p-6 rounded-full bg-slate-100 dark:bg-slate-800 mb-4">
                                <svg className="w-12 h-12 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
                            </div>
                            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">No live products available</h3>
                            <p className="text-slate-500 dark:text-slate-400">Check back later for our latest inventory.</p>
                        </div>
                    )}
                </div>
            </section>

            {/* Premium Footer */}
            <footer id="contact" className="bg-slate-950 text-white pt-20 pb-10 border-t border-slate-900 z-20">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-16">
                        <div className="md:col-span-2 space-y-10">
                            <Reveal>
                                <div className="flex items-start gap-4">
                                    <div className="h-16 w-16 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-xl flex items-center justify-center text-white font-bold text-lg shadow-lg">
                                        J
                                    </div>
                                    <div>
                                        <p className="text-slate-400 leading-relaxed max-w-md text-sm">
                                            Your trusted partner for premium refurbished technology. We breathe new life into enterprise-grade hardware, delivering performance you can count on.
                                        </p>
                                    </div>
                                </div>
                            </Reveal>
                        </div>
                        
                        <div>
                            <Reveal delay={200}>
                                <h3 className="text-sm font-bold uppercase tracking-widest text-slate-500 mb-6">Navigation</h3>
                                <ul className="space-y-4">
                                    <li><button onClick={() => scrollToSection('home')} className="text-slate-400 hover:text-white transition-colors">Home</button></li>
                                    <li><Link to="/public-store" className="text-slate-400 hover:text-white transition-colors">Browse Catalog</Link></li>
                                    <li><button onClick={() => scrollToSection('features')} className="text-slate-400 hover:text-white transition-colors">Features</button></li>
                                    <li><button onClick={() => scrollToSection('contact')} className="text-slate-400 hover:text-white transition-colors">Contact</button></li>
                                </ul>
                            </Reveal>
                        </div>

                        <div>
                            <Reveal delay={400}>
                                <h3 className="text-sm font-bold uppercase tracking-widest text-slate-500 mb-6">Contact</h3>
                                <ul className="space-y-4 text-sm text-slate-400">
                                    <li className="flex items-start gap-3">
                                        <div className="w-5 h-5 mt-0.5 rounded bg-indigo-500/20 flex items-center justify-center text-indigo-400 text-[10px]">📍</div>
                                        <span>123 Tech Street, Bangkok, Thailand</span>
                                    </li>
                                    <li className="flex items-center gap-3">
                                        <div className="w-5 h-5 rounded bg-indigo-500/20 flex items-center justify-center text-indigo-400 text-[10px]">📞</div>
                                        <span>+66 123 456 789</span>
                                    </li>
                                    <li className="flex items-center gap-3">
                                        <div className="w-5 h-5 rounded bg-indigo-500/20 flex items-center justify-center text-indigo-400 text-[10px]">✉️</div>
                                        <span>info@jm505.com</span>
                                    </li>
                                </ul>
                            </Reveal>
                        </div>
                    </div>
                    
                    <div className="pt-8 border-t border-slate-900 flex flex-col md:flex-row justify-between items-center gap-4 text-xs text-slate-600">
                        <p>&copy; {new Date().getFullYear()} {companyInfo.name}. All rights reserved.</p>
                        <p>Powered by <span className="text-indigo-500 font-bold">Vozz ERP</span></p>
                    </div>
                </div>
            </footer>
        </div>
    );
};

// --- Helper Components ---

const Reveal: React.FC<{ children: React.ReactNode, className?: string, delay?: number }> = ({ children, className = "", delay = 0 }) => {
    const [isVisible, setIsVisible] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const observer = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting) {
                setIsVisible(true);
                observer.disconnect(); // Only animate once
            }
        }, { threshold: 0.1 });

        if (ref.current) {
            observer.observe(ref.current);
        }

        return () => observer.disconnect();
    }, []);

    return (
        <div 
            ref={ref} 
            className={`transition-all duration-1000 ease-out transform ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'} ${className}`}
            style={{ transitionDelay: `${delay}ms` }}
        >
            {children}
        </div>
    );
};

const HeroSlider: React.FC<{ scrollToCatalog: () => void }> = ({ scrollToCatalog }) => {
    const [currentSlide, setCurrentSlide] = useState(0);
    const slides = [
        {
            image: "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?q=80&w=2000&auto=format&fit=crop",
            title: "Premium Refurbished Laptops",
            subtitle: "Enterprise-grade performance at a fraction of the cost."
        },
        {
            image: "https://images.unsplash.com/photo-1591799264318-7e6ef8ddb7ea?q=80&w=2000&auto=format&fit=crop",
            title: "High-Performance Parts",
            subtitle: "Upgrade your rig with certified components."
        },
        {
            image: "https://images.unsplash.com/photo-1550041473-d296a3a8a18a?q=80&w=2000&auto=format&fit=crop",
            title: "Wholesale Solutions",
            subtitle: "Bulk pricing and dedicated support for businesses."
        }
    ];

    useEffect(() => {
        const timer = setInterval(() => setCurrentSlide(prev => (prev + 1) % slides.length), 5000);
        return () => clearInterval(timer);
    }, [slides.length]);

    return (
        <section id="home" className="relative h-screen min-h-[600px] flex items-center overflow-hidden">
            {slides.map((slide, index) => (
                <div 
                    key={index}
                    className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${currentSlide === index ? 'opacity-100' : 'opacity-0'}`}
                >
                    <img src={slide.image} alt={slide.title} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-r from-slate-900/90 via-slate-900/60 to-transparent"></div>
                </div>
            ))}
            
            <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
                <div className="max-w-2xl">
                    <div className="overflow-hidden mb-4">
                        <h1 className={`text-5xl md:text-7xl font-extrabold text-white tracking-tight leading-tight transition-transform duration-700 delay-300 ${currentSlide >= 0 ? 'translate-y-0' : 'translate-y-full'}`}>
                            {slides[currentSlide].title}
                        </h1>
                    </div>
                    <p className="text-xl md:text-2xl text-slate-300 mb-8 font-light">
                        {slides[currentSlide].subtitle}
                    </p>
                    <div className="flex gap-4">
                        <button onClick={scrollToCatalog} className="px-8 py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full font-bold text-lg transition-all hover:scale-105 hover:shadow-lg hover:shadow-indigo-500/50">
                            Shop Now
                        </button>
                        <Link to="/public-store" className="px-8 py-4 bg-transparent border border-white/30 text-white rounded-full font-bold text-lg hover:bg-white hover:text-slate-900 transition-all backdrop-blur-sm">
                            View Catalog
                        </Link>
                    </div>
                </div>
            </div>

            <div className="absolute bottom-10 left-1/2 transform -translate-x-1/2 flex gap-3 z-20">
                {slides.map((_, idx) => (
                    <button 
                        key={idx} 
                        onClick={() => setCurrentSlide(idx)}
                        className={`w-12 h-1 rounded-full transition-all duration-300 ${currentSlide === idx ? 'bg-white' : 'bg-white/30'}`} 
                    />
                ))}
            </div>
        </section>
    );
};

const FeatureCard: React.FC<{ icon: React.ReactNode, title: string, description: string, delay: number }> = ({ icon, title, description, delay }) => (
    <div 
        className="group relative p-8 rounded-3xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 overflow-hidden transition-all duration-500 hover:-translate-y-2 hover:shadow-2xl hover:shadow-indigo-500/15"
    >
        {/* Gradient Background Reveal */}
        <div className="absolute inset-0 bg-gradient-to-br from-white to-indigo-50/50 dark:from-slate-800 dark:to-indigo-900/20 opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
        
        {/* Animated Abstract Shape */}
        <div className="absolute -right-12 -top-12 w-40 h-40 bg-indigo-500/10 rounded-full blur-3xl group-hover:bg-indigo-500/20 transition-all duration-700 group-hover:scale-150"></div>

        <div className="relative z-10">
            {/* Icon Container with 3D-like flip/scale effect */}
            <div className="w-16 h-16 rounded-2xl bg-white dark:bg-slate-700 flex items-center justify-center text-indigo-600 dark:text-indigo-400 mb-6 shadow-sm border border-slate-100 dark:border-slate-600 group-hover:scale-110 group-hover:rotate-3 group-hover:bg-indigo-600 group-hover:border-indigo-500 group-hover:text-white transition-all duration-500 ease-out">
                {icon}
            </div>
            
            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-3 group-hover:text-indigo-700 dark:group-hover:text-indigo-300 transition-colors duration-300">
                {title}
            </h3>
            
            <p className="text-slate-500 dark:text-slate-400 leading-relaxed group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-colors duration-300">
                {description}
            </p>
        </div>
        
        {/* Bottom Accent Line */}
        <div className="absolute bottom-0 left-0 h-1 w-full bg-gradient-to-r from-indigo-500 to-purple-500 transform scale-x-0 group-hover:scale-x-100 transition-transform duration-500 origin-left"></div>
    </div>
);

// Icons
const ShieldCheckIcon = ({className}: {className?:string}) => <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" /></svg>;
const GlobeIcon = ({className}: {className?:string}) => <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
const SparklesIcon = ({className}: {className?:string}) => <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m1-15l1.09 2.18L15 6l-2.18 1.09L12 9.27l-1.09-2.18L8.73 6l2.18-1.09L12 3zM3 15l1.09 2.18L6 18l-2.18 1.09L3 21.27l-1.09-2.18L-.27 18l2.18-1.09L3 15z" /></svg>;

export default LandingPage;
