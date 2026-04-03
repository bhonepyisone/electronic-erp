import { collection, deleteDoc, doc, getDoc, getDocs, limit, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
import { db } from '../firebase';
import type { AppSettings, Branch, CompanyInfo } from '../types';

type StoreContext = {
    set: (updater: any) => void;
    get: () => any;
};

const buildPublicAppSettings = (appSettings: Partial<AppSettings> | undefined) => ({
    financials: appSettings?.financials || {},
    pubStore: appSettings?.pubStore || {},
});

const sanitizeBranchForPublic = (branch: Partial<Branch> & { id: string }): Branch => ({
    id: branch.id,
    name: branch.name || 'Unnamed Branch',
    address: branch.address || '',
    salesTarget: branch.salesTarget,
    socialLinks: Array.isArray(branch.socialLinks) ? branch.socialLinks : [],
});

const syncPublicCompanyMirror = async (
    ctx?: StoreContext,
    overrides?: {
        companyInfo?: CompanyInfo;
        appSettings?: Partial<AppSettings>;
        branches?: Branch[];
    }
) => {
    if (!db) {
        return;
    }

    const state = ctx?.get?.();
    const companyInfo = overrides?.companyInfo
        || state?.companyInfo
        || ((await getDoc(doc(db, 'settings', 'company'))).data() as CompanyInfo | undefined)
        || { name: 'My Company', address: '', phone: '', email: '' };

    const appSettings = overrides?.appSettings
        || state?.appSettings
        || ((await getDoc(doc(db, 'settings', 'appSettings'))).data() as Partial<AppSettings> | undefined)
        || {};

    const branches = overrides?.branches
        || (await getDocs(collection(db, 'branches'))).docs.map((branchDoc) => ({
            id: branchDoc.id,
            ...(branchDoc.data() as Omit<Branch, 'id'>),
        }));

    await setDoc(doc(db, 'settings', 'company'), {
        publicAppSettings: buildPublicAppSettings(appSettings),
        publicBranches: branches.map((branch) => sanitizeBranchForPublic(branch)),
        updatedAt: serverTimestamp(),
    }, { merge: true });
};

export const updateAppSettings = async (ctx: StoreContext, section: string, settings: any) => {
    ctx.set((state: any) => ({
        appSettings: {
            ...state.appSettings,
            [section]: { ...state.appSettings[section], ...settings }
        }
    }));

    try {
        const currentState = ctx.get();
        const settingsRef = doc(db, 'settings', 'appSettings');
        await setDoc(settingsRef, {
            ...currentState.appSettings,
            updatedAt: serverTimestamp()
        }, { merge: true });
        await syncPublicCompanyMirror(ctx, { appSettings: currentState.appSettings });
    } catch (error) {
        console.error('Error saving settings to Firestore:', error);
    }
};

export const loadAppSettings = async (ctx: StoreContext) => {
    try {
        const settingsDoc = await getDoc(doc(db, 'settings', 'appSettings'));
        if (settingsDoc.exists()) {
            const data = settingsDoc.data();
            ctx.set((state: any) => ({
                appSettings: { ...state.appSettings, ...data }
            }));
        }
    } catch (error) {
        console.error('Error loading app settings:', error);
    }
};

export const updateVozzSettings = async (ctx: StoreContext, settings: any) => {
    const currentState = ctx.get();
    const currentVozzSettings = currentState.appSettings.ai?.vozz || {};
    const newVozzSettings = { ...currentVozzSettings, ...settings };

    ctx.set((state: any) => ({
        appSettings: {
            ...state.appSettings,
            ai: {
                ...state.appSettings.ai,
                vozz: newVozzSettings
            }
        }
    }));

    try {
        const settingsRef = doc(db, 'settings', 'appSettings');
        await setDoc(settingsRef, {
            ...currentState.appSettings,
            ai: {
                ...currentState.appSettings.ai,
                vozz: newVozzSettings
            },
            updatedAt: serverTimestamp()
        }, { merge: true });
    } catch (error) {
        console.error('Error saving Vozz settings to Firestore:', error);
    }
};

export const loadCompanyInfo = async (ctx: StoreContext) => {
    try {
        const companyDoc = await getDoc(doc(db, 'settings', 'company'));
        if (companyDoc.exists()) {
            const data = companyDoc.data() as CompanyInfo;
            ctx.set({ companyInfo: data });
        }
    } catch (error) {
        console.error('Error loading company info:', error);
    }
};

export const initializeMainBranch = async () => {
    if (!db) return;

    try {
        const mainBranchRef = doc(db, 'branches', 'MAIN');
        const mainBranchDoc = await getDoc(mainBranchRef);

        if (!mainBranchDoc.exists()) {
            const defaultMainBranch = {
                id: 'MAIN',
                name: 'Main Store',
                address: 'HQ',
                phone: '',
                email: '',
                isActive: true,
                createdAt: serverTimestamp()
            };

            await setDoc(mainBranchRef, defaultMainBranch);
        }
    } catch (error) {
        console.error('Error initializing MAIN branch:', error);
    }
};

export const updateCompanyInfo = async (ctx: StoreContext, info: CompanyInfo) => {
    try {
        const companyRef = doc(db, 'settings', 'company');
        await setDoc(companyRef, {
            ...info,
            updatedAt: serverTimestamp()
        }, { merge: true });
        ctx.set({ companyInfo: info });
        await syncPublicCompanyMirror(ctx, { companyInfo: info });
    } catch (error) {
        console.error('Error saving company info:', error);
        ctx.set({ companyInfo: info });
    }
};

export const updateSocialLinks = async (ctx: StoreContext, links: any[]) => {
    try {
        const currentState = ctx.get();
        const updatedCompanyInfo = {
            ...currentState.companyInfo,
            socialLinks: links
        };

        const companyRef = doc(db, 'settings', 'company');
        await setDoc(companyRef, {
            ...updatedCompanyInfo,
            updatedAt: serverTimestamp()
        }, { merge: true });

        ctx.set({ companyInfo: updatedCompanyInfo });
        await syncPublicCompanyMirror(ctx, { companyInfo: updatedCompanyInfo });
    } catch (error) {
        console.error('Error saving social links:', error);
        const currentState = ctx.get();
        ctx.set({
            companyInfo: {
                ...currentState.companyInfo,
                socialLinks: links
            }
        });
    }
};

export const addBranch = async (ctx: StoreContext, branch: Branch) => {
    try {
        const branchId = `BR-${Date.now()}${Math.floor(Math.random() * 1000)}`;
        if (db) {
            await setDoc(doc(db, 'branches', branchId), {
                ...branch,
                id: branchId,
                createdAt: serverTimestamp()
            });
        }
        await syncPublicCompanyMirror(ctx);
    } catch (error) {
        console.error('Error adding branch:', error);
        throw error;
    }
};

export const updateBranch = async (ctx: StoreContext, branch: Branch) => {
    try {
        if (db) {
            const docRef = doc(db, 'branches', branch.id);
            const { id, ...data } = branch;
            const cleanedData = JSON.parse(JSON.stringify(data));
            await setDoc(docRef, cleanedData, { merge: true });
        }

        ctx.set((state: any) => ({
            branches: state.branches.map((b: Branch) => b.id === branch.id ? branch : b)
        }));
        await syncPublicCompanyMirror(ctx);
    } catch (error) {
        console.error('Error updating branch:', error);
        throw error;
    }
};

export const deleteBranch = async (ctx: StoreContext, id: string) => {
    try {
        if (id === 'MAIN') {
            throw new Error('The MAIN branch cannot be deleted.');
        }

        if (db) {
            const dependencyChecks = [
                { collectionName: 'users', label: 'user assignments' },
                { collectionName: 'sales', label: 'sales records' },
                { collectionName: 'tasks', label: 'tasks' },
                { collectionName: 'preOrders', label: 'pre-orders' },
                { collectionName: 'appointments', label: 'appointments' },
                { collectionName: 'expenses', label: 'expenses' },
                { collectionName: 'inventoryLogs', label: 'inventory logs' }
            ];

            const blockingDependencies: string[] = [];

            for (const dependency of dependencyChecks) {
                const snapshot = await getDocs(query(
                    collection(db, dependency.collectionName),
                    where('branchId', '==', id),
                    limit(1)
                ));

                if (!snapshot.empty) {
                    blockingDependencies.push(dependency.label);
                }
            }

            if (blockingDependencies.length > 0) {
                throw new Error(`Cannot delete branch while it is still referenced by: ${blockingDependencies.join(', ')}.`);
            }

            await deleteDoc(doc(db, 'branches', id));
        }

        ctx.set((state: any) => ({
            branches: state.branches.filter((b: Branch) => b.id !== id)
        }));
        await syncPublicCompanyMirror(ctx);
    } catch (error) {
        console.error('Error deleting branch:', error);
        throw error;
    }
};
