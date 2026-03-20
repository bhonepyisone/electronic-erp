import React, { useState, useMemo, useEffect } from 'react';
import { Button } from 'antd';
import type { AppStore, Task, TaskStatus, User, TaskHistory } from '../types';

const Task: React.FC<{ store: AppStore }> = ({ store }) => {
    const { tasks, users, addTask, updateTask, currentUser } = store;

    // Add loading state for tasks
    const [isLoadingTasks, setIsLoadingTasks] = useState(true);
    const [tasksLoadError, setTasksLoadError] = useState<string | null>(null);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingTask, setEditingTask] = useState<Task | null>(null);
    const [showHistory, setShowHistory] = useState<{ [taskId: string]: boolean }>({});

    // Tasks by status memoization
    const tasksByStatus = useMemo(() => {
        return tasks.reduce((acc, task) => {
            if (!acc[task.status]) acc[task.status] = [];
            acc[task.status].push(task);
            return acc;
        }, {} as Record<TaskStatus, Task[]>);
    }, [tasks]);

    // Monitor tasks loading
    useEffect(() => {
        let timer: NodeJS.Timeout | undefined;
        if (store.currentUser) {
            timer = setTimeout(() => {
                // Always finish loading after timeout, don't set error here
                // Task availability is handled by the second effect
                setIsLoadingTasks(false);
            }, 3000);
        }

        return () => {
            if (timer) clearTimeout(timer);
        };
    }, [store.currentUser]);

    // Reset error when tasks load
    useEffect(() => {
        const hasTasks = tasks.length > 0;
        if (hasTasks && (isLoadingTasks || tasksLoadError)) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setTasksLoadError(null);
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setIsLoadingTasks(false);
        }
    }, [tasks.length, isLoadingTasks, tasksLoadError]);

    // Show loading state or error
    if (isLoadingTasks) {
        return (
            <div className="space-y-6">
                <div className="bg-white dark:bg-slate-800 p-8 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
                    <p className="text-slate-600 dark:text-slate-400">Loading tasks...</p>
                </div>
            </div>
        );
    }

    if (tasksLoadError) {
        return (
            <div className="space-y-6">
                <div className="bg-red-50 dark:bg-red-900/20 p-8 rounded-xl shadow-sm border border-red-200 dark:border-red-800 text-center">
                    <div className="text-red-500 mb-4">⚠️</div>
                    <h3 className="text-lg font-semibold text-red-800 dark:text-red-400 mb-2">Unable to Load Tasks</h3>
                    <p className="text-red-600 dark:text-red-300 mb-4">{tasksLoadError}</p>
                    <Button
                        type="primary"
                        onClick={() => window.location.reload()}
                    >
                        Refresh Page
                    </Button>
                </div>
            </div>
        );
    }

    const openEditModal = (task: Task) => {
        setEditingTask(task);
        setIsModalOpen(true);
    }

    const openAddModal = () => {
        setEditingTask(null);
        setIsModalOpen(true);
    }
    
    const toggleHistory = (taskId: string) => {
        setShowHistory(prev => ({
            ...prev,
            [taskId]: !prev[taskId]
        }));
    };

    const statuses: TaskStatus[] = ['To Do', 'In Progress', 'Done'];

    return (
        <div className="space-y-6">
             <div className="flex justify-between items-center">
                <Button type="primary" onClick={openAddModal} className="">Add Task</Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {statuses.map(status => (
                    <div key={status} className="bg-slate-100 dark:bg-slate-800/50 rounded-lg p-4">
                        <h2 className="text-lg font-bold mb-4 text-center text-slate-700 dark:text-slate-200">{status} ({tasksByStatus[status]?.length || 0})</h2>
                        <div className="space-y-4">
                            {(tasksByStatus[status] || []).map(task => (
                                <TaskCard 
                                    key={task.id} 
                                    task={task} 
                                    users={users} 
                                    onEdit={() => openEditModal(task)} 
                                    onStatusChange={(newStatus) => updateTask(task.id, { status: newStatus })} 
                                    onToggleHistory={() => toggleHistory(task.id)}
                                    showHistory={showHistory[task.id] || false}
                                />
                            ))}
                        </div>
                    </div>
                ))}
            </div>
            {isModalOpen && <TaskModal task={editingTask} store={store} onClose={() => setIsModalOpen(false)} />}
        </div>
    );
};


