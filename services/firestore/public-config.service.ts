import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../../firebase';
import type { AppSettings, Branch, CompanyInfo } from '../../types';

export type PublicConfig = {
  companyInfo: CompanyInfo;
  appSettings: Partial<AppSettings>;
  branches: Branch[];
};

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

const DEFAULT_PUBLIC_APP_SETTINGS: Partial<AppSettings> = {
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
};

const DEFAULT_PUBLIC_BRANCHES: Branch[] = [{ id: 'MAIN', name: 'Main Store', address: 'HQ' }];

const normalizePublicConfig = (raw: Record<string, any> | undefined): PublicConfig => {
  const companyInfo: CompanyInfo = {
    ...DEFAULT_PUBLIC_COMPANY_INFO,
    ...(raw || {}),
    socials: raw?.socials || DEFAULT_PUBLIC_COMPANY_INFO.socials,
    socialLinks: Array.isArray(raw?.socialLinks) ? raw.socialLinks : DEFAULT_PUBLIC_COMPANY_INFO.socialLinks,
  };

  const appSettings: Partial<AppSettings> = {
    ...DEFAULT_PUBLIC_APP_SETTINGS,
    ...(raw?.publicAppSettings || {}),
    financials: {
      ...DEFAULT_PUBLIC_APP_SETTINGS.financials,
      ...(raw?.publicAppSettings?.financials || {}),
      currency: {
        ...(DEFAULT_PUBLIC_APP_SETTINGS.financials?.currency || {}),
        ...(raw?.publicAppSettings?.financials?.currency || {}),
      },
    },
    pubStore: {
      ...DEFAULT_PUBLIC_APP_SETTINGS.pubStore,
      ...(raw?.publicAppSettings?.pubStore || {}),
      floatingChat: {
        ...DEFAULT_PUBLIC_APP_SETTINGS.pubStore?.floatingChat,
        ...(raw?.publicAppSettings?.pubStore?.floatingChat || {}),
      },
    },
  };

  const branches = Array.isArray(raw?.publicBranches) && raw.publicBranches.length > 0
    ? raw.publicBranches.map((branch: Branch) => ({
      id: branch.id,
      name: branch.name || 'Unnamed Branch',
      address: branch.address || '',
      salesTarget: branch.salesTarget,
      socialLinks: Array.isArray(branch.socialLinks) ? branch.socialLinks : [],
    }))
    : DEFAULT_PUBLIC_BRANCHES;

  return {
    companyInfo,
    appSettings,
    branches,
  };
};

export const fetchPublicConfigOnce = async (): Promise<PublicConfig> => {
  const snapshot = await getDoc(doc(db, 'settings', 'company'));
  return normalizePublicConfig(snapshot.exists() ? (snapshot.data() as Record<string, any>) : undefined);
};

export const subscribeToPublicConfig = (
  callback: (config: PublicConfig) => void,
  errorCallback?: (error: Error) => void
) => {
  return onSnapshot(
    doc(db, 'settings', 'company'),
    (snapshot) => {
      callback(normalizePublicConfig(snapshot.exists() ? (snapshot.data() as Record<string, any>) : undefined));
    },
    (error) => {
      console.error('Public config subscription failed:', error);
      errorCallback?.(error);
    }
  );
};
