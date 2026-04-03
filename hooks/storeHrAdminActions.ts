import {
    addDoc,
    collection,
    deleteDoc,
    doc,
    serverTimestamp,
    updateDoc,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import type { UserRole, Payroll, Appointment, BankAccount, BankReconciliation } from '../types';

type AuthClaims = Record<string, unknown>;

type StoreContext = {
    set: (updater: any) => void;
    get: () => any;
    hasAdminAccessClaims: (claims: AuthClaims) => boolean;
    hasStaffAccessClaims: (claims: AuthClaims) => boolean;
};

const ensureAuthenticated = async () => {
    if (!auth.currentUser) {
        throw new Error('User not authenticated. Please log in first.');
    }

    try {
        await auth.currentUser.getIdToken(true);
    } catch (refreshError) {
        console.error('Error refreshing auth token:', refreshError);
    }

    return auth.currentUser.getIdTokenResult();
};

const ensureAdminAccess = async (ctx: StoreContext, message: string) => {
    const tokenResult = await ensureAuthenticated();
    if (!ctx.hasAdminAccessClaims(tokenResult.claims as AuthClaims)) {
        throw new Error(message);
    }
};

const ensureStaffAccess = async (ctx: StoreContext, message: string) => {
    const tokenResult = await ensureAuthenticated();
    if (!ctx.hasStaffAccessClaims(tokenResult.claims as AuthClaims)) {
        throw new Error(message);
    }
};

export const addTrainingCourse = async (ctx: StoreContext, course: any) => {
    const newCourse = {
        ...course,
        id: `TC-${Date.now()}${Math.floor(Math.random() * 1000)}`,
        createdAt: new Date(),
        updatedAt: new Date()
    };

    ctx.set((state: any) => ({
        trainingCourses: [...state.trainingCourses, newCourse]
    }));

    await ensureAdminAccess(ctx, 'Insufficient permissions to add training courses. User must have admin role.');

    if (db) {
        try {
            const cleanedCourse = JSON.parse(JSON.stringify({
                ...course,
                branchId: ctx.get().currentBranchId,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            }));

            const docRef = await addDoc(collection(db, 'trainingCourses'), cleanedCourse);

            ctx.set((state: any) => ({
                trainingCourses: state.trainingCourses.map((c: any) =>
                    c.id === newCourse.id ? { ...c, id: docRef.id } : c
                )
            }));
        } catch (error) {
            console.error('Error adding training course:', error);
        }
    }
};

export const addAppointment = async (ctx: StoreContext, appointment: Appointment) => {
    const newAppointment: Appointment = {
        ...appointment,
        id: `APT-${Date.now()}${Math.floor(Math.random() * 1000)}`,
        createdAt: new Date(),
        updatedAt: new Date()
    };

    ctx.set((state: any) => ({
        appointments: [...state.appointments, newAppointment]
    }));

    await ensureStaffAccess(ctx, 'Insufficient permissions to add appointments. User must have an internal staff role.');

    if (db) {
        try {
            const cleanedAppointment = JSON.parse(JSON.stringify({
                ...appointment,
                branchId: ctx.get().currentBranchId,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            }));

            const docRef = await addDoc(collection(db, 'appointments'), cleanedAppointment);

            ctx.set((state: any) => ({
                appointments: state.appointments.map((apt: Appointment) =>
                    apt.id === newAppointment.id ? { ...apt, id: docRef.id } : apt
                )
            }));
        } catch (error) {
            console.error('Error adding appointment:', error);
        }
    }
};

export const updateAppointment = async (ctx: StoreContext, appointmentId: string, updates: Partial<Appointment>) => {
    ctx.set((state: any) => ({
        appointments: state.appointments.map((appointment: Appointment) =>
            appointment.id === appointmentId ? { ...appointment, ...updates, updatedAt: new Date() } : appointment
        )
    }));

    if (db) {
        try {
            const docRef = doc(db, 'appointments', appointmentId);
            const cleanedUpdates = JSON.parse(JSON.stringify({
                ...updates,
                updatedAt: serverTimestamp()
            }));

            await updateDoc(docRef, cleanedUpdates);
        } catch (error) {
            console.error('Error updating appointment:', error);
            throw error;
        }
    }
};

export const deleteAppointment = async (ctx: StoreContext, appointmentId: string) => {
    try {
        if (db && typeof (db as any).doc === 'function') {
            await deleteDoc(doc(db, 'appointments', appointmentId));
        }

        ctx.set((state: any) => ({
            appointments: state.appointments.filter((appointment: Appointment) => appointment.id !== appointmentId)
        }));
    } catch (error) {
        console.error('Error deleting appointment:', error);
        throw error;
    }
};

export const addBankAccount = async (ctx: StoreContext, account: BankAccount) => {
    const newAccount: BankAccount = {
        ...account,
        id: `BA-${Date.now()}${Math.floor(Math.random() * 1000)}`,
        createdAt: new Date()
    };

    ctx.set((state: any) => ({
        bankAccounts: [...state.bankAccounts, newAccount]
    }));

    await ensureAdminAccess(ctx, 'Insufficient permissions to add bank accounts. User must have admin role.');

    if (db) {
        try {
            const cleanedAccount = JSON.parse(JSON.stringify({
                ...account,
                branchId: ctx.get().currentBranchId,
                createdAt: serverTimestamp()
            }));

            const docRef = await addDoc(collection(db, 'bankAccounts'), cleanedAccount);

            ctx.set((state: any) => ({
                bankAccounts: state.bankAccounts.map((acc: BankAccount) =>
                    acc.id === newAccount.id ? { ...acc, id: docRef.id } : acc
                )
            }));
        } catch (error) {
            console.error('Error adding bank account:', error);
        }
    }
};

export const updateBankAccount = async (ctx: StoreContext, account: BankAccount) => {
    ctx.set((state: any) => ({
        bankAccounts: state.bankAccounts.map((bankAccount: BankAccount) =>
            bankAccount.id === account.id ? { ...bankAccount, ...account } : bankAccount
        )
    }));

    if (db) {
        try {
            const { id, ...data } = account;
            const cleanedData = JSON.parse(JSON.stringify(data));
            const docRef = doc(db, 'bankAccounts', id);
            await updateDoc(docRef, cleanedData);
        } catch (error) {
            console.error('Error updating bank account:', error);
            throw error;
        }
    }
};

export const deleteBankAccount = async (ctx: StoreContext, id: string) => {
    try {
        if (db) {
            await deleteDoc(doc(db, 'bankAccounts', id));
        }

        ctx.set((state: any) => ({
            bankAccounts: state.bankAccounts.filter((account: BankAccount) => account.id !== id)
        }));
    } catch (error) {
        console.error('Error deleting bank account:', error);
        throw error;
    }
};

export const addBankReconciliation = async (ctx: StoreContext, reconciliation: BankReconciliation) => {
    const newReconciliation: BankReconciliation = {
        ...reconciliation,
        id: `BR-${Date.now()}${Math.floor(Math.random() * 1000)}`,
        createdAt: new Date()
    };

    ctx.set((state: any) => ({
        bankReconciliations: [...state.bankReconciliations, newReconciliation]
    }));

    await ensureAdminAccess(ctx, 'Insufficient permissions to add bank reconciliations. User must have admin role.');

    if (db) {
        try {
            const cleanedReconciliation = JSON.parse(JSON.stringify({
                ...reconciliation,
                branchId: ctx.get().currentBranchId,
                createdAt: serverTimestamp()
            }));

            const docRef = await addDoc(collection(db, 'bankReconciliations'), cleanedReconciliation);

            ctx.set((state: any) => ({
                bankReconciliations: state.bankReconciliations.map((rec: BankReconciliation) =>
                    rec.id === newReconciliation.id ? { ...rec, id: docRef.id } : rec
                )
            }));
        } catch (error) {
            console.error('Error adding bank reconciliation:', error);
        }
    }
};

export const updateBankReconciliation = async (ctx: StoreContext, id: string, updates: Partial<BankReconciliation>) => {
    ctx.set((state: any) => ({
        bankReconciliations: state.bankReconciliations.map((reconciliation: BankReconciliation) =>
            reconciliation.id === id ? { ...reconciliation, ...updates } : reconciliation
        )
    }));

    if (db) {
        try {
            const docRef = doc(db, 'bankReconciliations', id);
            const cleanedUpdates = JSON.parse(JSON.stringify(updates));
            await updateDoc(docRef, cleanedUpdates);
        } catch (error) {
            console.error('Error updating bank reconciliation:', error);
            throw error;
        }
    }
};

export const deleteBankReconciliation = async (ctx: StoreContext, id: string) => {
    try {
        if (db && typeof (db as any).doc === 'function') {
            await deleteDoc(doc(db, 'bankReconciliations', id));
        }

        ctx.set((state: any) => ({
            bankReconciliations: state.bankReconciliations.filter((reconciliation: BankReconciliation) => reconciliation.id !== id)
        }));
    } catch (error) {
        console.error('Error deleting bank reconciliation:', error);
        throw error;
    }
};

export const updateTrainingCourse = async (ctx: StoreContext, id: string, updates: any) => {
    ctx.set((state: any) => ({
        trainingCourses: state.trainingCourses.map((course: any) =>
            course.id === id ? { ...course, ...updates, updatedAt: new Date() } : course
        )
    }));

    if (db) {
        try {
            const docRef = doc(db, 'trainingCourses', id);
            const cleanedUpdates = JSON.parse(JSON.stringify({
                ...updates,
                updatedAt: serverTimestamp()
            }));

            await updateDoc(docRef, cleanedUpdates);
        } catch (error) {
            console.error('Error updating training course:', error);
            throw error;
        }
    }
};

export const deleteTrainingCourse = async (ctx: StoreContext, id: string) => {
    try {
        if (db && typeof (db as any).doc === 'function') {
            await deleteDoc(doc(db, 'trainingCourses', id));
        }

        ctx.set((state: any) => ({
            trainingCourses: state.trainingCourses.filter((course: any) => course.id !== id)
        }));
    } catch (error) {
        console.error('Error deleting training course:', error);
        throw error;
    }
};

export const assignTraining = async (ctx: StoreContext, training: any) => {
    const newTraining = {
        ...training,
        id: `UT-${Date.now()}${Math.floor(Math.random() * 1000)}`,
        assignedDate: new Date()
    };

    ctx.set((state: any) => ({
        userTrainings: [...state.userTrainings, newTraining]
    }));

    await ensureAdminAccess(ctx, 'Insufficient permissions to assign trainings. User must have admin role.');

    if (db) {
        try {
            const cleanedTraining = JSON.parse(JSON.stringify({
                ...training,
                branchId: ctx.get().currentBranchId,
                assignedDate: serverTimestamp()
            }));

            const docRef = await addDoc(collection(db, 'userTrainings'), cleanedTraining);

            ctx.set((state: any) => ({
                userTrainings: state.userTrainings.map((t: any) =>
                    t.id === newTraining.id ? { ...t, id: docRef.id } : t
                )
            }));
        } catch (error) {
            console.error('Error adding user training:', error);
        }
    }
};

export const addPerformanceEvaluation = async (ctx: StoreContext, evaluation: any) => {
    const newEvaluation = {
        ...evaluation,
        id: `PE-${Date.now()}${Math.floor(Math.random() * 1000)}`,
        createdAt: new Date(),
        updatedAt: new Date()
    };

    ctx.set((state: any) => ({
        performanceEvaluations: [...state.performanceEvaluations, newEvaluation]
    }));

    await ensureAdminAccess(ctx, 'Insufficient permissions to add performance evaluations. User must have admin role.');

    if (db) {
        try {
            const cleanedEvaluation = JSON.parse(JSON.stringify({
                ...evaluation,
                branchId: ctx.get().currentBranchId,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            }));

            const docRef = await addDoc(collection(db, 'performanceEvaluations'), cleanedEvaluation);

            ctx.set((state: any) => ({
                performanceEvaluations: state.performanceEvaluations.map((e: any) =>
                    e.id === newEvaluation.id ? { ...e, id: docRef.id } : e
                )
            }));
        } catch (error) {
            console.error('Error adding performance evaluation:', error);
        }
    }
};

export const updatePerformanceEvaluation = async (ctx: StoreContext, id: string, updates: any) => {
    ctx.set((state: any) => ({
        performanceEvaluations: state.performanceEvaluations.map((evaluation: any) =>
            evaluation.id === id ? { ...evaluation, ...updates, updatedAt: new Date() } : evaluation
        )
    }));

    if (db && typeof (db as any).doc === 'function') {
        try {
            const docRef = doc(db, 'performanceEvaluations', id);
            const cleanedUpdates = JSON.parse(JSON.stringify({
                ...updates,
                updatedAt: serverTimestamp()
            }));

            await updateDoc(docRef, cleanedUpdates);
        } catch (error) {
            console.error('Error updating performance evaluation:', error);
            throw error;
        }
    }
};

export const deletePerformanceEvaluation = async (ctx: StoreContext, id: string) => {
    try {
        if (db && typeof (db as any).doc === 'function') {
            await deleteDoc(doc(db, 'performanceEvaluations', id));
        }

        ctx.set((state: any) => ({
            performanceEvaluations: state.performanceEvaluations.filter((evaluation: any) => evaluation.id !== id)
        }));
    } catch (error) {
        console.error('Error deleting performance evaluation:', error);
        throw error;
    }
};

export const addTimeEntry = async (ctx: StoreContext, entry: any) => {
    const newEntry = {
        ...entry,
        id: `TE-${Date.now()}${Math.floor(Math.random() * 1000)}`,
        createdAt: new Date(),
        updatedAt: new Date()
    };

    ctx.set((state: any) => ({
        timeEntries: [...state.timeEntries, newEntry]
    }));

    await ensureStaffAccess(ctx, 'Insufficient permissions to add time entries. User must have an internal staff role.');

    if (db) {
        try {
            const cleanedEntry = JSON.parse(JSON.stringify({
                ...entry,
                branchId: ctx.get().currentBranchId,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            }));

            const docRef = await addDoc(collection(db, 'timeEntries'), cleanedEntry);

            ctx.set((state: any) => ({
                timeEntries: state.timeEntries.map((e: any) =>
                    e.id === newEntry.id ? { ...e, id: docRef.id } : e
                )
            }));
        } catch (error) {
            console.error('Error adding time entry:', error);
        }
    }
};

export const updateTimeEntry = async (ctx: StoreContext, id: string, updates: any) => {
    ctx.set((state: any) => ({
        timeEntries: state.timeEntries.map((entry: any) =>
            entry.id === id ? { ...entry, ...updates, updatedAt: new Date() } : entry
        )
    }));

    if (db) {
        try {
            const docRef = doc(db, 'timeEntries', id);
            const cleanedUpdates = JSON.parse(JSON.stringify({
                ...updates,
                updatedAt: serverTimestamp()
            }));

            await updateDoc(docRef, cleanedUpdates);
        } catch (error) {
            console.error('Error updating time entry:', error);
            throw error;
        }
    }
};

export const deleteTimeEntry = async (ctx: StoreContext, id: string) => {
    try {
        if (db && typeof (db as any).doc === 'function') {
            await deleteDoc(doc(db, 'timeEntries', id));
        }

        ctx.set((state: any) => ({
            timeEntries: state.timeEntries.filter((entry: any) => entry.id !== id)
        }));
    } catch (error) {
        console.error('Error deleting time entry:', error);
        throw error;
    }
};

export const addLeaveRequest = async (ctx: StoreContext, request: any) => {
    const newRequest = {
        ...request,
        id: `LR-${Date.now()}${Math.floor(Math.random() * 1000)}`,
        createdAt: new Date(),
        updatedAt: new Date()
    };

    ctx.set((state: any) => ({
        leaveRequests: [...state.leaveRequests, newRequest]
    }));

    await ensureStaffAccess(ctx, 'Insufficient permissions to add leave requests. User must have an internal staff role.');

    if (db) {
        try {
            const cleanedRequest = JSON.parse(JSON.stringify({
                ...request,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            }));

            const docRef = await addDoc(collection(db, 'leaveRequests'), cleanedRequest);

            ctx.set((state: any) => ({
                leaveRequests: state.leaveRequests.map((r: any) =>
                    r.id === newRequest.id ? { ...r, id: docRef.id } : r
                )
            }));
        } catch (error) {
            console.error('Error adding leave request:', error);
        }
    }
};

export const updateLeaveRequest = async (ctx: StoreContext, id: string, updates: any) => {
    ctx.set((state: any) => ({
        leaveRequests: state.leaveRequests.map((request: any) =>
            request.id === id ? { ...request, ...updates, updatedAt: new Date() } : request
        )
    }));

    if (db) {
        try {
            const docRef = doc(db, 'leaveRequests', id);
            const cleanedUpdates = JSON.parse(JSON.stringify({
                ...updates,
                updatedAt: serverTimestamp()
            }));

            await updateDoc(docRef, cleanedUpdates);
        } catch (error) {
            console.error('Error updating leave request:', error);
            throw error;
        }
    }
};

export const deleteLeaveRequest = async (ctx: StoreContext, id: string) => {
    try {
        if (db && typeof (db as any).doc === 'function') {
            await deleteDoc(doc(db, 'leaveRequests', id));
        }

        ctx.set((state: any) => ({
            leaveRequests: state.leaveRequests.filter((request: any) => request.id !== id)
        }));
    } catch (error) {
        console.error('Error deleting leave request:', error);
        throw error;
    }
};

export const addSkill = async (ctx: StoreContext, skill: any) => {
    const newSkill = {
        ...skill,
        id: `SK-${Date.now()}${Math.floor(Math.random() * 1000)}`,
        createdAt: new Date(),
        updatedAt: new Date()
    };

    ctx.set((state: any) => ({
        skills: [...state.skills, newSkill]
    }));

    await ensureAdminAccess(ctx, 'Insufficient permissions to add skills. User must have admin role.');

    if (db && typeof (db as any).collection === 'function') {
        try {
            const cleanedSkill = JSON.parse(JSON.stringify({
                ...skill,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            }));

            const docRef = await addDoc(collection(db, 'skills'), cleanedSkill);

            ctx.set((state: any) => ({
                skills: state.skills.map((s: any) =>
                    s.id === newSkill.id ? { ...s, id: docRef.id } : s
                )
            }));
        } catch (error) {
            console.error('Error adding skill:', error);
        }
    }
};

export const addUserSkill = async (ctx: StoreContext, userSkill: any) => {
    const newUserSkill = {
        ...userSkill,
        id: `US-${Date.now()}${Math.floor(Math.random() * 1000)}`,
        createdAt: new Date(),
        updatedAt: new Date()
    };

    ctx.set((state: any) => ({
        userSkills: [...state.userSkills, newUserSkill]
    }));

    await ensureAdminAccess(ctx, 'Insufficient permissions to add user skills. User must have admin role.');

    if (db && typeof (db as any).collection === 'function') {
        try {
            const cleanedUserSkill = JSON.parse(JSON.stringify({
                ...userSkill,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            }));

            const docRef = await addDoc(collection(db, 'userSkills'), cleanedUserSkill);

            ctx.set((state: any) => ({
                userSkills: state.userSkills.map((us: any) =>
                    us.id === newUserSkill.id ? { ...us, id: docRef.id } : us
                )
            }));
        } catch (error) {
            console.error('Error adding user skill:', error);
        }
    }
};

export const addSkillAssessment = async (ctx: StoreContext, assessment: any) => {
    const newAssessment = {
        ...assessment,
        id: `SA-${Date.now()}${Math.floor(Math.random() * 1000)}`,
        createdAt: new Date(),
        updatedAt: new Date()
    };

    ctx.set((state: any) => ({
        skillAssessments: [...state.skillAssessments, newAssessment]
    }));

    await ensureAdminAccess(ctx, 'Insufficient permissions to add skill assessments. User must have admin role.');

    if (db && typeof (db as any).collection === 'function') {
        try {
            const cleanedAssessment = JSON.parse(JSON.stringify({
                ...assessment,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            }));

            const docRef = await addDoc(collection(db, 'skillAssessments'), cleanedAssessment);

            ctx.set((state: any) => ({
                skillAssessments: state.skillAssessments.map((sa: any) =>
                    sa.id === newAssessment.id ? { ...sa, id: docRef.id } : sa
                )
            }));
        } catch (error) {
            console.error('Error adding skill assessment:', error);
        }
    }
};

export const addPayroll = async (ctx: StoreContext, payroll: Payroll) => {
    const id = `PAY-${Date.now()}${Math.floor(Math.random() * 1000)}`;
    const newPayroll: Payroll = {
        ...payroll,
        id,
        createdAt: new Date(),
        updatedAt: new Date()
    };

    ctx.set((state: any) => ({ payrolls: [...state.payrolls, newPayroll] }));

    await ensureAdminAccess(ctx, 'Insufficient permissions to add payrolls. User must have admin role.');

    if (db && typeof (db as any).collection === 'function') {
        try {
            const cleanedPayroll = JSON.parse(JSON.stringify({
                ...payroll,
                id,
                branchId: ctx.get().currentBranchId,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            }));

            await addDoc(collection(db, 'payrolls'), cleanedPayroll);
        } catch (error) {
            console.error('Error adding payroll:', error);
            ctx.set((state: any) => ({ payrolls: state.payrolls.filter((p: Payroll) => p.id !== id) }));
            throw error;
        }
    }
};

export const updatePayroll = async (ctx: StoreContext, id: string, updates: Partial<Payroll>) => {
    ctx.set((state: any) => ({
        payrolls: state.payrolls.map((payroll: Payroll) =>
            payroll.id === id ? { ...payroll, ...updates, updatedAt: new Date() } : payroll
        )
    }));

    if (db && typeof (db as any).doc === 'function') {
        try {
            const docRef = doc(db, 'payrolls', id);
            const cleanedUpdates = JSON.parse(JSON.stringify({
                ...updates,
                updatedAt: serverTimestamp()
            }));

            await updateDoc(docRef, cleanedUpdates);
        } catch (error) {
            console.error('Error updating payroll:', error);
            throw error;
        }
    }
};

export const deletePayroll = async (ctx: StoreContext, id: string) => {
    try {
        if (db && typeof (db as any).doc === 'function') {
            await deleteDoc(doc(db, 'payrolls', id));
        }

        ctx.set((state: any) => ({
            payrolls: state.payrolls.filter((payroll: Payroll) => payroll.id !== id)
        }));
    } catch (error) {
        console.error('Error deleting payroll:', error);
        throw error;
    }
};
