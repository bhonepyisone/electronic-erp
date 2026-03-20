import React, { useEffect, Suspense, useRef } from 'react';
import { Routes, Route, useNavigate } from 'react-router-dom';
import Login from './components/Login';
import CustomerRegistration from './components/CustomerRegistration';
import CustomerPortal from './components/CustomerPortal';
import PublicStore from './components/PublicStore';
import ERPWrapper from './components/ERPWrapper';

import { useAppStore } from './hooks/useAppStore';
import { auth, db } from './firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { getDoc, doc } from 'firebase/firestore';
import 'antd/dist/reset.css';
import { initializeMarketplacesForRole } from './services/firestore';
import { ModalProvider } from './components/modals/ModalContext';
import { ViewEntityModal } from './components/modals/ViewEntityModal';
import { useModal } from './components/modals/ModalContext';
import { entityViewRegistry } from './components/modals/entityViewRegistry';
import { GlobalModalProvider } from './components/GlobalModalProvider';

type AppStore = ReturnType<typeof useAppStore>;

declare global {
  interface Window {
    triggerLiveProductSync?: () => Promise<unknown>;
    appStore?: AppStore;
  }
}

const LoadingSpinner: React.FC = () => (
  <div className="flex items-center justify-center h-full w-full min-h-[400px]">
    <div className="flex flex-col items-center">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      <p className="mt-4 text-slate-500 text-sm font-medium">Loading...</p>
    </div>
  </div>
);

// Modal renderer component
const ModalRenderer: React.FC = () => {
  const { modalState, closeModal } = useModal();
  
  if (!modalState.open || !modalState.entityType || !modalState.entityId) {
    return null;
  }

  const ViewComponent = entityViewRegistry[modalState.entityType];
  
  if (!ViewComponent) {
    console.warn(`No view component found for entity type: ${modalState.entityType}`);
    return null;
  }

  return (
    <ViewEntityModal
      open={modalState.open}
      entityType={modalState.entityType}
      entityId={modalState.entityId}
      onClose={closeModal}
    >
      <ViewComponent {...{ [`${modalState.entityType}Id`]: modalState.entityId }} />
    </ViewEntityModal>
  );
};

const App: React.FC = () => {
  const store = useAppStore();
  
  // ONE-TIME INITIALIZATION REF
  const initializedRef = useRef({
    marketplaces: false,
    syncExposed: false
  });

  // Expose sync function globally (run only once)
  useEffect(() => {
    if (initializedRef.current.syncExposed) return;
    initializedRef.current.syncExposed = true;

    window.triggerLiveProductSync = async () => {
      try {
        if (store && typeof store.syncAllLiveProductsToPublic === 'function') {
          console.log('Starting manual sync of live products...');
          const result = await store.syncAllLiveProductsToPublic();
          console.log('Manual sync completed:', result);
          return result;
        } else {
          console.error('syncAllLiveProductsToPublic function not found in store');
          return null;
        }
      } catch (error) {
        console.error('Error during manual sync:', error);
        return null;
      }
    };
    
    // Also expose the store for other debugging purposes
    window.appStore = store;
    
    console.log('Live product sync function exposed as window.triggerLiveProductSync');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // EMPTY DEPENDENCIES - RUN ONCE

  // Marketplace initialization (run only once per app lifetime)
  useEffect(() => {
    if (initializedRef.current.marketplaces) return;
    
    // Wait for user authentication and role check
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user && !initializedRef.current.marketplaces) {
        try {
          // Get user role from Firestore
          const userDoc = await getDoc(doc(db, 'users', user.uid));
          const userData = userDoc.data();
          const userRole = userData?.role;
          
          // Load app settings and company info from Firestore
          if (store.loadAppSettings) {
            await store.loadAppSettings();
          }
          if (store.loadCompanyInfo) {
            await store.loadCompanyInfo();
          }
          
          // Use role-based initialization
          const success = await initializeMarketplacesForRole(userRole);
          if (success) {
            console.log('🔥 Marketplaces initialized successfully (ONCE ONLY)');
            initializedRef.current.marketplaces = true;
          }
        } catch (error) {
          console.error('Error checking user role or initializing marketplaces:', error);
        }
      }
      unsubscribe();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // EMPTY DEPENDENCIES - RUN ONCE
  
  return (
    <GlobalModalProvider>
      <ModalProvider>
        <Routes>
          <Route path="/" element={<PublicStorePage store={store} />} />
          <Route path="/login" element={<LoginPage store={store} />} />
          <Route path="/register" element={<CustomerRegistration />} />
          <Route path="/portal/*" element={<CustomerPortalWrapper store={store} />} />
          <Route path="/erp/*" element={<ERPWrapper />} />
        </Routes>
        <ModalRenderer />
      </ModalProvider>
    </GlobalModalProvider>
  );
};

const LoginPage: React.FC<{ store: AppStore }> = ({ store }) => {
  const navigate = useNavigate();
  
  return (
    <Login 
      store={store} 
      onEnterPublic={() => navigate('/')} 
    />
  );
};

const PublicStorePage: React.FC<{ store: AppStore }> = ({ store }) => {
  const navigate = useNavigate();
  
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-50">
      <Suspense fallback={<div className="h-screen flex items-center justify-center"><LoadingSpinner /></div>}>
        <PublicStore store={store} onExit={() => navigate('/login')} />
      </Suspense>
    </div>
  );
};

const CustomerPortalWrapper: React.FC<{ store: AppStore }> = ({ store }) => {
  return (
    <CustomerPortal store={store} onLogout={() => {}} />
  );
};

export default App;
