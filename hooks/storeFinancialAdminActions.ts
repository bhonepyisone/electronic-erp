import { Timestamp, addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';

type AuthClaims = Record<string, unknown>;

type StoreContext = {
    set: (updater: any) => void;
    get: () => any;
    hasBusinessPrivilegesClaims: (claims: AuthClaims) => boolean;
};

const ensureBusinessAccess = async (ctx: StoreContext, message: string) => {
    if (!auth.currentUser) {
        throw new Error('User not authenticated. Please log in first.');
    }

    try {
        await auth.currentUser.getIdToken(true);
    } catch (refreshError) {
        console.error('Error refreshing auth token:', refreshError);
    }

    const tokenResult = await auth.currentUser.getIdTokenResult();
    if (!ctx.hasBusinessPrivilegesClaims(tokenResult.claims as AuthClaims)) {
        throw new Error(message);
    }
};

export const addExpense = async (ctx: StoreContext, expense: any) => {
    await ensureBusinessAccess(ctx, 'Insufficient permissions to add expenses. User must be a business owner or admin.');

    if (db) {
        const cleanedExpense = JSON.parse(JSON.stringify({
            ...expense,
            branchId: ctx.get().currentBranchId,
            date: Timestamp.fromDate(expense.date || new Date())
        }));

        await addDoc(collection(db, 'expenses'), cleanedExpense);
    }
};

export const updateExpense = async (ctx: StoreContext, id: string, updates: any) => {
    if (db) {
        const ref = doc(db, 'expenses', id);
        const cleanedUpdates = JSON.parse(JSON.stringify(updates));
        await updateDoc(ref, cleanedUpdates);
    }
};

export const deleteExpense = async (_ctx: StoreContext, id: string) => {
    if (db) {
        await deleteDoc(doc(db, 'expenses', id));
    }
};

export const addFixedAsset = async (ctx: StoreContext, asset: any) => {
    await ensureBusinessAccess(ctx, 'Insufficient permissions to add fixed assets. User must be a business owner or admin.');

    if (db) {
        const initialPurchasePrice = Number(asset.purchasePrice) || 0;
        const cleanedAsset = JSON.parse(JSON.stringify({
            ...asset,
            branchId: ctx.get().currentBranchId,
            purchaseDate: Timestamp.fromDate(asset.purchaseDate || new Date()),
            purchasePrice: initialPurchasePrice,
            salvageValue: Number(asset.salvageValue) || 0,
            usefulLife: Number(asset.usefulLife) || 1,
            accumulatedDepreciation: 0,
            netBookValue: initialPurchasePrice,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
        }));

        await addDoc(collection(db, 'fixedAssets'), cleanedAsset);
    }
};

export const updateFixedAsset = async (_ctx: StoreContext, id: string, updates: any) => {
    if (db) {
        const ref = doc(db, 'fixedAssets', id);
        const cleanedUpdates = JSON.parse(JSON.stringify({
            ...updates,
            purchaseDate: updates.purchaseDate ? Timestamp.fromDate(updates.purchaseDate) : undefined,
            updatedAt: serverTimestamp()
        }));

        await updateDoc(ref, cleanedUpdates);
    }
};

export const deleteFixedAsset = async (_ctx: StoreContext, id: string) => {
    if (db) {
        await deleteDoc(doc(db, 'fixedAssets', id));
    }
};

export const upsertDepreciationEntry = async (ctx: StoreContext, entry: any) => {
    await ensureBusinessAccess(ctx, 'Insufficient permissions to save depreciation entries. User must be a business owner or admin.');

    if (db) {
        const { id, ...entryData } = entry;
        const cleanedEntry = JSON.parse(JSON.stringify({
            ...entryData,
            branchId: entryData.branchId || ctx.get().currentBranchId,
            createdAt: entryData.createdAt ? Timestamp.fromDate(entryData.createdAt) : serverTimestamp()
        }));

        if (id) {
            await updateDoc(doc(db, 'depreciationEntries', id), cleanedEntry);
        } else {
            await addDoc(collection(db, 'depreciationEntries'), cleanedEntry);
        }
    }
};

export const deleteDepreciationEntry = async (_ctx: StoreContext, id: string) => {
    if (db) {
        await deleteDoc(doc(db, 'depreciationEntries', id));
    }
};

export const addFinancialSnapshot = async (ctx: StoreContext, snapshot: any) => {
    await ensureBusinessAccess(ctx, 'Insufficient permissions to add financial snapshots. User must be a business owner or admin.');

    if (db) {
        const cleanedSnapshot = JSON.parse(JSON.stringify({
            ...snapshot,
            branchId: ctx.get().currentBranchId,
            snapshotDate: Timestamp.fromDate(snapshot.snapshotDate || new Date()),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
        }));

        await addDoc(collection(db, 'financialSnapshots'), cleanedSnapshot);
    }
};

export const updateFinancialSnapshot = async (_ctx: StoreContext, id: string, updates: any) => {
    if (db) {
        const cleanedUpdates = JSON.parse(JSON.stringify({
            ...updates,
            snapshotDate: updates.snapshotDate ? Timestamp.fromDate(updates.snapshotDate) : undefined,
            updatedAt: serverTimestamp()
        }));

        await updateDoc(doc(db, 'financialSnapshots', id), cleanedUpdates);
    }
};

export const deleteFinancialSnapshot = async (_ctx: StoreContext, id: string) => {
    if (db) {
        await deleteDoc(doc(db, 'financialSnapshots', id));
    }
};
