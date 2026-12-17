import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { AppShell } from './components/AppShell';
import { CommandOverview } from './components/CommandOverview';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LogStudyModal } from './components/LogStudyModal';
import { ProgressMatrixView } from './components/ProgressMatrixView';
import { RoadmapView } from './components/RoadmapView';
import { StudyAnalyzerView } from './components/StudyAnalyzerView';
import { ToolReferenceView } from './components/ToolReferenceView';
import { RED_TEAM_ROADMAP } from './data/curriculum';
import { auth, googleProvider } from './lib/firebase';
import {
  createSavedSnippet,
  deleteStudyAnalysis,
  getLocalDateKey,
  loadWorkspaceData,
  logStudySession,
  removeSavedSnippet,
  saveDailyLeads,
  saveStudyAnalysis,
  saveTopicProgress,
  submitStudyQuiz,
  toggleDailyLeadCompleted,
  updateActivePhase,
} from './lib/firestoreStore';
import {
  DailyLead,
  DailyLeadSet,
  RoadmapTopic,
  SavedSnippet,
  StudyAnalysis,
  StudyCategory,
  StudyLog,
  TopicProgress,
  TopicStatus,
  UserProfile,
  WorkspaceTab,
} from './types/redtrace';

function RedTraceApp() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [isDark, setIsDark] = useState<boolean>(() => {
    const saved = window.localStorage.getItem('redtrace_theme');
    return saved ? saved === 'dark' : true;
  });

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [topicProgress, setTopicProgress] = useState<Record<string, TopicProgress>>({});
  const [studyLogs, setStudyLogs] = useState<StudyLog[]>([]);
  const [todayLeads, setTodayLeads] = useState<DailyLeadSet | null>(null);
  const [studyAnalyses, setStudyAnalyses] = useState<StudyAnalysis[]>([]);
  const [savedSnippets, setSavedSnippets] = useState<SavedSnippet[]>([]);

  const [generatingLeads, setGeneratingLeads] = useState(false);
  const [leadsError, setLeadsError] = useState<string | null>(null);

  const [logModalOpen, setLogModalOpen] = useState(false);
  const [logDefaultTopic, setLogDefaultTopic] = useState('');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    window.localStorage.setItem('redtrace_theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setProfile(null);
      setTopicProgress({});
      setStudyLogs([]);
      setTodayLeads(null);
      setStudyAnalyses([]);
      setSavedSnippets([]);
      return;
    }

    let cancelled = false;
    setLoadingWorkspace(true);
    loadWorkspaceData(user)
      .then((data) => {
        if (cancelled) return;
        setProfile(data.profile);
        setTopicProgress(data.topicProgress);
        setStudyLogs(data.studyLogs);
        setTodayLeads(data.todayLeads);
        setStudyAnalyses(data.studyAnalyses);
        setSavedSnippets(data.savedSnippets);
      })
      .finally(() => {
        if (!cancelled) setLoadingWorkspace(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google Sign-In was cancelled or failed.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleSetActivePhase = async (phaseId: string) => {
    if (!user || !profile) return;
    await updateActivePhase(user.uid, phaseId);
    setProfile({ ...profile, activePhaseId: phaseId });
  };

  const handleSaveTopicProgress = async (
    topic: RoadmapTopic,
    next: { status: TopicStatus; completedLabs: string[]; confidence: number; notes: string },
  ) => {
    if (!user) return;
    const exists = Boolean(topicProgress[topic.id]);
    const saved = await saveTopicProgress(
      user.uid,
      {
        topicId: topic.id,
        phaseId: topic.phaseId,
        ...next,
      },
      exists,
    );
    setTopicProgress((prev) => ({ ...prev, [topic.id]: saved }));
  };

  const handleLogStudySession = async (input: {
    dateKey: string;
    minutes: number;
    category: StudyCategory;
    phaseId: string;
    topicTitle: string;
    summary: string;
  }) => {
    if (!user || !profile) return;
    const { newLog, updatedProfile } = await logStudySession(user.uid, profile, input);
    setStudyLogs((prev) => [newLog, ...prev]);
    setProfile(updatedProfile);
  };

  const handleGenerateLeads = async (operatorFocus: string) => {
    if (!user) return;
    setGeneratingLeads(true);
    setLeadsError(null);

    try {
      const allTopics = RED_TEAM_ROADMAP.flatMap((p) => p.topics);
      const activePhase =
        RED_TEAM_ROADMAP.find((p) => p.id === profile?.activePhaseId) || RED_TEAM_ROADMAP[0];
      const masteredTopics = allTopics
        .filter((t) => topicProgress[t.id]?.status === 'mastered')
        .map((t) => t.title);
      const inProgressTopics = allTopics
        .filter((t) => topicProgress[t.id]?.status === 'in_progress')
        .map((t) => t.title);
      const weakQuizTopics = studyAnalyses
        .filter((a) => a.quizCompleted && a.quizScore < 75)
        .map((a) => `${a.title} (${a.quizScore}%)`);

      const res = await fetch('/api/ai/daily-leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          activePhaseTitle: `${activePhase.title} (${activePhase.tacticCode})`,
          masteredTopics,
          inProgressTopics,
          weakQuizTopics,
          recentLogs: studyLogs.slice(0, 7).map((l) => ({
            dateKey: l.dateKey,
            topicTitle: l.topicTitle,
            category: l.category,
            minutes: l.minutes,
          })),
          operatorFocus,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate daily leads.');
      }

      const todayKey = getLocalDateKey();
      const saved = await saveDailyLeads(
        user.uid,
        todayKey,
        data.focusGap,
        data.leads as DailyLead[],
        Boolean(todayLeads && todayLeads.dateKey === todayKey),
      );
      setTodayLeads(saved);
    } catch (err) {
      setLeadsError(err instanceof Error ? err.message : 'Unable to generate daily leads.');
    } finally {
      setGeneratingLeads(false);
    }
  };

  const handleToggleLead = async (leadId: string) => {
    if (!user || !todayLeads) return;
    const updated = await toggleDailyLeadCompleted(user.uid, todayLeads, leadId);
    setTodayLeads(updated);
  };

  const handleAnalyzeMaterial = async (input: {
    sourceType: 'text' | 'url';
    content: string;
    titleHint: string;
  }): Promise<StudyAnalysis> => {
    if (!user) throw new Error('Sign in required.');
    const res = await fetch('/api/ai/analyze-material', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Failed to analyze study material.');
    }

    const saved = await saveStudyAnalysis(user.uid, {
      title: data.title,
      sourceType: input.sourceType,
      sourceRef: input.sourceType === 'url' ? input.content : input.content.slice(0, 120),
      attackChainSummary: data.attackChainSummary,
      mitreTechniques: data.mitreTechniques,
      cliBreakdown: data.cliBreakdown,
      opsecNotes: data.opsecNotes,
      quiz: data.quiz,
    });
    setStudyAnalyses((prev) => [saved, ...prev]);
    return saved;
  };

  const handleSubmitQuiz = async (
    analysis: StudyAnalysis,
    selectedAnswers: Record<string, number>,
  ): Promise<StudyAnalysis> => {
    if (!user) throw new Error('Sign in required.');
    const updated = await submitStudyQuiz(user.uid, analysis, selectedAnswers);
    setStudyAnalyses((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
    return updated;
  };

  const handleDeleteAnalysis = async (analysisId: string) => {
    if (!user) return;
    await deleteStudyAnalysis(user.uid, analysisId);
    setStudyAnalyses((prev) => prev.filter((a) => a.id !== analysisId));
  };

  const handleSaveSnippet = async (input: {
    tool: string;
    phaseId: string;
    title: string;
    command: string;
    notes: string;
  }): Promise<SavedSnippet> => {
    if (!user) throw new Error('Sign in required.');
    const saved = await createSavedSnippet(user.uid, input);
    setSavedSnippets((prev) => [saved, ...prev]);
    return saved;
  };

  const handleDeleteSnippet = async (snippetId: string) => {
    if (!user) return;
    await removeSavedSnippet(user.uid, snippetId);
    setSavedSnippets((prev) => prev.filter((s) => s.id !== snippetId));
  };

  return (
    <AppShell
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      user={user}
      authReady={authReady}
      onSignIn={() => void handleSignIn()}
      onSignOut={() => void handleSignOut()}
      onOpenLogModal={() => {
        setLogDefaultTopic('');
        setLogModalOpen(true);
      }}
      isDark={isDark}
      onToggleTheme={() => setIsDark((prev) => !prev)}
      streakDays={profile?.currentStreak ?? 0}
      totalMinutes={profile?.totalMinutes ?? 0}
    >
      {authError && (
        <div className="mb-6 p-3.5 rounded-md bg-red-500/10 border border-red-500/20 text-sm text-red-600 dark:text-red-400">
          {authError}
        </div>
      )}

      {!authReady || loadingWorkspace ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin text-[#DC2626]" />
          <p className="text-sm">Syncing operator workspace...</p>
        </div>
      ) : (
        <>
          {activeTab === 'overview' && (
            <CommandOverview
              isAuthenticated={Boolean(user)}
              onSignIn={() => void handleSignIn()}
              profile={profile}
              topicProgress={topicProgress}
              studyLogs={studyLogs}
              todayLeads={todayLeads}
              studyAnalyses={studyAnalyses}
              onGenerateLeads={handleGenerateLeads}
              onToggleLead={handleToggleLead}
              onNavigate={setActiveTab}
              onQuickLogFromLead={(lead) => {
                setLogDefaultTopic(lead.title);
                setLogModalOpen(true);
              }}
              generatingLeads={generatingLeads}
              leadsError={leadsError}
            />
          )}

          {activeTab === 'roadmap' && (
            <RoadmapView
              isAuthenticated={Boolean(user)}
              onSignIn={() => void handleSignIn()}
              activePhaseId={profile?.activePhaseId || RED_TEAM_ROADMAP[0].id}
              onSetActivePhase={handleSetActivePhase}
              topicProgress={topicProgress}
              onSaveTopicProgress={handleSaveTopicProgress}
            />
          )}

          {activeTab === 'analyzer' && (
            <StudyAnalyzerView
              isAuthenticated={Boolean(user)}
              onSignIn={() => void handleSignIn()}
              analyses={studyAnalyses}
              onAnalyzeMaterial={handleAnalyzeMaterial}
              onSubmitQuiz={handleSubmitQuiz}
              onDeleteAnalysis={handleDeleteAnalysis}
            />
          )}

          {activeTab === 'progress' && (
            <ProgressMatrixView
              isAuthenticated={Boolean(user)}
              onSignIn={() => void handleSignIn()}
              profile={profile}
              topicProgress={topicProgress}
              studyLogs={studyLogs}
              onOpenLogModal={() => {
                setLogDefaultTopic('');
                setLogModalOpen(true);
              }}
            />
          )}

          {activeTab === 'reference' && (
            <ToolReferenceView
              isAuthenticated={Boolean(user)}
              onSignIn={() => void handleSignIn()}
              savedSnippets={savedSnippets}
              onSaveSnippet={handleSaveSnippet}
              onDeleteSnippet={handleDeleteSnippet}
            />
          )}
        </>
      )}

      <LogStudyModal
        key={logDefaultTopic + String(logModalOpen)}
        open={logModalOpen}
        onClose={() => setLogModalOpen(false)}
        defaultPhaseId={profile?.activePhaseId || RED_TEAM_ROADMAP[0].id}
        defaultTopicTitle={logDefaultTopic}
        onSubmit={handleLogStudySession}
      />
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <RedTraceApp />
    </ErrorBoundary>
  );
}
