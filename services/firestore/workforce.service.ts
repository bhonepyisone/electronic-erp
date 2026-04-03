import { createSubscription } from './core.service';
import type {
  Appointment,
  BankAccount,
  BankReconciliation,
  LeaveRequest,
  PerformanceEvaluation,
  Skill,
  SkillAssessment,
  TimeEntry,
  TrainingCourse,
  UserSkill,
  UserTraining,
} from '../../types';

export const subscribeToAppointments = (
  callback: (appointments: Appointment[]) => void,
  errorCallback?: (error: Error) => void,
  branchId?: string
) => createSubscription<Appointment>('appointments', callback, errorCallback, 'date', 'desc', branchId);

export const subscribeToBankAccounts = (
  callback: (accounts: BankAccount[]) => void,
  errorCallback?: (error: Error) => void,
  branchId?: string
) => createSubscription<BankAccount>('bankAccounts', callback, errorCallback, 'createdAt', 'desc', branchId);

export const subscribeToBankReconciliations = (
  callback: (reconciliations: BankReconciliation[]) => void,
  errorCallback?: (error: Error) => void,
  branchId?: string
) => createSubscription<BankReconciliation>('bankReconciliations', callback, errorCallback, 'createdAt', 'desc', branchId);

export const subscribeToTrainingCourses = (
  callback: (courses: TrainingCourse[]) => void,
  errorCallback?: (error: Error) => void,
  branchId?: string
) => createSubscription<TrainingCourse>('trainingCourses', callback, errorCallback, 'createdAt', 'desc', branchId);

export const subscribeToUserTrainings = (
  callback: (trainings: UserTraining[]) => void,
  errorCallback?: (error: Error) => void,
  branchId?: string
) => createSubscription<UserTraining>('userTrainings', callback, errorCallback, 'assignedDate', 'desc', branchId);

export const subscribeToPerformanceEvaluations = (
  callback: (evaluations: PerformanceEvaluation[]) => void,
  errorCallback?: (error: Error) => void,
  branchId?: string
) => createSubscription<PerformanceEvaluation>('performanceEvaluations', callback, errorCallback, 'createdAt', 'desc', branchId);

export const subscribeToTimeEntries = (
  callback: (entries: TimeEntry[]) => void,
  errorCallback?: (error: Error) => void,
  branchId?: string
) => createSubscription<TimeEntry>('timeEntries', callback, errorCallback, 'date', 'desc', branchId);

export const subscribeToLeaveRequests = (
  callback: (requests: LeaveRequest[]) => void,
  errorCallback?: (error: Error) => void,
  branchId?: string
) => createSubscription<LeaveRequest>('leaveRequests', callback, errorCallback, 'createdAt', 'desc', branchId);

export const subscribeToSkills = (
  callback: (skills: Skill[]) => void,
  errorCallback?: (error: Error) => void,
  branchId?: string
) => createSubscription<Skill>('skills', callback, errorCallback, 'createdAt', 'desc', branchId);

export const subscribeToUserSkills = (
  callback: (userSkills: UserSkill[]) => void,
  errorCallback?: (error: Error) => void,
  branchId?: string
) => createSubscription<UserSkill>('userSkills', callback, errorCallback, 'createdAt', 'desc', branchId);

export const subscribeToSkillAssessments = (
  callback: (assessments: SkillAssessment[]) => void,
  errorCallback?: (error: Error) => void,
  branchId?: string
) => createSubscription<SkillAssessment>('skillAssessments', callback, errorCallback, 'createdAt', 'desc', branchId);
