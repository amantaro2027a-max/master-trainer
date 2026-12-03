import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type {
  AuditLogEntry,
  CoacheeProfile,
  CoachingProject,
  CoachingSession,
  CoachProfile,
  TKC2Contract,
  TKC6Feedback,
} from '../shared/tkcSchema';

export interface UserProfileRecord {
  displayName: string;
  email: string;
  role: 'user' | 'coach';
  organization: string;
  preferredModel?: string;
}

function requireUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Pengguna belum log masuk.');
  return uid;
}

function makeId(prefix: string): string {
  const rnd = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rnd}`;
}

// --- User Profile ---

export async function ensureUserProfile(): Promise<UserProfileRecord> {
  const user = auth.currentUser;
  if (!user) throw new Error('Pengguna belum log masuk.');
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as UserProfileRecord;
      return {
        displayName: data.displayName || user.displayName || 'Pengguna TKC',
        email: data.email || user.email || '',
        role: data.role === 'coach' ? 'coach' : 'user',
        organization: data.organization || '',
        preferredModel: data.preferredModel || 'gemini-4-hydrogen',
      };
    }

    const payload: UserProfileRecord = {
      displayName: (user.displayName || user.email || 'Coach Pendidikan').slice(0, 120),
      email: (user.email || 'pengguna@moe.gov.my').slice(0, 180),
      role: 'coach',
      organization: 'Kementerian Pendidikan Malaysia',
      preferredModel: 'gemini-4-hydrogen',
    };

    await setDoc(ref, {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return payload;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateUserProfileSettings(data: {
  displayName: string;
  organization: string;
  preferredModel: string;
}): Promise<void> {
  const uid = requireUid();
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await ensureUserProfile();
    }
    await updateDoc(ref, {
      displayName: data.displayName.slice(0, 120),
      organization: data.organization.slice(0, 200),
      preferredModel: data.preferredModel.slice(0, 80),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// --- Coaches ---

export async function listCoaches(): Promise<CoachProfile[]> {
  const uid = requireUid();
  const path = 'coaches';
  try {
    const q = query(collection(db, 'coaches'), where('ownerUserId', '==', uid));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CoachProfile, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveCoach(
  coach: Omit<CoachProfile, 'id' | 'ownerUserId'>,
  existingId?: string
): Promise<string> {
  const uid = requireUid();
  const id = existingId || makeId('coach');
  const path = `coaches/${id}`;
  try {
    const ref = doc(db, 'coaches', id);
    if (existingId) {
      await updateDoc(ref, {
        name: coach.name.slice(0, 150),
        position: coach.position.slice(0, 150),
        organization: coach.organization.slice(0, 200),
        phone: coach.phone.slice(0, 40),
        email: coach.email.slice(0, 180),
        certification: coach.certification.slice(0, 120),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerUserId: uid,
        name: coach.name.slice(0, 150),
        position: coach.position.slice(0, 150),
        organization: coach.organization.slice(0, 200),
        phone: coach.phone.slice(0, 40),
        email: coach.email.slice(0, 180),
        certification: coach.certification.slice(0, 120),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteCoach(coachId: string): Promise<void> {
  requireUid();
  const path = `coaches/${coachId}`;
  try {
    await deleteDoc(doc(db, 'coaches', coachId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Coachees ---

export async function listCoachees(): Promise<CoacheeProfile[]> {
  const uid = requireUid();
  const path = 'coachees';
  try {
    const q = query(collection(db, 'coachees'), where('ownerUserId', '==', uid));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CoacheeProfile, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveCoachee(
  coachee: Omit<CoacheeProfile, 'id' | 'ownerUserId'>,
  existingId?: string
): Promise<string> {
  const uid = requireUid();
  const id = existingId || makeId('coachee');
  const path = `coachees/${id}`;
  try {
    const ref = doc(db, 'coachees', id);
    if (existingId) {
      await updateDoc(ref, {
        name: coachee.name.slice(0, 150),
        position: coachee.position.slice(0, 150),
        organization: coachee.organization.slice(0, 200),
        district: coachee.district.slice(0, 120),
        state: coachee.state.slice(0, 80),
        phone: coachee.phone.slice(0, 40),
        email: coachee.email.slice(0, 180),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerUserId: uid,
        name: coachee.name.slice(0, 150),
        position: coachee.position.slice(0, 150),
        organization: coachee.organization.slice(0, 200),
        district: coachee.district.slice(0, 120),
        state: coachee.state.slice(0, 80),
        phone: coachee.phone.slice(0, 40),
        email: coachee.email.slice(0, 180),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteCoachee(coacheeId: string): Promise<void> {
  requireUid();
  const path = `coachees/${coacheeId}`;
  try {
    await deleteDoc(doc(db, 'coachees', coacheeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Projects ---

export async function listProjects(): Promise<CoachingProject[]> {
  const uid = requireUid();
  const path = 'projects';
  try {
    const q = query(collection(db, 'projects'), where('ownerUserId', '==', uid));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CoachingProject, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function getProject(projectId: string): Promise<CoachingProject | null> {
  requireUid();
  const path = `projects/${projectId}`;
  try {
    const snap = await getDoc(doc(db, 'projects', projectId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<CoachingProject, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function createProject(
  project: Omit<CoachingProject, 'id' | 'ownerUserId' | 'postCycleFollowUp' | 'executiveSummary'>
): Promise<string> {
  const uid = requireUid();
  const id = makeId('proj');
  const path = `projects/${id}`;
  try {
    const safeTitle = (project.title || '').trim().slice(0, 200);
    const safeSessionCount = Math.max(1, Math.min(12, Math.floor(Number(project.agreedSessionCount) || 1)));
    const batch = writeBatch(db);
    const projRef = doc(db, 'projects', id);
    batch.set(projRef, {
      ownerUserId: uid,
      mode: project.mode,
      title: safeTitle,
      coachId: project.coachId,
      coacheeId: project.coacheeId,
      coachName: (project.coachName || '').slice(0, 150),
      coacheeName: (project.coacheeName || '').slice(0, 150),
      coacheePosition: (project.coacheePosition || '').slice(0, 150),
      organization: (project.organization || '').slice(0, 200),
      district: (project.district || '').slice(0, 120),
      state: (project.state || '').slice(0, 80),
      coacheePhone: (project.coacheePhone || '').slice(0, 40),
      coachingIssueCategory: (project.coachingIssueCategory || 'Umum').slice(0, 120),
      coachingIssue: (project.coachingIssue || '').slice(0, 1000),
      background: (project.background || '').slice(0, 3000),
      currentSituation: (project.currentSituation || '').slice(0, 3000),
      desiredOutcome: (project.desiredOutcome || '').slice(0, 3000),
      agreedSessionCount: safeSessionCount,
      plannedDates: (project.plannedDates || []).slice(0, 12).map((d) => String(d || '').slice(0, 30)),
      deliveryMethod: (project.deliveryMethod || 'Bersemuka').slice(0, 60),
      coachingModel: (project.coachingModel || 'GROW').slice(0, 60),
      status: project.status,
      postCycleFollowUp: '',
      executiveSummary: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const logId = makeId('log');
    batch.set(doc(db, 'projects', id, 'auditLogs', logId), {
      ownerUserId: uid,
      projectId: id,
      userId: uid,
      action: 'CIPTA_PROJEK',
      entityType: 'project',
      entityId: id,
      changeSummary: `Projek "${safeTitle}" (${project.mode}) dicipta dengan ${safeSessionCount} sesi.`.slice(0, 1000),
      timestamp: serverTimestamp(),
    });

    await batch.commit();
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateProjectFields(
  projectId: string,
  updates: Partial<
    Pick<
      CoachingProject,
      | 'title'
      | 'coachingIssueCategory'
      | 'coachingIssue'
      | 'background'
      | 'currentSituation'
      | 'desiredOutcome'
      | 'agreedSessionCount'
      | 'plannedDates'
      | 'deliveryMethod'
      | 'coachingModel'
      | 'status'
      | 'postCycleFollowUp'
      | 'executiveSummary'
    >
  >,
  auditSummary?: string
): Promise<void> {
  const uid = requireUid();
  const path = `projects/${projectId}`;
  try {
    const sanitizedUpdates: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.title !== undefined) sanitizedUpdates.title = updates.title.slice(0, 200);
    if (updates.coachingIssueCategory !== undefined) {
      sanitizedUpdates.coachingIssueCategory = updates.coachingIssueCategory.slice(0, 120);
    }
    if (updates.coachingIssue !== undefined) {
      sanitizedUpdates.coachingIssue = updates.coachingIssue.slice(0, 1000);
    }
    if (updates.background !== undefined) sanitizedUpdates.background = updates.background.slice(0, 3000);
    if (updates.currentSituation !== undefined) {
      sanitizedUpdates.currentSituation = updates.currentSituation.slice(0, 3000);
    }
    if (updates.desiredOutcome !== undefined) {
      sanitizedUpdates.desiredOutcome = updates.desiredOutcome.slice(0, 3000);
    }
    if (updates.agreedSessionCount !== undefined) {
      sanitizedUpdates.agreedSessionCount = updates.agreedSessionCount;
    }
    if (updates.plannedDates !== undefined) {
      sanitizedUpdates.plannedDates = updates.plannedDates.slice(0, 12).map((d) => d.slice(0, 30));
    }
    if (updates.deliveryMethod !== undefined) {
      sanitizedUpdates.deliveryMethod = updates.deliveryMethod.slice(0, 60);
    }
    if (updates.coachingModel !== undefined) {
      sanitizedUpdates.coachingModel = updates.coachingModel.slice(0, 60);
    }
    if (updates.status !== undefined) sanitizedUpdates.status = updates.status;
    if (updates.postCycleFollowUp !== undefined) {
      sanitizedUpdates.postCycleFollowUp = updates.postCycleFollowUp.slice(0, 1500);
    }
    if (updates.executiveSummary !== undefined) {
      sanitizedUpdates.executiveSummary = updates.executiveSummary.slice(0, 8000);
    }

    const batch = writeBatch(db);
    batch.update(doc(db, 'projects', projectId), sanitizedUpdates);
    if (auditSummary) {
      const logId = makeId('log');
      batch.set(doc(db, 'projects', projectId, 'auditLogs', logId), {
        ownerUserId: uid,
        projectId,
        userId: uid,
        action: 'KEMASKINI_PROJEK',
        entityType: 'project',
        entityId: projectId,
        changeSummary: auditSummary.slice(0, 1000),
        timestamp: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteProject(projectId: string): Promise<void> {
  const uid = requireUid();
  const path = `projects/${projectId}`;
  try {
    // Delete deletable subcollections (sessions, tkc2, tkc6) while parent project still exists
    // so Firestore Rules `isProjectOwner(projectId)` evaluates to true.
    // Note: `auditLogs` forbids deletion by design in firestore.rules.
    const [sessionsSnap, tkc2Snap, tkc6Snap] = await Promise.all([
      getDocs(query(collection(db, 'projects', projectId, 'sessions'), where('ownerUserId', '==', uid))),
      getDocs(query(collection(db, 'projects', projectId, 'tkc2'), where('ownerUserId', '==', uid))),
      getDocs(query(collection(db, 'projects', projectId, 'tkc6'), where('ownerUserId', '==', uid))),
    ]);

    const subDocs = [...sessionsSnap.docs, ...tkc2Snap.docs, ...tkc6Snap.docs];
    if (subDocs.length > 0) {
      const subBatch = writeBatch(db);
      subDocs.forEach((d) => subBatch.delete(d.ref));
      await subBatch.commit();
    }

    await deleteDoc(doc(db, 'projects', projectId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- TKC 2 Contract ---

export async function getTKC2(projectId: string): Promise<TKC2Contract | null> {
  requireUid();
  const path = `projects/${projectId}/tkc2/contract`;
  try {
    const snap = await getDoc(doc(db, 'projects', projectId, 'tkc2', 'contract'));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<TKC2Contract, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveTKC2(
  projectId: string,
  contract: Omit<TKC2Contract, 'id' | 'ownerUserId' | 'projectId'>,
  isNew: boolean
): Promise<void> {
  const uid = requireUid();
  const path = `projects/${projectId}/tkc2/contract`;
  try {
    const batch = writeBatch(db);
    const ref = doc(db, 'projects', projectId, 'tkc2', 'contract');
    const sanitizedContract = {
      coachName: (contract.coachName || '').slice(0, 150),
      coacheeName: (contract.coacheeName || '').slice(0, 150),
      firstSessionDate: (contract.firstSessionDate || new Date().toISOString().slice(0, 10)).slice(0, 30),
      agreedSessionCount: Math.max(1, Math.min(12, Math.floor(Number(contract.agreedSessionCount) || 1))),
      coachResponsibilities: (contract.coachResponsibilities || []).slice(0, 10).map((s) => String(s || '')),
      coacheeResponsibilities: (contract.coacheeResponsibilities || []).slice(0, 10).map((s) => String(s || '')),
      coachingStyle: (contract.coachingStyle || []).slice(0, 10).map((s) => String(s || '')),
      coachingModel: (contract.coachingModel || 'GROW').slice(0, 60),
      confidentialityAgreement: (contract.confidentialityAgreement || '-').slice(0, 1500),
      mutualCommitment: (contract.mutualCommitment || '-').slice(0, 1500),
      reschedulingNotice: (contract.reschedulingNotice || '-').slice(0, 500),
      coachSignatureName: (contract.coachSignatureName || '').slice(0, 150),
      coachSignatureDate: (contract.coachSignatureDate || '').slice(0, 30),
      coacheeSignatureName: (contract.coacheeSignatureName || '').slice(0, 150),
      coacheeSignatureDate: (contract.coacheeSignatureDate || '').slice(0, 30),
      approvalStatus: contract.approvalStatus,
    };
    if (isNew) {
      batch.set(ref, {
        ...sanitizedContract,
        mode: contract.mode,
        ownerUserId: uid,
        projectId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(ref, {
        ...sanitizedContract,
        updatedAt: serverTimestamp(),
      });
    }

    const logId = makeId('log');
    batch.set(doc(db, 'projects', projectId, 'auditLogs', logId), {
      ownerUserId: uid,
      projectId,
      userId: uid,
      action: isNew ? 'CIPTA_TKC2' : 'KEMASKINI_TKC2',
      entityType: 'tkc2',
      entityId: 'contract',
      changeSummary: `Kontrak TKC 2 disimpan (Status: ${contract.approvalStatus}).`.slice(0, 1000),
      timestamp: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

// --- Sessions (TKC 1, GROW, Dialogue, TKC 3, TKC 4, TKC 5) ---

export async function listSessions(projectId: string): Promise<CoachingSession[]> {
  const uid = requireUid();
  const path = `projects/${projectId}/sessions`;
  try {
    const q = query(
      collection(db, 'projects', projectId, 'sessions'),
      where('ownerUserId', '==', uid)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<CoachingSession, 'id'>) }))
      .sort((a, b) => a.sessionNumber - b.sessionNumber);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveSession(
  projectId: string,
  sessionData: Omit<CoachingSession, 'id' | 'ownerUserId' | 'projectId'>,
  existingSessionId?: string,
  postCycleFollowUp?: string | null
): Promise<string> {
  const uid = requireUid();
  const id = existingSessionId || `session_${sessionData.sessionNumber}_${Date.now()}`;
  const path = `projects/${projectId}/sessions/${id}`;
  try {
    const batch = writeBatch(db);
    const ref = doc(db, 'projects', projectId, 'sessions', id);
    const sanitizedMutable = {
      date: (sessionData.date.trim() || new Date().toISOString().slice(0, 10)).slice(0, 30),
      startTime: (sessionData.startTime.trim() || '8.00mlm').slice(0, 30),
      endTime: (sessionData.endTime.trim() || '9.15mlm').slice(0, 30),
      location: (sessionData.location.trim() || 'GM').slice(0, 150),
      deliveryMethod: (sessionData.deliveryMethod.trim() || 'Bersemuka').slice(0, 60),
      coacheeSignatureStatus: (sessionData.coacheeSignatureStatus || '').slice(0, 80),
      sessionFocusSource: (sessionData.sessionFocusSource || '').slice(0, 1000),
      sessionPlan: sessionData.sessionPlan,
      growAnalysis: sessionData.growAnalysis,
      dialogue: (sessionData.dialogue || []).slice(0, 40),
      tkc3: sessionData.tkc3,
      tkc4: {
        ...sessionData.tkc4,
        actions: (sessionData.tkc4.actions || []).slice(0, 10),
      },
      tkc5: sessionData.tkc5,
      nextSessionFocus: (sessionData.nextSessionFocus || '').slice(0, 1000),
      recordStatus: sessionData.recordStatus,
    };

    if (existingSessionId) {
      batch.update(ref, {
        ...sanitizedMutable,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(ref, {
        ...sanitizedMutable,
        mode: sessionData.mode,
        sessionNumber: Math.max(1, Math.min(12, Math.floor(Number(sessionData.sessionNumber) || 1))),
        ownerUserId: uid,
        projectId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (postCycleFollowUp !== undefined && postCycleFollowUp !== null) {
      batch.update(doc(db, 'projects', projectId), {
        postCycleFollowUp: postCycleFollowUp.slice(0, 1500),
        updatedAt: serverTimestamp(),
      });
    }

    const logId = makeId('log');
    batch.set(doc(db, 'projects', projectId, 'auditLogs', logId), {
      ownerUserId: uid,
      projectId,
      userId: uid,
      action: existingSessionId ? 'KEMASKINI_SESI' : 'CIPTA_SESI',
      entityType: 'session',
      entityId: id,
      changeSummary: `Sesi ${sessionData.sessionNumber} (${sessionData.recordStatus}) disimpan.`.slice(0, 1000),
      timestamp: serverTimestamp(),
    });

    await batch.commit();
    return id;
  } catch (err) {
    handleFirestoreError(err, existingSessionId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteSession(
  projectId: string,
  sessionId: string,
  options?: { sessionNumber?: number; resetPostCycleFollowUp?: boolean }
): Promise<void> {
  const uid = requireUid();
  const path = `projects/${projectId}/sessions/${sessionId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'projects', projectId, 'sessions', sessionId));

    if (options?.resetPostCycleFollowUp) {
      batch.update(doc(db, 'projects', projectId), {
        postCycleFollowUp: '',
        updatedAt: serverTimestamp(),
      });
    }

    const logId = makeId('log');
    batch.set(doc(db, 'projects', projectId, 'auditLogs', logId), {
      ownerUserId: uid,
      projectId,
      userId: uid,
      action: 'PADAM_SESI',
      entityType: 'session',
      entityId: sessionId,
      changeSummary: `Sesi ${options?.sessionNumber ?? sessionId} dipadamkan.`,
      timestamp: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- TKC 6 Feedback ---

export async function getTKC6(projectId: string): Promise<TKC6Feedback | null> {
  requireUid();
  const path = `projects/${projectId}/tkc6/feedback`;
  try {
    const snap = await getDoc(doc(db, 'projects', projectId, 'tkc6', 'feedback'));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<TKC6Feedback, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveTKC6(
  projectId: string,
  feedback: Omit<TKC6Feedback, 'id' | 'ownerUserId' | 'projectId'>,
  isNew: boolean
): Promise<void> {
  const uid = requireUid();
  const path = `projects/${projectId}/tkc6/feedback`;
  try {
    const batch = writeBatch(db);
    const ref = doc(db, 'projects', projectId, 'tkc6', 'feedback');
    const sanitizedFeedback = {
      coacheeName: (feedback.coacheeName || '').slice(0, 150),
      completedCycleConfirmed: Boolean(feedback.completedCycleConfirmed),
      q1MindOpening: feedback.q1MindOpening,
      q2ManagementInsights: (feedback.q2ManagementInsights || '').slice(0, 3000),
      q3InvolvementLevel: feedback.q3InvolvementLevel,
      q4FutureExpectations: (feedback.q4FutureExpectations || '').slice(0, 3000),
      q5DailyWorkImpact: feedback.q5DailyWorkImpact,
      submittedBy: (feedback.submittedBy || '').slice(0, 150),
      recordStatus: feedback.recordStatus,
    };
    if (isNew) {
      batch.set(ref, {
        ...sanitizedFeedback,
        mode: feedback.mode,
        ownerUserId: uid,
        projectId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(ref, {
        ...sanitizedFeedback,
        updatedAt: serverTimestamp(),
      });
    }

    const logId = makeId('log');
    batch.set(doc(db, 'projects', projectId, 'auditLogs', logId), {
      ownerUserId: uid,
      projectId,
      userId: uid,
      action: isNew ? 'CIPTA_TKC6' : 'KEMASKINI_TKC6',
      entityType: 'tkc6',
      entityId: 'feedback',
      changeSummary: `Maklum balas Coachee TKC 6 disimpan (${feedback.recordStatus}).`.slice(0, 1000),
      timestamp: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

// --- Audit Logs ---

export async function listAuditLogs(projectId: string): Promise<AuditLogEntry[]> {
  const uid = requireUid();
  const path = `projects/${projectId}/auditLogs`;
  try {
    const q = query(
      collection(db, 'projects', projectId, 'auditLogs'),
      where('ownerUserId', '==', uid),
      orderBy('timestamp', 'desc')
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLogEntry, 'id'>) }));
  } catch {
    // Fallback without orderBy in case composite index is still building
    try {
      const q = query(
        collection(db, 'projects', projectId, 'auditLogs'),
        where('ownerUserId', '==', uid)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLogEntry, 'id'>) }));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  }
}
