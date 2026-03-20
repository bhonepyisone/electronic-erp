
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import type { AppStore, Product, SocialLink } from '../types';
import { useCustomAlerts } from '../hooks/useCustomAlerts';
import * as FaIcons from 'react-icons/fa';
import * as SiIcons from 'react-icons/si';
import * as MdIcons from 'react-icons/md';
import * as BiIcons from 'react-icons/bi';
import * as HiIcons from 'react-icons/hi';
import * as IoIcons from 'react-icons/io5';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { auth } from '../firebase';

// Launch button styles
const launchButtonStyles = `
  .launch-button {
    display: flex;
    align-items: center;
    font-family: inherit;
    cursor: pointer;
    font-weight: 500;
    font-size: 17px;
    padding: 0.8em 1.3em 0.8em 0.9em;
    color: white;
    background: linear-gradient(to right, #0f0c29, #302b63, #24243e);
    border: none;
    letter-spacing: 0.05em;
    border-radius: 16px;
  }

  .launch-button svg {
    margin-right: 6px;
    transform: rotate(0deg);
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

const PublicStore: React.FC<{ store: AppStore; onExit: () => void }> = ({ store, onExit }) => {
    const navigate = useNavigate();
    const { companyInfo, currentUser, currentBranch, branches } = store;
    
    // Override native alert/confirm/prompt with custom modals
    useCustomAlerts();
    
    const activeBranch = branches.find(b => b.id === currentBranch) || branches[0];
    const branchSocialLinks = activeBranch?.socialLinks || companyInfo.socialLinks || [];
    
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
    
    // Fetch public products separately from the publicProducts collection
    const [publicProducts, setPublicProducts] = useState<Product[]>([]);
    const [productsLoaded, setProductsLoaded] = useState(false);
    
    const [scrolled, setScrolled] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [pricingMode, setPricingMode] = useState<'Retail' | 'Wholesale'>('Retail');
    const [categoryFilter, setCategoryFilter] = useState('All');
    const [brandFilter, setBrandFilter] = useState('All');
    const [stockFilter, setStockFilter] = useState('All');
    const [minPrice, setMinPrice] = useState<string>('');
    const [maxPrice, setMaxPrice] = useState<string>('');
    const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' }>({ key: 'name', direction: 'asc' });
    const [policyView, setPolicyView] = useState<'warranty' | 'terms' | null>(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
    const itemsPerPage = 20;
    
    // Handle add to cart
    const handleAddToCart = async (product: Product) => {
        if (!currentUser || currentUser.role !== 'customer') {
            navigate('/login');
            return;
        }

        const firstVariant = product.variants && product.variants.length > 0 ? product.variants[0] : null;
        if (!firstVariant) return;

        const price = pricingMode === 'Retail' ? firstVariant.salePrice : firstVariant.wholesalePrice;

        try {
            const functions = getFunctions();
            functions.region = 'us-central1';
            const addToCustomerCart = httpsCallable(functions, 'addToCustomerCart');
            
            await addToCustomerCart({
                productId: product.id,
                variantId: firstVariant.id,
                quantity: 1,
                price: price,
                name: product.name,
                image: product.images?.[0] || ''
            });

            alert('Added to cart!');
        } catch (error) {
            console.error('Error adding to cart:', error);
            alert('Failed to add to cart');
        }
    };
    
    // Loading state is handled by the new publicProducts state
    const [loadingTimeout, setLoadingTimeout] = useState(false);
    
    useEffect(() => {
        if (store.products.length > 0) {
            setProductsLoaded(true);
        }
         
    }, [store.products.length]);
    
    // Set a timeout to avoid infinite loading
    useEffect(() => {
        const timer = setTimeout(() => {
            if (!productsLoaded && store.products.length === 0) {
                setLoadingTimeout(true);
                console.log('PublicStore: Loading timeout reached, showing available products or empty state');
            }
        }, 10000); // 10 seconds timeout
        
        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [productsLoaded]);
    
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
    
    const productCategories = ['All Categories', ...store.productCategories];
    const brands = ['All', ...Array.from(new Set(publicProducts.map(p => p.brand))).filter(Boolean)];
    
    // Only apply filtering if products are loaded
    const filteredProducts = productsLoaded && publicProducts.length > 0 ? publicProducts.filter(p => {
        const matchesSearch = (p.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                              p.brand?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                              p.model?.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesCategory = categoryFilter === 'All Categories' || categoryFilter === 'All' || p.category === categoryFilter;
        const matchesBrand = brandFilter === 'All' || p.brand === brandFilter;
        
        // Safely access variants array and its first element
        const firstVariant = p.variants && p.variants.length > 0 ? p.variants[0] : null;
        const price = pricingMode === 'Retail' ? firstVariant?.salePrice : firstVariant?.wholesalePrice;
        const matchesMinPrice = minPrice === '' || (price || 0) >= parseFloat(minPrice);
        const matchesMaxPrice = maxPrice === '' || (price || 0) <= parseFloat(maxPrice);
        
        let matchesStock = true;
        const totalStock = p.variants ? p.variants.reduce((acc, v) => acc + (v.quantity || 0), 0) : 0;
        if (stockFilter === 'In Stock') matchesStock = totalStock > 0;
        if (stockFilter === 'Out of Stock') matchesStock = totalStock === 0;
        
        // Since products come from publicProducts collection, they are all live by definition
        // No need to check live status again
        
        return matchesSearch && matchesCategory && matchesBrand && matchesMinPrice && matchesMaxPrice && matchesStock;
    }).sort((a, b) => {
        // Simplified sort
        return sortConfig.direction === 'asc'
            ? (a.name || '').localeCompare(b.name || '')
            : (b.name || '').localeCompare(a.name || '');
    }) : [];
    
    const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
    const paginatedProducts = filteredProducts.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
    
    const clearFilters = () => {
        setSearchTerm('');
        setCategoryFilter('All');
        setBrandFilter('All');
        setStockFilter('All');
        setMinPrice('');
        setMaxPrice('');
        setCurrentPage(1);
    };
    
    // Reset to first page when filters change or when product live status changes
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, categoryFilter, brandFilter, stockFilter, minPrice, maxPrice, pricingMode, publicProducts]);
    
    // Log when products change to debug live status updates
    useEffect(() => {
        console.log('=== PUBLIC STORE DEBUG ===');
        console.log('Products loaded status:', productsLoaded);
        console.log('Products updated in PublicStore:', publicProducts.length);
        console.log('Raw products data:', publicProducts.map(p => ({
            id: p.id,
            name: p.name,
            live: p.live,
            liveType: typeof p.live
        })));
        
        
        const liveProducts = publicProducts.filter(p => p.live !== false);
        const notLiveProducts = publicProducts.filter(p => p.live === false);
        const undefinedLiveProducts = publicProducts.filter(p => p.live === undefined);
        
        console.log(`Live products: ${liveProducts.length}`);
        console.log(`Not live products: ${notLiveProducts.length}`);
        console.log(`Undefined live products: ${undefinedLiveProducts.length}`);
        console.log('Filtered products (should show live ones):', liveProducts.map(p => ({
            id: p.id,
            name: p.name,
            live: p.live
        })));
        console.log('=======================');
    }, [publicProducts, productsLoaded]);
    
    // Fetch public products from the publicProducts collection
    useEffect(() => {
        const unsubscribe = store.subscribeToPublicProducts(setPublicProducts);
        
        // Mark products as loaded once we receive the first batch
        const loadHandler = setTimeout(() => {
            setProductsLoaded(true);
        }, 100); // Small delay to ensure the subscription is set up
        
        return () => {
            clearTimeout(loadHandler);
            unsubscribe();
        };
    }, [store]);
    
    // Show loading while waiting for products
    if (!productsLoaded && !loadingTimeout) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
                    <p className="mt-4 text-slate-600 dark:text-slate-400">Loading products...</p>
                    <p className="text-sm text-slate-500 dark:text-slate-500 mt-2">If this takes too long, check your connection or refresh the page.</p>
                </div>
            </div>
        );
    }
    
    // If timeout occurred but still no products, check if we should show empty state
    if (!productsLoaded && loadingTimeout && store.products.length === 0) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
                <div className="text-center max-w-md mx-auto p-4">
                    <div className="text-indigo-600 text-6xl mb-4">🛒</div>
                    <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">No Products Available</h2>
                    <p className="text-slate-600 dark:text-slate-400 mb-4">
                        There are currently no live products available in the public store.
                    </p>
                    <button 
                        onClick={() => window.location.reload()}
                        className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
                    >
                        Refresh Page
                    </button>
                </div>
            </div>
        );
    }
    const getIconComponent = (iconName: string) => {
        if (!iconName || typeof iconName !== 'string') {
            return FaIcons.FaLink;
        }
        const customIcons: Record<string, React.ComponentType<{ className?: string }>> = {
            SiLazada: (props: any) => React.createElement(LazadaIcon, props),
            SiShopee: (props: any) => React.createElement(ShopeeIcon, props),
        };
        if (customIcons[iconName]) {
            return customIcons[iconName];
        }
        const allIcons: Record<string, React.ComponentType<{ className?: string }>> = {
            ...FaIcons,
            ...SiIcons,
            ...MdIcons,
            ...BiIcons,
            ...HiIcons,
            ...IoIcons,
        };
        const Icon = allIcons[iconName];
        if (!Icon) {
            console.warn(`Icon "${iconName}" not found, using fallback`);
            return FaIcons.FaLink;
        }
        return Icon;
    };

    const socialPlatforms = (branchSocialLinks || [])
        .filter((link: SocialLink) => link.visible)
        .sort((a: SocialLink, b: SocialLink) => a.order - b.order)
        .map((link: SocialLink) => ({
            name: link.name,
            icon: React.createElement(getIconComponent(link.iconName), { className: 'w-5 h-5' }),
            url: link.url,
            color: `hover:bg-[${link.color}]`
        }));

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
                        <div className="relative">
                            {companyInfo.logo ? (
                                <img src={companyInfo.logo} alt={companyInfo.name} className="h-10 w-auto object-contain transition-transform group-hover:scale-110 duration-300" />
                            ) : (
                                <div className="h-10 w-10 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-xl flex items-center justify-center text-white font-bold text-lg shadow-lg group-hover:shadow-indigo-500/50 transition-all duration-300">
                                    {companyInfo.name.substring(0, 1)}
                                </div>
                            )}
                        </div>
                        <span className={`font-bold text-xl tracking-tight transition-colors ${scrolled ? 'text-slate-900 dark:text-white' : 'text-white mix-blend-difference'}`}>
                            {companyInfo.name}
                        </span>
                    </div>

                    <nav className={`hidden md:flex items-center gap-8 text-sm font-medium ${scrolled ? 'text-slate-600 dark:text-slate-300' : 'text-white/90'}`}>
                        {['Home', 'Experience', 'Catalog', 'Contact'].map((item) => (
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
                        {currentUser?.role === 'customer' ? (
                            <>
                                <button 
                                    className="px-4 py-2 bg-green-600 text-white rounded-lg font-medium text-sm hover:bg-green-700 transition-colors flex items-center gap-2"
                                    onClick={() => navigate("/portal")}
                                >
                                    {React.createElement(FaIcons.FaUser, { className: "w-5 h-5" })}
                                    My Account
                                </button>
                                <button 
                                    className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-medium text-sm hover:bg-indigo-700 transition-colors flex items-center gap-2"
                                    onClick={() => navigate("/portal")}
                                >
                                    {React.createElement(FaIcons.FaShoppingCart, { className: "w-5 h-5" })}
                                    Cart
                                </button>
                            </>
                        ) : (
                            <>
                                <button 
                                    className="launch-button"
                                    onClick={() => navigate("/login")}
                                >
                                    {React.createElement(FaIcons.FaSignInAlt, { className: "w-5 h-5" })}
                                    <span>Sign in</span>
                                </button>
                            </>
                        )}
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
                                description="Join our global network of partners. Bulk pricing and priority support for business clients."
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

            {/* Video / Brand Section */}
            <section className="py-24 bg-slate-900 relative overflow-hidden isolate z-20">
                <div className="absolute inset-0">
                    <img 
                        src="https://images.unsplash.com/photo-1550041473-d296a3a8a18a?q=80&w=2000&auto=format&fit=crop" 
                        alt="Tech Workshop" 
                        className="w-full h-full object-cover opacity-30 mix-blend-overlay"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-transparent to-slate-900"></div>
                </div>
                <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
                    <Reveal delay={200}>
                        <h2 className="text-4xl md:text-6xl font-extrabold text-white tracking-tight mb-8">
                            Professional Grade.<br/>
                            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400">Unbeatable Value.</span>
                        </h2>
                    </Reveal>
                    <Reveal delay={400}>
                        <p className="text-lg text-slate-400 max-w-2xl mx-auto mb-10">
                            Watch how we restore enterprise-grade hardware to like-new condition, offering you top-tier performance at a fraction of the cost.
                        </p>
                    </Reveal>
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
                        </div>
                    </Reveal>

                    {/* Advanced Filters (Unified Inventory Style) */}
                    <Reveal delay={100}>
                        <div className="sticky top-20 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-lg p-5 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-700 mb-10 transition-all duration-300">
                            <div className="flex justify-between items-center mb-4 border-b border-slate-100 dark:border-slate-700 pb-2">
                                <h3 className="font-bold text-slate-700 dark:text-slate-300 text-sm uppercase tracking-wider">Filter Catalog</h3>
                                <button onClick={clearFilters} className="text-xs text-indigo-600 hover:underline">Reset Filters</button>
                            </div>

                            <div className="flex flex-col gap-4">
                                {/* Row 1: Search */}
                                <div className="w-full">
                                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Search</label>
                                    <input 
                                        type="text" 
                                        placeholder="Search Name, Brand, Model, or Specs..." 
                                        value={searchTerm} 
                                        onChange={e => setSearchTerm(e.target.value)} 
                                        className="input-field w-full" 
                                    />
                                </div>

                                {/* Row 2: Filters Grid */}
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Category</label>
                                        <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)} className="input-field w-full">
                                            <option value="All">All Categories</option>
                                            {productCategories.map(c => <option key={c} value={c}>{c}</option>)}
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Brand</label>
                                        <select value={brandFilter} onChange={e => setBrandFilter(e.target.value)} className="input-field w-full">
                                            {brands.map(b => <option key={b} value={b} className="capitalize">{b}</option>)}
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Stock Status</label>
                                        <select value={stockFilter} onChange={e => setStockFilter(e.target.value)} className="input-field w-full">
                                            <option value="All">All</option>
                                            <option value="In Stock">In Stock</option>
                                            <option value="Out of Stock">Out of Stock</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Sort By</label>
                                        <select value={`${sortConfig.key}-${sortConfig.direction}`} onChange={e => { const [key, direction] = e.target.value.split('-'); setSortConfig({ key, direction: direction as 'asc'|'desc' })}} className="input-field w-full">
                                            <option value="name-asc">Name (A-Z)</option>
                                            <option value="name-desc">Name (Z-A)</option>
                                            <option value="price-asc">Price (Low-High)</option>
                                            <option value="price-desc">Price (High-Low)</option>
                                            <option value="stock-asc">Stock (Low-High)</option>
                                            <option value="stock-desc">Stock (High-Low)</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Min Price</label>
                                        <input type="number" placeholder="0" value={minPrice} onChange={e => setMinPrice(e.target.value)} className="input-field w-full" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Max Price</label>
                                        <input type="number" placeholder="∞" value={maxPrice} onChange={e => setMaxPrice(e.target.value)} className="input-field w-full" />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </Reveal>

                    {/* Product Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-6">
                        {paginatedProducts.map((product, idx) => (
                            <Reveal key={product.id} delay={idx * 50}>
                                <ProductCard
                                    product={product}
                                    pricingMode={pricingMode}
                                    currencySymbol={store.appSettings.financials.currencySymbol}
                                    index={0}
                                    onQuickView={setQuickViewProduct}
                                    currentUser={currentUser}
                                    onAddToCart={handleAddToCart}
                                />
                            </Reveal>
                        ))}
                    </div>

                    {/* Pagination */}
                    {totalPages > 1 && (
                        <div className="flex items-center justify-between mt-12 pt-8 border-t border-slate-200 dark:border-slate-700">
                            <div className="text-sm text-slate-600 dark:text-slate-400">
                                Showing {(currentPage - 1) * itemsPerPage + 1} to {Math.min(currentPage * itemsPerPage, filteredProducts.length)} of {filteredProducts.length} products
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                                    disabled={currentPage === 1}
                                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                                        currentPage === 1
                                            ? 'bg-slate-100 dark:bg-slate-700 text-slate-400 cursor-not-allowed'
                                            : 'bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600'
                                    }`}
                                >
                                    Previous
                                </button>
                                <div className="flex items-center gap-1">
                                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                                        const pageNum = i + Math.max(1, currentPage - 2);
                                        if (pageNum > totalPages) return null;
                                        return (
                                            <button
                                                key={pageNum}
                                                onClick={() => setCurrentPage(pageNum)}
                                                className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                                                    currentPage === pageNum
                                                        ? 'bg-indigo-600 text-white'
                                                        : 'bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600'
                                                }`}
                                            >
                                                {pageNum}
                                            </button>
                                        );
                                    })}
                                </div>
                                <button
                                    onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                                    disabled={currentPage === totalPages}
                                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                                        currentPage === totalPages
                                            ? 'bg-slate-100 dark:bg-slate-700 text-slate-400 cursor-not-allowed'
                                            : 'bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600'
                                    }`}
                                >
                                    Next
                                </button>
                            </div>
                        </div>
                    )}
                    
                    {filteredProducts.length === 0 && (
                        <div className="text-center py-24">
                            <div className="inline-block p-6 rounded-full bg-slate-100 dark:bg-slate-800 mb-4">
                                {React.createElement(BiIcons.BiSearch, { className: "w-12 h-12 text-slate-400" })}
                            </div>
                            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">No matches found</h3>
                            <p className="text-slate-500 dark:text-slate-400 mb-6">Try adjusting your search or filters to find what you're looking for.</p>
                            <button onClick={clearFilters} className="text-indigo-600 hover:text-indigo-500 font-medium">Clear all filters</button>
                        </div>
                    )}
                </div>
            </section>

            {/* Floating Social Chat Button */}
            {store.appSettings.pubStore?.floatingChat?.enabled && (
                <FloatingSocialChat 
                    chats={store.appSettings.pubStore.floatingChat.chats.filter((c: any) => c.visible)}
                    position={store.appSettings.pubStore.floatingChat.position || 'bottom-right'}
                    footerRef={{ current: document.getElementById('contact') }}
                />
            )}

            {/* Premium Footer */}
            <footer id="contact" className="bg-slate-900 text-white pt-12 border-t border-slate-800 z-20">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
                        {/* Column 1: Branches */}
                        <div>
                            <Reveal>
                                <h3 className="text-sm font-semibold uppercase tracking-widest text-slate-300 mb-4">Our Branches</h3>
                            </Reveal>
                            <Reveal delay={100}>
                                <div className="space-y-4">
                                    {branches?.slice(0, 5).map((branch: any) => {
                                        const branchSocials = (branch.socialLinks || []).filter((s: any) => s.visible).slice(0, 4);
                                        return (
                                            <div key={branch.id}>
                                                <div className="flex items-center gap-2 mb-1.5">
                                                    {React.createElement(FaIcons.FaMapPin, { className: "w-3.5 h-3.5 text-indigo-400 shrink-0" })}
                                                    <span className="text-xs text-slate-400 truncate">{branch.name}</span>
                                                </div>
                                                {branchSocials.length > 0 && (
                                                    <div className="flex flex-wrap gap-1.5 pl-5.5">
                                                        {branchSocials.map((social: any) => (
                                                            <a 
                                                                key={social.name}
                                                                href={social.url}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="w-6 h-6 rounded bg-slate-800 flex items-center justify-center text-slate-500 transition-all duration-200 hover:bg-indigo-500 hover:text-white"
                                                                aria-label={social.name}
                                                                title={social.name}
                                                            >
                                                                {React.createElement(getIconComponent(social.iconName), { className: 'w-3.5 h-3.5' })}
                                                            </a>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                    {(branches?.length || 0) > 5 && (
                                        <p className="text-indigo-400 text-xs">+{(branches?.length || 0) - 5} more branches</p>
                                    )}
                                </div>
                            </Reveal>
                        </div>

                        {/* Column 2: Navigation */}
                        <div>
                            <Reveal delay={200}>
                                <h3 className="text-sm font-semibold uppercase tracking-widest text-slate-300 mb-4">Navigation</h3>
                            </Reveal>
                            <Reveal delay={300}>
                                <ul className="space-y-1.5">
                                    <li><button onClick={() => scrollToSection('home')} className="text-[11px] text-slate-400 hover:text-indigo-400 transition-colors duration-200">Home</button></li>
                                    <li><button onClick={() => scrollToSection('catalog')} className="text-[11px] text-slate-400 hover:text-indigo-400 transition-colors duration-200">Browse Catalog</button></li>
                                    <li><button onClick={() => setPolicyView('warranty')} className="text-[11px] text-slate-400 hover:text-indigo-400 transition-colors duration-200">Warranty Policy</button></li>
                                    <li><button onClick={() => setPolicyView('terms')} className="text-[11px] text-slate-400 hover:text-indigo-400 transition-colors duration-200">Terms of Service</button></li>
                                </ul>
                            </Reveal>
                        </div>

                        {/* Column 3: Contact */}
                        <div>
                            <Reveal delay={400}>
                                <h3 className="text-sm font-semibold uppercase tracking-widest text-slate-300 mb-4">Contact</h3>
                            </Reveal>
                            <Reveal delay={500}>
                                <ul className="space-y-3 text-xs text-slate-400">
                                    <li className="flex items-start gap-3 leading-relaxed">
                                        <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center text-indigo-400 shrink-0">
                                            {React.createElement(FaIcons.FaMapMarkerAlt, { className: "w-4 h-4" })}
                                        </div>
                                        <span className="leading-relaxed">{companyInfo.address}</span>
                                    </li>
                                    <li className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center text-indigo-400 shrink-0">
                                            {React.createElement(FaIcons.FaPhone, { className: "w-4 h-4" })}
                                        </div>
                                        <span>{companyInfo.phone}</span>
                                    </li>
                                    <li className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center text-indigo-400 shrink-0">
                                            {React.createElement(FaIcons.FaEnvelope, { className: "w-4 h-4" })}
                                        </div>
                                        <span>{companyInfo.email}</span>
                                    </li>
                                </ul>
                            </Reveal>
                        </div>

                        {/* Column 4: Map */}
                        <div>
                            <Reveal delay={600}>
                                <h3 className="text-sm font-semibold uppercase tracking-widest text-slate-300 mb-4">Find Us</h3>
                            </Reveal>
                            <Reveal delay={700}>
                                <div className="w-full aspect-video rounded-xl overflow-hidden bg-slate-800 border border-slate-700">
                                    <iframe 
                                        title="Store Location"
                                        width="100%" 
                                        height="100%" 
                                        style={{ border: 0 }} 
                                        loading="lazy"
                                        src={`https://www.google.com/maps/embed/v1/place?key=AIzaSyBFw0Qbyq9zTFTd-tUY6dZWTgaQzuU17R8&q=${encodeURIComponent(companyInfo.address || 'New York')}&zoom=15`}
                                    />
                                </div>
                            </Reveal>
                        </div>
                    </div>

                    {/* Hero Slogan */}
                    <div className="text-center mb-8">
                        <p className="text-base font-bold text-slate-400">
                            Your trusted partner for premium refurbished technology
                        </p>
                    </div>
                    
                    {/* Metadata Bar */}
                    <div className="bg-slate-950 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3 flex flex-col md:flex-row justify-between items-center gap-3 text-xs text-slate-500">
                        <p>&copy; {new Date().getFullYear()} {companyInfo.name}. All rights reserved.</p>
                        <p>Powered by <span className="text-indigo-500 font-bold">Vozz ERP</span></p>
                    </div>
                </div>
            </footer>

            {/* Policy Modal */}
            {policyView && (
                <PolicyModal 
                    type={policyView} 
                    onClose={() => setPolicyView(null)} 
                    companyName={companyInfo.name}
                />
            )}

            {/* Quick View Modal */}
            {quickViewProduct && (
                <div 
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
                    onClick={() => setQuickViewProduct(null)}
                >
                    <div 
                        className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-hidden animate-fade-in"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="flex flex-col md:flex-row">
                            {/* Image Section */}
                            <div className="w-full md:w-2/5 bg-slate-100 dark:bg-slate-800">
                                {quickViewProduct.images && quickViewProduct.images.length > 0 ? (
                                    <img 
                                        src={quickViewProduct.images[0]} 
                                        alt={quickViewProduct.name}
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <div className="w-full h-48 md:h-full flex items-center justify-center text-slate-300">
                                        {React.createElement(FaIcons.FaImage, { className: "w-16 h-16" })}
                                    </div>
                                )}
                            </div>

                            {/* Details Section */}
                            <div className="w-full md:w-3/5 p-5 overflow-y-auto max-h-[90vh]">
                                <div className="flex justify-between items-start mb-3">
                                    <div>
                                        <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
                                            {quickViewProduct.brand}
                                        </span>
                                        <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-1">
                                            {quickViewProduct.name}
                                        </h2>
                                    </div>
                                    <button 
                                        onClick={() => setQuickViewProduct(null)}
                                        className="text-slate-400 hover:text-slate-600 dark:hover:text-white text-2xl leading-none"
                                    >
                                        &times;
                                    </button>
                                </div>

                                <div className="flex items-center gap-2 mb-3">
                                    <span className={`text-xs font-bold px-2 py-1 rounded-full ${
                                        (quickViewProduct.variants?.reduce((acc, v) => acc + (v.quantity || 0), 0) || 0) > 0 
                                        ? 'bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-400' 
                                        : 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-400'
                                    }`}>
                                        {(quickViewProduct.variants?.reduce((acc, v) => acc + (v.quantity || 0), 0) || 0) > 0 ? 'In Stock' : 'Out of Stock'}
                                    </span>
                                    <span className="text-xs text-slate-500 dark:text-slate-400">
                                        {quickViewProduct.salesType === 'Both' ? 'Retail & Wholesale' : quickViewProduct.salesType || 'Retail'}
                                    </span>
                                </div>

                                <div className="mb-3">
                                    <p className="text-2xl font-bold text-slate-900 dark:text-white">
                                        {store.appSettings.financials.currencySymbol}
                                        {(pricingMode === 'Retail' 
                                            ? quickViewProduct.variants?.[0]?.salePrice 
                                            : quickViewProduct.variants?.[0]?.wholesalePrice
                                        )?.toLocaleString()}
                                    </p>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                        {pricingMode} Price
                                    </p>
                                </div>

                                <div className="mb-3">
                                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Qty: </span>
                                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                                        {quickViewProduct.variants?.reduce((acc, v) => acc + (v.quantity || 0), 0) || 0}
                                    </span>
                                </div>

                                {quickViewProduct.description && (
                                    <div className="mb-3">
                                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">Description</h3>
                                        <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-3">
                                            {quickViewProduct.description}
                                        </p>
                                    </div>
                                )}

                                {quickViewProduct.variants && quickViewProduct.variants.length > 0 && (
                                    <div className="mb-3">
                                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">Details</h3>
                                        <div className="grid grid-cols-2 gap-2 text-sm">
                                            {quickViewProduct.variants[0].warranty && (
                                                <div>
                                                    <span className="text-slate-500 dark:text-slate-400">Warranty: </span>
                                                    <span className="text-slate-900 dark:text-slate-200">{quickViewProduct.variants[0].warranty}</span>
                                                </div>
                                            )}
                                            <div>
                                                <span className="text-slate-500 dark:text-slate-400">Model: </span>
                                                <span className="text-slate-900 dark:text-slate-200">{quickViewProduct.model}</span>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <div className="pt-3 border-t border-slate-200 dark:border-slate-700">
                                    <button 
                                        onClick={() => setQuickViewProduct(null)}
                                        className="w-full py-2 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg transition-colors"
                                    >
                                        Close
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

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

const ProductCard: React.FC<{ product: Product, pricingMode: 'Retail' | 'Wholesale', currencySymbol: string, index: number, onQuickView: (product: Product) => void, currentUser?: any, onAddToCart?: (product: Product) => void }> = ({ product, pricingMode, currencySymbol, index, onQuickView, currentUser, onAddToCart }) => {
    // Safely access the first variant
    const firstVariant = product.variants && product.variants.length > 0 ? product.variants[0] : null;
    const displayPrice = pricingMode === 'Retail' ? firstVariant?.salePrice : firstVariant?.wholesalePrice;
    const totalStock = product.variants ? product.variants.reduce((acc, v) => acc + (v.quantity || 0), 0) : 0;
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
                        {React.createElement(FaIcons.FaImage, { className: "w-10 h-10" })}
                    </div>
                )}
                
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center gap-2">
                    <button 
                        onClick={() => onQuickView(product)}
                        className="px-5 py-1.5 bg-indigo-600 text-white rounded-full font-semibold text-xs transform translate-y-4 group-hover:translate-y-0 transition-transform duration-300 hover:bg-indigo-700 shadow-lg"
                    >
                        Quick View
                    </button>
                    {currentUser?.role === 'customer' && onAddToCart && hasStock && (
                        <button 
                            onClick={() => onAddToCart(product)}
                            className="px-5 py-1.5 bg-green-600 text-white rounded-full font-semibold text-xs transform translate-y-4 group-hover:translate-y-0 transition-transform duration-300 hover:bg-green-700 shadow-lg"
                        >
                            Add to Cart
                        </button>
                    )}
                </div>

                <div className="absolute top-2 left-2 flex flex-col gap-1">
                    {firstVariant?.warranty && (
                        <span className="bg-slate-900/80 backdrop-blur-sm text-white text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wide shadow-sm">
                            {firstVariant.warranty}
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
                        {currencySymbol}{displayPrice?.toLocaleString()}
                    </p>
                </div>
            </div>
        </div>
    );
};

const PolicyModal: React.FC<{ type: 'warranty' | 'terms', onClose: () => void, companyName: string }> = ({ type, onClose, companyName }) => (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex justify-center items-center p-4" onClick={onClose}>
        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[80vh] overflow-hidden flex flex-col animate-fade-in" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-900/50">
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">{type === 'warranty' ? 'Warranty Policy' : 'Terms of Service'}</h3>
                <button onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-white text-2xl leading-none">&times;</button>
            </div>
            <div className="p-8 overflow-y-auto text-slate-600 dark:text-slate-300 leading-relaxed space-y-4">
                {type === 'warranty' ? (
                    <>
                        <p>At <strong>{companyName}</strong>, we stand behind the quality of our refurbished devices. Our warranty coverage is designed to give you peace of mind.</p>
                        <h4 className="font-bold text-slate-900 dark:text-white mt-4">Coverage Includes:</h4>
                        <ul className="list-disc pl-5 space-y-1">
                            <li>Hardware defects occurring during normal use.</li>
                            <li>Battery health guarantee (minimum 80% capacity upon receipt).</li>
                            <li>Screen defects such as dead pixels (if more than 3).</li>
                        </ul>
                        <h4 className="font-bold text-slate-900 dark:text-white mt-4">Exclusions:</h4>
                        <ul className="list-disc pl-5 space-y-1">
                            <li>Accidental damage (drops, spills, cracks).</li>
                            <li>Software issues caused by third-party applications or malware.</li>
                            <li>Unauthorized modifications or repairs.</li>
                        </ul>
                        <p className="text-sm text-slate-500 italic mt-4">Please retain your proof of purchase for all warranty claims.</p>
                    </>
                ) : (
                    <>
                        <p>Welcome to <strong>{companyName}</strong>. By accessing or using our website and services, you agree to be bound by these Terms of Service.</p>
                        <h4 className="font-bold text-slate-900 dark:text-white mt-4">1. General Conditions</h4>
                        <p>We reserve the right to refuse service to anyone for any reason at any time. You agree not to reproduce, duplicate, copy, sell, resell or exploit any portion of the Service.</p>
                        <h4 className="font-bold text-slate-900 dark:text-white mt-4">2. Products and Services</h4>
                        <p>We have made every effort to display as accurately as possible the colors and images of our products. We cannot guarantee that your computer monitor's display of any color will be accurate.</p>
                        <h4 className="font-bold text-slate-900 dark:text-white mt-4">3. Pricing</h4>
                        <p>Prices for our products are subject to change without notice. We reserve the right at any time to modify or discontinue the Service without notice.</p>
                    </>
                )}
            </div>
            <div className="p-6 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                <button onClick={onClose} className="btn btn-primary px-6">Close</button>
            </div>
        </div>
    </div>
);

// Icons
const ShieldCheckIcon = ({className}: {className?:string}) => <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" /></svg>;
const GlobeIcon = ({className}: {className?:string}) => <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
const SparklesIcon = ({className}: {className?:string}) => <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m1-15l1.09 2.18L15 6l-2.18 1.09L12 9.27l-1.09-2.18L8.73 6l2.18-1.09L12 3zM3 15l1.09 2.18L6 18l-2.18 1.09L3 21.27l-1.09-2.18L-.27 18l2.18-1.09L3 15z" /></svg>;

const FacebookIcon = () => (
    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path fillRule="evenodd" d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" clipRule="evenodd" />
    </svg>
);

const TwitterIcon = () => (
    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M8.29 20.251c7.547 0 11.675-6.253 11.675-11.675 0-.178 0-.355-.012-.53A8.348 8.348 0 0022 5.92a8.19 8.19 0 01-2.357.646 4.118 4.118 0 001.804-2.27 8.224 8.224 0 01-2.605.996 4.107 4.107 0 00-6.993 3.743 11.65 11.65 0 01-8.457-4.287 4.106 4.106 0 001.27 5.477A4.072 4.072 0 012.8 9.713v.052a4.105 4.105 0 003.292 4.022 4.095 4.095 0 01-1.853.07 4.108 4.108 0 003.834 2.85A8.233 8.233 0 012 18.407a11.616 11.616 0 006.29 1.84" />
    </svg>
);

const InstagramIcon = () => (
    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path fillRule="evenodd" d="M12.315 2c2.43 0 2.784.013 3.808.06 1.064.049 1.791.218 2.427.465a4.902 4.902 0 011.772 1.153 4.902 4.902 0 011.153 1.772c.247.636.416 1.363.465 2.427.048 1.067.06 1.407.06 4.123v.08c0 2.643-.012 2.987-.06 4.043-.049 1.064-.218 1.791-.465 2.427a4.902 4.902 0 01-1.153 1.772 4.902 4.902 0 01-1.153 1.772c-.636.247-1.363.416-2.427.465-1.067.048-1.407.06-4.123.06h-.08c-2.643 0-2.987-.012-4.043-.06-1.064-.049-1.791-.218-2.427-.465a4.902 4.902 0 01-1.772-1.153 4.902 4.902 0 01-1.153-1.772 A4.902 4.902 0 014.18 3.388c.636-.247 1.363-.416 2.427-.465C7.673 2.013 8.025 2 10.454 2h1.86zM12 6.865a5.135 5.135 0 110 10.27 5.135 5.135 0 010-10.27zm0 1.802a3.333 3.333 0 100 6.666 3.333 3.333 0 000-6.666zm5.338-3.205a1.2 1.2 0 110 2.4 1.2 1.2 0 010-2.4z" clipRule="evenodd" />
    </svg>
);

const TikTokIcon = () => (
    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-5.2 1.74 2.89 2.89 0 012.31-4.64 2.93 2.93 0 01.88.13V9.4a6.84 6.84 0 101 13.6 6.84 6.84 0 006.84-6.84V8.47a7.31 7.31 0 004.15 1.1v-3.3a3.91 3.91 0 01-2.76-.58z" />
    </svg>
);

const WhatsAppIcon = () => (
    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
    </svg>
);

const LineIcon = () => (
    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M21.19 10.37c0-4.95-4.68-8.97-10.45-8.97-5.77 0-10.45 4.02-10.45 8.97 0 4.43 3.74 8.12 8.79 8.87.34.07.8.22.92.51.1.26.07.66.03 1.13-.05.62-.34 2.31-.38 2.67-.07.55.28 1.34 1.34.84.97-.47 5.18-3.03 7.08-5.19 1.87-2.14 3.12-4.74 3.12-7.83z"/>
    </svg>
);

const WeChatIcon = () => (
    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M8.69 16.12c-.38 0-.73.05-1.07.14-.34.09-.66.22-.95.38-.57-.79-1.49-1.32-2.54-1.32-1.74 0-3.15 1.28-3.15 2.85 0 .9.47 1.7 1.19 2.22.09.67-.1 1.39-.37 1.93.71-.23 1.45-.68 1.91-1.19.13.01.27.03.41.03 1.74 0 3.15-1.28 3.15-2.85 0-1.26-.91-2.33-2.18-2.69.18-.9.97-1.58 1.91-1.58.22 0 .44.04.64.11.21.07.41.17.59.3.52.38 1.16.61 1.86.61 1.74 0 3.15-1.41 3.15-3.15s-1.41-3.15-3.15-3.15-3.15 1.41-3.15 3.15c0 .61.18 1.18.49 1.67l-.73 1.09c-.34.51-.61 1.05-.81 1.61-.2.56-.31 1.16-.31 1.78 0 2.85 2.31 5.15 5.15 5.15 2.85 0 5.15-2.31 5.15-5.15s-2.31-5.15-5.15-5.15c-.56 0-1.11.09-1.62.27z"/>
        <path d="M17.12 2.33c-3.29 0-5.95 2.38-5.95 5.31 0 1.62.81 3.07 2.09 4.03-.15.74-.57 1.58-1.18 2.27 1.29-.18 2.6-.77 3.56-1.52.47.08.96.12 1.46.12 3.29 0 5.95-2.38 5.95-5.31S20.41 2.33 17.12 2.33zM15.12 6.58c-.46 0-.83-.37-.83-.83s.37-.83.83-.83.83.37.83.83-.37.83-.83.83zm4 0c-.46 0-.83-.37-.83-.83s.37-.83.83-.83.83.37.83.83-.37.83-.83.83z"/>
    </svg>
);

const ViberIcon = () => (
    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M18.665 1.71c-3.327-.47-5.922.37-7.397.77-1.127.306-2.614 1.343-4.225 2.954C5.432 7.045 4.395 8.532 4.09 9.66c-.4 1.474-1.24 4.07-.77 7.396.657 4.654 3.82 7.02 5.253 6.942 1.233-.065 1.94-.962 1.83-2.023l-.04-.37c-.156-1.47 1.24-2.52 2.373-1.785.666.432 1.332 1.03 1.97 1.25.992.343 2.016.275 2.75-.458 1.498-1.498 1.998-3.415 1.317-5.234-.373-.996-.134-2.12.92-2.73 1.25-.724 2.217.433 2.597.235.836-.435.918-1.725-.623-3.266-.37-.37-.775-.71-1.205-1.012-.456-.32-.977-.52-1.528-.586.29-.71.49-1.455.586-2.22.61-4.832-4.25-5.917-7.925-5.4zm3.076 9.2c.42.927.323 1.996-.26 2.875-.72 1.082-1.895 1.637-3.155 1.496-.45-.05-.88-.235-1.255-.54-.375-.306-.65-.697-.8-1.135-.29-.86-.16-1.8.36-2.585.52-.785 1.335-1.295 2.225-1.395.45-.05.9.03 1.31.235.41.205.755.515 1.005.895.25.38.39.825.405 1.28.015.455-.125.9-.405 1.28l-.35.47c-.225.305-.56.49-.925.51-.365.02-.725-.1-1.005-.335-.28-.235-.455-.565-.485-.925-.03-.36.1-.715.365-1.005l.35-.47.78-1.045c.175-.235.26-.525.24-.815-.02-.29-.125-.57-.3-.805-.175-.235-.425-.405-.71-.485-.285-.08-.58-.065-.855.045-.275.11-.51.305-.67.56-.16.255-.235.55-.215.845.02.295.14.575.335.8l.685.785z"/>
    </svg>
);

const LazadaIcon: React.FC<{ className?: string }> = ({ className = "w-5 h-5" }) => (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2L2 7l10 5 10-5-10-5zm0 9l2-1 2 1-2 1-2-1zm0 2l-5-2.5-5 2.5L12 18l10-5-5-2.5-5 2.5z"/>
    </svg>
);

const ShopeeIcon: React.FC<{ className?: string }> = ({ className = "w-5 h-5" }) => (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M17.9 8.2c.1 0 .2.1.2.2v1.3c0 .1-.1.2-.2.2h-1.8c-.3 0-.5.2-.5.5v.8c0 .3.2.5.5.5h1.8c.1 0 .2.1.2.2v1.3c0 .1-.1.2-.2.2h-1.8c-.3 0-.5.2-.5.5v.8c0 .3.2.5.5.5h1.8c.1 0 .2.1.2.2v1.3c0 .1-.1.2-.2.2h-5.3c-1.8 0-3.2-1.4-3.2-3.2V8.9c0-.3.2-.5.5-.5h5.3c.1 0 .2.1.2.2v1.3c0 .1-.1.2-.2.2H9.8c-.3 0-.5.2-.5.5v1.6c0 .3.2.5.5.5h3.2c.3 0 .5-.2.5-.5v-.8c0-.3-.2-.5-.5-.5H9.8c-.1 0-.2-.1-.2-.2V8.9c0-.1.1-.2.2-.2h8.1zM6 3h12c1.7 0 3 1.3 3 3v12c0 1.7-1.3 3-3 3H6c-1.7 0-3-1.3-3-3V6c0-1.7 1.3-3 3-3z"/>
        <path d="M14.9 16.5l-2-3.5-2 3.5c-.3.6-1 .8-1.6.5-.6-.3-.8-1-.5-1.6l2.5-4.4c.3-.6 1-.8 1.6-.5.2.1.4.3.5.5l2.5 4.4c.3.6.1 1.3-.5 1.6-.2.1-.4.2-.5.2-.4 0-.8-.2-1-.5z"/>
    </svg>
);

interface FloatingSocialChatProps {
    chats: Array<{
        id: string;
        name: string;
        url: string;
        iconName: string;
        color: string;
    }>;
    position: 'bottom-right' | 'bottom-left';
    footerRef: React.RefObject<HTMLElement>;
}

const getFloatingIconComponent = (iconName: string) => {
    if (!iconName || typeof iconName !== 'string') {
        return FaIcons.FaComment;
    }
    const allIcons: Record<string, React.ComponentType<{ className?: string }>> = {
        ...FaIcons,
        ...SiIcons,
        ...MdIcons,
        ...BiIcons,
        ...HiIcons,
        ...IoIcons,
    };
    const Icon = allIcons[iconName];
    if (!Icon) {
        console.warn(`Floating icon "${iconName}" not found, using fallback`);
        return FaIcons.FaComment;
    }
    return Icon;
};

const FloatingSocialChat: React.FC<FloatingSocialChatProps> = ({ chats, position, footerRef }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [isFooterVisible, setIsFooterVisible] = useState(false);
    const buttonRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleScroll = () => {
            if (footerRef.current) {
                const footerRect = footerRef.current.getBoundingClientRect();
                const windowHeight = window.innerHeight;
                setIsFooterVisible(footerRect.top < windowHeight);
            }
        };

        window.addEventListener('scroll', handleScroll);
        handleScroll();
        return () => window.removeEventListener('scroll', handleScroll);
    }, [footerRef]);

    if (isFooterVisible) return null;

    const posClass = position === 'bottom-left' ? 'left-6' : 'right-6';

    return (
        <div 
            ref={buttonRef}
            className={`fixed ${posClass} bottom-6 z-40`}
        >
            {isOpen && (
                <div className={`absolute ${position === 'bottom-left' ? 'left-0' : 'right-0'} bottom-16 mb-2 space-y-2`}>
                    {chats.map((chat, index) => (
                        <a
                            key={chat.id}
                            href={chat.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2 px-3 py-2 rounded-full shadow-lg transition-all duration-200 hover:scale-105"
                            style={{ 
                                backgroundColor: `${chat.color}20`,
                                border: `1px solid ${chat.color}40`
                            }}
                        >
                            <div 
                                className="w-6 h-6 rounded bg-slate-800 flex items-center justify-center text-slate-400 hover:bg-indigo-500 hover:text-white transition-all duration-200"
                            >
                                {React.createElement(getFloatingIconComponent(chat.iconName), { className: 'w-3.5 h-3.5' })}
                            </div>
                            <span className="text-sm font-medium whitespace-nowrap text-slate-300">{chat.name}</span>
                        </a>
                    ))}
                </div>
            )}

            <button
                onClick={() => setIsOpen(!isOpen)}
                className="w-14 h-14 bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/40 rounded-full flex items-center justify-center shadow-lg hover:shadow-indigo-500/20 transition-all duration-300"
                style={{
                    animation: 'float 3s ease-in-out infinite',
                }}
            >
                {isOpen ? (
                    React.createElement(MdIcons.MdClose, { className: "w-6 h-6 text-indigo-400" })
                ) : (
                    <MessageIcon className="w-7 h-7 text-indigo-400" />
                )}
            </button>

            <style>{`
                @keyframes float {
                    0%, 100% { transform: translateY(0); }
                    50% { transform: translateY(-8px); }
                }
            `}</style>
        </div>
    );
};

const MessageIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
    </svg>
);

export default PublicStore;
