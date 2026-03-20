import { useEffect } from 'react';
import { useAppStore } from './useAppStore';
import { subscribeToChatMessages } from '../services/firestore/chat.service';

export const useChatMessages = () => {
    const { setChatMessages } = useAppStore();

    useEffect(() => {
        const unsubscribe = subscribeToChatMessages(
            (messages) => {
                setChatMessages(messages);
            },
            (error) => {
                console.error("Error listening to chat messages:", error);
                if (error.message.includes('permission-denied')) {
                    console.warn('Insufficient permissions to read chat messages. Please ensure you have staff privileges.');
                }
                setChatMessages([]);
            }
        );

        return () => {
            unsubscribe();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
};