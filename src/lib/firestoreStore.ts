import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  DailyLead,
  DailyLeadSet,
  QuizItem,
  SavedSnippet,
  StudyAnalysis,
  StudyCategory,
  StudyLog,
  TopicProgress,
  TopicStatus,
  UserProfile,
} from '../types/redtrace';

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayDateKey(baseDate = new Date()): string {
  const prev = new Date(baseDate);
  prev.setDate(prev.getDate() - 1);
  return getLocalDateKey(prev);
}

function sanitizeId(raw: string, maxLen = 64): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, maxLen);
  return cleaned || 'item';
}

function toMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        userId: String(data.userId || user.uid),
        displayName: String(data.displayName || user.displayName || 'Operator'),
        activePhaseId: String(data.activePhaseId || 'phase-01-foundations'),
        currentStreak: Number(data.currentStreak || 0),
        longestStreak: Number(data.longestStreak || 0),
        lastStudyDate: String(data.lastStudyDate || ''),
        totalMinutes: Number(data.totalMinutes || 0),
      };
    }

    const displayName = (user.displayName || user.email?.split('@')[0] || 'RedTeam Operator').slice(0, 100);
    const initialProfile: UserProfile = {
      userId: user.uid,
      displayName,
      activePhaseId: 'phase-01-foundations',
      currentStreak: 0,
      longestStreak: 0,
      lastStudyDate: '',
      totalMinutes: 0,
    };

    await setDoc(ref, {
      ...initialProfile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return initialProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export interface WorkspacePayload {
  profile: UserProfile;
  topicProgress: Record<string, TopicProgress>;
  studyLogs: StudyLog[];
  todayLeads: DailyLeadSet | null;
  studyAnalyses: StudyAnalysis[];
  savedSnippets: SavedSnippet[];
}

export async function loadWorkspaceData(user: User): Promise<WorkspacePayload> {
  const profile = await ensureUserProfile(user);
  const uid = user.uid;
  const todayKey = getLocalDateKey();

  const topicMap: Record<string, TopicProgress> = {};
  const topicPath = `users/${uid}/topicProgress`;
  try {
    const q = query(collection(db, 'users', uid, 'topicProgress'), where('userId', '==', uid), limit(100));
    const snap = await getDocs(q);
    snap.forEach((d) => {
      const data = d.data();
      topicMap[d.id] = {
        userId: uid,
        topicId: String(data.topicId || d.id),
        phaseId: String(data.phaseId || 'phase-01-foundations'),
        status: (data.status as TopicStatus) || 'not_started',
        completedLabs: Array.isArray(data.completedLabs) ? data.completedLabs.map(String) : [],
        confidence: Number(data.confidence || 3),
        notes: String(data.notes || ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, topicPath);
  }

  const studyLogs: StudyLog[] = [];
  const logsPath = `users/${uid}/studyLogs`;
  try {
    const q = query(collection(db, 'users', uid, 'studyLogs'), where('userId', '==', uid), limit(90));
    const snap = await getDocs(q);
    snap.forEach((d) => {
      const data = d.data();
      studyLogs.push({
        id: d.id,
        userId: uid,
        dateKey: String(data.dateKey || todayKey),
        minutes: Number(data.minutes || 0),
        category: (data.category as StudyCategory) || 'lab',
        phaseId: String(data.phaseId || 'phase-01-foundations'),
        topicTitle: String(data.topicTitle || ''),
        summary: String(data.summary || ''),
        createdAtMs: toMs(data.createdAt),
      });
    });
    studyLogs.sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, logsPath);
  }

  let todayLeads: DailyLeadSet | null = null;
  const leadsPath = `users/${uid}/dailyLeads/${todayKey}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'dailyLeads', todayKey));
    if (snap.exists()) {
      const data = snap.data();
      todayLeads = {
        userId: uid,
        dateKey: todayKey,
        focusGap: String(data.focusGap || ''),
        leads: Array.isArray(data.leads) ? (data.leads as DailyLead[]) : [],
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, leadsPath);
  }

  const studyAnalyses: StudyAnalysis[] = [];
  const analysesPath = `users/${uid}/studyAnalyses`;
  try {
    const q = query(collection(db, 'users', uid, 'studyAnalyses'), where('userId', '==', uid), limit(30));
    const snap = await getDocs(q);
    snap.forEach((d) => {
      const data = d.data();
      studyAnalyses.push({
        id: d.id,
        userId: uid,
        title: String(data.title || 'Untitled Study Brief'),
        sourceType: data.sourceType === 'url' ? 'url' : 'text',
        sourceRef: String(data.sourceRef || ''),
        attackChainSummary: String(data.attackChainSummary || ''),
        mitreTechniques: Array.isArray(data.mitreTechniques) ? data.mitreTechniques.map(String) : [],
        cliBreakdown: String(data.cliBreakdown || ''),
        opsecNotes: String(data.opsecNotes || ''),
        quiz: Array.isArray(data.quiz) ? (data.quiz as QuizItem[]) : [],
        quizScore: Number(data.quizScore || 0),
        quizCompleted: Boolean(data.quizCompleted),
        createdAtMs: toMs(data.createdAt),
      });
    });
    studyAnalyses.sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, analysesPath);
  }

  const savedSnippets: SavedSnippet[] = [];
  const snippetsPath = `users/${uid}/savedSnippets`;
  try {
    const q = query(collection(db, 'users', uid, 'savedSnippets'), where('userId', '==', uid), limit(40));
    const snap = await getDocs(q);
    snap.forEach((d) => {
      const data = d.data();
      savedSnippets.push({
        id: d.id,
        userId: uid,
        tool: String(data.tool || ''),
        phaseId: String(data.phaseId || 'phase-01-foundations'),
        title: String(data.title || ''),
        command: String(data.command || ''),
        notes: String(data.notes || ''),
        createdAtMs: toMs(data.createdAt),
      });
    });
    savedSnippets.sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, snippetsPath);
  }

  return {
    profile,
    topicProgress: topicMap,
    studyLogs,
    todayLeads,
    studyAnalyses,
    savedSnippets,
  };
}

export async function updateActivePhase(uid: string, activePhaseId: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      activePhaseId: sanitizeId(activePhaseId, 64),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveTopicProgress(
  uid: string,
  progress: Omit<TopicProgress, 'userId'>,
  existsInStore: boolean,
): Promise<TopicProgress> {
  const topicId = sanitizeId(progress.topicId, 64);
  const phaseId = sanitizeId(progress.phaseId, 64);
  const completedLabs = progress.completedLabs.slice(0, 30).map((id) => String(id).slice(0, 80));
  const confidence = Math.min(5, Math.max(1, Math.round(progress.confidence || 3)));
  const notes = String(progress.notes || '').slice(0, 2000);
  const path = `users/${uid}/topicProgress/${topicId}`;
  const ref = doc(db, 'users', uid, 'topicProgress', topicId);

  try {
    if (existsInStore) {
      await updateDoc(ref, {
        status: progress.status,
        completedLabs,
        confidence,
        notes,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        userId: uid,
        topicId,
        phaseId,
        status: progress.status,
        completedLabs,
        confidence,
        notes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return {
      userId: uid,
      topicId,
      phaseId,
      status: progress.status,
      completedLabs,
      confidence,
      notes,
    };
  } catch (error) {
    handleFirestoreError(error, existsInStore ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function logStudySession(
  uid: string,
  currentProfile: UserProfile,
  input: {
    dateKey: string;
    minutes: number;
    category: StudyCategory;
    phaseId: string;
    topicTitle: string;
    summary: string;
  },
): Promise<{ newLog: StudyLog; updatedProfile: UserProfile }> {
  const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const dateKey = /^\d{4}-\d{2}-\d{2}$/.test(input.dateKey) ? input.dateKey : getLocalDateKey();
  const minutes = Math.min(720, Math.max(1, Math.round(input.minutes)));
  const phaseId = sanitizeId(input.phaseId, 64);
  const topicTitle = String(input.topicTitle || 'Red Team Practice').trim().slice(0, 160) || 'Red Team Practice';
  const summary = String(input.summary || '').trim().slice(0, 1000);

  const todayKey = getLocalDateKey();
  const yesterdayKey = getYesterdayDateKey();

  let newStreak = currentProfile.currentStreak;
  let newLastDate = currentProfile.lastStudyDate;

  if (dateKey === todayKey) {
    if (currentProfile.lastStudyDate === todayKey) {
      newStreak = Math.max(1, currentProfile.currentStreak);
    } else if (currentProfile.lastStudyDate === yesterdayKey) {
      newStreak = currentProfile.currentStreak + 1;
    } else {
      newStreak = 1;
    }
    newLastDate = todayKey;
  } else if (!currentProfile.lastStudyDate) {
    newStreak = 1;
    newLastDate = dateKey;
  }

  const longestStreak = Math.max(currentProfile.longestStreak, newStreak);
  const totalMinutes = currentProfile.totalMinutes + minutes;

  const batch = writeBatch(db);
  const logRef = doc(db, 'users', uid, 'studyLogs', logId);
  const userRef = doc(db, 'users', uid);

  batch.set(logRef, {
    userId: uid,
    dateKey,
    minutes,
    category: input.category,
    phaseId,
    topicTitle,
    summary,
    createdAt: serverTimestamp(),
  });

  batch.update(userRef, {
    currentStreak: newStreak,
    longestStreak,
    lastStudyDate: newLastDate,
    totalMinutes,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/studyLogs/${logId}`);
  }

  return {
    newLog: {
      id: logId,
      userId: uid,
      dateKey,
      minutes,
      category: input.category,
      phaseId,
      topicTitle,
      summary,
      createdAtMs: Date.now(),
    },
    updatedProfile: {
      ...currentProfile,
      currentStreak: newStreak,
      longestStreak,
      lastStudyDate: newLastDate,
      totalMinutes,
    },
  };
}

export async function saveDailyLeads(
  uid: string,
  dateKey: string,
  focusGap: string,
  leads: DailyLead[],
  existsInStore: boolean,
): Promise<DailyLeadSet> {
  const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(dateKey) ? dateKey : getLocalDateKey();
  const cleanGap = String(focusGap || 'Focus on today’s active roadmap labs.').slice(0, 500);
  const cleanLeads = leads.slice(0, 5);
  const ref = doc(db, 'users', uid, 'dailyLeads', cleanDate);
  const path = `users/${uid}/dailyLeads/${cleanDate}`;

  try {
    if (existsInStore) {
      await updateDoc(ref, {
        focusGap: cleanGap,
        leads: cleanLeads,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        userId: uid,
        dateKey: cleanDate,
        focusGap: cleanGap,
        leads: cleanLeads,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return {
      userId: uid,
      dateKey: cleanDate,
      focusGap: cleanGap,
      leads: cleanLeads,
    };
  } catch (error) {
    handleFirestoreError(error, existsInStore ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function toggleDailyLeadCompleted(
  uid: string,
  leadSet: DailyLeadSet,
  leadId: string,
): Promise<DailyLeadSet> {
  const updatedLeads = leadSet.leads.map((lead) =>
    lead.id === leadId ? { ...lead, completed: !lead.completed } : lead,
  );
  const ref = doc(db, 'users', uid, 'dailyLeads', leadSet.dateKey);
  const path = `users/${uid}/dailyLeads/${leadSet.dateKey}`;
  try {
    await updateDoc(ref, {
      leads: updatedLeads,
      updatedAt: serverTimestamp(),
    });
    return { ...leadSet, leads: updatedLeads };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveStudyAnalysis(
  uid: string,
  payload: Omit<StudyAnalysis, 'id' | 'userId' | 'quizScore' | 'quizCompleted' | 'createdAtMs'>,
): Promise<StudyAnalysis> {
  const id = `ana_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const ref = doc(db, 'users', uid, 'studyAnalyses', id);
  const path = `users/${uid}/studyAnalyses/${id}`;

  const docData = {
    userId: uid,
    title: String(payload.title || 'Technical Brief').slice(0, 200),
    sourceType: payload.sourceType,
    sourceRef: String(payload.sourceRef || '').slice(0, 500),
    attackChainSummary: String(payload.attackChainSummary || 'Summary generated.').slice(0, 3000),
    mitreTechniques: payload.mitreTechniques.slice(0, 12).map((t) => String(t).slice(0, 120)),
    cliBreakdown: String(payload.cliBreakdown || '').slice(0, 3000),
    opsecNotes: String(payload.opsecNotes || '').slice(0, 2000),
    quiz: payload.quiz.slice(0, 6),
    quizScore: 0,
    quizCompleted: false,
  };

  try {
    await setDoc(ref, {
      ...docData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      ...docData,
      id,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function submitStudyQuiz(
  uid: string,
  analysis: StudyAnalysis,
  selectedAnswers: Record<string, number>,
): Promise<StudyAnalysis> {
  const updatedQuiz = analysis.quiz.map((q) => ({
    ...q,
    selectedIndex: selectedAnswers[q.id] ?? 0,
  }));
  const correctCount = updatedQuiz.filter((q) => q.selectedIndex === q.correctIndex).length;
  const quizScore = updatedQuiz.length > 0 ? Math.round((correctCount / updatedQuiz.length) * 100) : 0;

  const ref = doc(db, 'users', uid, 'studyAnalyses', analysis.id);
  const path = `users/${uid}/studyAnalyses/${analysis.id}`;

  try {
    await updateDoc(ref, {
      quiz: updatedQuiz,
      quizScore,
      quizCompleted: true,
      updatedAt: serverTimestamp(),
    });
    return {
      ...analysis,
      quiz: updatedQuiz,
      quizScore,
      quizCompleted: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStudyAnalysis(uid: string, analysisId: string): Promise<void> {
  const path = `users/${uid}/studyAnalyses/${analysisId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'studyAnalyses', analysisId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createSavedSnippet(
  uid: string,
  input: { tool: string; phaseId: string; title: string; command: string; notes: string },
): Promise<SavedSnippet> {
  const id = `snp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const ref = doc(db, 'users', uid, 'savedSnippets', id);
  const path = `users/${uid}/savedSnippets/${id}`;
  const clean = {
    userId: uid,
    tool: String(input.tool || 'CLI').slice(0, 80),
    phaseId: sanitizeId(input.phaseId || 'phase-01-foundations', 64),
    title: String(input.title || 'Custom Command').slice(0, 160),
    command: String(input.command || '').slice(0, 2000),
    notes: String(input.notes || '').slice(0, 1500),
  };

  try {
    await setDoc(ref, {
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      ...clean,
      id,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeSavedSnippet(uid: string, snippetId: string): Promise<void> {
  const path = `users/${uid}/savedSnippets/${snippetId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'savedSnippets', snippetId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
