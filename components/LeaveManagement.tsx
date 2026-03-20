import React, { useState, useMemo } from 'react';
import { Button } from 'antd';
import type { AppStore, LeaveRequest, User } from '../types';
import CompactTabs from './CompactTabs';

interface LeaveManagementProps {
  store: AppStore;
  embedded?: boolean;
}

const LeaveManagement: React.FC<LeaveManagementProps> = ({ store, embedded }) => {
  const { leaveRequests, users, addLeaveRequest, updateLeaveRequest } = store;
  const [activeTab, setActiveTab] = useState<'myRequests' | 'teamRequests' | 'approvals' | 'reports'>('myRequests');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRequest, setSelectedRequest] = useState<LeaveRequest | null>(null);
  
  // Form state for new leave request
  const [newLeaveRequest, setNewLeaveRequest] = useState<Omit<LeaveRequest, 'id' | 'createdAt' | 'updatedAt' | 'status'>>({
    userId: store.currentUser?.id || '',
    type: 'annual',
    startDate: new Date(),
    endDate: new Date(new Date().setDate(new Date().getDate() + 1)),
    reason: '',
    attachmentUrls: [],
    emergencyContact: '',
    handoverNotes: ''
  });
  
  // Form state for approval/rejection
  const [approvalForm, setApprovalForm] = useState<{
    status: 'approved' | 'rejected' | 'partially-approved';
    rejectionReason: string;
  }>({
    status: 'approved',
    rejectionReason: ''
  });
  
  // Filter leave requests based on active tab and search term
  const filteredLeaveRequests = useMemo(() => {
    let filtered = leaveRequests;
    
    // Filter by active tab
    if (activeTab === 'myRequests') {
      filtered = leaveRequests.filter(request => request.userId === store.currentUser?.id);
    } else if (activeTab === 'teamRequests') {
      // Show requests from users in the same branch (simplified logic)
      filtered = leaveRequests.filter(request => {
        const requester = users.find(u => u.id === request.userId);
        return requester?.branchId === store.currentUser?.branchId;
      });
    } else if (activeTab === 'approvals') {
      // Show pending requests that the current user can approve
      filtered = leaveRequests.filter(request => 
        request.status === 'pending' && 
        request.userId !== store.currentUser?.id &&
        canApproveRequest(request)
      );
    }
    
    // Filter by search term
    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      filtered = filtered.filter(request => {
        const user = users.find(u => u.id === request.userId);
        return (
          user?.name?.toLowerCase()?.includes(searchLower) ||
          request.type.toLowerCase().includes(searchLower) ||
          request.reason.toLowerCase().includes(searchLower) ||
          request.status.toLowerCase().includes(searchLower)
        );
      });
    }
    
    return filtered;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaveRequests, users, activeTab, searchTerm, store.currentUser]);
  
  // Check if current user can approve a request
  const canApproveRequest = (request: LeaveRequest): boolean => {
    // Simplified logic - in a real app, this would depend on role hierarchy
    const requester = users.find(u => u.id === request.userId);
    const currentUser = store.currentUser;
    
    // Admins and business owners can approve all requests
    if (currentUser?.role === 'admin' || currentUser?.role === 'business-owner' || currentUser?.role === 'super-admin') {
      return true;
    }
    
    // Users can approve requests from staff in their branch
    if (currentUser?.role === 'admin' && requester?.branchId === currentUser.branchId) {
      return true;
    }
    
    return false;
  };
  
  // Handle form submission for new leave request
  const handleSubmitNewRequest = (e: React.FormEvent) => {
    e.preventDefault();
    
    addLeaveRequest({
      ...newLeaveRequest,
      status: 'pending'
    });
    
    // Reset form
    setNewLeaveRequest({
      userId: store.currentUser?.id || '',
      type: 'annual',
      startDate: new Date(),
      endDate: new Date(new Date().setDate(new Date().getDate() + 1)),
      reason: '',
      attachmentUrls: [],
      emergencyContact: '',
      handoverNotes: ''
    });
  };
  
  // Handle approval/rejection of a leave request
  const handleApproveReject = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (selectedRequest) {
      updateLeaveRequest(selectedRequest.id, {
        status: approvalForm.status,
        approvedBy: store.currentUser?.id,
        approvedAt: new Date(),
        ...(approvalForm.status === 'rejected' && { rejectionReason: approvalForm.rejectionReason })
      });
      
      // Close modal
      setSelectedRequest(null);
      setApprovalForm({
        status: 'approved',
        rejectionReason: ''
      });
    }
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
  
  // Calculate duration between two dates
  const calculateDuration = (startDate: Date, endDate: Date): number => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    return diffDays;
  };
  
  // Get leave type display name
  const getLeaveTypeDisplayName = (type: string): string => {
    const typeMap: Record<string, string> = {
      'annual': 'Annual Leave',
      'sick': 'Sick Leave',
      'personal': 'Personal Leave',
      'maternity': 'Maternity Leave',
      'paternity': 'Paternity Leave',
      'unpaid': 'Unpaid Leave',
      'bereavement': 'Bereavement Leave',
      'study': 'Study Leave',
      'compensatory': 'Compensatory Leave'
    };
    
    return typeMap[type] || type;
  };
  
  return (
    <div className="space-y-6">
      {!embedded && (
        <div className="flex justify-between items-center">
        </div>
      )}
      
      <CompactTabs 
        tabs={[
          { id: 'myRequests', label: 'My Requests' },
          { id: 'teamRequests', label: 'Team' },
          { id: 'approvals', label: 'Approvals' },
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
            placeholder="Search leave requests..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="input-field w-full"
          />
        </div>
      )}
      
      {/* My Requests Tab */}
      {activeTab === 'myRequests' && (
        <div className="space-y-6">
          {/* New Leave Request Form */}
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <h2 className="text-xl font-semibold mb-4">New Leave Request</h2>
            <form onSubmit={handleSubmitNewRequest} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Leave Type
                  </label>
                  <select
                    value={newLeaveRequest.type}
                    onChange={(e) => setNewLeaveRequest({...newLeaveRequest, type: e.target.value as any})}
                    className="input-field w-full"
                    required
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
                    Duration (days): {calculateDuration(newLeaveRequest.startDate, newLeaveRequest.endDate)}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs text-slate-500 dark:text-slate-400">Start Date</label>
                      <input
                        type="date"
                        value={newLeaveRequest.startDate.toISOString().split('T')[0]}
                        onChange={(e) => setNewLeaveRequest({...newLeaveRequest, startDate: new Date(e.target.value)})}
                        className="input-field w-full"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500 dark:text-slate-400">End Date</label>
                      <input
                        type="date"
                        value={newLeaveRequest.endDate.toISOString().split('T')[0]}
                        onChange={(e) => setNewLeaveRequest({...newLeaveRequest, endDate: new Date(e.target.value)})}
                        className="input-field w-full"
                        required
                      />
                    </div>
                  </div>
                </div>
                
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Reason
                  </label>
                  <textarea
                    value={newLeaveRequest.reason}
                    onChange={(e) => setNewLeaveRequest({...newLeaveRequest, reason: e.target.value})}
                    className="input-field w-full"
                    rows={3}
                    placeholder="Please provide a reason for your leave request..."
                    required
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Emergency Contact
                  </label>
                  <input
                    type="text"
                    value={newLeaveRequest.emergencyContact}
                    onChange={(e) => setNewLeaveRequest({...newLeaveRequest, emergencyContact: e.target.value})}
                    className="input-field w-full"
                    placeholder="Phone number or contact person"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Handover Notes
                  </label>
                  <input
                    type="text"
                    value={newLeaveRequest.handoverNotes}
                    onChange={(e) => setNewLeaveRequest({...newLeaveRequest, handoverNotes: e.target.value})}
                    className="input-field w-full"
                    placeholder="Work handover details"
                  />
                </div>
                
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Attachments
                  </label>
                  <div className="flex items-center space-x-2">
                    <input
                      type="text"
                      value={newLeaveRequest.attachmentUrls?.join(', ') || ''}
                      onChange={(e) => setNewLeaveRequest({...newLeaveRequest, attachmentUrls: e.target.value.split(', ')})}
                      className="input-field w-full"
                      placeholder="Attachment URLs (comma separated)"
                    />
                  </div>
                </div>
              </div>
              
              <div className="flex justify-end">
                <button type="submit" className="btn btn-primary">
                  Submit Leave Request
                </button>
              </div>
            </form>
          </div>
          
          {/* My Leave Requests Table */}
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-x-auto">
            <h2 className="text-xl font-semibold p-6 pb-0">My Leave Requests</h2>
            <table className="w-full text-left">
              <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 text-sm">
                <tr>
                  <th className="p-4">Type</th>
                  <th className="p-4">Dates</th>
                  <th className="p-4">Duration</th>
                  <th className="p-4">Reason</th>
                  <th className="p-4">Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredLeaveRequests.map(request => (
                  <tr key={request.id} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors">
                    <td className="p-4">{getLeaveTypeDisplayName(request.type)}</td>
                    <td className="p-4">
                      {formatDate(request.startDate)} - {formatDate(request.endDate)}
                    </td>
                    <td className="p-4">{calculateDuration(request.startDate, request.endDate)} days</td>
                    <td className="p-4 max-w-xs truncate">{request.reason}</td>
                    <td className="p-4">
                      <span className={`px-2 py-1 rounded-full text-xs ${
                        request.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                        request.status === 'approved' ? 'bg-green-100 text-green-800' :
                        request.status === 'rejected' ? 'bg-red-100 text-red-800' :
                        request.status === 'cancelled' ? 'bg-gray-100 text-gray-800' :
                        'bg-blue-100 text-blue-800'
                      }`}>
                        {request.status.replace('-', ' ')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      
      {/* Team Requests Tab */}
      {activeTab === 'teamRequests' && (
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-x-auto">
          <h2 className="text-xl font-semibold p-6 pb-0">Team Leave Requests</h2>
          <table className="w-full text-left">
            <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 text-sm">
              <tr>
                <th className="p-4">Employee</th>
                <th className="p-4">Type</th>
                <th className="p-4">Dates</th>
                <th className="p-4">Duration</th>
                <th className="p-4">Reason</th>
                <th className="p-4">Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredLeaveRequests.map(request => (
                <tr key={request.id} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors">
                  <td className="p-4">{getUserName(request.userId)}</td>
                  <td className="p-4">{getLeaveTypeDisplayName(request.type)}</td>
                  <td className="p-4">
                    {formatDate(request.startDate)} - {formatDate(request.endDate)}
                  </td>
                  <td className="p-4">{calculateDuration(request.startDate, request.endDate)} days</td>
                  <td className="p-4 max-w-xs truncate">{request.reason}</td>
                  <td className="p-4">
                    <span className={`px-2 py-1 rounded-full text-xs ${
                      request.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                      request.status === 'approved' ? 'bg-green-100 text-green-800' :
                      request.status === 'rejected' ? 'bg-red-100 text-red-800' :
                      request.status === 'cancelled' ? 'bg-gray-100 text-gray-800' :
                      'bg-blue-100 text-blue-800'
                    }`}>
                      {request.status.replace('-', ' ')}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      
      {/* Approvals Tab */}
      {activeTab === 'approvals' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-x-auto">
            <h2 className="text-xl font-semibold p-6 pb-0">Leave Requests for Approval</h2>
            <table className="w-full text-left">
              <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 text-sm">
                <tr>
                  <th className="p-4">Employee</th>
                  <th className="p-4">Type</th>
                  <th className="p-4">Dates</th>
                  <th className="p-4">Duration</th>
                  <th className="p-4">Reason</th>
                  <th className="p-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredLeaveRequests.map(request => (
                  <tr key={request.id} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors">
                    <td className="p-4">{getUserName(request.userId)}</td>
                    <td className="p-4">{getLeaveTypeDisplayName(request.type)}</td>
                    <td className="p-4">
                      {formatDate(request.startDate)} - {formatDate(request.endDate)}
                    </td>
                    <td className="p-4">{calculateDuration(request.startDate, request.endDate)} days</td>
                    <td className="p-4 max-w-xs truncate">{request.reason}</td>
                    <td className="p-4">
                      <button
                        onClick={() => setSelectedRequest(request)}
                        className="btn btn-secondary btn-sm"
                      >
                        Review
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      
      {/* Reports Tab */}
      {activeTab === 'reports' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <h2 className="text-xl font-semibold mb-4">Leave Statistics</h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-4">
                <h3 className="font-medium mb-2">Total Requests</h3>
                <p className="text-3xl font-bold text-indigo-600 dark:text-indigo-400">
                  {leaveRequests.length}
                </p>
              </div>
              
              <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-4">
                <h3 className="font-medium mb-2">Pending Approval</h3>
                <p className="text-3xl font-bold text-yellow-600 dark:text-yellow-400">
                  {leaveRequests.filter(r => r.status === 'pending').length}
                </p>
              </div>
              
              <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-4">
                <h3 className="font-medium mb-2">Approved</h3>
                <p className="text-3xl font-bold text-green-600 dark:text-green-400">
                  {leaveRequests.filter(r => r.status === 'approved').length}
                </p>
              </div>
              
              <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-4">
                <h3 className="font-medium mb-2">Rejected</h3>
                <p className="text-3xl font-bold text-red-600 dark:text-red-400">
                  {leaveRequests.filter(r => r.status === 'rejected').length}
                </p>
              </div>
            </div>
          </div>
          
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <h2 className="text-xl font-semibold mb-4">Leave by Type</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 text-sm">
                  <tr>
                    <th className="p-4">Leave Type</th>
                    <th className="p-4">Total Requests</th>
                    <th className="p-4">Approved</th>
                    <th className="p-4">Pending</th>
                    <th className="p-4">Rejected</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from(new Set(leaveRequests.map(r => r.type))).map((type: string) => {
                    const typeRequests = leaveRequests.filter(r => r.type === type);
                    const approved = typeRequests.filter(r => r.status === 'approved').length;
                    const pending = typeRequests.filter(r => r.status === 'pending').length;
                    const rejected = typeRequests.filter(r => r.status === 'rejected').length;
                    
                    return (
                      <tr key={type} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors">
                        <td className="p-4">{getLeaveTypeDisplayName(type)}</td>
                        <td className="p-4">{typeRequests.length}</td>
                        <td className="p-4">{approved}</td>
                        <td className="p-4">{pending}</td>
                        <td className="p-4">{rejected}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
      
      {/* Approval Modal */}
      {selectedRequest && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-semibold">Review Leave Request</h3>
                <button
                  onClick={() => setSelectedRequest(null)}
                  className="text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300"
                >
                  ✕
                </button>
              </div>
              
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Employee
                    </label>
                    <p className="input-field w-full bg-slate-100 dark:bg-slate-700">
                      {getUserName(selectedRequest.userId)}
                    </p>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Leave Type
                    </label>
                    <p className="input-field w-full bg-slate-100 dark:bg-slate-700">
                      {getLeaveTypeDisplayName(selectedRequest.type)}
                    </p>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Dates
                    </label>
                    <p className="input-field w-full bg-slate-100 dark:bg-slate-700">
                      {formatDate(selectedRequest.startDate)} - {formatDate(selectedRequest.endDate)}
                      ({calculateDuration(selectedRequest.startDate, selectedRequest.endDate)} days)
                    </p>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Status
                    </label>
                    <p className="input-field w-full bg-slate-100 dark:bg-slate-700">
                      <span className={`px-2 py-1 rounded-full text-xs ${
                        selectedRequest.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                        selectedRequest.status === 'approved' ? 'bg-green-100 text-green-800' :
                        selectedRequest.status === 'rejected' ? 'bg-red-100 text-red-800' :
                        selectedRequest.status === 'cancelled' ? 'bg-gray-100 text-gray-800' :
                        'bg-blue-100 text-blue-800'
                      }`}>
                        {selectedRequest.status.replace('-', ' ')}
                      </span>
                    </p>
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Reason
                  </label>
                  <p className="input-field w-full bg-slate-100 dark:bg-slate-700 min-h-[60px]">
                    {selectedRequest.reason}
                  </p>
                </div>
                
                {selectedRequest.emergencyContact && (
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Emergency Contact
                    </label>
                    <p className="input-field w-full bg-slate-100 dark:bg-slate-700">
                      {selectedRequest.emergencyContact}
                    </p>
                  </div>
                )}
                
                {selectedRequest.handoverNotes && (
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Handover Notes
                    </label>
                    <p className="input-field w-full bg-slate-100 dark:bg-slate-700">
                      {selectedRequest.handoverNotes}
                    </p>
                  </div>
                )}
                
                {selectedRequest.attachmentUrls && selectedRequest.attachmentUrls.length > 0 && (
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Attachments
                    </label>
                    <div className="space-y-2">
                      {selectedRequest.attachmentUrls.map((url, index) => (
                        <a 
                          key={index} 
                          href={url} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-300 underline"
                        >
                          Attachment {index + 1}
                        </a>
                      ))}
                    </div>
                  </div>
                )}
                
                {selectedRequest.status === 'pending' && (
                  <form onSubmit={handleApproveReject} className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-700">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Decision
                      </label>
                      <select
                        value={approvalForm.status}
                        onChange={(e) => setApprovalForm({...approvalForm, status: e.target.value as any})}
                        className="input-field w-full"
                        required
                      >
                        <option value="approved">Approve</option>
                        <option value="rejected">Reject</option>
                        <option value="partially-approved">Partially Approve</option>
                      </select>
                    </div>
                    
                    {approvalForm.status === 'rejected' && (
                      <div>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                          Rejection Reason
                        </label>
                        <textarea
                          value={approvalForm.rejectionReason}
                          onChange={(e) => setApprovalForm({...approvalForm, rejectionReason: e.target.value})}
                          className="input-field w-full"
                          rows={3}
                          placeholder="Please provide a reason for rejecting this request..."
                          required
                        />
                      </div>
                    )}
                    
                    <div className="flex justify-end space-x-3">
                      <Button
                        type="default"
                        onClick={() => setSelectedRequest(null)}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="primary"
                        danger={approvalForm.status === 'rejected'}
                        htmlType="submit"
                      >
                        {approvalForm.status === 'approved' ? 'Approve' : 
                         approvalForm.status === 'rejected' ? 'Reject' : 
                         'Partially Approve'}
                      </Button>
                    </div>
                  </form>
                )}
                
                {selectedRequest.status !== 'pending' && selectedRequest.approvedBy && (
                  <div className="pt-4 border-t border-slate-200 dark:border-slate-700">
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      {selectedRequest.status === 'approved' ? 'Approved' : 'Processed'} by {getUserName(selectedRequest.approvedBy)} on {selectedRequest.approvedAt ? formatDate(selectedRequest.approvedAt) : 'N/A'}
                    </p>
                    {selectedRequest.rejectionReason && (
                      <div className="mt-2">
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                          {selectedRequest.status === 'rejected' ? 'Rejection Reason' : 'Notes'}
                        </label>
                        <p className="input-field w-full bg-slate-100 dark:bg-slate-700">
                          {selectedRequest.rejectionReason}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LeaveManagement;