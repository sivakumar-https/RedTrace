import React, { useState } from 'react';
import { ArrowRight, CheckSquare, Loader2, RefreshCw, Square, Terminal } from 'lucide-react';
import { RED_TEAM_ROADMAP } from '../data/curriculum';
import {
  DailyLead,
  DailyLeadSet,
  StudyAnalysis,
  StudyLog,
  TopicProgress,
  UserProfile,
  WorkspaceTab,
} from '../types/redtrace';

interface CommandOverviewProps {
  isAuthenticated: boolean;
  onSignIn: () => void;
  profile: UserProfile | null;
  topicProgress: Record<string, TopicProgress>;
  studyLogs: StudyLog[];
  todayLeads: DailyLeadSet | null;
  studyAnalyses: StudyAnalysis[];
  onGenerateLeads: (operatorFocus: string) => Promise<void>;
  onToggleLead: (leadId: string) => Promise<void>;
  onNavigate: (tab: WorkspaceTab) => void;
  onQuickLogFromLead: (lead: DailyLead) => void;
  generatingLeads: boolean;
  leadsError: string | null;
}

export function CommandOverview({
  isAuthenticated,
  onSignIn,
  profile,
  topicProgress,
  studyLogs,
  todayLeads,
  studyAnalyses,
  onGenerateLeads,
  onToggleLead,
  onNavigate,
  onQuickLogFromLead,
  generatingLeads,
  leadsError,
}: CommandOverviewProps) {
  const [focusNote, setFocusNote] = useState('');
  const [imgError, setImgError] = useState(false);

  const allTopics = RED_TEAM_ROADMAP.flatMap((p) => p.topics);
  const masteredCount = allTopics.filter((t) => topicProgress[t.id]?.status === 'mastered').length;
  const inProgressCount = allTopics.filter((t) => topicProgress[t.id]?.status === 'in_progress').length;
  const totalLabs = allTopics.reduce((acc, t) => acc + t.labs.length, 0);
  const completedLabsCount = allTopics.reduce(
    (acc, t) => acc + (topicProgress[t.id]?.completedLabs.length || 0),
    0,
  );

  const activePhase =
    RED_TEAM_ROADMAP.find((p) => p.id === profile?.activePhaseId) || RED_TEAM_ROADMAP[0];

  const last7Minutes = studyLogs
    .filter((l) => Date.now() - l.createdAtMs <= 7 * 86400 * 1000)
    .reduce((sum, l) => sum + l.minutes, 0);

  if (!isAuthenticated) {
    return (
      <div className="space-y-8">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] rounded-lg overflow-hidden items-stretch">
          <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Debian Linux Workstation · MITRE ATT&amp;CK Zero-to-Mastery · Cloud Synced
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
                Master Red Team Operations with Structured Daily Leads
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                Track every MITRE ATT&amp;CK phase from Debian foundations to Active Directory and C2 operations. Analyze writeups with free-tier Gemini AI, test your retention with quizzes, and sync your daily streak across devices.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onSignIn}
                className="px-5 py-2.5 text-sm font-medium rounded-md bg-[#DC2626] hover:bg-[#B91C1C] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign in with Google to Sync Progress
              </button>
              <button
                type="button"
                onClick={() => onNavigate('roadmap')}
                className="px-4 py-2.5 text-sm font-medium rounded-md border border-slate-300 dark:border-[#334155] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#161F30] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Preview 8-Phase Roadmap
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[240px] bg-[#0B0F17]">
            {!imgError ? (
              <img
                src="/src/assets/images/red_team_workstation_1797517649246.jpg"
                alt="Minimalist Debian Linux ThinkPad workstation for Red Team training"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover lg:h-full"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-slate-400">
                <Terminal className="w-10 h-10 mb-3 text-[#DC2626]" />
                <span className="text-sm font-medium">Debian Operator Workstation</span>
              </div>
            )}
          </div>
        </section>

        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] rounded-lg p-5 space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">Curriculum Scope</p>
            <p className="text-xl font-semibold tabular-nums text-slate-900 dark:text-white">
              8 Phases · {allTopics.length} Topics
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Mapped to MITRE ATT&amp;CK tactics
            </p>
          </div>
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] rounded-lg p-5 space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">Hands-On Labs</p>
            <p className="text-xl font-semibold tabular-nums text-slate-900 dark:text-white">
              {totalLabs} Practical Drills
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tailored for Ubuntu &amp; Debian hosts
            </p>
          </div>
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] rounded-lg p-5 space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">AI Study Mentor</p>
            <p className="text-xl font-semibold text-slate-900 dark:text-white">
              Daily Leads &amp; Quizzes
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Free-tier Gemini analysis engine
            </p>
          </div>
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] rounded-lg p-5 space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">Cloud Persistence</p>
            <p className="text-xl font-semibold text-slate-900 dark:text-white">
              Cross-Device Sync
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Protected by per-user Firestore rules
            </p>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] rounded-lg p-5 space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">Daily Streak</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {profile?.currentStreak ?? 0} days
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Best: {profile?.longestStreak ?? 0} days
          </p>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] rounded-lg p-5 space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">Weekly Lab Cadence</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {(last7Minutes / 60).toFixed(1)} hrs
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {last7Minutes} min in last 7 days
          </p>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] rounded-lg p-5 space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">Roadmap Mastery</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {masteredCount}/{allTopics.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {inProgressCount} active · {completedLabsCount}/{totalLabs} labs
          </p>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] rounded-lg p-5 space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">Active Phase</p>
          <p className="text-base font-semibold text-slate-900 dark:text-white truncate">
            0{activePhase.order}. {activePhase.title}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('roadmap')}
            className="text-xs font-medium text-[#DC2626] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Open phase</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </section>

      {/* AI Daily Study Leads Panel */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] rounded-lg">
        <div className="p-6 border-b border-slate-200 dark:border-[#1F2937] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              AI Daily Study Leads
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Generated from your active roadmap phase, logged sessions, and recent quiz gaps using Gemini.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <input
              type="text"
              value={focusNote}
              onChange={(e) => setFocusNote(e.target.value)}
              placeholder="Optional focus (e.g. Kerberoasting or 60m limit)"
              maxLength={200}
              className="px-3 py-2 text-sm rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-[#334155] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#DC2626] sm:w-72"
            />
            <button
              type="button"
              disabled={generatingLeads}
              onClick={() => void onGenerateLeads(focusNote)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-md bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-60 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {generatingLeads ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Generating Leads...</span>
                </>
              ) : (
                <>
                  <RefreshCw className="w-4 h-4" />
                  <span>{todayLeads ? 'Refresh Today’s Leads' : 'Generate Today’s Leads'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {leadsError && (
          <div className="px-6 py-3 bg-red-500/10 border-b border-red-500/20 text-sm text-red-600 dark:text-red-400">
            {leadsError}
          </div>
        )}

        {todayLeads ? (
          <div className="divide-y divide-slate-200 dark:divide-[#1F2937]">
            <div className="px-6 py-4 bg-slate-50/70 dark:bg-[#0F1521]">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Priority Focus Diagnosis · {todayLeads.dateKey}
              </p>
              <p className="text-sm text-slate-800 dark:text-slate-200">{todayLeads.focusGap}</p>
            </div>

            {todayLeads.leads.map((lead) => (
              <div
                key={lead.id}
                className="px-6 py-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-slate-50/60 dark:hover:bg-[#161F30]/50 transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => void onToggleLead(lead.id)}
                    className="mt-0.5 text-slate-400 hover:text-[#DC2626] transition-colors shrink-0 cursor-pointer"
                    aria-label={lead.completed ? `Mark ${lead.title} incomplete` : `Mark ${lead.title} complete`}
                  >
                    {lead.completed ? (
                      <CheckSquare className="w-5 h-5 text-[#16A34A]" />
                    ) : (
                      <Square className="w-5 h-5" />
                    )}
                  </button>

                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-slate-700 dark:text-slate-300">{lead.tactic}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{lead.estimatedMinutes} min</span>
                      <span aria-hidden="true">·</span>
                      <span className={lead.completed ? 'text-[#16A34A] font-medium' : 'text-[#D97706] font-medium'}>
                        {lead.completed ? 'Completed' : 'Pending'}
                      </span>
                    </div>
                    <h3
                      className={`text-base font-semibold ${
                        lead.completed
                          ? 'line-through text-slate-400 dark:text-slate-500'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {lead.title}
                    </h3>
                    <p className="text-sm text-slate-700 dark:text-slate-300">{lead.labTask}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{lead.rationale}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onQuickLogFromLead(lead)}
                  className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-[#334155] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E293B] transition-colors whitespace-nowrap shrink-0 self-start cursor-pointer"
                >
                  Log Drill
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
              No study leads generated for today yet. Generate a tailored briefing based on your current phase and quiz performance.
            </p>
            <button
              type="button"
              disabled={generatingLeads}
              onClick={() => void onGenerateLeads(focusNote)}
              className="px-4 py-2 text-sm font-medium rounded-md bg-[#DC2626] hover:bg-[#B91C1C] text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              Generate Today’s Leads
            </button>
          </div>
        )}
      </section>

      {/* Recent Activity & Analyzed Briefs Split */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] rounded-lg">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-[#1F2937] flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Recent Study Sessions
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('progress')}
              className="text-xs font-medium text-[#DC2626] hover:underline whitespace-nowrap cursor-pointer"
            >
              View all logs
            </button>
          </div>

          {studyLogs.length > 0 ? (
            <div className="divide-y divide-slate-200 dark:divide-[#1F2937]">
              {studyLogs.slice(0, 5).map((log) => (
                <div key={log.id} className="px-6 py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {log.topicTitle}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono tabular-nums">{log.dateKey}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span className="capitalize">{log.category}</span>
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums font-medium text-slate-700 dark:text-slate-300 shrink-0">
                    {log.minutes} min
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="px-6 py-8 text-sm text-slate-500 dark:text-slate-400">
              No sessions logged yet. Click Log Session in the top bar after completing a drill.
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] rounded-lg">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-[#1F2937] flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Recent Analyzed Materials
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('analyzer')}
              className="text-xs font-medium text-[#DC2626] hover:underline whitespace-nowrap cursor-pointer"
            >
              Analyze material
            </button>
          </div>

          {studyAnalyses.length > 0 ? (
            <div className="divide-y divide-slate-200 dark:divide-[#1F2937]">
              {studyAnalyses.slice(0, 5).map((item) => (
                <div key={item.id} className="px-6 py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {item.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {item.mitreTechniques.slice(0, 2).join(' · ') || 'General Red Team Brief'}
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums font-medium shrink-0 text-slate-700 dark:text-slate-300">
                    {item.quizCompleted ? `${item.quizScore}%` : 'Quiz pending'}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="px-6 py-8 text-sm text-slate-500 dark:text-slate-400">
              Paste a writeup, CVE note, or study URL in Study Analyzer to generate structured takeaways and quizzes.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
