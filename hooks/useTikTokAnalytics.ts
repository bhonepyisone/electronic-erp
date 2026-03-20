import { useEffect } from 'react';
import { useAppStore } from './useAppStore';
import { subscribeToTikTokAnalytics } from '../services/firestore/tiktok.service';

export const useTikTokAnalytics = () => {
    const { setTikTokAnalyticsData } = useAppStore();

    useEffect(() => {
        const unsubscribe = subscribeToTikTokAnalytics(
            (analyticsData) => {
                setTikTokAnalyticsData(analyticsData);
            },
            (error) => {
                console.error("Error listening to TikTok analytics:", error);
                setTikTokAnalyticsData([]);
            }
        );

        return () => {
            unsubscribe();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
};