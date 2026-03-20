import { useEffect } from 'react';
import { useAppStore } from './useAppStore';
import { subscribeToMetaAudience } from '../services/firestore/meta.service';

export const useMetaAudience = () => {
    const { setMetaAudienceData } = useAppStore();

    useEffect(() => {
        const unsubscribe = subscribeToMetaAudience(
            (audienceData) => {
                setMetaAudienceData(audienceData);
            },
            (error) => {
                console.error("Error listening to Meta audience data:", error);
                setMetaAudienceData([]);
            }
        );

        return () => {
            unsubscribe();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
};