import React, { useState, useMemo } from 'react';
import type { AppStore, PerformanceEvaluation, PerformanceGoal, CompetencyEvaluation, User } from '../types';

interface PerformanceEvaluationProps {
  store: AppStore;
  embedded?: boolean;
}

const PerformanceEvaluation: React.FC<PerformanceEvaluationProps> = ({ store, embedded }) => {
  const { performanceEvaluations, users, addPerformanceEvaluation, updatePerformanceEvaluation } = store;
  const [activeTab, setActiveTab] = useState<'list' | 'create' | 'view' | 'edit'>('list');
  const [selectedEvaluation, setSelectedEvaluation] = useState<PerformanceEvaluation | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Form state
  const [formData, setFormData] = useState<Omit<PerformanceEvaluation, 'id' | 'createdAt' | 'updatedAt'>>({
    userId: '',
    evaluatorId: '',
    evaluationDate: new Date(),
    periodStart: new Date(new Date().getFullYear(), 0, 1),
    periodEnd: new Date(new Date().getFullYear(), 11, 31),
    overallRating: 0,
    status: 'draft',
    comments: '',
    goals: [],
    competencies: []
  });
  
  // Goal form state
  const [goalForm, setGoalForm] = useState<Omit<PerformanceGoal, 'id'>>({
    title: '',
    description: '',
    target: '',
    weight: 0,
    achieved: '',
    rating: 0,
    comments: ''
  });
  
  // Competency form state
  const [competencyForm, setCompetencyForm] = useState<Omit<CompetencyEvaluation, 'id'>>({
    competency: '',
    description: '',
    expectedLevel: 3,
    actualLevel: 0,
    comments: ''
  });
  
  const filteredEvaluations = useMemo(() => {
    return performanceEvaluations.filter(evalItem => {
      const user = users.find(u => u.id === evalItem.userId);
      const evaluator = users.find(u => u.id === evalItem.evaluatorId);
      const searchLower = searchTerm.toLowerCase();
      
      return (
        user?.name?.toLowerCase()?.includes(searchLower) ||
        evaluator?.name?.toLowerCase()?.includes(searchLower) ||
        evalItem.status.toLowerCase().includes(searchLower)
      );
    });
  }, [performanceEvaluations, users, searchTerm]);
  
  const handleCreateNew = () => {
    setFormData({
      userId: '',
      evaluatorId: store.currentUser?.id || '',
      evaluationDate: new Date(),
      periodStart: new Date(new Date().getFullYear(), 0, 1),
      periodEnd: new Date(new Date().getFullYear(), 11, 31),
      overallRating: 0,
      status: 'draft',
      comments: '',
      goals: [],
      competencies: []
    });
    setActiveTab('create');
  };
  
  const handleView = (evaluation: PerformanceEvaluation) => {
    setSelectedEvaluation(evaluation);
    setActiveTab('view');
  };
  
  const handleEdit = (evaluation: PerformanceEvaluation) => {
    setSelectedEvaluation(evaluation);
    setFormData({
      userId: evaluation.userId,
      evaluatorId: evaluation.evaluatorId,
      evaluationDate: evaluation.evaluationDate,
      periodStart: evaluation.periodStart,
      periodEnd: evaluation.periodEnd,
      overallRating: evaluation.overallRating,
      status: evaluation.status,
      comments: evaluation.comments,
      goals: evaluation.goals,
      competencies: evaluation.competencies
    });
    setActiveTab('edit');
  };
  
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (activeTab === 'create') {
      addPerformanceEvaluation(formData);
    } else if (activeTab === 'edit' && selectedEvaluation) {
      updatePerformanceEvaluation(selectedEvaluation.id, formData);
    }
    
    setActiveTab('list');
    setSelectedEvaluation(null);
  };
  
  const addGoal = () => {
    if (goalForm.title && goalForm.weight > 0) {
      setFormData({
        ...formData,
        goals: [
          ...formData.goals,
          {
            ...goalForm,
            id: `G-${Date.now()}`
          }
        ]
      });
      
      // Reset form
      setGoalForm({
        title: '',
        description: '',
        target: '',
        weight: 0,
        achieved: '',
        rating: 0,
        comments: ''
      });
    }
  };
  
  const removeGoal = (id: string) => {
    setFormData({
      ...formData,
      goals: formData.goals.filter(goal => goal.id !== id)
    });
  };
  
  const addCompetency = () => {
    if (competencyForm.competency) {
      setFormData({
        ...formData,
        competencies: [
          ...formData.competencies,
          {
            ...competencyForm,
            id: `C-${Date.now()}`
          }
        ]
      });
      
      // Reset form
      setCompetencyForm({
        competency: '',
        description: '',
        expectedLevel: 3,
        actualLevel: 0,
        comments: ''
      });
    }
  };
  
  const removeCompetency = (id: string) => {
    setFormData({
      ...formData,
      competencies: formData.competencies.filter(comp => comp.id !== id)
    });
  };
  
  const calculateOverallRating = () => {
    // Calculate weighted average of goals
    const totalWeight = formData.goals.reduce((sum, goal) => sum + goal.weight, 0);
    const weightedScore = formData.goals.reduce((sum, goal) => sum + (goal.rating * goal.weight), 0);
    const goalAverage = totalWeight > 0 ? weightedScore / totalWeight : 0;
    
    // Calculate average of competencies
    const competencyCount = formData.competencies.length;
    const competencySum = formData.competencies.reduce((sum, comp) => sum + comp.actualLevel, 0);
    const competencyAverage = competencyCount > 0 ? competencySum / competencyCount : 0;
    
    // Overall rating is average of goal average and competency average
    const overall = ((goalAverage + competencyAverage) / 2);
    return Math.round(overall * 10) / 10; // Round to 1 decimal place
  };
  
  const overallRating = calculateOverallRating();
  
  if (activeTab === 'list') {
    return (
      <div className="space-y-6">
        {!embedded && (
          <div className="flex justify-between items-center">
            <div></div>
            <button 
              onClick={handleCreateNew}
              className="btn btn-primary"
            >
              New Evaluation
            </button>
          </div>
        )}
        
        <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
          <input
            type="text"
            placeholder="Search evaluations..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="input-field w-full"
          />
        </div>
        
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 text-sm">
              <tr>
                <th className="p-4">Employee</th>
                <th className="p-4">Evaluator</th>
                <th className="p-4">Period</th>
                <th className="p-4">Status</th>
                <th className="p-4">Rating</th>
                <th className="p-4">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredEvaluations.map(evaluation => {
                const user = users.find(u => u.id === evaluation.userId);
                const evaluator = users.find(u => u.id === evaluation.evaluatorId);
                
                return (
                  <tr key={evaluation.id} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors">
                    <td className="p-4 font-medium">{user?.name || 'Unknown User'}</td>
                    <td className="p-4">{evaluator?.name || 'Unknown Evaluator'}</td>
                    <td className="p-4">
                      {evaluation.periodStart.toLocaleDateString()} - {evaluation.periodEnd.toLocaleDateString()}
                    </td>
                    <td className="p-4">
                      <span className={`px-2 py-1 rounded-full text-xs ${
                        evaluation.status === 'draft' ? 'bg-yellow-100 text-yellow-800' :
                        evaluation.status === 'submitted' ? 'bg-blue-100 text-blue-800' :
                        evaluation.status === 'reviewed' ? 'bg-purple-100 text-purple-800' :
                        'bg-green-100 text-green-800'
                      }`}>
                        {evaluation.status.charAt(0).toUpperCase() + evaluation.status.slice(1)}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center">
                        <span className="text-lg font-bold mr-2">{evaluation.overallRating.toFixed(1)}</span>
                        <span className="text-slate-500 dark:text-slate-400 text-sm">/ 5</span>
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="flex space-x-2">
                        <button 
                          onClick={() => handleView(evaluation)}
                          className="btn btn-secondary btn-sm"
                        >
                          View
                        </button>
                        <button 
                          onClick={() => handleEdit(evaluation)}
                          className="btn btn-secondary btn-sm"
                        >
                          Edit
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }
  
  if (activeTab === 'view' && selectedEvaluation) {
    const user = users.find(u => u.id === selectedEvaluation.userId);
    const evaluator = users.find(u => u.id === selectedEvaluation.evaluatorId);
    
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div></div>
          <button 
            onClick={() => setActiveTab('list')}
            className="btn btn-secondary"
          >
            Back to List
          </button>
        </div>
        
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            <div>
              <h3 className="text-lg font-semibold mb-2">Employee</h3>
              <p className="text-slate-700 dark:text-slate-300">{user?.name || 'Unknown User'}</p>
            </div>
            <div>
              <h3 className="text-lg font-semibold mb-2">Evaluator</h3>
              <p className="text-slate-700 dark:text-slate-300">{evaluator?.name || 'Unknown Evaluator'}</p>
            </div>
            <div>
              <h3 className="text-lg font-semibold mb-2">Evaluation Period</h3>
              <p className="text-slate-700 dark:text-slate-300">
                {selectedEvaluation.periodStart.toLocaleDateString()} - {selectedEvaluation.periodEnd.toLocaleDateString()}
              </p>
            </div>
            <div>
              <h3 className="text-lg font-semibold mb-2">Status</h3>
              <span className={`px-3 py-1 rounded-full ${
                selectedEvaluation.status === 'draft' ? 'bg-yellow-100 text-yellow-800' :
                selectedEvaluation.status === 'submitted' ? 'bg-blue-100 text-blue-800' :
                selectedEvaluation.status === 'reviewed' ? 'bg-purple-100 text-purple-800' :
                'bg-green-100 text-green-800'
              }`}>
                {selectedEvaluation.status.charAt(0).toUpperCase() + selectedEvaluation.status.slice(1)}
              </span>
            </div>
            <div>
              <h3 className="text-lg font-semibold mb-2">Overall Rating</h3>
              <div className="flex items-center">
                <span className="text-2xl font-bold mr-2">{selectedEvaluation.overallRating.toFixed(1)}</span>
                <span className="text-slate-500 dark:text-slate-400">/ 5</span>
              </div>
            </div>
          </div>
          
          <div className="mb-8">
            <h3 className="text-xl font-semibold mb-4">Goals</h3>
            <div className="space-y-4">
              {selectedEvaluation.goals.map(goal => (
                <div key={goal.id} className="border border-slate-200 dark:border-slate-700 rounded-lg p-4">
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="font-medium">{goal.title}</h4>
                    <span className="text-sm font-semibold">{goal.rating.toFixed(1)}/5</span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 text-sm mb-2">{goal.description}</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                    <div>
                      <span className="font-medium">Target:</span> {goal.target}
                    </div>
                    <div>
                      <span className="font-medium">Achieved:</span> {goal.achieved}
                    </div>
                    <div>
                      <span className="font-medium">Weight:</span> {goal.weight}%
                    </div>
                  </div>
                  {goal.comments && (
                    <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                      <span className="font-medium">Comments:</span> {goal.comments}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
          
          <div className="mb-8">
            <h3 className="text-xl font-semibold mb-4">Competencies</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {selectedEvaluation.competencies.map(competency => (
                <div key={competency.id} className="border border-slate-200 dark:border-slate-700 rounded-lg p-4">
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="font-medium">{competency.competency}</h4>
                    <span className="text-sm font-semibold">{competency.actualLevel}/5</span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 text-sm mb-2">{competency.description}</p>
                  <div className="text-sm">
                    <span className="font-medium">Expected Level:</span> {competency.expectedLevel}
                  </div>
                  {competency.comments && (
                    <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                      <span className="font-medium">Comments:</span> {competency.comments}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
          
          {selectedEvaluation.comments && (
            <div>
              <h3 className="text-xl font-semibold mb-4">Overall Comments</h3>
              <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-4">
                {selectedEvaluation.comments}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }
  
  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div></div>
        <button 
          onClick={() => setActiveTab('list')}
          className="btn btn-secondary"
        >
          Cancel
        </button>
      </div>
      
      <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Employee *
            </label>
            <select
              value={formData.userId}
              onChange={(e) => setFormData({...formData, userId: e.target.value})}
              className="input-field w-full"
              required
            >
              <option value="">Select an employee</option>
              {users.filter(u => u.id !== store.currentUser?.id).map(user => (
                <option key={user.id} value={user.id}>{user.name}</option>
              ))}
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Evaluator
            </label>
            <select
              value={formData.evaluatorId}
              onChange={(e) => setFormData({...formData, evaluatorId: e.target.value})}
              className="input-field w-full"
              disabled
            >
              <option value={store.currentUser?.id}>{store.currentUser?.name}</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Evaluation Date
            </label>
            <input
              type="date"
              value={formData.evaluationDate.toISOString().split('T')[0]}
              onChange={(e) => setFormData({...formData, evaluationDate: new Date(e.target.value)})}
              className="input-field w-full"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Evaluation Period
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={formData.periodStart.toISOString().split('T')[0]}
                onChange={(e) => setFormData({...formData, periodStart: new Date(e.target.value)})}
                className="input-field w-full"
              />
              <input
                type="date"
                value={formData.periodEnd.toISOString().split('T')[0]}
                onChange={(e) => setFormData({...formData, periodEnd: new Date(e.target.value)})}
                className="input-field w-full"
              />
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Overall Rating
            </label>
            <div className="flex items-center">
              <span className="text-2xl font-bold mr-2">{overallRating.toFixed(1)}</span>
              <span className="text-slate-500 dark:text-slate-400">/ 5</span>
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Status
            </label>
            <select
              value={formData.status}
              onChange={(e) => setFormData({...formData, status: e.target.value as any})}
              className="input-field w-full"
            >
              <option value="draft">Draft</option>
              <option value="submitted">Submitted</option>
              <option value="reviewed">Reviewed</option>
              <option value="approved">Approved</option>
            </select>
          </div>
        </div>
        
        <div className="mb-8">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-xl font-semibold">Goals</h3>
            <button
              type="button"
              onClick={() => document.getElementById('goal-modal')?.classList.remove('hidden')}
              className="btn btn-primary btn-sm"
            >
              Add Goal
            </button>
          </div>
          
          <div className="space-y-4">
            {formData.goals.map(goal => (
              <div key={goal.id} className="border border-slate-200 dark:border-slate-700 rounded-lg p-4">
                <div className="flex justify-between items-start mb-2">
                  <h4 className="font-medium">{goal.title}</h4>
                  <div className="flex space-x-2">
                    <span className="text-sm font-semibold">{goal.rating.toFixed(1)}/5</span>
                    <button
                      type="button"
                      onClick={() => removeGoal(goal.id)}
                      className="text-red-500 hover:text-red-700"
                    >
                      Remove
                    </button>
                  </div>
                </div>
                <p className="text-slate-600 dark:text-slate-400 text-sm mb-2">{goal.description}</p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-sm">
                  <div>
                    <span className="font-medium">Target:</span> {goal.target}
                  </div>
                  <div>
                    <span className="font-medium">Weight:</span> {goal.weight}%
                  </div>
                  <div>
                    <span className="font-medium">Achieved:</span> {goal.achieved}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
        
        <div className="mb-8">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-xl font-semibold">Competencies</h3>
            <button
              type="button"
              onClick={() => document.getElementById('competency-modal')?.classList.remove('hidden')}
              className="btn btn-primary btn-sm"
            >
              Add Competency
            </button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {formData.competencies.map(competency => (
              <div key={competency.id} className="border border-slate-200 dark:border-slate-700 rounded-lg p-4">
                <div className="flex justify-between items-start mb-2">
                  <h4 className="font-medium">{competency.competency}</h4>
                  <div className="flex space-x-2">
                    <span className="text-sm font-semibold">{competency.actualLevel}/5</span>
                    <button
                      type="button"
                      onClick={() => removeCompetency(competency.id)}
                      className="text-red-500 hover:text-red-700"
                    >
                      Remove
                    </button>
                  </div>
                </div>
                <p className="text-slate-600 dark:text-slate-400 text-sm mb-2">{competency.description}</p>
                <div className="text-sm">
                  <span className="font-medium">Expected Level:</span> {competency.expectedLevel}
                </div>
              </div>
            ))}
          </div>
        </div>
        
        <div className="mb-8">
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            Overall Comments
          </label>
          <textarea
            value={formData.comments}
            onChange={(e) => setFormData({...formData, comments: e.target.value})}
            className="input-field w-full"
            rows={4}
            placeholder="Enter overall comments about the employee's performance..."
          />
        </div>
        
        <div className="flex justify-end space-x-3">
          <button
            type="button"
            onClick={() => setActiveTab('list')}
            className="btn btn-secondary"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn-primary"
          >
            Save Evaluation
          </button>
        </div>
      </form>
      
      {/* Goal Modal */}
      <div id="goal-modal" className="hidden fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-lg w-full max-w-md">
          <div className="p-6">
            <h3 className="text-xl font-semibold mb-4">Add Goal</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Title *
                </label>
                <input
                  type="text"
                  value={goalForm.title}
                  onChange={(e) => setGoalForm({...goalForm, title: e.target.value})}
                  className="input-field w-full"
                  required
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  value={goalForm.description}
                  onChange={(e) => setGoalForm({...goalForm, description: e.target.value})}
                  className="input-field w-full"
                  rows={2}
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Target
                  </label>
                  <input
                    type="text"
                    value={goalForm.target}
                    onChange={(e) => setGoalForm({...goalForm, target: e.target.value})}
                    className="input-field w-full"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Weight (%)*
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={goalForm.weight}
                    onChange={(e) => setGoalForm({...goalForm, weight: parseInt(e.target.value) || 0})}
                    className="input-field w-full"
                    required
                  />
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Achieved
                  </label>
                  <input
                    type="text"
                    value={goalForm.achieved}
                    onChange={(e) => setGoalForm({...goalForm, achieved: e.target.value})}
                    className="input-field w-full"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Rating (1-5)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="5"
                    step="0.1"
                    value={goalForm.rating}
                    onChange={(e) => setGoalForm({...goalForm, rating: parseFloat(e.target.value) || 0})}
                    className="input-field w-full"
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Comments
                </label>
                <textarea
                  value={goalForm.comments}
                  onChange={(e) => setGoalForm({...goalForm, comments: e.target.value})}
                  className="input-field w-full"
                  rows={2}
                />
              </div>
            </div>
            
            <div className="flex justify-end space-x-3 mt-6">
              <button
                type="button"
                onClick={() => document.getElementById('goal-modal')?.classList.add('hidden')}
                className="btn btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  addGoal();
                  document.getElementById('goal-modal')?.classList.add('hidden');
                }}
                className="btn btn-primary"
              >
                Add Goal
              </button>
            </div>
          </div>
        </div>
      </div>
      
      {/* Competency Modal */}
      <div id="competency-modal" className="hidden fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-lg w-full max-w-md">
          <div className="p-6">
            <h3 className="text-xl font-semibold mb-4">Add Competency</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Competency *
                </label>
                <input
                  type="text"
                  value={competencyForm.competency}
                  onChange={(e) => setCompetencyForm({...competencyForm, competency: e.target.value})}
                  className="input-field w-full"
                  required
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  value={competencyForm.description}
                  onChange={(e) => setCompetencyForm({...competencyForm, description: e.target.value})}
                  className="input-field w-full"
                  rows={2}
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Expected Level (1-5)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="5"
                    value={competencyForm.expectedLevel}
                    onChange={(e) => setCompetencyForm({...competencyForm, expectedLevel: parseInt(e.target.value) || 3})}
                    className="input-field w-full"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Actual Level (1-5)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="5"
                    value={competencyForm.actualLevel}
                    onChange={(e) => setCompetencyForm({...competencyForm, actualLevel: parseInt(e.target.value) || 0})}
                    className="input-field w-full"
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Comments
                </label>
                <textarea
                  value={competencyForm.comments}
                  onChange={(e) => setCompetencyForm({...competencyForm, comments: e.target.value})}
                  className="input-field w-full"
                  rows={2}
                />
              </div>
            </div>
            
            <div className="flex justify-end space-x-3 mt-6">
              <button
                type="button"
                onClick={() => document.getElementById('competency-modal')?.classList.add('hidden')}
                className="btn btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  addCompetency();
                  document.getElementById('competency-modal')?.classList.add('hidden');
                }}
                className="btn btn-primary"
              >
                Add Competency
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PerformanceEvaluation;