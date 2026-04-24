import React, { useState, useEffect } from 'react';
import type { AppStore, Skill, UserSkill, SkillAssessment as SkillAssessmentType, User } from '../types';
import CompactTabs from './CompactTabs';
import { formatFirebaseDate } from '../utils/dateUtils';

// Inline SVG Icons
const PlusCircleIcon = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v3m0 0v3m0-3h3m-3 0H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
);

const EditIcon = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
  </svg>
);

const EyeIcon = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
  </svg>
);

const CheckCircleIcon = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
);

const ClockIcon = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
);

interface SkillAssessmentProps {
  store: AppStore;
  embedded?: boolean;
}

const SkillAssessment: React.FC<SkillAssessmentProps> = ({ store, embedded }) => {
  const {
    skills,
    users,
    userSkills,
    skillAssessments,
    addSkill,
    updateSkill,
    deleteSkill,
    addUserSkill,
    updateUserSkill,
    addSkillAssessment,
    updateSkillAssessment,
    verifySkillAssessment
  } = store;

  // State for tabs
  const [activeTab, setActiveTab] = useState('skills');
  
  // State for skill management
  const [skillModalOpen, setSkillModalOpen] = useState(false);
  const [editingSkill, setEditingSkill] = useState<Skill | null>(null);
  const [newSkill, setNewSkill] = useState<Omit<Skill, 'id'>>({
    name: '',
    category: '',
    description: '',
    proficiencyLevels: ['Beginner', 'Intermediate', 'Advanced', 'Expert']
  });
  
  // State for user skills
  const [userSkillModalOpen, setUserSkillModalOpen] = useState(false);
  const [editingUserSkill, setEditingUserSkill] = useState<UserSkill | null>(null);
  const [newUserSkill, setNewUserSkill] = useState<Omit<UserSkill, 'id' | 'createdAt' | 'updatedAt'>>({
    userId: '',
    skillId: '',
    currentLevel: 0,
    targetLevel: 0,
    yearsOfExperience: 0,
    lastAssessed: new Date(),
    assessmentScore: undefined,
    certification: '',
    certificationDate: undefined
  });
  
  // State for skill assessments
  const [assessmentModalOpen, setAssessmentModalOpen] = useState(false);
  const [editingAssessment, setEditingAssessment] = useState<SkillAssessmentType | null>(null);
  const [newAssessment, setNewAssessment] = useState<Omit<SkillAssessmentType, 'id' | 'createdAt' | 'updatedAt'>>({
    userId: '',
    assessorId: '',
    skillId: '',
    date: new Date(),
    score: 0,
    comments: '',
    evidence: [],
    status: 'pending'
  });
  
  // State for filtering
  const [skillFilter, setSkillFilter] = useState('');
  const [userFilter, setUserFilter] = useState('');
  const [assessmentFilter, setAssessmentFilter] = useState('');

  // Handle skill form submission
  const handleSkillSubmit = () => {
    if (editingSkill) {
      updateSkill(editingSkill.id, editingSkill);
    } else {
      addSkill(newSkill);
    }
    setSkillModalOpen(false);
    setEditingSkill(null);
    setNewSkill({
      name: '',
      category: '',
      description: '',
      proficiencyLevels: ['Beginner', 'Intermediate', 'Advanced', 'Expert']
    });
  };

  // Handle user skill form submission
  const handleUserSkillSubmit = () => {
    if (editingUserSkill) {
      updateUserSkill(editingUserSkill.id, editingUserSkill);
    } else {
      addUserSkill(newUserSkill);
    }
    setUserSkillModalOpen(false);
    setEditingUserSkill(null);
    setNewUserSkill({
      userId: '',
      skillId: '',
      currentLevel: 0,
      targetLevel: 0,
      yearsOfExperience: 0,
      lastAssessed: new Date(),
      assessmentScore: undefined,
      certification: '',
      certificationDate: undefined
    });
  };

  // Handle assessment form submission
  const handleAssessmentSubmit = () => {
    if (editingAssessment) {
      updateSkillAssessment(editingAssessment.id, editingAssessment);
    } else {
      addSkillAssessment(newAssessment);
    }
    setAssessmentModalOpen(false);
    setEditingAssessment(null);
    setNewAssessment({
      userId: '',
      assessorId: '',
      skillId: '',
      date: new Date(),
      score: 0,
      comments: '',
      evidence: [],
      status: 'pending'
    });
  };

  // Open skill modal for editing
  const openEditSkillModal = (skill: Skill) => {
    setEditingSkill(skill);
    setSkillModalOpen(true);
  };

  // Open user skill modal for editing
  const openEditUserSkillModal = (userSkill: UserSkill) => {
    setEditingUserSkill(userSkill);
    setUserSkillModalOpen(true);
  };

  // Open assessment modal for editing
  const openEditAssessmentModal = (assessment: SkillAssessmentType) => {
    setEditingAssessment(assessment);
    setAssessmentModalOpen(true);
  };

  // Verify an assessment
  const handleVerifyAssessment = (id: string, verifierId: string) => {
    verifySkillAssessment(id, verifierId);
  };

  // Filter skills based on search
  const filteredSkills = skills.filter(skill => 
    skill.name.toLowerCase().includes(skillFilter.toLowerCase()) ||
    skill.category.toLowerCase().includes(skillFilter.toLowerCase())
  );

  // Filter user skills based on search
  const filteredUserSkills = userSkills.filter(userSkill => {
    const skill = skills.find(s => s.id === userSkill.skillId);
    const user = users.find(u => u.id === userSkill.userId);
    return (
      skill?.name?.toLowerCase()?.includes(userFilter.toLowerCase()) ||
      user?.name?.toLowerCase()?.includes(userFilter.toLowerCase())
    );
  });

  // Filter assessments based on search
  const filteredAssessments = skillAssessments.filter(assessment => {
    const skill = skills.find(s => s.id === assessment.skillId);
    const user = users.find(u => u.id === assessment.userId);
    const assessor = users.find(u => u.id === assessment.assessorId);
    return (
      skill?.name?.toLowerCase()?.includes(assessmentFilter.toLowerCase()) ||
      user?.name?.toLowerCase()?.includes(assessmentFilter.toLowerCase()) ||
      assessor?.name?.toLowerCase()?.includes(assessmentFilter.toLowerCase())
    );
  });

  return (
    <div className="space-y-6">
      {!embedded && (
        <div className="flex justify-between items-center">
          <div></div>
          <button onClick={() => setActiveTab('skills')} className="btn btn-primary">
            <PlusCircleIcon className="mr-2 h-4 w-4" /> Manage Skills
          </button>
        </div>
      )}

      <CompactTabs 
        tabs={[{ id: 'skills', label: 'Skills' }, { id: 'user-skills', label: 'User' }, { id: 'assessments', label: 'Assessments' }]}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        className="rounded-lg border border-slate-200 dark:border-slate-700"
      />

      {/* Skills Tab */}
      {activeTab === 'skills' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <div className="w-1/3">
              <input
                type="text"
                placeholder="Search skills..."
                value={skillFilter}
                onChange={(e) => setSkillFilter(e.target.value)}
                className="input-field w-full"
              />
            </div>
            <button onClick={() => setSkillModalOpen(true)} className="btn btn-primary">
              <PlusCircleIcon className="mr-2 h-4 w-4" /> Add Skill
            </button>
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 text-sm">
                <tr>
                  <th className="p-4">Name</th>
                  <th className="p-4">Category</th>
                  <th className="p-4">Description</th>
                  <th className="p-4">Proficiency Levels</th>
                  <th className="p-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredSkills.map((skill) => (
                  <tr key={skill.id} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors">
                    <td className="p-4">{skill.name}</td>
                    <td className="p-4">{skill.category}</td>
                    <td className="p-4">{skill.description}</td>
                    <td className="p-4">{skill.proficiencyLevels.join(', ')}</td>
                    <td className="p-4">
                      <button 
                        onClick={() => openEditSkillModal(skill)}
                        className="btn btn-secondary btn-sm mr-2"
                      >
                        <EditIcon className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* User Skills Tab */}
      {activeTab === 'user-skills' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <div className="w-1/3">
              <input
                type="text"
                placeholder="Search user skills..."
                value={userFilter}
                onChange={(e) => setUserFilter(e.target.value)}
                className="input-field w-full"
              />
            </div>
            <button onClick={() => setUserSkillModalOpen(true)} className="btn btn-primary">
              <PlusCircleIcon className="mr-2 h-4 w-4" /> Assign Skill
            </button>
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 text-sm">
                <tr>
                  <th className="p-4">User</th>
                  <th className="p-4">Skill</th>
                  <th className="p-4">Current Level</th>
                  <th className="p-4">Target Level</th>
                  <th className="p-4">Years Experience</th>
                  <th className="p-4">Last Assessed</th>
                  <th className="p-4">Score</th>
                  <th className="p-4">Certification</th>
                  <th className="p-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUserSkills.map((userSkill) => {
                  const skill = skills.find(s => s.id === userSkill.skillId);
                  const user = users.find(u => u.id === userSkill.userId);
                  return (
                    <tr key={userSkill.id} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors">
                      <td className="p-4">{user?.name}</td>
                      <td className="p-4">{skill?.name}</td>
                      <td className="p-4">{skill?.proficiencyLevels[userSkill.currentLevel]}</td>
                      <td className="p-4">{skill?.proficiencyLevels[userSkill.targetLevel]}</td>
                      <td className="p-4">{userSkill.yearsOfExperience}</td>
                      <td className="p-4">{userSkill.lastAssessed.toLocaleDateString()}</td>
                      <td className="p-4">{userSkill.assessmentScore !== undefined ? `${userSkill.assessmentScore}%` : 'N/A'}</td>
                      <td className="p-4">{userSkill.certification || 'None'}</td>
                      <td className="p-4">
                        <button 
                          onClick={() => openEditUserSkillModal(userSkill)}
                          className="btn btn-secondary btn-sm mr-2"
                        >
                          <EditIcon className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Assessments Tab */}
      {activeTab === 'assessments' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <div className="w-1/3">
              <input
                type="text"
                placeholder="Search assessments..."
                value={assessmentFilter}
                onChange={(e) => setAssessmentFilter(e.target.value)}
                className="input-field w-full"
              />
            </div>
            <button onClick={() => setAssessmentModalOpen(true)} className="btn btn-primary">
              <PlusCircleIcon className="mr-2 h-4 w-4" /> New Assessment
            </button>
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 text-sm">
                <tr>
                  <th className="p-4">User</th>
                  <th className="p-4">Skill</th>
                  <th className="p-4">Assessor</th>
                  <th className="p-4">Date</th>
                  <th className="p-4">Score</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredAssessments.map((assessment) => {
                  const skill = skills.find(s => s.id === assessment.skillId);
                  const user = users.find(u => u.id === assessment.userId);
                  const assessor = users.find(u => u.id === assessment.assessorId);
                  return (
                    <tr key={assessment.id} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors">
                      <td className="p-4">{user?.name}</td>
                      <td className="p-4">{skill?.name}</td>
                      <td className="p-4">{assessor?.name}</td>
                      <td className="p-4">{formatFirebaseDate(assessment.date)}</td>
                      <td className="p-4">{assessment.score}%</td>
                      <td className="p-4">
                        <div className="flex items-center">
                          {assessment.status === 'pending' && <ClockIcon className="h-4 w-4 mr-1 text-yellow-500" />}
                          {assessment.status === 'completed' && <CheckCircleIcon className="h-4 w-4 mr-1 text-blue-500" />}
                          {assessment.status === 'verified' && <CheckCircleIcon className="h-4 w-4 mr-1 text-green-500" />}
                          {assessment.status.charAt(0).toUpperCase() + assessment.status.slice(1)}
                        </div>
                      </td>
                      <td className="p-4">
                        <button 
                          onClick={() => openEditAssessmentModal(assessment)}
                          className="btn btn-secondary btn-sm mr-2"
                        >
                          <EditIcon className="h-4 w-4" />
                        </button>
                        {assessment.status === 'completed' && (
                          <button 
                            onClick={() => handleVerifyAssessment(assessment.id, 'current-user-id')}
                            className="btn btn-secondary btn-sm"
                          >
                            <CheckCircleIcon className="h-4 w-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Skill Modal */}
      {skillModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl w-full max-w-md border border-slate-200 dark:border-slate-700">
            <div className="p-6">
              <h3 className="text-lg font-semibold mb-4">
                {editingSkill ? 'Edit Skill' : 'Add Skill'}
              </h3>
              <div className="space-y-4">
                <div>
                  <label htmlFor="skill-name" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Name
                  </label>
                  <input
                    id="skill-name"
                    className="input-field w-full"
                    value={editingSkill ? editingSkill.name : newSkill.name}
                    onChange={(e) => editingSkill 
                      ? setEditingSkill({...editingSkill, name: e.target.value}) 
                      : setNewSkill({...newSkill, name: e.target.value})
                    }
                  />
                </div>
                <div>
                  <label htmlFor="skill-category" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <input
                    id="skill-category"
                    className="input-field w-full"
                    value={editingSkill ? editingSkill.category : newSkill.category}
                    onChange={(e) => editingSkill 
                      ? setEditingSkill({...editingSkill, category: e.target.value}) 
                      : setNewSkill({...newSkill, category: e.target.value})
                    }
                  />
                </div>
                <div>
                  <label htmlFor="skill-description" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Description
                  </label>
                  <textarea
                    id="skill-description"
                    className="input-field w-full"
                    value={editingSkill ? editingSkill.description || '' : newSkill.description || ''}
                    onChange={(e) => editingSkill 
                      ? setEditingSkill({...editingSkill, description: e.target.value}) 
                      : setNewSkill({...newSkill, description: e.target.value})
                    }
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 mt-6">
                <button 
                  onClick={() => setSkillModalOpen(false)}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleSkillSubmit}
                  className="btn btn-primary"
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* User Skill Modal */}
      {userSkillModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl w-full max-w-md border border-slate-200 dark:border-slate-700">
            <div className="p-6">
              <h3 className="text-lg font-semibold mb-4">
                {editingUserSkill ? 'Edit User Skill' : 'Assign Skill'}
              </h3>
              <div className="space-y-4">
                <div>
                  <label htmlFor="user-skill-user" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    User
                  </label>
                  <select
                    id="user-skill-user"
                    className="input-field w-full"
                    value={editingUserSkill ? editingUserSkill.userId : newUserSkill.userId}
                    onChange={(e) => editingUserSkill 
                      ? setEditingUserSkill({...editingUserSkill, userId: e.target.value}) 
                      : setNewUserSkill({...newUserSkill, userId: e.target.value})
                    }
                  >
                    <option value="">Select user</option>
                    {users.map(user => (
                      <option key={user.id} value={user.id}>{user.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="user-skill-skill" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Skill
                  </label>
                  <select
                    id="user-skill-skill"
                    className="input-field w-full"
                    value={editingUserSkill ? editingUserSkill.skillId : newUserSkill.skillId}
                    onChange={(e) => editingUserSkill 
                      ? setEditingUserSkill({...editingUserSkill, skillId: e.target.value}) 
                      : setNewUserSkill({...newUserSkill, skillId: e.target.value})
                    }
                  >
                    <option value="">Select skill</option>
                    {skills.map(skill => (
                      <option key={skill.id} value={skill.id}>{skill.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="user-skill-current-level" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Current Level
                  </label>
                  <select
                    id="user-skill-current-level"
                    className="input-field w-full"
                    value={editingUserSkill ? editingUserSkill.currentLevel.toString() : newUserSkill.currentLevel.toString()}
                    onChange={(e) => editingUserSkill 
                      ? setEditingUserSkill({...editingUserSkill, currentLevel: parseInt(e.target.value) || 0}) 
                      : setNewUserSkill({...newUserSkill, currentLevel: parseInt(e.target.value) || 0})
                    }
                  >
                    <option value="">Select level</option>
                    {skills.find(s => s.id === (editingUserSkill?.skillId || newUserSkill.skillId))?.proficiencyLevels.map((level, index) => (
                      <option key={index} value={index.toString()}>{level}</option>
                    )) || 
                    skills[0]?.proficiencyLevels.map((level, index) => (
                      <option key={index} value={index.toString()}>{level}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="user-skill-target-level" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Target Level
                  </label>
                  <select
                    id="user-skill-target-level"
                    className="input-field w-full"
                    value={editingUserSkill ? editingUserSkill.targetLevel.toString() : newUserSkill.targetLevel.toString()}
                    onChange={(e) => editingUserSkill 
                      ? setEditingUserSkill({...editingUserSkill, targetLevel: parseInt(e.target.value) || 0}) 
                      : setNewUserSkill({...newUserSkill, targetLevel: parseInt(e.target.value) || 0})
                    }
                  >
                    <option value="">Select level</option>
                    {skills.find(s => s.id === (editingUserSkill?.skillId || newUserSkill.skillId))?.proficiencyLevels.map((level, index) => (
                      <option key={index} value={index.toString()}>{level}</option>
                    )) || 
                    skills[0]?.proficiencyLevels.map((level, index) => (
                      <option key={index} value={index.toString()}>{level}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="user-skill-years" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Years of Experience
                  </label>
                  <input
                    id="user-skill-years"
                    type="number"
                    className="input-field w-full"
                    value={editingUserSkill ? editingUserSkill.yearsOfExperience : newUserSkill.yearsOfExperience}
                    onChange={(e) => editingUserSkill 
                      ? setEditingUserSkill({...editingUserSkill, yearsOfExperience: parseInt(e.target.value) || 0}) 
                      : setNewUserSkill({...newUserSkill, yearsOfExperience: parseInt(e.target.value) || 0})
                    }
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 mt-6">
                <button 
                  onClick={() => setUserSkillModalOpen(false)}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleUserSkillSubmit}
                  className="btn btn-primary"
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Assessment Modal */}
      {assessmentModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl w-full max-w-md border border-slate-200 dark:border-slate-700">
            <div className="p-6">
              <h3 className="text-lg font-semibold mb-4">
                {editingAssessment ? 'Edit Assessment' : 'New Assessment'}
              </h3>
              <div className="space-y-4">
                <div>
                  <label htmlFor="assessment-user" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    User
                  </label>
                  <select
                    id="assessment-user"
                    className="input-field w-full"
                    value={editingAssessment ? editingAssessment.userId : newAssessment.userId}
                    onChange={(e) => editingAssessment 
                      ? setEditingAssessment({...editingAssessment, userId: e.target.value}) 
                      : setNewAssessment({...newAssessment, userId: e.target.value})
                    }
                  >
                    <option value="">Select user</option>
                    {users.map(user => (
                      <option key={user.id} value={user.id}>{user.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="assessment-assessor" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Assessor
                  </label>
                  <select
                    id="assessment-assessor"
                    className="input-field w-full"
                    value={editingAssessment ? editingAssessment.assessorId : newAssessment.assessorId}
                    onChange={(e) => editingAssessment 
                      ? setEditingAssessment({...editingAssessment, assessorId: e.target.value}) 
                      : setNewAssessment({...newAssessment, assessorId: e.target.value})
                    }
                  >
                    <option value="">Select assessor</option>
                    {users.map(user => (
                      <option key={user.id} value={user.id}>{user.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="assessment-skill" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Skill
                  </label>
                  <select
                    id="assessment-skill"
                    className="input-field w-full"
                    value={editingAssessment ? editingAssessment.skillId : newAssessment.skillId}
                    onChange={(e) => editingAssessment 
                      ? setEditingAssessment({...editingAssessment, skillId: e.target.value}) 
                      : setNewAssessment({...newAssessment, skillId: e.target.value})
                    }
                  >
                    <option value="">Select skill</option>
                    {skills.map(skill => (
                      <option key={skill.id} value={skill.id}>{skill.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="assessment-score" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Score (%)
                  </label>
                  <input
                    id="assessment-score"
                    type="number"
                    min="0"
                    max="100"
                    className="input-field w-full"
                    value={editingAssessment ? editingAssessment.score : newAssessment.score}
                    onChange={(e) => editingAssessment 
                      ? setEditingAssessment({...editingAssessment, score: parseInt(e.target.value) || 0}) 
                      : setNewAssessment({...newAssessment, score: parseInt(e.target.value) || 0})
                    }
                  />
                </div>
                <div>
                  <label htmlFor="assessment-comments" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Comments
                  </label>
                  <textarea
                    id="assessment-comments"
                    className="input-field w-full"
                    value={editingAssessment ? editingAssessment.comments || '' : newAssessment.comments || ''}
                    onChange={(e) => editingAssessment 
                      ? setEditingAssessment({...editingAssessment, comments: e.target.value}) 
                      : setNewAssessment({...newAssessment, comments: e.target.value})
                    }
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 mt-6">
                <button 
                  onClick={() => setAssessmentModalOpen(false)}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleAssessmentSubmit}
                  className="btn btn-primary"
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SkillAssessment;