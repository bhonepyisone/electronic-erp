import React, { useState } from 'react';
import type { AppStore, LeaveRequest } from '../types';
import CompactTabs from './CompactTabs';
import { formatFirebaseDate } from '../utils/dateUtils';

interface ProfileFormData {
  name: string;
  username: string;
  personalPhone: string;
  address: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
}

interface EmployeeSelfServiceProps {
  store: AppStore;
}

const EmployeeSelfService: React.FC<EmployeeSelfServiceProps> = ({ store }) => {
  const { 
    currentUser, 
    updateUser, 
    addTimeEntry, 
    addLeaveRequest,
    timeEntries,
    leaveRequests
  } = store;
  
  // Profile form state
  const [profileForm, setProfileForm] = useState<ProfileFormData>({
    name: currentUser?.name || '',
    username: currentUser?.username || '',
    personalPhone: currentUser?.personalPhone || '',
    address: currentUser?.address || '',
    emergencyContactName: currentUser?.emergencyContactName || '',
    emergencyContactPhone: currentUser?.emergencyContactPhone || ''
  });
  
  // Time tracking state
  const [clockInTime, setClockInTime] = useState<Date | null>(null);
  const [breakStart, setBreakStart] = useState<Date | null>(null);
  const [notes, setNotes] = useState('');
  
  // Leave request state
  const [leaveForm, setLeaveForm] = useState({
    type: 'annual' as LeaveRequest['type'],
    startDate: '',
    endDate: '',
    reason: ''
  });
  
  // Tabs state
  const [activeTab, setActiveTab] = useState<'profile' | 'time' | 'leave'>('profile');
  
  // Handle profile form changes
  const handleProfileChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setProfileForm(prev => ({ ...prev, [name]: value }));
  };
  
  // Save profile changes
  const saveProfile = () => {
    if (currentUser) {
      updateUser({
        ...currentUser,
        ...profileForm
      });
      alert('Profile updated successfully!');
    }
  };
  
  // Clock in
  const clockIn = () => {
    if (currentUser) {
      const now = new Date();
      setClockInTime(now);
      
      addTimeEntry({
        userId: currentUser.id,
        date: now,
        clockIn: now,
        totalHours: 0,
        status: 'pending',
        notes
      });
      
      alert('Clocked in successfully!');
    }
  };
  
  // Clock out
  const clockOut = () => {
    if (currentUser && clockInTime) {
      const now = new Date();
      const hoursWorked = (now.getTime() - clockInTime.getTime()) / (1000 * 60 * 60);
      
      // In a real app, you would update the existing time entry
      // For simplicity, we're just showing an alert
      alert(`Clocked out successfully! Hours worked: ${hoursWorked.toFixed(2)}`);
      setClockInTime(null);
      setNotes('');
    }
  };
  
  // Start break
  const startBreak = () => {
    setBreakStart(new Date());
    alert('Break started!');
  };
  
  // End break
  const endBreak = () => {
    if (breakStart && currentUser && clockInTime) {
      const breakEnd = new Date();
      const breakDuration = (breakEnd.getTime() - breakStart.getTime()) / (1000 * 60);
      alert(`Break ended! Duration: ${breakDuration.toFixed(0)} minutes`);
      setBreakStart(null);
    }
  };
  
  // Handle leave form changes
  const handleLeaveChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setLeaveForm(prev => ({ ...prev, [name]: value }));
  };
  
  // Submit leave request
  const submitLeaveRequest = () => {
    if (currentUser) {
      addLeaveRequest({
        userId: currentUser.id,
        ...leaveForm,
        startDate: new Date(leaveForm.startDate),
        endDate: new Date(leaveForm.endDate),
        status: 'pending',
        createdAt: new Date(),
        updatedAt: new Date()
      });
      
      alert('Leave request submitted successfully!');
      setLeaveForm({
        type: 'annual',
        startDate: '',
        endDate: '',
        reason: ''
      });
    }
  };
  
  // Filter time entries and leave requests for current user
  const userTimeEntries = timeEntries.filter(entry => entry.userId === currentUser?.id);
  const userLeaveRequests = leaveRequests.filter(request => request.userId === currentUser?.id);

  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
      <CompactTabs 
        tabs={[
          { id: 'profile', label: 'My Profile' },
          { id: 'time', label: 'Time Tracking' },
          { id: 'leave', label: 'Leave Requests' }
        ]}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        className="px-6 bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700"
      />
      
      <div className="p-6">
        {/* Profile Tab */}
        {activeTab === 'profile' && (
          <div className="space-y-6">
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">My Profile</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  name="name"
                  value={profileForm.name}
                  onChange={handleProfileChange}
                  className="input-field w-full"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Username
                </label>
                <input
                  type="text"
                  name="username"
                  value={profileForm.username}
                  onChange={handleProfileChange}
                  className="input-field w-full"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Personal Phone
                </label>
                <input
                  type="text"
                  name="personalPhone"
                  value={profileForm.personalPhone}
                  onChange={handleProfileChange}
                  className="input-field w-full"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Address
                </label>
                <textarea
                  name="address"
                  value={profileForm.address}
                  onChange={handleProfileChange}
                  rows={3}
                  className="input-field w-full"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Emergency Contact Name
                </label>
                <input
                  type="text"
                  name="emergencyContactName"
                  value={profileForm.emergencyContactName}
                  onChange={handleProfileChange}
                  className="input-field w-full"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Emergency Contact Phone
                </label>
                <input
                  type="text"
                  name="emergencyContactPhone"
                  value={profileForm.emergencyContactPhone}
                  onChange={handleProfileChange}
                  className="input-field w-full"
                />
              </div>
            </div>
            
            <div className="flex justify-end">
              <button
                onClick={saveProfile}
                className="btn btn-primary"
              >
                Save Changes
              </button>
            </div>
          </div>
        )}
        
        {/* Time Tracking Tab */}
        {activeTab === 'time' && (
          <div className="space-y-6">
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">Time Tracking</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-slate-50 dark:bg-slate-700/30 p-4 rounded-lg">
                <h3 className="font-medium text-slate-900 dark:text-slate-50 mb-3">Clock In/Out</h3>
                
                <div className="space-y-4">
                  {!clockInTime ? (
                    <button
                      onClick={clockIn}
                      className="btn btn-primary w-full"
                    >
                      Clock In
                    </button>
                  ) : (
                    <button
                      onClick={clockOut}
                      className="btn btn-danger w-full"
                    >
                      Clock Out
                    </button>
                  )}
                  
                  {clockInTime && !breakStart ? (
                    <button
                      onClick={startBreak}
                      className="btn btn-secondary w-full"
                    >
                      Start Break
                    </button>
                  ) : breakStart ? (
                    <button
                      onClick={endBreak}
                      className="btn btn-secondary w-full"
                    >
                      End Break
                    </button>
                  ) : null}
                </div>
                
                <div className="mt-4">
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Notes
                  </label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={2}
                    className="input-field w-full"
                    placeholder="Add any notes for this shift..."
                  />
                </div>
              </div>
              
              <div className="md:col-span-2">
                <h3 className="font-medium text-slate-900 dark:text-slate-50 mb-3">Recent Time Entries</h3>
                
                <div className="overflow-hidden shadow ring-1 ring-black ring-opacity-5 rounded-lg">
                  <table className="min-w-full divide-y divide-slate-300 dark:divide-slate-600">
                    <thead className="bg-slate-50 dark:bg-slate-700">
                      <tr>
                        <th className="py-3 pl-4 pr-3 text-left text-sm font-semibold text-slate-900 dark:text-slate-50 sm:pl-6">
                          Date
                        </th>
                        <th className="px-3 py-3 text-left text-sm font-semibold text-slate-900 dark:text-slate-50">
                          Clock In
                        </th>
                        <th className="px-3 py-3 text-left text-sm font-semibold text-slate-900 dark:text-slate-50">
                          Clock Out
                        </th>
                        <th className="px-3 py-3 text-left text-sm font-semibold text-slate-900 dark:text-slate-50">
                          Hours
                        </th>
                        <th className="px-3 py-3 text-left text-sm font-semibold text-slate-900 dark:text-slate-50">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-700 bg-white dark:bg-slate-800">
                      {userTimeEntries.slice(0, 5).map((entry) => (
                        <tr key={entry.id}>
                          <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-medium text-slate-900 dark:text-slate-50 sm:pl-6">
                            {formatFirebaseDate(entry.date)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-4 text-sm text-slate-500 dark:text-slate-400">
                            {entry.clockIn.toLocaleTimeString()}
                          </td>
                          <td className="whitespace-nowrap px-3 py-4 text-sm text-slate-500 dark:text-slate-400">
                            {entry.clockOut ? entry.clockOut.toLocaleTimeString() : '-'}
                          </td>
                          <td className="whitespace-nowrap px-3 py-4 text-sm text-slate-500 dark:text-slate-400">
                            {entry.totalHours.toFixed(2)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-4 text-sm">
                            <span className={`inline-flex rounded-full px-2 text-xs font-semibold leading-5 ${
                              entry.status === 'approved' 
                                ? 'bg-green-100 text-green-800 dark:bg-green-800/30 dark:text-green-400' 
                                : entry.status === 'rejected' 
                                  ? 'bg-red-100 text-red-800 dark:bg-red-800/30 dark:text-red-400' 
                                  : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-800/30 dark:text-yellow-400'
                            }`}>
                              {entry.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                      {userTimeEntries.length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-4 pl-4 pr-3 text-sm text-slate-500 dark:text-slate-400 text-center">
                            No time entries found
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}
        
        {/* Leave Requests Tab */}
        {activeTab === 'leave' && (
          <div className="space-y-6">
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">Leave Requests</h2>
            
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-1">
                <h3 className="font-medium text-slate-900 dark:text-slate-50 mb-3">Request Leave</h3>
                
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Leave Type
                    </label>
                    <select
                      name="type"
                      value={leaveForm.type}
                      onChange={handleLeaveChange}
                      className="input-field w-full"
                    >
                      <option value="annual">Annual Leave</option>
                      <option value="sick">Sick Leave</option>
                      <option value="personal">Personal Leave</option>
                      <option value="maternity">Maternity Leave</option>
                      <option value="paternity">Paternity Leave</option>
                      <option value="unpaid">Unpaid Leave</option>
                      <option value="bereavement">Bereavement Leave</option>
                      <option value="study">Study Leave</option>
                      <option value="compensatory">Compensatory Leave</option>
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Start Date
                    </label>
                    <input
                      type="date"
                      name="startDate"
                      value={leaveForm.startDate}
                      onChange={handleLeaveChange}
                      className="input-field w-full"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                      End Date
                    </label>
                    <input
                      type="date"
                      name="endDate"
                      value={leaveForm.endDate}
                      onChange={handleLeaveChange}
                      className="input-field w-full"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Reason
                    </label>
                    <textarea
                      name="reason"
                      value={leaveForm.reason}
                      onChange={handleLeaveChange}
                      rows={3}
                      className="input-field w-full"
                      placeholder="Briefly explain the reason for your leave request..."
                    />
                  </div>
                  
                  <button
                    onClick={submitLeaveRequest}
                    className="btn btn-primary w-full"
                  >
                    Submit Request
                  </button>
                </div>
              </div>
              
              <div className="lg:col-span-2">
                <h3 className="font-medium text-slate-900 dark:text-slate-50 mb-3">My Leave Requests</h3>
                
                <div className="overflow-hidden shadow ring-1 ring-black ring-opacity-5 rounded-lg">
                  <table className="min-w-full divide-y divide-slate-300 dark:divide-slate-600">
                    <thead className="bg-slate-50 dark:bg-slate-700">
                      <tr>
                        <th className="py-3 pl-4 pr-3 text-left text-sm font-semibold text-slate-900 dark:text-slate-50 sm:pl-6">
                          Type
                        </th>
                        <th className="px-3 py-3 text-left text-sm font-semibold text-slate-900 dark:text-slate-50">
                          Dates
                        </th>
                        <th className="px-3 py-3 text-left text-sm font-semibold text-slate-900 dark:text-slate-50">
                          Days
                        </th>
                        <th className="px-3 py-3 text-left text-sm font-semibold text-slate-900 dark:text-slate-50">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-700 bg-white dark:bg-slate-800">
                      {userLeaveRequests.slice(0, 5).map((request) => (
                        <tr key={request.id}>
                          <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-medium text-slate-900 dark:text-slate-50 sm:pl-6 capitalize">
                            {request.type.replace('-', ' ')}
                          </td>
                          <td className="whitespace-nowrap px-3 py-4 text-sm text-slate-500 dark:text-slate-400">
                            {request.startDate.toLocaleDateString()} - {request.endDate.toLocaleDateString()}
                          </td>
                          <td className="whitespace-nowrap px-3 py-4 text-sm text-slate-500 dark:text-slate-400">
                            {Math.ceil((request.endDate.getTime() - request.startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1} days
                          </td>
                          <td className="whitespace-nowrap px-3 py-4 text-sm">
                            <span className={`inline-flex rounded-full px-2 text-xs font-semibold leading-5 ${
                              request.status === 'approved' 
                                ? 'bg-green-100 text-green-800 dark:bg-green-800/30 dark:text-green-400' 
                                : request.status === 'rejected' 
                                  ? 'bg-red-100 text-red-800 dark:bg-red-800/30 dark:text-red-400' 
                                  : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-800/30 dark:text-yellow-400'
                            }`}>
                              {request.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                      {userLeaveRequests.length === 0 && (
                        <tr>
                          <td colSpan={4} className="py-4 pl-4 pr-3 text-sm text-slate-500 dark:text-slate-400 text-center">
                            No leave requests found
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default EmployeeSelfService;