import React, { useState, useMemo } from 'react';
import type { AppStore, TimeEntry, LeaveRequest, User } from '../types';
import { Table, Button, Tag, DatePicker, Select, Form, Input } from 'antd';
import type { TableProps } from 'antd';
import CompactTabs from './CompactTabs';
import { parseFirebaseDate, formatFirebaseDate } from '../utils/dateUtils';

interface TimeAttendanceTrackingProps {
  store: AppStore;
  embedded?: boolean;
}

const TimeAttendanceTracking: React.FC<TimeAttendanceTrackingProps> = ({ store, embedded }) => {
  const { timeEntries, leaveRequests, users, addTimeEntry, updateTimeEntry, addLeaveRequest, updateLeaveRequest } = store;
  const [activeTab, setActiveTab] = useState<'time' | 'leave' | 'reports'>('time');
  const [searchTerm, setSearchTerm] = useState('');
  
  // Time Entry Form State
  const [timeEntryForm, setTimeEntryForm] = useState<Omit<TimeEntry, 'id' | 'createdAt' | 'updatedAt' | 'totalHours'>>({
    userId: store.currentUser?.id || '',
    date: new Date(),
    clockIn: new Date(),
    clockOut: undefined,
    breakStart: undefined,
    breakEnd: undefined,
    status: 'pending',
    notes: ''
  });
  
  // Leave Request Form State
  const [leaveRequestForm, setLeaveRequestForm] = useState<Omit<LeaveRequest, 'id' | 'createdAt' | 'updatedAt'>>({
    userId: store.currentUser?.id || '',
    type: 'annual',
    startDate: new Date(),
    endDate: new Date(),
    reason: '',
    status: 'pending'
  });
  
  // Filter time entries based on search term
  const filteredTimeEntries = useMemo(() => {
    return timeEntries.filter(entry => {
      const user = users.find(u => u.id === entry.userId);
      const searchLower = searchTerm.toLowerCase();
      
      return (
        user?.name?.toLowerCase()?.includes(searchLower) ||
        entry.status.toLowerCase().includes(searchLower)
      );
    });
  }, [timeEntries, users, searchTerm]);
  
  // Filter leave requests based on search term
  const filteredLeaveRequests = useMemo(() => {
    return leaveRequests.filter(request => {
      const user = users.find(u => u.id === request.userId);
      const searchLower = searchTerm.toLowerCase();
      
      return (
        user?.name?.toLowerCase()?.includes(searchLower) ||
        request.type.toLowerCase().includes(searchLower) ||
        request.status.toLowerCase().includes(searchLower)
      );
    });
  }, [leaveRequests, users, searchTerm]);
  
  // Handle clock in
  const handleClockIn = () => {
    const now = new Date();
    setTimeEntryForm({
      ...timeEntryForm,
      clockIn: now,
      date: now
    });
  };
  
  // Handle clock out
  const handleClockOut = () => {
    const now = new Date();
    setTimeEntryForm({
      ...timeEntryForm,
      clockOut: now
    });
  };
  
  // Handle break start
  const handleBreakStart = () => {
    const now = new Date();
    setTimeEntryForm({
      ...timeEntryForm,
      breakStart: now
    });
  };
  
  // Handle break end
  const handleBreakEnd = () => {
    const now = new Date();
    setTimeEntryForm({
      ...timeEntryForm,
      breakEnd: now
    });
  };
  
  // Calculate total hours for time entry
  const calculateTotalHours = (): number => {
    if (!timeEntryForm.clockIn || !timeEntryForm.clockOut) return 0;
    
    const clockInTime = timeEntryForm.clockIn.getTime();
    const clockOutTime = timeEntryForm.clockOut.getTime();
    
    // Calculate break time if both break start and end are provided
    let breakTime = 0;
    if (timeEntryForm.breakStart && timeEntryForm.breakEnd) {
      breakTime = (timeEntryForm.breakEnd.getTime() - timeEntryForm.breakStart.getTime()) / (1000 * 60 * 60);
    }
    
    // Calculate total hours (clock out - clock in - break time)
    const totalHours = (clockOutTime - clockInTime) / (1000 * 60 * 60) - breakTime;
    return Math.max(0, totalHours); // Ensure non-negative
  };
  
  // Submit time entry
  const submitTimeEntry = (e: React.FormEvent) => {
    e.preventDefault();
    
    const totalHours = calculateTotalHours();
    
    addTimeEntry({
      ...timeEntryForm,
      totalHours
    });
    
    // Reset form
    setTimeEntryForm({
      userId: store.currentUser?.id || '',
      date: new Date(),
      clockIn: new Date(),
      clockOut: undefined,
      breakStart: undefined,
      breakEnd: undefined,
      status: 'pending',
      notes: ''
    });
  };
  
  // Submit leave request
  const submitLeaveRequest = (e: React.FormEvent) => {
    e.preventDefault();
    
    addLeaveRequest(leaveRequestForm);
    
    // Reset form
    setLeaveRequestForm({
      userId: store.currentUser?.id || '',
      type: 'annual',
      startDate: new Date(),
      endDate: new Date(),
      reason: '',
      status: 'pending'
    });
  };
  
  // Get user name by ID
  const getUserName = (userId: string): string => {
    const user = users.find(u => u.id === userId);
    return user ? user.name : 'Unknown User';
  };
  
  // Format date for display
  const formatDate = (date: Date): string => {
    return new Date(date).toLocaleDateString();
  };
  
  // Format time for display
  const formatTime = (date?: Date): string => {
    if (!date) return '--:--';
    return new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };
  
  // Calculate duration between two dates
  const calculateDuration = (start?: Date, end?: Date): string => {
    if (!start || !end) return 'N/A';
    
    const diffMs = new Date(end).getTime() - new Date(start).getTime();
    const diffHours = diffMs / (1000 * 60 * 60);
    const hours = Math.floor(diffHours);
    const minutes = Math.floor((diffHours - hours) * 60);
    
    return `${hours}h ${minutes}m`;
  };
  
  return (
    <div className="space-y-6">
      {!embedded && (
        <div className="flex justify-between items-center">
        </div>
      )}
      
      <CompactTabs 
        tabs={[
          { id: 'time', label: 'Time' },
          { id: 'leave', label: 'Leave' },
          { id: 'reports', label: 'Reports' }
        ]}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        className="rounded-lg border border-slate-200 dark:border-slate-700"
      />
      
      {/* Search Bar */}
      {activeTab !== 'reports' && (
        <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
          <input
            type="text"
            placeholder={`Search ${activeTab === 'time' ? 'time entries' : 'leave requests'}...`}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="input-field w-full"
          />
        </div>
      )}
      
      {/* Time Tracking Tab */}
      {activeTab === 'time' && (
        <div className="space-y-6">
          {/* Clock In/Out Panel */}
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <h2 className="text-xl font-semibold mb-4">Clock In/Out</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="font-medium mb-2">Current Session</h3>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span>Date:</span>
                    <span>{formatDate(timeEntryForm.date)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Clock In:</span>
                    <span>{formatTime(timeEntryForm.clockIn)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Clock Out:</span>
                    <span>{formatTime(timeEntryForm.clockOut)}</span>
                  </div>
                  {timeEntryForm.breakStart && timeEntryForm.breakEnd && (
                    <div className="flex justify-between">
                      <span>Break Duration:</span>
                      <span>{calculateDuration(timeEntryForm.breakStart, timeEntryForm.breakEnd)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-semibold">
                    <span>Total Hours:</span>
                    <span>{calculateTotalHours().toFixed(2)} hours</span>
                  </div>
                </div>
              </div>
              <div className="flex flex-col justify-center space-y-3">
                {!timeEntryForm.clockOut ? (
                  <>
                    {!timeEntryForm.breakStart ? (
                      <button
                        onClick={handleBreakStart}
                        className="btn btn-secondary"
                        disabled={!timeEntryForm.clockIn}
                      >
                        Start Break
                      </button>
                    ) : !timeEntryForm.breakEnd ? (
                      <button
                        onClick={handleBreakEnd}
                        className="btn btn-secondary"
                      >
                        End Break
                      </button>
                    ) : null}
                    <button
                      onClick={handleClockOut}
                      className="btn btn-primary"
                      disabled={!timeEntryForm.clockIn}
                    >
                      Clock Out
                    </button>
                  </>
                ) : (
                  <button
                    onClick={handleClockIn}
                    className="btn btn-primary"
                  >
                    Clock In
                  </button>
                )}
              </div>
            </div>
          </div>
          
          {/* Manual Time Entry Form */}
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <h2 className="text-xl font-semibold mb-4">Manual Time Entry</h2>
            <form onSubmit={submitTimeEntry} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Employee
                  </label>
                  <select
                    value={timeEntryForm.userId}
                    onChange={(e) => setTimeEntryForm({...timeEntryForm, userId: e.target.value})}
                    className="input-field w-full"
                    required
                  >
                    <option value="">Select an employee</option>
                    {users.map(user => (
                      <option key={user.id} value={user.id}>{user.name}</option>
                    ))}
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    value={timeEntryForm.date.toISOString().split('T')[0]}
                    onChange={(e) => setTimeEntryForm({...timeEntryForm, date: new Date(e.target.value)})}
                    className="input-field w-full"
                    required
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Clock In Time
                  </label>
                  <input
                    type="time"
                    value={timeEntryForm.clockIn.toTimeString().substring(0, 5)}
                    onChange={(e) => {
                      const [hours, minutes] = e.target.value.split(':').map(Number);
                      const newDate = new Date(timeEntryForm.clockIn);
                      newDate.setHours(hours, minutes);
                      setTimeEntryForm({...timeEntryForm, clockIn: newDate});
                    }}
                    className="input-field w-full"
                    required
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Clock Out Time
                  </label>
                  <input
                    type="time"
                    value={timeEntryForm.clockOut?.toTimeString().substring(0, 5) || ''}
                    onChange={(e) => {
                      const [hours, minutes] = e.target.value.split(':').map(Number);
                      const newDate = new Date(timeEntryForm.date);
                      newDate.setHours(hours, minutes);
                      setTimeEntryForm({...timeEntryForm, clockOut: newDate});
                    }}
                    className="input-field w-full"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Break Start Time
                  </label>
                  <input
                    type="time"
                    value={timeEntryForm.breakStart?.toTimeString().substring(0, 5) || ''}
                    onChange={(e) => {
                      const [hours, minutes] = e.target.value.split(':').map(Number);
                      const newDate = new Date(timeEntryForm.date);
                      newDate.setHours(hours, minutes);
                      setTimeEntryForm({...timeEntryForm, breakStart: newDate});
                    }}
                    className="input-field w-full"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Break End Time
                  </label>
                  <input
                    type="time"
                    value={timeEntryForm.breakEnd?.toTimeString().substring(0, 5) || ''}
                    onChange={(e) => {
                      const [hours, minutes] = e.target.value.split(':').map(Number);
                      const newDate = new Date(timeEntryForm.date);
                      newDate.setHours(hours, minutes);
                      setTimeEntryForm({...timeEntryForm, breakEnd: newDate});
                    }}
                    className="input-field w-full"
                  />
                </div>
                
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Notes
                  </label>
                  <textarea
                    value={timeEntryForm.notes}
                    onChange={(e) => setTimeEntryForm({...timeEntryForm, notes: e.target.value})}
                    className="input-field w-full"
                    rows={2}
                    placeholder="Any additional notes about this time entry..."
                  />
                </div>
              </div>
              
              <div className="flex justify-end">
                <button type="submit" className="btn btn-primary">
                  Save Time Entry
                </button>
              </div>
            </form>
          </div>
          
          {/* Time Entries Table */}
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-x-auto">
            <h2 className="text-xl font-semibold p-6 pb-0">Recent Time Entries</h2>
            <Table 
              size="small"
              dataSource={filteredTimeEntries.slice(0, 10)}
              columns={[{
                title: 'Employee',
                dataIndex: 'userId',
                key: 'employee',
                render: (userId: string) => getUserName(userId),
              }, {
                title: 'Date',
                dataIndex: 'date',
                key: 'date',
                render: (date: Date) => formatDate(date),
              }, {
                title: 'Clock In',
                dataIndex: 'clockIn',
                key: 'clockIn',
                render: (clockIn: Date) => formatTime(clockIn),
              }, {
                title: 'Clock Out',
                dataIndex: 'clockOut',
                key: 'clockOut',
                render: (clockOut: Date) => formatTime(clockOut),
              }, {
                title: 'Break',
                key: 'break',
                render: (_, entry: TimeEntry) => (
                  entry.breakStart && entry.breakEnd 
                    ? calculateDuration(entry.breakStart, entry.breakEnd) 
                    : 'No break'
                ),
              }, {
                title: 'Total Hours',
                dataIndex: 'totalHours',
                key: 'totalHours',
                render: (totalHours: number) => totalHours.toFixed(2),
              }, {
                title: 'Status',
                dataIndex: 'status',
                key: 'status',
                render: (status: string) => (
                  <Tag color={
                    status === 'pending' ? 'orange' :
                    status === 'approved' ? 'green' : 'red'
                  }>
                    {status.charAt(0).toUpperCase() + status.slice(1)}
                  </Tag>
                ),
              }]}
              rowKey="id"
              pagination={false}
            />
          </div>
        </div>
      )}
      
      {/* Leave Requests Tab */}
      {activeTab === 'leave' && (
        <div className="space-y-6">
          {/* Leave Request Form */}
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <h2 className="text-xl font-semibold mb-4">New Leave Request</h2>
            <form onSubmit={submitLeaveRequest} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Employee
                  </label>
                  <select
                    value={leaveRequestForm.userId}
                    onChange={(e) => setLeaveRequestForm({...leaveRequestForm, userId: e.target.value})}
                    className="input-field w-full"
                    required
                  >
                    <option value="">Select an employee</option>
                    {users.map(user => (
                      <option key={user.id} value={user.id}>{user.name}</option>
                    ))}
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Leave Type
                  </label>
                  <select
                    value={leaveRequestForm.type}
                    onChange={(e) => setLeaveRequestForm({...leaveRequestForm, type: e.target.value as any})}
                    className="input-field w-full"
                    required
                  >
                    <option value="annual">Annual Leave</option>
                    <option value="sick">Sick Leave</option>
                    <option value="personal">Personal Leave</option>
                    <option value="maternity">Maternity Leave</option>
                    <option value="paternity">Paternity Leave</option>
                    <option value="unpaid">Unpaid Leave</option>
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={leaveRequestForm.startDate.toISOString().split('T')[0]}
                    onChange={(e) => setLeaveRequestForm({...leaveRequestForm, startDate: new Date(e.target.value)})}
                    className="input-field w-full"
                    required
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    End Date
                  </label>
                  <input
                    type="date"
                    value={leaveRequestForm.endDate.toISOString().split('T')[0]}
                    onChange={(e) => setLeaveRequestForm({...leaveRequestForm, endDate: new Date(e.target.value)})}
                    className="input-field w-full"
                    required
                  />
                </div>
                
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Reason
                  </label>
                  <textarea
                    value={leaveRequestForm.reason}
                    onChange={(e) => setLeaveRequestForm({...leaveRequestForm, reason: e.target.value})}
                    className="input-field w-full"
                    rows={3}
                    placeholder="Please provide a reason for your leave request..."
                    required
                  />
                </div>
              </div>
              
              <div className="flex justify-end">
                <button type="submit" className="btn btn-primary">
                  Submit Leave Request
                </button>
              </div>
            </form>
          </div>
          
          {/* Leave Requests Table */}
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-x-auto">
            <h2 className="text-xl font-semibold p-6 pb-0">Leave Requests</h2>
            <Table 
              size="small"
              dataSource={filteredLeaveRequests}
              columns={[{
                title: 'Employee',
                dataIndex: 'userId',
                key: 'employee',
                render: (userId: string) => getUserName(userId),
              }, {
                title: 'Type',
                dataIndex: 'type',
                key: 'type',
                render: (type: string) => type.replace(/([A-Z])/g, ' $1'),
              }, {
                title: 'Start Date',
                dataIndex: 'startDate',
                key: 'startDate',
                render: (date: Date) => formatDate(date),
              }, {
                title: 'End Date',
                dataIndex: 'endDate',
                key: 'endDate',
                render: (date: Date) => formatDate(date),
              }, {
                title: 'Duration',
                key: 'duration',
                render: (_, request: LeaveRequest) => {
                  const startDate = new Date(request.startDate);
                  const endDate = new Date(request.endDate);
                  const durationMs = endDate.getTime() - startDate.getTime();
                  const durationDays = Math.ceil(durationMs / (1000 * 60 * 60 * 24)) + 1;
                  return `${durationDays} day${durationDays !== 1 ? 's' : ''}`;
                },
              }, {
                title: 'Status',
                dataIndex: 'status',
                key: 'status',
                render: (status: string) => (
                  <Tag color={
                    status === 'pending' ? 'orange' :
                    status === 'approved' ? 'green' : 'red'
                  }>
                    {status.charAt(0).toUpperCase() + status.slice(1)}
                  </Tag>
                ),
              }]}
              rowKey="id"
              pagination={{ pageSize: 10, showSizeChanger: true }}
            />
          </div>
        </div>
      )}
      
      {/* Reports Tab */}
      {activeTab === 'reports' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <h2 className="text-xl font-semibold mb-4">Attendance Reports</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-4">
                <h3 className="font-medium mb-2">Total Hours This Month</h3>
                <p className="text-3xl font-bold text-indigo-600 dark:text-indigo-400">
                  {timeEntries
                    .filter(entry => {
                      const entryDate = new Date(entry.date);
                      const now = new Date();
                      return entryDate.getMonth() === now.getMonth() && 
                             entryDate.getFullYear() === now.getFullYear();
                    })
                    .reduce((sum, entry) => sum + entry.totalHours, 0)
                    .toFixed(2)}
                </p>
                <p className="text-sm text-slate-500 dark:text-slate-400">hours</p>
              </div>
              
              <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-4">
                <h3 className="font-medium mb-2">Pending Approvals</h3>
                <p className="text-3xl font-bold text-yellow-600 dark:text-yellow-400">
                  {timeEntries.filter(entry => entry.status === 'pending').length +
                   leaveRequests.filter(request => request.status === 'pending').length}
                </p>
                <p className="text-sm text-slate-500 dark:text-slate-400">requests</p>
              </div>
              
              <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-4">
                <h3 className="font-medium mb-2">Upcoming Leaves</h3>
                <p className="text-3xl font-bold text-green-600 dark:text-green-400">
                  {leaveRequests
                    .filter(request => {
                      const startDate = new Date(request.startDate);
                      const now = new Date();
                      return startDate > now && request.status === 'approved';
                    })
                    .length}
                </p>
                <p className="text-sm text-slate-500 dark:text-slate-400">employees</p>
              </div>
            </div>
          </div>
          
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <h2 className="text-xl font-semibold mb-4">Employee Attendance Summary</h2>
            <div className="overflow-x-auto">
              <Table 
                size="small"
                dataSource={users}
                columns={[{
                  title: 'Employee',
                  dataIndex: 'name',
                  key: 'employee',
                  render: (name: string) => name,
                }, {
                  title: 'Hours (This Month)',
                  key: 'hours',
                  render: (_, user: User) => {
                    const userTimeEntries = timeEntries.filter(entry => entry.userId === user.id);
                    const totalHours = userTimeEntries
                      .filter(entry => {
                        const entryDate = new Date(entry.date);
                        const now = new Date();
                        return entryDate.getMonth() === now.getMonth() && 
                               entryDate.getFullYear() === now.getFullYear();
                      })
                      .reduce((sum, entry) => sum + entry.totalHours, 0);
                    
                    return totalHours.toFixed(2);
                  },
                }, {
                  title: 'Leave Requests',
                  key: 'leaveRequests',
                  render: (_, user: User) => {
                    const userLeaveRequests = leaveRequests.filter(request => request.userId === user.id);
                    const pendingRequests = userLeaveRequests.filter(request => request.status === 'pending').length;
                    
                    return `${userLeaveRequests.length} (${pendingRequests} pending)`;
                  },
                }, {
                  title: 'Status',
                  key: 'status',
                  render: (_, user: User) => {
                    const userTimeEntries = timeEntries.filter(entry => entry.userId === user.id);
                    const totalHours = userTimeEntries
                      .filter(entry => {
                        const entryDate = new Date(entry.date);
                        const now = new Date();
                        return entryDate.getMonth() === now.getMonth() && 
                               entryDate.getFullYear() === now.getFullYear();
                      })
                      .reduce((sum, entry) => sum + entry.totalHours, 0);
                    
                    return totalHours > 160 ? (
                      <Tag color="success">On Track</Tag>
                    ) : (
                      <Tag color="warning">Below Target</Tag>
                    );
                  },
                }]}
                rowKey="id"
                pagination={{ pageSize: 10, showSizeChanger: true }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TimeAttendanceTracking;