const TaskCard: React.FC<{
    task: Task;
    users: User[];
    onEdit: () => void;
    onStatusChange: (status: TaskStatus) => void;
    onToggleHistory: () => void;
    showHistory: boolean;
}> = ({ task, users, onEdit, onStatusChange, onToggleHistory, showHistory }) => {
    const assignee = users.find(u => u.id === task.assigneeId);
    const creator = users.find(u => u.id === task.creatorId);

    const statusColors: Record<TaskStatus, string> = {
        'To Do': 'bg-slate-200 text-slate-800 dark:bg-slate-600 dark:text-slate-200',
        'In Progress': 'bg-indigo-200 text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-300',
        'Done': 'bg-green-200 text-green-800 dark:bg-green-500/20 dark:text-green-300',
    };

    // Get task history sorted by timestamp
    const sortedHistory = task.history ? [...task.history].sort((a, b) => 
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    ) : [];

    return (
        <div className="bg-white dark:bg-slate-800 p-4 rounded-lg shadow-sm border-l-4 border-indigo-500 relative">
            <div className="absolute top-2 right-2 text-[10px] text-slate-400 font-mono">#{task.id}</div>
            <div className="flex justify-between items-start mt-2">
                <h3 className="font-bold text-slate-900 dark:text-white mb-2 mr-8">{task.title}</h3>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">{task.description}</p>
            <div className="text-xs text-slate-500 dark:text-slate-400 space-y-2">
                {task.dueDate && <p><strong>Due:</strong> {new Date(task.dueDate).toLocaleDateString()}</p>}
                <p><strong>Assignee:</strong> {assignee?.name || 'Unassigned'}</p>
                <p><strong>Reporter:</strong> {creator?.name || 'Unknown'}</p>
            </div>
            <div className="mt-4 flex justify-between items-center">
                 <select value={task.status} onChange={(e) => onStatusChange(e.target.value as TaskStatus)} className={`text-sm p-1 rounded-md border-none focus:ring-2 focus:ring-indigo-500 ${statusColors[task.status]}`}>
                     <option value="To Do">To Do</option>
                     <option value="In Progress">In Progress</option>
                     <option value="Done">Done</option>
                 </select>
                 <div className="flex gap-2">
                    <Button type="link" size="small" onClick={onEdit} className="h-auto p-0 text-xs text-indigo-600 hover:underline">
                        Edit
                    </Button>
                    <Button type="link" size="small" onClick={onToggleHistory} className="h-auto p-0 text-xs text-indigo-600 hover:underline">
                        {showHistory ? 'Hide History' : 'Show History'}
                    </Button>
                </div>
            </div>
            
            {showHistory && sortedHistory.length > 0 && (
                <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700">
                    <h4 className="text-sm font-bold mb-2">History</h4>
                    <div className="space-y-2 max-h-40 overflow-y-auto">
                        {sortedHistory.map(historyItem => {
                            const user = users.find(u => u.id === historyItem.userId);
                            return (
                                <div key={historyItem.id} className="text-xs p-2 bg-slate-50 dark:bg-slate-700 rounded">
                                    <div className="flex justify-between">
                                        <span className="font-medium">{user?.name || 'Unknown User'}</span>
                                        <span className="text-slate-500">{new Date(historyItem.timestamp).toLocaleString()}</span>
                                    </div>
                                    <div className="mt-1">
                                        {historyItem.action === 'created' && <span>Created task</span>}
                                        {historyItem.action === 'updated' && historyItem.fieldName && (
                                            <span>Updated <strong>{historyItem.fieldName}</strong> from "{historyItem.oldValue}" to "{historyItem.newValue}"</span>
                                        )}
                                        {historyItem.action === 'assigned' && (
                                            <span>Assigned task to {users.find(u => u.id === historyItem.newValue)?.name || 'Unassigned'}</span>
                                        )}
                                        {historyItem.action === 'status_changed' && (
                                            <span>Changed status from <strong>{historyItem.oldValue}</strong> to <strong>{historyItem.newValue}</strong></span>
                                        )}
                                        {historyItem.action === 'commented' && historyItem.comment && (
                                            <span>Added comment: "{historyItem.comment}"</span>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
};

const TaskModal: React.FC<{
    task: Task | null;
    store: AppStore;
    onClose: () => void;
}> = ({ task, store, onClose }) => {
    const { users, addTask, updateTask, currentUser } = store;
    const [formData, setFormData] = useState({
        title: task?.title || '',
        description: task?.description || '',
        assigneeId: task?.assigneeId || null,
        dueDate: task?.dueDate ? new Date(task.dueDate).toISOString().split('T')[0] : '',
        status: task?.status || 'To Do'
    });

    // Filter users based on current user role
    const assignableUsers = useMemo(() => {
        if (!currentUser) return [];
        
        // Super Admin, Admin, and Business Owner can assign to anyone
        if (['super-admin', 'admin', 'business-owner'].includes(currentUser.role)) {
            return users;
        }
        
        // Regular staff can only assign to themselves
        return users.filter(user => user.id === currentUser.id);
    }, [users, currentUser]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const finalData = {
            ...formData,
            assigneeId: formData.assigneeId || null,
            dueDate: formData.dueDate ? new Date(formData.dueDate) : null
        };
        
        if (task) {
            // For updates, add history entries for changed fields
            const updates: any = { ...finalData };
            
            // Add history for each changed field
            const fieldNames = Object.keys(finalData) as (keyof typeof finalData)[];
            fieldNames.forEach(fieldName => {
                if (JSON.stringify(finalData[fieldName]) !== JSON.stringify((task as any)[fieldName])) {
                    const history: TaskHistory = {
                        id: `TH-${Date.now()}${Math.floor(Math.random() * 1000)}`,
                        taskId: task.id,
                        userId: currentUser?.id || '',
                        action: 'updated',
                        fieldName: fieldName as string,
                        oldValue: String((task as any)[fieldName] || ''),
                        newValue: String(finalData[fieldName] || ''),
                        timestamp: new Date()
                    };
                    updates.history = task.history ? [...task.history, history] : [history];
                }
            });
            
            updateTask(task.id, updates);
        } else {
            // For new tasks, add creation history
            const historyEntry: TaskHistory = {
                id: `TH-${Date.now()}${Math.floor(Math.random() * 1000)}`,
                taskId: '',
                userId: currentUser?.id || '',
                action: 'created',
                timestamp: new Date()
            };
            
            const newTaskData = {
                ...finalData,
                creatorId: currentUser?.id || '',
                history: [historyEntry]
            };
            addTask(newTaskData);
        }
        onClose();
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50 p-4">
            <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl p-8 w-full max-w-lg">
                <h2 className="text-2xl font-bold mb-6">{task ? `Edit Task #${task.id}` : 'Add New Task'}</h2>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <label className="text-sm">Task Title</label>
                    <input type="text" name="title" value={formData.title} onChange={handleChange} placeholder="Task Title" required className="input-field mt-1" />
                    <label className="text-sm">Description</label>
                    <textarea name="description" value={formData.description} onChange={handleChange} placeholder="Description" rows={4} className="input-field w-full mt-1"></textarea>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="text-sm">Assignee</label>
                            <select name="assigneeId" value={formData.assigneeId || ''} onChange={handleChange} className="input-field mt-1">
                                <option value="">Unassigned</option>
                                {assignableUsers.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="text-sm">Due Date</label>
                            <input type="date" name="dueDate" value={formData.dueDate} onChange={handleChange} className="input-field mt-1" />
                        </div>
                    </div>
                    <div className="flex justify-end space-x-4 mt-6">
                        <button type="button" onClick={onClose} className="btn btn-secondary">Cancel</button>
                        <button type="submit" className="btn btn-primary">{task ? 'Save Changes' : 'Create Task'}</button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default Task;