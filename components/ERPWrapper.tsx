import React, { useState, useEffect, Suspense, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import { useAppStore } from '../hooks/useAppStore';
import type { ViewType, User } from '../types';
import { auth } from '../firebase';
import { onAuthStateChanged } from 'firebase/auth';

import { Icon } from './icons';
import { setupGlobalErrorHandlers } from '../utils/errorTracking';
import { applyTheme, loadThemePreference } from '../utils/themeUtils';
import { Toaster } from 'react-hot-toast';
import { 
  subscribeToProducts, 
  subscribeToSales, 
  subscribeToCustomers, 
  subscribeToUsers,
  subscribeToInventoryLogs,
  subscribeToTasks,
  subscribeToExpenses,
  subscribeToNotifications,
  subscribeToPublicProducts,
  subscribeToChatMessages,
  subscribeToPayrolls
} from '../services/firestore';
import { subscribeToMarketplaces } from '../services/firestore/marketplace.subscription.service';
import { getUserById } from '../services/firestore/user.service';
import AIAssistant from './AIAssistant';
import { useCustomAlerts } from '../hooks/useCustomAlerts';

// Lazy Load Components to split bundle size
const Dashboard = React.lazy(() => import('./Dashboard'));
const Inventory = React.lazy(() => import('./Inventory'));
const POS = React.lazy(() => import('./POS'));
const Financials = React.lazy(() => import('./Financials'));
const TaxReporting = React.lazy(() => import('./TaxReporting'));
const CRM = React.lazy(() => import('./CRM'));
const DM = React.lazy(() => import('./DM'));
const UserManagement = React.lazy(() => import('./UserManagement'));
const Settings = React.lazy(() => import('./Settings'));
const Task = React.lazy(() => import('./Task'));
const Aftersales = React.lazy(() => import('./Aftersales'));
const AuditLog = React.lazy(() => import('./AuditLog'));
const Credit = React.lazy(() => import('./Credit'));
const Track = React.lazy(() => import('./Track'));
const StockControl = React.lazy(() => import('./StockControl'));
const HRM = React.lazy(() => import('./HRM'));
const Chat = React.lazy(() => import('./Chat'));

const LoadingSpinner: React.FC = () => (
  <div className="flex items-center justify-center h-full w-full min-h-[400px]">
    <div className="flex flex-col items-center">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      <p className="mt-4 text-slate-500 text-sm font-medium">Loading...</p>
    </div>
  </div>
);

const ERPWrapper: React.FC = () => {
  const [, setCurrentView] = useState<ViewType>('dashboard');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isPublicMode] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [checkingSuperAdmin, setCheckingSuperAdmin] = useState(true);

  const navigate = useNavigate();
  const location = useLocation();
  
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const store = useAppStore() as any;

  // Override native alert/confirm/prompt with custom modals
  useCustomAlerts();

// Initialize global error handlers on mount
  useEffect(() => {
    setupGlobalErrorHandlers();
  }, []);

  // Subscribe to branches from Firestore
  useEffect(() => {
    const unsubscribeBranches = store.subscribeToBranches();
    return () => {
      unsubscribeBranches();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Initialize MAIN branch in Firestore on first load
  useEffect(() => {
    store.initializeMainBranch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

   // Load theme preference from localStorage on mount
   useEffect(() => {
    const savedTheme = loadThemePreference();
    if (savedTheme && savedTheme !== store.appSettings.appearance.theme) {
      store.updateAppSettings('appearance', { theme: savedTheme });
    }
     
  }, [store]); 
  
   // Skip super admin existence check since admin has been created manually
   useEffect(() => {
    // Manually set checkingSuperAdmin to false to bypass initial setup
    setCheckingSuperAdmin(false);
     
  }, []);

  // --- Auth & Data Listeners ---
  // Note: Error handlers initialized above
  const [userFetchLoading, setUserFetchLoading] = useState(false);
  
  // Redirect to login if not authenticated - MOVED TO TOP TO MAINTAIN HOOK ORDER
  useEffect(() => {
    if (!store.currentUser && !authLoading) {
      navigate('/login');
    }
  }, [store.currentUser, authLoading, navigate]);
  
  // Redirect customers to portal
  useEffect(() => {
    if (store.currentUser && store.currentUser.role === 'customer') {
      navigate('/portal');
    }
  }, [store.currentUser, navigate]);
  
   
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      if (user) {
        // Set loading state
        setUserFetchLoading(true);
        
        // Always fetch user directly from Firestore to ensure we get the latest user data
        // Don't rely on the store's users collection which might not be loaded yet
        const fetchUserFromFirestore = async () => {
          try {
            console.log('🔍 Attempting to fetch user from Firestore with ID:', user.uid);
            const userDoc = await getUserById(user.uid);
            console.log('📄 User document from Firestore:', userDoc);
            
            if (userDoc) {
              const fullUser = {
                id: user.uid,
                ...userDoc
              } as User;

              console.log('✅ Setting currentUser in store:', fullUser);
              useAppStore.setState({
                currentUser: fullUser
              });
            } else {
              // Fallback: Create minimal user object from Firebase Auth data
              console.warn('❌ User not found in Firestore - creating minimal user object');
              console.log('Available users in store:', store.users);
              
              // Try to find user in store first
              const storeUser = store.users.find((u: User) => u.id === user.uid);
              if (storeUser) {
                console.log('✅ Found user in store cache:', storeUser);
                useAppStore.setState({
                  currentUser: storeUser
                });
                return;
              }
              
              // Create minimal user object from Firebase Auth data
              const minimalUser: User = {
                id: user.uid,
                name: user.displayName || 'Unknown User',
                email: user.email || '',
                username: user.email?.split('@')[0] || user.uid,
                role: 'staff', // Default role
                branchId: 'MAIN' // Default branch
              };
              
              console.log('✅ Created minimal user object:', minimalUser);
              useAppStore.setState({
                currentUser: minimalUser
              });
            }
          } catch (error) {
            console.error('💥 Error fetching user from Firestore:', error);
            
            // Even on error, create minimal user object
            const minimalUser: User = {
              id: user.uid,
              name: user.displayName || 'Unknown User',
              email: user.email || '',
              username: user.email?.split('@')[0] || user.uid,
              role: 'staff', // Default role
              branchId: 'MAIN' // Default branch
            };
            
            console.log('✅ Created minimal user object after error:', minimalUser);
            useAppStore.setState({
              currentUser: minimalUser
            });
          } finally {
            setUserFetchLoading(false);
          }
        };
        
        // Execute the fetch asynchronously
        fetchUserFromFirestore();
      } else {
        useAppStore.setState({ currentUser: null });
        setUserFetchLoading(false);
      }
      setAuthLoading(false);
    });

    return () => unsubscribeAuth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ONE-TIME INITIALIZATION REF FOR LISTENERS
  const listenersInitializedRef = useRef(false);
  
  // Subscribe to Collections when authenticated - RUN ONLY ONCE PER USER SESSION
  useEffect(() => {
      // Don't clear data when in public mode or on login page
      if (!store.currentUser && !isPublicMode && location.pathname !== '/login') {
          // Clear data when user logs out (but not in public mode or on login page)
          store.setProducts([]);
          store.setSales([]);
          store.setCustomers([]);
          store.setUsers([]);
          store.setInventoryLogs([]);
          store.setTasks([]);
          store.setExpenses([]);
          store.setNotifications([]);
          // Reset listener initialization when user logs out
          listenersInitializedRef.current = false;
          return;
      }
      
      // Don't set up listeners in public mode - that's handled by the public listener
      if (isPublicMode) {
          return;
      }

      // ONLY setup listeners once per user session
      if (!store.currentUser?.id || listenersInitializedRef.current) {
          return;
      }

      console.log('🔥 Setting up Firestore listeners for user (ONCE):', store.currentUser?.id);
      listenersInitializedRef.current = true;

      // Subscribe to products with branch filtering
      const unsubProducts = subscribeToProducts(
        (items) => {
          console.log(`Loaded ${items.length} products from Firestore (branch: ${store.currentBranchId})`);
          
          // Debug logging for live status
          console.log('=== FIRESTORE PRODUCTS DEBUG ===');
          items.forEach(item => {
              if ((item.name && item.name.includes('test')) || item.live === false || item.live === true) {
                  console.log(`Product ${item.name}: live=${item.live}, type=${typeof item.live}`);
              }
          });
          console.log('=======================');
          
          // Log any changes in live status
          const previousProducts = store.products;
          items.forEach(item => {
              const previousItem = previousProducts.find(p => p.id === item.id);
              if (previousItem && previousItem.live !== item.live) {
                  console.log(`Product ${item.id} live status changed from ${previousItem.live} to ${item.live}`);
              }
          });
          
          store.setProducts(items);
        },
        (err) => {
          console.error("Products Sync Error", err);
          if (err.message.includes('permission-denied')) {
              console.warn('Insufficient permissions to read products. Please contact your administrator.');
              // Keep empty products array to show no products available
              store.setProducts([]);
          }
        },
        'createdAt',
        'desc',
        store.currentBranchId
      );

      const unsubSales = subscribeToSales(
        (items) => {
          // Convert Timestamp to Date if needed
          const processedItems = items.map(item => ({
            ...item,
            date: item.date instanceof Date ? item.date : (item.date as any)?.toDate ? (item.date as any).toDate() : item.date || new Date()
          }));
          console.log('🔔 Sales updated:', processedItems.length, 'items received');
          console.log('Current branch ID:', store.currentBranchId);
          if (processedItems.length > 0) {
            console.log('Sample sale:', {
              id: processedItems[0].id,
              date: processedItems[0].date,
              customerName: processedItems[0].customerName,
              totalAmount: processedItems[0].totalAmount,
              branchId: processedItems[0].branchId
            });
          }
          store.setSales(processedItems);
        },
        (err) => {
          console.error("Sales Sync Error", err);
          if (err.message.includes('permission-denied')) {
              console.warn('Insufficient permissions to read sales. Please contact your administrator.');
              store.setSales([]);
          }
        },
        'date',
        'desc'
        // Removed branchId filter temporarily for debugging
        // store.currentBranchId
      );

      const unsubCustomers = subscribeToCustomers(
        (items) => {
          store.setCustomers(items);
        },
        (err) => {
          console.error("Customers Sync Error", err);
          if (err.message.includes('permission-denied')) {
              console.warn('Insufficient permissions to read customers. Please contact your administrator.');
              store.setCustomers([]);
          }
        },
        store.currentBranchId
      );

      const unsubUsers = subscribeToUsers(
        (items) => {
          // Only add users that are not marked as deleted
          const activeUsers = items.filter(user => user.status !== 'Deleted');
          store.setUsers(activeUsers);
        },
        (err) => {
          console.error("Users Sync Error", err);
          if (err.message.includes('permission-denied')) {
              console.warn('Insufficient permissions to read users. Please contact your administrator.');
              // Only clear users if we're not on the login page
              if (location.pathname !== '/login') {
                  store.setUsers([]);
              }
          }
        }
      );

      const unsubInventoryLogs = subscribeToInventoryLogs(
        (items) => {
          // Process dates
          const processedItems = items.map(item => ({
            ...item,
            date: item.date?.toDate ? item.date.toDate() : item.date || new Date()
          }));
          store.setInventoryLogs(processedItems);
        },
        (err) => {
          console.error("Inventory Logs Sync Error", err);
          if (err.message.includes('permission-denied')) {
              console.warn('Insufficient permissions to read inventory logs. Please contact your administrator.');
              store.setInventoryLogs([]);
          }
        },
        'date',
        'desc',
        store.currentBranchId
      );

      const unsubTasks = subscribeToTasks(
        (items) => {
          store.setTasks(items);
        },
        (err) => {
          console.error("Tasks Sync Error", err);
          if (err.message.includes('permission-denied')) {
              console.warn('Insufficient permissions to read tasks. Please contact your administrator.');
              store.setTasks([]);
          }
        },
        'createdAt',
        'desc',
        store.currentBranchId
      );

      const unsubExpenses = subscribeToExpenses(
        (items) => {
          // Process dates
          const processedItems = items.map(item => ({
            ...item,
            date: item.date?.toDate ? item.date.toDate() : item.date || new Date()
          }));
          store.setExpenses(processedItems);
        },
        (err) => {
          console.error("Expenses Sync Error", err);
          if (err.message.includes('permission-denied')) {
              console.warn('Insufficient permissions to read expenses. Please contact your administrator.');
              store.setExpenses([]);
          }
        },
        'date',
        'desc',
        store.currentBranchId
      );

      const unsubNotifications = subscribeToNotifications(
        (items) => {
          const normalizeTimestamp = (value: unknown): Date => {
            if (value && typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: unknown }).toDate === 'function') {
              return (value as { toDate: () => Date }).toDate();
            }
            return value instanceof Date ? value : new Date();
          };

          // Process timestamps and default read status
          const processedItems = items.map(item => ({
            ...item,
            timestamp: normalizeTimestamp(item.timestamp),
            read: item.read || false
          }));
          store.setNotifications(processedItems);
        },
        (err) => {
          console.error("Notifications Sync Error", err);
          if (err.message.includes('permission-denied')) {
              console.warn('Insufficient permissions to read notifications. Please contact your administrator.');
              store.setNotifications([]);
          }
        },
        store.currentUser?.id,  // userId filter
        store.currentBranchId,  // branchId filter
        undefined               // readStatus (undefined = all)
      );

      const unsubChatMessages = subscribeToChatMessages(
        (items) => {
          store.setChatMessages(items);
        },
        (err) => {
          console.error("Chat Messages Sync Error", err);
          if (err.message.includes('permission-denied')) {
              console.warn('Insufficient permissions to read chat messages. Please ensure you have staff privileges and are assigned to the correct branch.');
              store.setChatMessages([]);
          }
        },
        store.currentBranchId
      );

      // Subscribe to payrolls with branch filtering
      const unsubPayrolls = subscribeToPayrolls(
        (items) => {
          store.setPayrolls(items);
        },
        (err) => {
          console.error("Payrolls Sync Error", err);
          if (err.message.includes('permission-denied')) {
              console.warn('Insufficient permissions to read payrolls. Please contact your administrator.');
              store.setPayrolls([]);
          }
        },
        store.currentBranchId
      );

      const unsubMarketplaces = subscribeToMarketplaces(
        (items) => {
          store.setMarketplaces(items);
        },
        (err) => {
          console.error("Marketplaces Sync Error", err);
        },
        store.currentBranchId
      );

      // Cleanup function - only clean up actual listeners, don't reset the initialization flag
      return () => {
          console.log('🧹 Cleaning up Firestore listeners for user:', store.currentUser?.id);
          unsubProducts();
          unsubSales();
          unsubCustomers();
          unsubUsers();
          unsubInventoryLogs();
          unsubTasks();
          unsubExpenses();
          unsubNotifications();
          unsubChatMessages();
          unsubPayrolls();
          unsubMarketplaces();
          // NOTE: We don't reset listenersInitializedRef.current here
          // because we want listeners to initialize only once per session
      };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.currentUser?.id]); // Only re-run when user ID changes, ignore branch changes
  
  // Handle branch changes separately - don't reset listener initialization
  useEffect(() => {
      // Only proceed if we have a user and listeners are already initialized
      if (!store.currentUser?.id || !listenersInitializedRef.current) {
          return;
      }
      
      // When branch changes, we just need to refresh the data, not reset listeners
      console.log('🔄 Branch changed to:', store.currentBranchId, '- refreshing data filters');
      // The existing listeners will automatically filter data based on the new branch
      // No action needed here as Firestore queries use store.currentBranchId reactively
      // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.currentBranchId]); // Only watch branch changes

  // ALSO set up a separate listener for public mode products that anyone can read
  useEffect(() => {
    if (isPublicMode) {
      console.log('Setting up public Firestore listeners');
      
      const unsubProducts = subscribeToPublicProducts(
        (items) => {
          console.log(`Loaded ${items.length} products for public view from Firestore`);
          
          // All products in publicProducts collection are live by definition
          console.log(`Public store will show ${items.length} live products from publicProducts collection`);
          
          store.setProducts(items);
        },
        (err) => {
          console.error("Public Products Sync Error", err);
          if (err.message.includes('permission-denied')) {
              console.warn('Insufficient permissions to read public products');
              store.setProducts([]);
          }
        }
      );
      
      // Cleanup function for public listeners
      return () => {
          console.log('Cleaning up public Firestore listeners');
          unsubProducts();
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPublicMode]); // Re-run when public mode changes

  useEffect(() => {
    document.title = store.companyInfo.name;
  }, [store.companyInfo.name]);

  // Theme Logic - Always apply dark mode
  useEffect(() => {
    applyTheme('dark');
  }, []);

  // --- RENDER ---

  if (authLoading || checkingSuperAdmin || userFetchLoading) {
      return <div className="h-screen bg-slate-50 dark:bg-slate-900 flex items-center justify-center"><LoadingSpinner /></div>;
  }


  // If not authenticated and not loading, show nothing while redirecting
  if (!store.currentUser && !authLoading) {
    return null;
  }

  const renderView = () => {
    // Check the current route to determine which component to show
    const path = location.pathname;
    
    if (path.startsWith('/erp/')) {
      const viewName = path.replace('/erp/', '') as ViewType;
      
      // Return the appropriate component based on the view name
      switch (viewName) {
        case 'dashboard':
          return <Dashboard store={store} setCurrentView={setCurrentView} />;
        case 'inventory':
          return <Inventory store={store} />;
        case 'pos':
          return <POS store={store} />;
        case 'financials':
          return <Financials store={store} />;
        case 'taxReporting':
          return <TaxReporting store={store} />;
        case 'crm':
          return <CRM store={store} />;
        case 'dm':
          return <DM store={store} />;
        case 'userManagement':
          return <UserManagement store={store} />;
        case 'settings':
          return <Settings store={store} />;
        case 'task':
          return <Task store={store} />;
        case 'aftersales':
          return <Aftersales store={store} />;
        case 'audit':
          return <AuditLog store={store} />;
        case 'credit':
          return <Credit store={store} />;
        case 'track':
          return <Track store={store} />;
        case 'stockControl':
          return <StockControl store={store} />;
        case 'hrm':
          return <HRM store={store} />;
        case 'chat':
          return <Chat store={store} />;
        default:
          return <Dashboard store={store} setCurrentView={setCurrentView} />;
      }
    }
    
    return <Dashboard store={store} setCurrentView={setCurrentView} />;
  };

  const handleViewChange = (view: ViewType) => {
    navigate(`/erp/${view}`);
    setIsMobileSidebarOpen(false);
  };

  return (
    <div className="flex h-full bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-50 overflow-hidden transition-colors duration-200">
      <Toaster 
              position="top-right"
              toastOptions={{
                className: 'dark:text-slate-100',
                success: {
                  className: '!bg-green-900/40 !text-green-200 !border !border-green-700',
                  iconTheme: {
                    primary: '#22c55e',
                    secondary: '#14532d',
                  },
                },
                error: {
                  className: '!bg-red-900/40 !text-red-200 !border !border-red-700',
                },
              }}
            />
      {isMobileSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-20 lg:hidden backdrop-blur-sm transition-opacity"
          onClick={() => setIsMobileSidebarOpen(false)}
        />
      )}

      <Sidebar
        currentView={location.pathname.replace('/erp/', '') as ViewType || 'dashboard'}
        setCurrentView={handleViewChange}
        store={store}
        isCollapsed={isSidebarCollapsed}
        setIsCollapsed={setIsSidebarCollapsed}
        isMobileOpen={isMobileSidebarOpen}
        closeMobile={() => setIsMobileSidebarOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 h-full relative">
        <header className="lg:hidden bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 p-4 flex items-center justify-between shrink-0 z-10">
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setIsMobileSidebarOpen(true)}
              className="p-2 -ml-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg"
            >
              <Icon name="menu" size={24} />
            </button>
            <h1 className="font-bold text-lg truncate">{store.companyInfo.name}</h1>
          </div>

        </header>

        <main className="flex-1 overflow-y-auto p-4 lg:p-6 relative scroll-smooth custom-scrollbar">
           <Suspense fallback={<LoadingSpinner />}>
             {renderView()}
           </Suspense>
        </main>
        
{/* AI features have been removed */}
        <AIAssistant />
      </div>
    </div>
  );
};

export default ERPWrapper;
