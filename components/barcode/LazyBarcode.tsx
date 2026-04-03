import React, { useEffect, useState } from 'react';

type LazyBarcodeProps = {
  value: string;
  className?: string;
  [key: string]: unknown;
};

let barcodeComponentPromise: Promise<React.ComponentType<LazyBarcodeProps>> | null = null;
let cachedBarcodeComponent: React.ComponentType<LazyBarcodeProps> | null = null;

const loadBarcodeComponent = async () => {
  if (cachedBarcodeComponent) {
    return cachedBarcodeComponent;
  }

  if (!barcodeComponentPromise) {
    barcodeComponentPromise = import('react-barcode').then((module) => {
      cachedBarcodeComponent = module.default as React.ComponentType<LazyBarcodeProps>;
      return cachedBarcodeComponent;
    });
  }

  return barcodeComponentPromise;
};

export const preloadBarcode = () => {
  void loadBarcodeComponent();
};

export const ensureBarcodeComponentLoaded = () => loadBarcodeComponent();

const LazyBarcode: React.FC<LazyBarcodeProps> = (props) => {
  const [BarcodeComponent, setBarcodeComponent] = useState(() => cachedBarcodeComponent);

  useEffect(() => {
    let isMounted = true;

    loadBarcodeComponent().then((component) => {
      if (isMounted) {
        setBarcodeComponent(() => component);
      }
    });

    return () => {
      isMounted = false;
    };
  }, []);

  if (!BarcodeComponent) {
    return <div aria-hidden="true" className={props.className} />;
  }

  return <BarcodeComponent {...props} />;
};

export default LazyBarcode;
