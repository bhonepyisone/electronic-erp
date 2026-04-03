import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';

type AuthClaims = Record<string, unknown>;

type StoreContext = {
    set: (updater: any) => void;
    get: () => any;
    hasStaffAccessClaims: (claims: AuthClaims) => boolean;
};

const ensureStaffAccess = async (ctx: StoreContext, message: string) => {
    if (!auth.currentUser) {
        throw new Error('User not authenticated. Please log in first.');
    }

    try {
        await auth.currentUser.getIdToken(true);
    } catch (refreshError) {
        console.error('Error refreshing auth token:', refreshError);
    }

    const tokenResult = await auth.currentUser.getIdTokenResult();
    if (!ctx.hasStaffAccessClaims(tokenResult.claims as AuthClaims)) {
        throw new Error(message);
    }
};

export const createPreOrder = async (ctx: StoreContext, preOrder: any) => {
    const id = `PO-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const newPreOrder = {
        ...preOrder,
        id,
        createdAt: new Date(),
        updatedAt: new Date(),
        status: 'pending' as const,
        paymentHistory: []
    };

    ctx.set((state: any) => ({ preOrders: [...state.preOrders, newPreOrder] }));

    await ensureStaffAccess(ctx, 'Insufficient permissions to create pre-orders. User must have an internal staff role.');

    if (db && typeof (db as any).collection === 'function') {
        try {
            const cleanedPreOrder = JSON.parse(JSON.stringify({
                ...preOrder,
                id,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
                status: 'pending',
                paymentHistory: []
            }));

            await addDoc(collection(db, 'preOrders'), cleanedPreOrder);
        } catch (error) {
            console.error('Error creating pre-order:', error);
            ctx.set((state: any) => ({ preOrders: state.preOrders.filter((po: any) => po.id !== id) }));
            throw error;
        }
    }

    ctx.get().addHistoryLog({
        user: ctx.get().currentUser?.name || 'System',
        action: 'created',
        details: `Pre-order ${id} created for ${preOrder.customerName}`
    });
};

export const updatePreOrder = async (ctx: StoreContext, id: string, updates: any) => {
    ctx.set((state: any) => ({
        preOrders: state.preOrders.map((po: any) =>
            po.id === id ? { ...po, ...updates, updatedAt: new Date() } : po
        )
    }));

    if (db && typeof (db as any).doc === 'function') {
        try {
            const docRef = doc(db, 'preOrders', id);
            const cleanedUpdates = JSON.parse(JSON.stringify({
                ...updates,
                updatedAt: serverTimestamp()
            }));

            await updateDoc(docRef, cleanedUpdates);
        } catch (error) {
            console.error('Error updating pre-order:', error);
            throw error;
        }
    }
};

export const deletePreOrder = async (ctx: StoreContext, id: string) => {
    try {
        if (db && typeof (db as any).doc === 'function') {
            await deleteDoc(doc(db, 'preOrders', id));
        }

        ctx.set((state: any) => ({
            preOrders: state.preOrders.filter((po: any) => po.id !== id)
        }));
    } catch (error) {
        console.error('Error deleting pre-order:', error);
        throw error;
    }
};

export const addPreOrderPayment = async (ctx: StoreContext, preOrderId: string, payment: any) => {
    const newPayment = {
        ...payment,
        id: `PAY-${Date.now()}`,
        date: payment.date || new Date(),
        status: 'completed' as const
    };
    const store = ctx.get();
    const existingPreOrder = store.preOrders.find((po: any) => po.id === preOrderId);
    if (!existingPreOrder) {
        throw new Error(`Pre-order ${preOrderId} not found.`);
    }

    const depositPaid = existingPreOrder.depositPaid + newPayment.amount;
    const remainingBalance = existingPreOrder.totalAmount - depositPaid;
    const newStatus = depositPaid >= existingPreOrder.totalAmount ? 'paid' : 'partial_paid';
    const updatedPaymentHistory = [...existingPreOrder.paymentHistory, newPayment];

    ctx.set((state: any) => ({
        preOrders: state.preOrders.map((po: any) => (
            po.id === preOrderId
                ? {
                    ...po,
                    depositPaid,
                    remainingBalance,
                    status: newStatus,
                    paymentHistory: updatedPaymentHistory,
                    updatedAt: new Date()
                }
                : po
        ))
    }));

    if (db && typeof (db as any).doc === 'function') {
        try {
            const docRef = doc(db, 'preOrders', preOrderId);
            await updateDoc(docRef, {
                depositPaid,
                remainingBalance,
                status: newStatus,
                paymentHistory: updatedPaymentHistory,
                updatedAt: serverTimestamp()
            });
        } catch (error) {
            console.error('Error saving pre-order payment history:', error);
            throw error;
        }
    }

    await ctx.get().addHistoryLog({
        entityType: 'payment',
        entityId: preOrderId,
        action: 'update',
        details: `Recorded pre-order payment of ${newPayment.amount} for ${preOrderId}`,
        source: 'Manual'
    });
};

export const cancelPreOrder = async (ctx: StoreContext, preOrderId: string, reason: string, refundDeposit: boolean) => {
    void refundDeposit;

    ctx.set((state: any) => ({
        preOrders: state.preOrders.map((po: any) =>
            po.id === preOrderId
                ? {
                    ...po,
                    status: 'cancelled',
                    cancelledAt: new Date(),
                    cancelReason: reason,
                    updatedAt: new Date()
                }
                : po
        )
    }));

    if (db && typeof (db as any).doc === 'function') {
        try {
            await updateDoc(doc(db, 'preOrders', preOrderId), {
                status: 'cancelled',
                cancelledAt: serverTimestamp(),
                cancelReason: reason,
                updatedAt: serverTimestamp()
            });
        } catch (error) {
            console.error('Error cancelling pre-order:', error);
            throw error;
        }
    }

    await ctx.get().addHistoryLog({
        entityType: 'sale',
        entityId: preOrderId,
        action: 'status_change',
        details: `Cancelled pre-order ${preOrderId}. Reason: ${reason}`,
        source: 'Manual'
    });

    ctx.get().addNotification({
        type: 'warning',
        title: 'Pre-Order Cancelled',
        message: `Pre-order ${preOrderId} has been cancelled`,
        moduleId: 'preorder'
    });
};

export const notifyPreOrderCustomer = async (ctx: StoreContext, preOrderId: string, subject: string, message: string) => {
    void preOrderId;

    ctx.get().addNotification({
        type: 'info',
        title: subject,
        message,
        moduleId: 'preorder'
    });
};
