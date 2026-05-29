import React, { useEffect, useState } from 'react';
import type { CustomerActivity } from '../types';
import { getCustomerActivity } from '../services/activityLog.service';
import { Icon } from './icons';
import UniversalLoader from './UniversalLoader';

interface ActivityTimelineProps {
    customerId: string;
}

const actionConfig: Record<string, { icon: string; color: string; label: string }> = {
    created: { icon: 'user-plus', color: 'text-green-600 bg-green-100 dark:bg-green-900/20', label: 'Created' },
    updated: { icon: 'edit', color: 'text-blue-600 bg-blue-100 dark:bg-blue-900/20', label: 'Updated' },
    blocked: { icon: 'ban', color: 'text-red-600 bg-red-100 dark:bg-red-900/20', label: 'Blocked' },
    unblocked: { icon: 'shield-check', color: 'text-green-600 bg-green-100 dark:bg-green-900/20', label: 'Unblocked' },
    approved: { icon: 'check-circle', color: 'text-green-600 bg-green-100 dark:bg-green-900/20', label: 'Approved' },
    payment_received: { icon: 'currency-dollar', color: 'text-indigo-600 bg-indigo-100 dark:bg-indigo-900/20', label: 'Payment' },
    note_added: { icon: 'file-text', color: 'text-purple-600 bg-purple-100 dark:bg-purple-900/20', label: 'Note Added' },
    deleted: { icon: 'trash-2', color: 'text-red-600 bg-red-100 dark:bg-red-900/20', label: 'Deleted' },
};

const ActivityTimeline: React.FC<ActivityTimelineProps> = ({ customerId }) => {
    const [activities, setActivities] = useState<CustomerActivity[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchActivities = async () => {
            setLoading(true);
            const data = await getCustomerActivity(customerId);
            setActivities(data);
            setLoading(false);
        };
        fetchActivities();
    }, [customerId]);

    if (loading) {
        return (
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                <div className="flex justify-center py-8">
                    <UniversalLoader size="sm" label="Loading activity..." />
                </div>
            </div>
        );
    }

    if (activities.length === 0) {
        return (
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                <h3 className="font-bold mb-4">Activity Log</h3>
                <p className="text-center text-slate-500 py-8">No activity recorded yet.</p>
            </div>
        );
    }

    return (
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <h3 className="font-bold mb-4">Activity Log</h3>
            <div className="relative">
                {/* Timeline line */}
                <div className="absolute left-5 top-0 bottom-0 w-0.5 bg-slate-200 dark:bg-slate-700" />
                <div className="space-y-6">
                    {activities.map((activity) => {
                        const config = actionConfig[activity.action] || { icon: 'circle', color: 'bg-slate-100 text-slate-600', label: activity.action };
                        const date = activity.timestamp ? new Date((activity.timestamp as any).seconds ? (activity.timestamp as any).seconds * 1000 : activity.timestamp) : new Date();
                        return (
                            <div key={activity.id} className="relative flex items-start gap-4">
                                {/* Icon circle */}
                                <div className={`relative z-10 flex-shrink-0 w-10 h-10 rounded-full ${config.color} flex items-center justify-center`}>
                                    <Icon name={config.icon} size={16} />
                                </div>
                                {/* Content */}
                                <div className="flex-1 min-w-0 pt-1">
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm font-semibold text-slate-900 dark:text-white">{config.label}</span>
                                        <span className="text-xs text-slate-400">
                                            {date.toLocaleDateString()} {date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                    </div>
                                    <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">{activity.details}</p>
                                    <p className="text-xs text-slate-400 mt-0.5">by {activity.staffName}</p>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};

export default ActivityTimeline;
