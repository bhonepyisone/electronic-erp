import { useEffect } from 'react';
import { useAppStore } from './useAppStore';
import { subscribeToMetaAnalytics } from '../services/firestore/meta.service';

export const useMetaAnalytics = () => {
    const { setMetaAnalyticsData } = useAppStore();

    useEffect(() => {
        const unsubscribe = subscribeToMetaAnalytics(
            (analyticsData) => {
                setMetaAnalyticsData(analyticsData);
            },
            (error) => {
                console.error("Error listening to Meta analytics:", error);
                setMetaAnalyticsData([]);
            }
        );

        return () => {
            unsubscribe();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
};