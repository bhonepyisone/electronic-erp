import React, { useEffect, Suspense, useRef, useState } from 'react';
import { Routes, Route, useNavigate } from 'react-router-dom';
const Login = React.lazy(() => import('./components/Login'));
const PublicStore = React.lazy(() => import('./components/PublicStore'));
const CustomerRegistration = React.lazy(() => import('./components/CustomerRegistration'));
const CustomerPortal = React.lazy(() => import('./components/CustomerPortal'));
const ERPWrapper = React.lazy(() => import('./components/ERPWrapper'));
import 'antd/dist/reset.css';
import { ModalProvider } from './components/modals/ModalContext';
import { useModal } from './components/modals/ModalContext';
import { GlobalModalProvider } from './components/GlobalModalProvider';
import UniversalLoader from './components/UniversalLoader';

declare global {
  interface Window {
    triggerLiveProductSync?: () => Promise<unknown>;
    appStore?: unknown;
  }
}

const LoadingSpinner: React.FC = () => (
  <div className="flex items-center justify-center h-full w-full min-h-[400px]">
    <UniversalLoader size="lg" label="Loading..." />
  </div>
);

type ModalEntityViewComponent = React.ComponentType<Record<string, string>>;

const loadEntityViewComponent = async (entityType: string): Promise<ModalEntityViewComponent | null> => {
  switch (entityType) {
    case 'product':
      return (await import('./components/modals/views/ProductView')).ProductView as ModalEntityViewComponent;
    case 'publicProduct':
      return (await import('./components/modals/views/PublicProductView')).PublicProductView as ModalEntityViewComponent;
    case 'user':
      return (await import('./components/modals/views/UserView')).UserView as ModalEntityViewComponent;
    case 'customer':
      return (await import('./components/modals/views/CustomerView')).CustomerView as ModalEntityViewComponent;
    case 'sale':
      return (await import('./components/modals/views/SaleView')).SaleView as ModalEntityViewComponent;
    default:
      return null;
  }
};

const LazyViewEntityModal = React.lazy(() => import('./components/modals/ViewEntityModal').then((module) => ({ default: module.ViewEntityModal })));

// Modal renderer component
const ModalRenderer: React.FC = () => {
  const { modalState, closeModal } = useModal();
  const [ViewComponent, setViewComponent] = useState<ModalEntityViewComponent | null>(null);

  useEffect(() => {
    let cancelled = false;

    if (!modalState.open || !modalState.entityType) {
      setViewComponent(null);
      return () => {
        cancelled = true;
      };
    }

    void loadEntityViewComponent(modalState.entityType)
      .then((component) => {
        if (!cancelled) {
          setViewComponent(() => component);
        }
      })
      .catch((error) => {
        console.error(`Failed to load view component for entity type: ${modalState.entityType}`, error);
        if (!cancelled) {
          setViewComponent(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [modalState.open, modalState.entityType]);

  if (!modalState.open || !modalState.entityType || !modalState.entityId) {
    return null;
  }
  
  if (!ViewComponent) {
    return (
      <Suspense fallback={null}>
        <LazyViewEntityModal
          open={modalState.open}
          entityType={modalState.entityType}
          entityId={modalState.entityId}
          onClose={closeModal}
        >
          <div className="flex min-h-[160px] items-center justify-center text-sm text-slate-500">
            Loading details...
          </div>
        </LazyViewEntityModal>
      </Suspense>
    );
  }

  return (
    <Suspense fallback={null}>
      <LazyViewEntityModal
        open={modalState.open}
        entityType={modalState.entityType}
        entityId={modalState.entityId}
        onClose={closeModal}
      >
        <ViewComponent {...{ [`${modalState.entityType}Id`]: modalState.entityId }} />
      </LazyViewEntityModal>
    </Suspense>
  );
};

const App: React.FC = () => {
  // ONE-TIME INITIALIZATION REF
  const initializedRef = useRef({
    syncExposed: false
  });

  // Expose sync function globally (run only once)
  useEffect(() => {
    if (initializedRef.current.syncExposed) return;
    initializedRef.current.syncExposed = true;

    window.triggerLiveProductSync = async () => {
      try {
        const { useAppStore } = await import('./hooks/useAppStore');
        const store = useAppStore.getState();

        if (typeof store.syncAllLiveProductsToPublic === 'function') {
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

    void import('./hooks/useAppStore')
      .then(({ useAppStore }) => {
        window.appStore = useAppStore.getState();
      })
      .catch((error) => {
        console.error('Error exposing store for debugging:', error);
      });

    console.log('Live product sync function exposed as window.triggerLiveProductSync');
  }, []); // EMPTY DEPENDENCIES - RUN ONCE
  return (
    <GlobalModalProvider>
      <ModalProvider>
        <Suspense fallback={<div className="h-screen flex items-center justify-center"><LoadingSpinner /></div>}>
          <Routes>
            <Route path="/" element={<PublicStorePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<CustomerRegistration />} />
            <Route path="/portal/*" element={<CustomerPortalWrapper />} />
            <Route path="/erp/*" element={<ERPWrapper />} />
          </Routes>
        </Suspense>
        <ModalRenderer />
      </ModalProvider>
    </GlobalModalProvider>
  );
};

const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  
  return (
    <Login 
      onEnterPublic={() => navigate('/')} 
    />
  );
};

const PublicStorePage: React.FC = () => {
  const navigate = useNavigate();
  
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-50">
      <Suspense fallback={<div className="h-screen flex items-center justify-center"><LoadingSpinner /></div>}>
        <PublicStore onExit={() => navigate('/login')} />
      </Suspense>
    </div>
  );
};

const CustomerPortalWrapper: React.FC = () => {
  return (
    <CustomerPortal onLogout={() => {}} />
  );
};

export default App;
