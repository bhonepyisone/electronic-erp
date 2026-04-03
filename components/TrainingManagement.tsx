import React, { useState, useMemo } from 'react';
import type { AppStore, TrainingCourse, UserTraining, User } from '../types';
import { Table, Button, Tag, Progress, Modal } from 'antd';
import type { TableProps } from 'antd';
import CompactTabs from './CompactTabs';

interface TrainingManagementProps {
  store: AppStore;
  embedded?: boolean;
}

const TrainingManagement: React.FC<TrainingManagementProps> = ({ store, embedded }) => {
  const { trainingCourses, userTrainings, users, addTrainingCourse, updateTrainingCourse, deleteTrainingCourse, assignTraining, updateTrainingProgress, completeTraining } = store;
  const [activeTab, setActiveTab] = useState<'courses' | 'assignments' | 'reports'>('courses');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [isAddingCourse, setIsAddingCourse] = useState(false);
  const [editingCourse, setEditingCourse] = useState<TrainingCourse | null>(null);
  const [deletingCourseId, setDeletingCourseId] = useState<string | null>(null);
  const [newCourse, setNewCourse] = useState<Omit<TrainingCourse, 'id' | 'createdAt' | 'updatedAt'>>({
    title: '',
    description: '',
    category: '',
    duration: 0,
    difficulty: 'beginner',
    materials: []
  });

  // Filter courses based on search term
  const filteredCourses = useMemo(() => 
    (trainingCourses || []).filter(course => 
      course.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      course.category.toLowerCase().includes(searchTerm.toLowerCase())
    ), [trainingCourses, searchTerm]);

  // Filter assignments based on search term and selected user
  const filteredAssignments = useMemo(() => 
    (userTrainings || []).filter(training => {
      const user = (users || []).find(u => u.id === training.userId);
      const course = (trainingCourses || []).find(c => c.id === training.courseId);
      
      const matchesSearch = !searchTerm || 
        (user?.name?.toLowerCase()?.includes(searchTerm.toLowerCase())) ||
        (course?.title?.toLowerCase()?.includes(searchTerm.toLowerCase()));
      
      const matchesUser = !selectedUserId || training.userId === selectedUserId;
      
      return matchesSearch && matchesUser;
    }), [userTrainings, users, trainingCourses, searchTerm, selectedUserId]);

  const handleAddCourse = () => {
    setIsAddingCourse(true);
    setEditingCourse(null);
    setNewCourse({
      title: '',
      description: '',
      category: '',
      duration: 0,
      difficulty: 'beginner',
      materials: []
    });
  };

  const handleEditCourse = (course: TrainingCourse) => {
    setEditingCourse(course);
    setIsAddingCourse(true);
    setNewCourse({
      title: course.title,
      description: course.description,
      category: course.category,
      duration: course.duration,
      difficulty: course.difficulty,
      materials: course.materials
    });
  };

  const handleSaveCourse = () => {
    if (editingCourse) {
      updateTrainingCourse(editingCourse.id, {
        ...newCourse,
        updatedAt: new Date()
      });
    } else {
      addTrainingCourse(newCourse);
    }
    setIsAddingCourse(false);
    setEditingCourse(null);
  };

  const handleDeleteCourse = async (courseId: string) => {
    if (!window.confirm('Are you sure you want to delete this course?')) {
      return;
    }

    setDeletingCourseId(courseId);
    try {
      await deleteTrainingCourse(courseId);
    } catch (error) {
      console.error('Error deleting course:', error);
      alert(error instanceof Error ? error.message : 'Failed to delete course');
    } finally {
      setDeletingCourseId(null);
    }
  };

  const handleAssignTraining = (userId: string, courseId: string) => {
    const existingAssignment = (userTrainings || []).find(t => t.userId === userId && t.courseId === courseId);
    if (existingAssignment) {
      alert('This user is already assigned to this course.');
      return;
    }
    
    assignTraining({
      userId,
      courseId,
      assignedDate: new Date(),
      status: 'assigned'
    });
  };

  const handleStartTraining = (trainingId: string) => {
    updateTrainingProgress(trainingId, {
      status: 'in-progress',
      startDate: new Date()
    });
  };

  const handleCompleteTraining = (trainingId: string) => {
    const score = prompt('Enter completion score (0-100):');
    if (score === null) return;
    
    const scoreNum = parseInt(score);
    if (isNaN(scoreNum) || scoreNum < 0 || scoreNum > 100) {
      alert('Please enter a valid score between 0 and 100.');
      return;
    }
    
    completeTraining(trainingId, scoreNum);
  };

  const getUserTrainingStats = () => {
    const stats: Record<string, { assigned: number; completed: number; inProgress: number; overdue: number }> = {};
    
    (users || []).forEach(user => {
      stats[user.id] = {
        assigned: 0,
        completed: 0,
        inProgress: 0,
        overdue: 0
      };
    });
    
    (userTrainings || []).forEach(training => {
      if (stats[training.userId]) {
        stats[training.userId].assigned++;
        if (training.status === 'completed') {
          stats[training.userId].completed++;
        } else if (training.status === 'in-progress') {
          stats[training.userId].inProgress++;
        } else if (training.status === 'overdue') {
          stats[training.userId].overdue++;
        }
      }
    });
    
    return stats;
  };

  const trainingStats = getUserTrainingStats();

  return (
    <div className="space-y-6">
      {!embedded && (
        <div className="flex justify-between items-center">
          <div></div>
          <button 
            onClick={handleAddCourse}
            className="btn btn-primary"
          >
            Add Course
          </button>
        </div>
      )}

      {/* Tabs */}
      <CompactTabs 
        tabs={[{ id: 'courses', label: 'Courses' }, { id: 'assignments', label: 'Assignments' }, { id: 'reports', label: 'Reports' }]}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        className="rounded-lg border border-slate-200 dark:border-slate-700"
      />

      {/* Search */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
        <div className="flex gap-4">
          <input
            type="text"
            placeholder="Search courses, users, or assignments..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="input-field flex-1"
          />
          {activeTab === 'assignments' && (
            <select
              value={selectedUserId || ''}
              onChange={(e) => setSelectedUserId(e.target.value || null)}
              className="input-field w-48"
            >
              <option value="">All Users</option>
              {(users || []).map(user => (
                <option key={user.id} value={user.id}>{user.name}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Courses Tab */}
      {activeTab === 'courses' && (
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
          {/* Table will be replaced with Ant Design Table */}
          {filteredCourses.length > 0 ? (
            <Table 
              size="small"
              dataSource={filteredCourses}
              columns={[{
                title: 'Title',
                dataIndex: 'title',
                key: 'title',
                render: (title: string) => <span className="font-medium">{title}</span>,
              }, {
                title: 'Category',
                dataIndex: 'category',
                key: 'category',
                render: (category: string) => <span className="text-slate-500 dark:text-slate-400">{category}</span>,
              }, {
                title: 'Duration',
                dataIndex: 'duration',
                key: 'duration',
                render: (duration: number) => <span className="text-slate-500 dark:text-slate-400">{duration} min</span>,
              }, {
                title: 'Difficulty',
                dataIndex: 'difficulty',
                key: 'difficulty',
                render: (difficulty: string) => (
                  <Tag color={
                    difficulty === 'beginner' ? 'green' :
                    difficulty === 'intermediate' ? 'yellow' : 'red'
                  }>
                    {difficulty}
                  </Tag>
                ),
              }, {
                title: 'Assignments',
                key: 'assignments',
                render: (_, course: TrainingCourse) => {
                  const assignmentCount = (userTrainings || []).filter(t => t.courseId === course.id).length;
                  return <span className="text-slate-500 dark:text-slate-400">{assignmentCount}</span>;
                },
              }, {
                title: 'Actions',
                key: 'actions',
                render: (_, course: TrainingCourse) => (
                  <div className="flex space-x-2">
                    <Button 
                      type="default"
                      size="small"
                      onClick={() => handleEditCourse(course)}
                    >
                      Edit
                    </Button>
                    <Button 
                      type="default"
                      size="small"
                      danger
                      onClick={() => handleDeleteCourse(course.id)}
                    >
                      Delete
                    </Button>
                  </div>
                ),
              }]}
              rowKey="id"
              pagination={{ pageSize: 10, showSizeChanger: true }}
              locale={{
                emptyText: (
                  <div className="text-center py-12 text-slate-500 dark:text-slate-400">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 mx-auto mb-4 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                    </svg>
                    <p>No training courses found.</p>
                    <button 
                      onClick={handleAddCourse}
                      className="btn btn-primary mt-4"
                    >
                      Add Your First Course
                    </button>
                  </div>
                )
              }}
            />
          ) : (
            <div className="text-center py-12 text-slate-500 dark:text-slate-400">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 mx-auto mb-4 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
              </svg>
              <p>No training courses found.</p>
              <button 
                onClick={handleAddCourse}
                className="btn btn-primary mt-4"
              >
                Add Your First Course
              </button>
            </div>
          )}
        </div>
      )}

      {/* Assignments Tab */}
      {activeTab === 'assignments' && (
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
          <Table 
            size="small"
            dataSource={filteredAssignments}
            columns={[{
              title: 'User',
              dataIndex: ['userId'],
              key: 'user',
              render: (userId: string) => {
                const user = (users || []).find(u => u.id === userId);
                return <span className="font-medium">{user?.name}</span>;
              },
            }, {
              title: 'Course',
              dataIndex: ['courseId'],
              key: 'course',
              render: (courseId: string) => {
                const course = (trainingCourses || []).find(c => c.id === courseId);
                return <span className="text-slate-500 dark:text-slate-400">{course?.title}</span>;
              },
            }, {
              title: 'Assigned Date',
              dataIndex: 'assignedDate',
              key: 'assignedDate',
              render: (date: Date) => <span className="text-slate-500 dark:text-slate-400">{date.toLocaleDateString()}</span>,
            }, {
              title: 'Status',
              dataIndex: 'status',
              key: 'status',
              render: (status: string) => (
                <Tag color={
                  status === 'assigned' ? 'blue' :
                  status === 'in-progress' ? 'yellow' :
                  status === 'completed' ? 'green' : 'red'
                }>
                  {status.replace('-', ' ')}
                </Tag>
              ),
            }, {
              title: 'Score',
              dataIndex: 'score',
              key: 'score',
              render: (score: number) => <span className="text-slate-500 dark:text-slate-400">{score !== undefined ? `${score}%` : '-'}</span>,
            }, {
              title: 'Actions',
              key: 'actions',
              render: (training: UserTraining) => (
                <div className="flex space-x-2">
                  {training.status === 'assigned' && (
                    <Button 
                      type="default"
                      size="small"
                      onClick={() => handleStartTraining(training.id)}
                    >
                      Start
                    </Button>
                  )}
                  {training.status === 'in-progress' && (
                    <Button 
                      type="primary"
                      size="small"
                      onClick={() => handleCompleteTraining(training.id)}
                    >
                      Complete
                    </Button>
                  )}
                  {training.status === 'completed' && (
                    <span className="text-sm text-slate-500 dark:text-slate-400">Completed</span>
                  )}
                </div>
              ),
            }]}
            rowKey="id"
            pagination={{ pageSize: 10, showSizeChanger: true }}
            locale={{
              emptyText: (
                <div className="text-center py-12 text-slate-500 dark:text-slate-400">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 mx-auto mb-4 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                  <p>No training assignments found.</p>
                </div>
              )
            }}
          />
        </div>
      )}

      {/* Reports Tab */}
      {activeTab === 'reports' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
              <div className="flex items-center">
                <div className="p-3 bg-indigo-100 dark:bg-indigo-900/30 rounded-lg">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-indigo-600 dark:text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                  </svg>
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Total Courses</p>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white">{(trainingCourses || []).length}</p>
                </div>
              </div>
            </div>
            
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
              <div className="flex items-center">
                <div className="p-3 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-blue-600 dark:text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Total Assignments</p>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white">{(userTrainings || []).length}</p>
                </div>
              </div>
            </div>
            
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
              <div className="flex items-center">
                <div className="p-3 bg-green-100 dark:bg-green-900/30 rounded-lg">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-green-600 dark:text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Completed</p>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white">
                    {(userTrainings || []).filter(t => t.status === 'completed').length}
                  </p>
                </div>
              </div>
            </div>
            
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
              <div className="flex items-center">
                <div className="p-3 bg-yellow-100 dark:bg-yellow-900/30 rounded-lg">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-yellow-600 dark:text-yellow-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-slate-500 dark:text-slate-400">In Progress</p>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white">
                    {(userTrainings || []).filter(t => t.status === 'in-progress').length}
                  </p>
                </div>
              </div>
            </div>
          </div>
          
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-700">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">User Training Progress</h2>
            </div>
            <Table 
              size="small"
              dataSource={users || []}
              columns={[{
                title: 'User',
                dataIndex: 'name',
                key: 'user',
                render: (name: string) => <span className="font-medium">{name}</span>,
              }, {
                title: 'Assigned',
                dataIndex: 'id',
                key: 'assigned',
                render: (id: string) => {
                  const stats = trainingStats[id] || { assigned: 0, completed: 0, inProgress: 0, overdue: 0 };
                  return <span className="text-slate-500 dark:text-slate-400">{stats.assigned}</span>;
                },
              }, {
                title: 'Completed',
                dataIndex: 'id',
                key: 'completed',
                render: (id: string) => {
                  const stats = trainingStats[id] || { assigned: 0, completed: 0, inProgress: 0, overdue: 0 };
                  return <span className="text-slate-500 dark:text-slate-400">{stats.completed}</span>;
                },
              }, {
                title: 'In Progress',
                dataIndex: 'id',
                key: 'inProgress',
                render: (id: string) => {
                  const stats = trainingStats[id] || { assigned: 0, completed: 0, inProgress: 0, overdue: 0 };
                  return <span className="text-slate-500 dark:text-slate-400">{stats.inProgress}</span>;
                },
              }, {
                title: 'Completion Rate',
                key: 'completionRate',
                render: (user: User) => {
                  const stats = trainingStats[user.id] || { assigned: 0, completed: 0, inProgress: 0, overdue: 0 };
                  const completionRate = stats.assigned > 0 ? Math.round((stats.completed / stats.assigned) * 100) : 0;
                  return (
                    <div className="flex items-center">
                      <div className="w-24 bg-slate-200 dark:bg-slate-700 rounded-full h-2 mr-2">
                        <div 
                          className="bg-indigo-600 h-2 rounded-full" 
                          style={{ width: `${completionRate}%` }}
                        ></div>
                      </div>
                      <span className="text-sm text-slate-500 dark:text-slate-400">{completionRate}%</span>
                    </div>
                  );
                },
              }]}
              rowKey="id"
              pagination={{ pageSize: 10, showSizeChanger: true }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default TrainingManagement;
