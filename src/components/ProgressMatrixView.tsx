import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { RED_TEAM_ROADMAP } from '../data/curriculum';
import { getLocalDateKey } from '../lib/firestoreStore';
import { StudyCategory, StudyLog, TopicProgress, UserProfile } from '../types/redtrace';

interface ProgressMatrixViewProps {
  isAuthenticated: boolean;
  onSignIn: () => void;
  profile: UserProfile | null;
  topicProgress: Record<string, TopicProgress>;
  studyLogs: StudyLog[];
  onOpenLogModal: () => void;
}

const CATEGORY_OPTIONS: Array<{ value: 'all' | StudyCategory; label: string }> = [
  { value: 'all', label: 'All Types' },
  { value: 'lab', label: 'Hands-On Lab' },
  { value: 'ctf', label: 'CTF / Box' },
  { value: 'theory', label: 'Theory' },
  { value: 'tooling', label: 'Tooling' },
];

export function ProgressMatrixView({
  isAuthenticated,
  onSignIn,
  profile,
  topicProgress,
  studyLogs,
  onOpenLogModal,
}: ProgressMatrixViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | StudyCategory>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Build 14-day daily cadence array
  const last14Days = Array.from({ length: 14 }, (_, idx) => {
    const d = new Date();
    d.setDate(d.getDate() - (13 - idx));
    const key = getLocalDateKey(d);
    const label = `${d.getMonth() + 1}/${d.getDate()}`;
    const minutes = studyLogs
      .filter((l) => l.dateKey === key)
      .reduce((sum, l) => sum + l.minutes, 0);
    return { key, label, minutes };
  });

  const maxDailyMinutes = Math.max(60, ...last14Days.map((d) => d.minutes));

  const filteredLogs = studyLogs.filter((log) => {
    const matchesCat = categoryFilter === 'all' || log.category === categoryFilter;
    const q = searchTerm.trim().toLowerCase();
    const matchesQuery =
      !q ||
      log.topicTitle.toLowerCase().includes(q) ||
      log.summary.toLowerCase().includes(q);
    return matchesCat && matchesQuery;
  });

  return (
    <div className="space-y-8">
      {/* 14-Day Cadence Chart */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] rounded-lg p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              14-Day Study &amp; Lab Cadence
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Current streak:{' '}
              <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                {profile?.currentStreak ?? 0} days
              </span>{' '}
              · Total logged:{' '}
              <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                {((profile?.totalMinutes ?? 0) / 60).toFixed(1)} hrs
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={() => (isAuthenticated ? onOpenLogModal() : onSignIn())}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-md bg-[#DC2626] hover:bg-[#B91C1C] text-white transition-colors whitespace-nowrap shrink-0 self-start cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Log Study Session</span>
          </button>
        </div>

        <div className="grid grid-cols-14 gap-2 items-end h-40 pt-4 border-t border-slate-200 dark:border-[#1F2937]">
          {last14Days.map((day) => {
            const pct = day.minutes > 0 ? Math.max(8, Math.round((day.minutes / maxDailyMinutes) * 100)) : 3;
            return (
              <div key={day.key} className="flex flex-col items-center justify-end h-full gap-2">
                <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {day.minutes > 0 ? `${day.minutes}m` : ''}
                </span>
                <div className="w-full flex-1 flex items-end">
                  <div
                    style={{ height: `${pct}%` }}
                    title={`${day.key}: ${day.minutes} min`}
                    className={`w-full rounded-t transition-all ${
                      day.minutes > 0
                        ? 'bg-[#DC2626]'
                        : 'bg-slate-200 dark:bg-[#1F2937]'
                    }`}
                  />
                </div>
                <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {day.label}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* 8-Pillar Red Team Skill Matrix */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-[#1F2937]">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Red Team Skill Matrix (MITRE ATT&amp;CK Domains)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Completion combines topic mastery, hands-on lab drills, and logged session hours.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1F2937] text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-[#0F1521]">
                <th className="py-3 px-6">Domain / Phase</th>
                <th className="py-3 px-4">MITRE Tactic</th>
                <th className="py-3 px-4 text-right">Topics Mastered</th>
                <th className="py-3 px-4 text-right">Labs Done</th>
                <th className="py-3 px-4 text-right">Logged Time</th>
                <th className="py-3 px-6 text-right">Confidence</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#1F2937] text-sm">
              {RED_TEAM_ROADMAP.map((phase) => {
                const mastered = phase.topics.filter(
                  (t) => topicProgress[t.id]?.status === 'mastered',
                ).length;
                const totalLabs = phase.topics.reduce((acc, t) => acc + t.labs.length, 0);
                const doneLabs = phase.topics.reduce(
                  (acc, t) => acc + (topicProgress[t.id]?.completedLabs.length || 0),
                  0,
                );
                const loggedMin = studyLogs
                  .filter((l) => l.phaseId === phase.id)
                  .reduce((acc, l) => acc + l.minutes, 0);
                const trackedTopics = phase.topics.filter((t) => topicProgress[t.id]);
                const avgConf =
                  trackedTopics.length > 0
                    ? (
                        trackedTopics.reduce(
                          (acc, t) => acc + (topicProgress[t.id]?.confidence || 3),
                          0,
                        ) / trackedTopics.length
                      ).toFixed(1)
                    : '—';

                return (
                  <tr
                    key={phase.id}
                    className="h-11 hover:bg-slate-50 dark:hover:bg-[#161F30]/60 transition-colors"
                  >
                    <td className="py-3 px-6 font-medium text-slate-900 dark:text-slate-100">
                      0{phase.order}. {phase.title}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500 dark:text-slate-400">
                      {phase.tacticCode}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {mastered}/{phase.topics.length}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {doneLabs}/{totalLabs}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {(loggedMin / 60).toFixed(1)}h
                    </td>
                    <td className="py-3 px-6 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {avgConf === '—' ? '—' : `${avgConf}/5`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Study Session Log History */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-[#1F2937] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Study Session Ledger
          </h2>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter logs..."
              className="px-3 py-1.5 text-sm rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-[#334155] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#DC2626]"
            />

            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#0B0F17] rounded-md border border-slate-200 dark:border-[#1F2937] overflow-x-auto">
              {CATEGORY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setCategoryFilter(opt.value)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    categoryFilter === opt.value
                      ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredLogs.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#1F2937] text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-[#0F1521]">
                  <th className="py-3 px-6">Date</th>
                  <th className="py-3 px-4">Topic / Drill</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Notes</th>
                  <th className="py-3 px-6 text-right">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#1F2937] text-sm">
                {filteredLogs.map((log) => (
                  <tr
                    key={log.id}
                    className="h-11 hover:bg-slate-50 dark:hover:bg-[#161F30]/60 transition-colors"
                  >
                    <td className="py-3 px-6 font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {log.dateKey}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                      {log.topicTitle}
                    </td>
                    <td className="py-3 px-4 capitalize text-xs text-slate-600 dark:text-slate-300">
                      {log.category}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400 max-w-md truncate">
                      {log.summary || '—'}
                    </td>
                    <td className="py-3 px-6 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {log.minutes} min
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {studyLogs.length === 0
                ? 'No study sessions recorded yet. Log your first lab or theory session to begin your streak.'
                : 'No study sessions match the active filter.'}
            </p>
            {studyLogs.length === 0 && (
              <button
                type="button"
                onClick={() => (isAuthenticated ? onOpenLogModal() : onSignIn())}
                className="px-4 py-2 text-xs font-medium rounded-md bg-[#DC2626] hover:bg-[#B91C1C] text-white transition-colors cursor-pointer"
              >
                Log First Entry
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
