import React, { useMemo, useState } from 'react';
import type { AppStore } from '../types';
import CompactTabs from './CompactTabs';
import FinancialChart from './FinancialChart';
import { LightweightRadarChart } from './charts/LightweightCharts';
import { parseFirebaseDate, formatFirebaseDate } from '../utils/dateUtils';

const StatCard: React.FC<{ title: string; value: string | number; icon: React.ReactNode; color: string }> = ({ title, value, icon, color }) => (
  <div className={`p-4 rounded-xl ${color} flex items-center gap-4`}>
    <div className="p-3 bg-white dark:bg-slate-700 rounded-full shadow-sm">{icon}</div>
    <div>
      <div className="text-sm font-medium text-slate-500 dark:text-slate-400">{title}</div>
      <div className="text-2xl font-bold text-slate-900 dark:text-white">{value}</div>
    </div>
  </div>
);

const WorkforceAnalytics: React.FC<{ store: AppStore }> = ({ store }) => {
  const { users, timeEntries, leaveRequests, performanceEvaluations, userTrainings, skillAssessments } = store;
  const [activeTab, setActiveTab] = useState<'overview' | 'attendance' | 'performance' | 'training' | 'skills'>('overview');

  const analyticsTabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'attendance', label: 'Attendance' },
    { id: 'performance', label: 'Performance' },
    { id: 'training', label: 'Training' },
    { id: 'skills', label: 'Skills' },
  ];

  const overviewStats = useMemo(() => {
    const totalEmployees = users ? users.length : 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const presentToday = timeEntries ? timeEntries.filter(entry => {
      const entryDate = parseFirebaseDate(entry.date);
      entryDate.setHours(0, 0, 0, 0);
      return entryDate.getTime() === today.getTime() && entry.clockOut;
    }).length : 0;
    const pendingLeaves = leaveRequests ? leaveRequests.filter(req => req.status === 'pending').length : 0;
    const totalTrainings = userTrainings ? userTrainings.length : 0;
    const completedTrainings = userTrainings ? userTrainings.filter(t => t.status === 'completed').length : 0;
    const trainingCompletionRate = totalTrainings > 0 ? Math.round((completedTrainings / totalTrainings) * 100) : 0;

    return { totalEmployees, presentToday, pendingLeaves, trainingCompletionRate, completedTrainings, totalTrainings };
  }, [users, timeEntries, leaveRequests, userTrainings]);

  const departmentData = useMemo(() => {
    const deptCounts: Record<string, number> = {};
    (users || []).forEach(user => {
      const dept = user.department || 'Unassigned';
      deptCounts[dept] = (deptCounts[dept] || 0) + 1;
    });
    return Object.entries(deptCounts).map(([name, value]) => ({ name, value }));
  }, [users]);

  const attendanceData = useMemo(() => {
    const data = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      const dayOfWeek = date.toLocaleDateString('en-US', { weekday: 'short' });
      const presentCount = (timeEntries || []).filter(entry => {
        const entryDate = parseFirebaseDate(entry.date);
        entryDate.setHours(0, 0, 0, 0);
        return entryDate.getTime() === date.getTime() && entry.clockOut;
      }).length;
      data.push({ date: dayOfWeek, present: presentCount, absent: (users || []).length - presentCount });
    }
    return data;
  }, [timeEntries, users]);

  const performanceData = useMemo(() => {
    const deptRatings: Record<string, { total: number; count: number }> = {};
    (performanceEvaluations || []).forEach(evalItem => {
      const user = users.find(u => u.id === evalItem.userId);
      if (!user) return;
      const dept = user.department || 'Unassigned';
      if (!deptRatings[dept]) deptRatings[dept] = { total: 0, count: 0 };
      deptRatings[dept].total += evalItem.overallRating;
      deptRatings[dept].count += 1;
    });
    return Object.entries(deptRatings).map(([department, data]) => ({
      department,
      avgRating: data.count > 0 ? parseFloat((data.total / data.count).toFixed(2)) : 0,
    })).sort((a, b) => b.avgRating - a.avgRating);
  }, [performanceEvaluations, users]);

  const trainingData = useMemo(() => {
    const categoryStats: Record<string, { assigned: number; completed: number }> = {};
    (userTrainings || []).forEach(training => {
      const course = store.trainingCourses.find(c => c.id === training.courseId);
      if (!course) return;
      const category = course.category || 'Uncategorized';
      if (!categoryStats[category]) categoryStats[category] = { assigned: 0, completed: 0 };
      categoryStats[category].assigned += 1;
      if (training.status === 'completed') categoryStats[category].completed += 1;
    });
    return Object.entries(categoryStats).map(([category, stats]) => ({
      category,
      assigned: stats.assigned,
      completed: stats.completed,
    }));
  }, [userTrainings, store.trainingCourses]);

  const skillsData = useMemo(() => {
    const skillScores: Record<string, { total: number; count: number }> = {};
    (skillAssessments || []).forEach(assessment => {
      const skill = store.skills.find(s => s.id === assessment.skillId);
      if (!skill) return;
      const category = skill.category || 'Uncategorized';
      if (!skillScores[category]) skillScores[category] = { total: 0, count: 0 };
      skillScores[category].total += assessment.score;
      skillScores[category].count += 1;
    });
    return Object.entries(skillScores).map(([subject, data]) => ({
      subject,
      A: data.count > 0 ? parseFloat((data.total / data.count).toFixed(2)) : 0,
    }));
  }, [skillAssessments, store.skills]);

  const colors = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8', '#82CA9D'];
  const performanceDistribution = [
    { name: 'Excellent (4.5-5)', value: (performanceEvaluations || []).filter(e => e.overallRating >= 4.5).length },
    { name: 'Good (3.5-4.4)', value: (performanceEvaluations || []).filter(e => e.overallRating >= 3.5 && e.overallRating < 4.5).length },
    { name: 'Average (2.5-3.4)', value: (performanceEvaluations || []).filter(e => e.overallRating >= 2.5 && e.overallRating < 3.5).length },
    { name: 'Below Average (<2.5)', value: (performanceEvaluations || []).filter(e => e.overallRating < 2.5).length },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Workforce Analytics</h2>
        <CompactTabs tabs={analyticsTabs} activeTab={activeTab} onTabChange={setActiveTab} className="rounded-lg border border-slate-200 dark:border-slate-700" />
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <StatCard title="Total Employees" value={overviewStats.totalEmployees} icon={<svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg>} color="bg-blue-50 dark:bg-blue-900/20" />
            <StatCard title="Present Today" value={overviewStats.presentToday} icon={<svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>} color="bg-green-50 dark:bg-green-900/20" />
            <StatCard title="Training Completion" value={`${overviewStats.trainingCompletionRate}%`} icon={<svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>} color="bg-indigo-50 dark:bg-indigo-900/20" />
            <StatCard title="Pending Leaves" value={overviewStats.pendingLeaves} icon={<svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>} color="bg-amber-50 dark:bg-amber-900/20" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
              <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">Department Distribution</h3>
              <FinancialChart type="pie" data={departmentData} dataKey="value" nameKey="name" colors={colors} outerRadius={80} height={288} />
            </div>
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
              <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">Performance Overview</h3>
              <FinancialChart type="bar" data={performanceData} layout="vertical" bars={[{ dataKey: 'avgRating', name: 'Average Rating', fill: '#6366f1' }]} xType="number" yType="category" yDataKey="department" height={288} />
            </div>
          </div>
        </div>
      )}

      {activeTab === 'attendance' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
            <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">Weekly Attendance Trend</h3>
            <FinancialChart type="bar" data={attendanceData} xDataKey="date" bars={[{ dataKey: 'present', name: 'Present', fill: '#10B981' }, { dataKey: 'absent', name: 'Absent', fill: '#EF4444' }]} height={288} />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
              <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">Leave Requests</h3>
              <div className="space-y-4">
                {(leaveRequests || []).slice(0, 5).map(request => {
                  const user = users.find(u => u.id === request.userId);
                  return <div key={request.id} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-700/30 rounded-lg"><div><div className="font-medium text-slate-900 dark:text-white">{user?.name || 'Unknown User'}</div><div className="text-sm text-slate-500 dark:text-slate-400">{formatFirebaseDate(request.startDate)} - {formatFirebaseDate(request.endDate)}</div></div><span className={`px-2 py-1 rounded-full text-xs font-medium ${request.status === 'approved' ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' : request.status === 'pending' ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400' : request.status === 'rejected' ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400' : 'bg-slate-100 text-slate-800 dark:bg-slate-900/30 dark:text-slate-400'}`}>{request.status.charAt(0).toUpperCase() + request.status.slice(1)}</span></div>;
                })}
                {(leaveRequests || []).length === 0 && <div className="text-center py-8 text-slate-500 dark:text-slate-400">No recent leave requests</div>}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
              <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">Late Arrivals</h3>
              <div className="space-y-4">
                {(timeEntries || []).filter(entry => entry.clockIn.getHours() >= 9).slice(0, 5).map(entry => {
                  const user = users.find(u => u.id === entry.userId);
                  return <div key={entry.id} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-700/30 rounded-lg"><div><div className="font-medium text-slate-900 dark:text-white">{user?.name || 'Unknown User'}</div><div className="text-sm text-slate-500 dark:text-slate-400">{formatFirebaseDate(entry.date)} - Clock in: {parseFirebaseDate(entry.clockIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div></div></div>;
                })}
                {(timeEntries || []).filter(entry => entry.clockIn.getHours() >= 9).length === 0 && <div className="text-center py-8 text-slate-500 dark:text-slate-400">No late arrivals this week</div>}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'performance' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
            <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">Performance Ratings by Department</h3>
            <FinancialChart type="bar" data={performanceData} xDataKey="department" bars={[{ dataKey: 'avgRating', name: 'Average Rating', fill: '#8B5CF6' }]} height={288} />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700"><h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">Top Performers</h3><div className="text-center py-8"><div className="text-slate-400 mb-2">🏆</div><h4 className="text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">No Performance Data</h4><p className="text-xs text-slate-500 dark:text-slate-500">Connect performance tracking to enable top performer metrics.</p></div></div>
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
              <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">Performance Distribution</h3>
              <FinancialChart type="pie" data={performanceDistribution} dataKey="value" nameKey="name" colors={colors} innerRadius={60} outerRadius={80} height={288} />
            </div>
          </div>
        </div>
      )}

      {activeTab === 'training' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <StatCard title="Total Trainings" value={overviewStats.totalTrainings} icon={<svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>} color="bg-blue-50 dark:bg-blue-900/20" />
            <StatCard title="Completed" value={overviewStats.completedTrainings} icon={<svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>} color="bg-green-50 dark:bg-green-900/20" />
            <StatCard title="Completion Rate" value={`${overviewStats.trainingCompletionRate}%`} icon={<svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>} color="bg-indigo-50 dark:bg-indigo-900/20" />
          </div>
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
            <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">Training Completion by Category</h3>
            <FinancialChart type="bar" data={trainingData} xDataKey="category" bars={[{ dataKey: 'assigned', name: 'Assigned', fill: '#94A3B8' }, { dataKey: 'completed', name: 'Completed', fill: '#10B981' }]} height={288} />
          </div>
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
            <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">Recent Training Activities</h3>
            <div className="space-y-4">
              {(userTrainings || []).slice(0, 5).map(training => {
                const user = users.find(u => u.id === training.userId);
                const course = store.trainingCourses.find(c => c.id === training.courseId);
                return <div key={training.id} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-700/30 rounded-lg"><div><div className="font-medium text-slate-900 dark:text-white">{user?.name || 'Unknown User'}</div><div className="text-sm text-slate-500 dark:text-slate-400">{course?.title || 'Unknown Course'} - {training.status.charAt(0).toUpperCase() + training.status.slice(1)}</div></div><div className="text-sm text-slate-500 dark:text-slate-400">{training.assignedDate.toLocaleDateString()}</div></div>;
              })}
              {(userTrainings || []).length === 0 && <div className="text-center py-8 text-slate-500 dark:text-slate-400">No training activities recorded</div>}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'skills' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
            <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">Skill Proficiency Radar</h3>
            <LightweightRadarChart data={skillsData} dataKey="A" labelKey="subject" height={288} maxValue={100} />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
              <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">Top Skill Assessments</h3>
              <div className="space-y-4">
                {(skillAssessments || []).sort((a, b) => b.score - a.score).slice(0, 5).map(assessment => {
                  const user = users.find(u => u.id === assessment.userId);
                  const skill = store.skills.find(s => s.id === assessment.skillId);
                  return <div key={assessment.id} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-700/30 rounded-lg"><div><div className="font-medium text-slate-900 dark:text-white">{user?.name || 'Unknown User'}</div><div className="text-sm text-slate-500 dark:text-slate-400">{skill?.name || 'Unknown Skill'} - {skill?.category || 'Uncategorized'}</div></div><div className="flex items-center"><span className="text-lg font-bold text-slate-900 dark:text-white mr-2">{assessment.score}</span><div className="w-24 bg-slate-200 rounded-full h-2 dark:bg-slate-700"><div className="bg-indigo-600 h-2 rounded-full" style={{ width: `${assessment.score}%` }}></div></div></div></div>;
                })}
                {(skillAssessments || []).length === 0 && <div className="text-center py-8 text-slate-500 dark:text-slate-400">No skill assessments recorded</div>}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
              <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">Skills by Category</h3>
              <FinancialChart type="pie" data={skillsData} dataKey="A" nameKey="subject" colors={colors} outerRadius={80} height={288} tooltipFormatter={(value) => [`${value}%`, 'Average Score']} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WorkforceAnalytics;
