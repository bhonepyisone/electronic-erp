import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import type { GiftCard, GiftCardTransaction } from '../types';

type StoreContext = {
    set: (updater: any) => void;
    get: () => any;
};

export const createLayawayOrder = async (ctx: StoreContext, order: any) => {
    const newOrder = {
        ...order,
        id: `LAY-${Date.now()}${Math.floor(Math.random() * 1000)}`,
        createdAt: new Date(),
        updatedAt: new Date()
    };

    ctx.set((state: any) => ({
        layawayOrders: [...state.layawayOrders, newOrder]
    }));

    if (db) {
        try {
            const cleanedOrder = JSON.parse(JSON.stringify({
                ...order,
                branchId: ctx.get().currentBranchId,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            }));

            const docRef = await addDoc(collection(db, 'layawayOrders'), cleanedOrder);

            ctx.set((state: any) => ({
                layawayOrders: state.layawayOrders.map((existingOrder: any) =>
                    existingOrder.id === newOrder.id ? { ...existingOrder, id: docRef.id } : existingOrder
                )
            }));
        } catch (error) {
            console.error('Error adding layaway order:', error);
        }
    }
};

export const issueGiftCard = async (ctx: StoreContext, card: any) => {
    const newCard: GiftCard = {
        ...card,
        id: `GC-${Date.now()}${Math.floor(Math.random() * 1000)}`,
        issuedDate: new Date(),
        transactions: [
            {
                id: `TXN-${Date.now()}${Math.floor(Math.random() * 1000)}`,
                date: new Date(),
                amount: card.initialBalance,
                type: 'issue',
                staffId: ctx.get().currentUser?.id || 'unknown'
            }
        ]
    };

    ctx.set((state: any) => ({
        giftCards: [...state.giftCards, newCard]
    }));

    if (db) {
        try {
            const cleanedCard = JSON.parse(JSON.stringify({
                ...card,
                branchId: ctx.get().currentBranchId,
                issuedDate: serverTimestamp(),
                transactions: [{
                    id: `TXN-${Date.now()}${Math.floor(Math.random() * 1000)}`,
                    date: serverTimestamp(),
                    amount: card.initialBalance,
                    type: 'issue',
                    staffId: ctx.get().currentUser?.id || 'unknown'
                }]
            }));

            const docRef = await addDoc(collection(db, 'giftCards'), cleanedCard);

            ctx.set((state: any) => ({
                giftCards: state.giftCards.map((existingCard: GiftCard) =>
                    existingCard.id === newCard.id ? { ...existingCard, id: docRef.id } : existingCard
                )
            }));
        } catch (error) {
            console.error('Error adding gift card:', error);
        }
    }
};
