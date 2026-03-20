import React, { useMemo } from 'react';
import type { AppStore } from '../types';
import { ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';

interface WorkforceAnalyticsProps {
  store: AppStore;
}

const WorkforceAnalytics: React.FC<WorkforceAnalyticsProps> = ({ store }) => {
  const { users, timeEntries, leaveRequests, performanceEvaluations, userTrainings, skillAssessments } = store;

  // Employee Demographics
  const employeeDemographics = useMemo(() => {
    const departments: Record<string, number> = {};
    const positions: Record<string, number> = {};
    const statuses: Record<string, number> = {};

    users.forEach(user => {
      // Department stats
      const dept = user.department || 'Unassigned';
      departments[dept] = (departments[dept] || 0) + 1;

      // Position stats
      const position = user.position || 'Unassigned';
      positions[position] = (positions[position] || 0) + 1;

      // Status stats
      const status = user.status || 'Active';
      statuses[status] = (statuses[status] || 0) + 1;
    });

    return {
      departments: Object.entries(departments).map(([name, value]) => ({ name, value })),
      positions: Object.entries(positions).map(([name, value]) => ({ name, value })),
      statuses: Object.entries(statuses).map(([name, value]) => ({ name, value }))
    };
  }, [users]);

  // Chart colors
  const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-6">Workforce Analytics</h2>
        
        {/* Key Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
            <h3 className="text-slate-500 text-sm font-bold uppercase tracking-wider mb-1">Total Employees</h3>
            <p className="text-3xl font-bold text-slate-900 dark:text-white">{users.length}</p>
          </div>
          
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
            <h3 className="text-slate-500 text-sm font-bold uppercase tracking-wider mb-1">Time Entries</h3>
            <p className="text-3xl font-bold text-slate-900 dark:text-white">{timeEntries.length}</p>
          </div>
          
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
            <h3 className="text-slate-500 text-sm font-bold uppercase tracking-wider mb-1">Leave Requests</h3>
            <p className="text-3xl font-bold text-slate-900 dark:text-white">{leaveRequests.length}</p>
          </div>
          
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
            <h3 className="text-slate-500 text-sm font-bold uppercase tracking-wider mb-1">Performance Reviews</h3>
            <p className="text-3xl font-bold text-slate-900 dark:text-white">{performanceEvaluations.length}</p>
          </div>
        </div>

        {/* Employee Demographics Section */}
        <div className="mb-8">
          <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-4">Employee Demographics</h3>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
              <h4 className="font-bold text-slate-900 dark:text-white mb-4">By Department</h4>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={employeeDemographics.departments}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="value" fill="#6366f1" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
              <h4 className="font-bold text-slate-900 dark:text-white mb-4">By Position</h4>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={employeeDemographics.positions}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                      label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                    >
                      {employeeDemographics.positions.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
            
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
              <h4 className="font-bold text-slate-900 dark:text-white mb-4">By Status</h4>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={employeeDemographics.statuses}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="value" fill="#10b981" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default WorkforceAnalytics;