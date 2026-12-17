import React, { useState } from 'react';
import { X } from 'lucide-react';
import { RED_TEAM_ROADMAP } from '../data/curriculum';
import { getLocalDateKey } from '../lib/firestoreStore';
import { StudyCategory } from '../types/redtrace';

interface LogStudyModalProps {
  open: boolean;
  onClose: () => void;
  defaultPhaseId: string;
  defaultTopicTitle?: string;
  onSubmit: (input: {
    dateKey: string;
    minutes: number;
    category: StudyCategory;
    phaseId: string;
    topicTitle: string;
    summary: string;
  }) => Promise<void>;
}

export function LogStudyModal({
  open,
  onClose,
  defaultPhaseId,
  defaultTopicTitle = '',
  onSubmit,
}: LogStudyModalProps) {
  const [dateKey, setDateKey] = useState(getLocalDateKey());
  const [minutes, setMinutes] = useState(45);
  const [category, setCategory] = useState<StudyCategory>('lab');
  const [phaseId, setPhaseId] = useState(defaultPhaseId || RED_TEAM_ROADMAP[0].id);
  const [topicTitle, setTopicTitle] = useState(defaultTopicTitle);
  const [summary, setSummary] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topicTitle.trim()) {
      setError('Enter the topic or lab you practiced.');
      return;
    }
    if (minutes < 1 || minutes > 720) {
      setError('Duration must be between 1 and 720 minutes.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        dateKey,
        minutes: Number(minutes),
        category,
        phaseId,
        topicTitle: topicTitle.trim(),
        summary: summary.trim(),
      });
      setTopicTitle('');
      setSummary('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to log session.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
      <div className="w-full max-w-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-[#1F2937] flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Log Daily Study Session
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-md bg-red-500/10 border border-red-500/20 text-xs text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Date</span>
              <input
                type="date"
                value={dateKey}
                onChange={(e) => setDateKey(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-[#334155] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#DC2626]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Duration (minutes)
              </span>
              <input
                type="number"
                min={1}
                max={720}
                value={minutes}
                onChange={(e) => setMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-[#334155] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#DC2626]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Session Type
              </span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as StudyCategory)}
                className="w-full px-3 py-2 text-sm rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-[#334155] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#DC2626]"
              >
                <option value="lab">Hands-On Lab</option>
                <option value="ctf">CTF / Box Practice</option>
                <option value="theory">Theory / Reading</option>
                <option value="tooling">Debian Tooling / Scripting</option>
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Roadmap Phase
              </span>
              <select
                value={phaseId}
                onChange={(e) => setPhaseId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-[#334155] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#DC2626]"
              >
                {RED_TEAM_ROADMAP.map((phase) => (
                  <option key={phase.id} value={phase.id}>
                    0{phase.order}. {phase.title}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Topic or Lab Title
            </span>
            <input
              type="text"
              value={topicTitle}
              onChange={(e) => setTopicTitle(e.target.value)}
              placeholder="e.g. BloodHound ACL Enumeration on HTB Forest"
              maxLength={160}
              className="w-full px-3 py-2 text-sm rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-[#334155] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#DC2626]"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Key Takeaways &amp; Commands Practiced
            </span>
            <textarea
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Notes on what worked, roadblocks, or detection artifacts..."
              maxLength={1000}
              className="w-full px-3 py-2 text-sm rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-[#334155] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#DC2626]"
            />
          </label>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-md border border-slate-200 dark:border-[#334155] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#161F30] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium rounded-md bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-60 text-white transition-colors cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Session'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
