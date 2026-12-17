import React, { useState } from 'react';
import { Check, CheckSquare, ChevronDown, ChevronRight, Square } from 'lucide-react';
import { RED_TEAM_ROADMAP } from '../data/curriculum';
import { RoadmapTopic, TopicProgress, TopicStatus } from '../types/redtrace';

interface RoadmapViewProps {
  isAuthenticated: boolean;
  onSignIn: () => void;
  activePhaseId: string;
  onSetActivePhase: (phaseId: string) => Promise<void>;
  topicProgress: Record<string, TopicProgress>;
  onSaveTopicProgress: (
    topic: RoadmapTopic,
    next: { status: TopicStatus; completedLabs: string[]; confidence: number; notes: string },
  ) => Promise<void>;
}

const STATUS_LABELS: Record<TopicStatus, string> = {
  not_started: 'Not Started',
  in_progress: 'In Progress',
  mastered: 'Mastered',
};

export function RoadmapView({
  isAuthenticated,
  onSignIn,
  activePhaseId,
  onSetActivePhase,
  topicProgress,
  onSaveTopicProgress,
}: RoadmapViewProps) {
  const [selectedPhaseId, setSelectedPhaseId] = useState(activePhaseId || RED_TEAM_ROADMAP[0].id);
  const [expandedTopicId, setExpandedTopicId] = useState<string | null>(
    RED_TEAM_ROADMAP[0].topics[0].id,
  );
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [savingTopicId, setSavingTopicId] = useState<string | null>(null);
  const [savedNoticeId, setSavedNoticeId] = useState<string | null>(null);

  const selectedPhase =
    RED_TEAM_ROADMAP.find((p) => p.id === selectedPhaseId) || RED_TEAM_ROADMAP[0];

  const getProgress = (topic: RoadmapTopic): TopicProgress =>
    topicProgress[topic.id] || {
      userId: '',
      topicId: topic.id,
      phaseId: topic.phaseId,
      status: 'not_started',
      completedLabs: [],
      confidence: 3,
      notes: '',
    };

  const handleStatusChange = async (topic: RoadmapTopic, status: TopicStatus) => {
    if (!isAuthenticated) {
      onSignIn();
      return;
    }
    const curr = getProgress(topic);
    setSavingTopicId(topic.id);
    try {
      await onSaveTopicProgress(topic, {
        status,
        completedLabs: curr.completedLabs,
        confidence: curr.confidence,
        notes: draftNotes[topic.id] ?? curr.notes,
      });
    } finally {
      setSavingTopicId(null);
    }
  };

  const handleToggleLab = async (topic: RoadmapTopic, labId: string) => {
    if (!isAuthenticated) {
      onSignIn();
      return;
    }
    const curr = getProgress(topic);
    const exists = curr.completedLabs.includes(labId);
    const nextLabs = exists
      ? curr.completedLabs.filter((id) => id !== labId)
      : [...curr.completedLabs, labId];

    let nextStatus = curr.status;
    if (nextLabs.length === topic.labs.length && topic.labs.length > 0) {
      nextStatus = 'mastered';
    } else if (nextLabs.length > 0 && curr.status === 'not_started') {
      nextStatus = 'in_progress';
    }

    setSavingTopicId(topic.id);
    try {
      await onSaveTopicProgress(topic, {
        status: nextStatus,
        completedLabs: nextLabs,
        confidence: curr.confidence,
        notes: draftNotes[topic.id] ?? curr.notes,
      });
    } finally {
      setSavingTopicId(null);
    }
  };

  const handleConfidenceChange = async (topic: RoadmapTopic, confidence: number) => {
    if (!isAuthenticated) {
      onSignIn();
      return;
    }
    const curr = getProgress(topic);
    setSavingTopicId(topic.id);
    try {
      await onSaveTopicProgress(topic, {
        status: curr.status,
        completedLabs: curr.completedLabs,
        confidence,
        notes: draftNotes[topic.id] ?? curr.notes,
      });
    } finally {
      setSavingTopicId(null);
    }
  };

  const handleSaveNotes = async (topic: RoadmapTopic) => {
    if (!isAuthenticated) {
      onSignIn();
      return;
    }
    const curr = getProgress(topic);
    const nextNotes = (draftNotes[topic.id] ?? curr.notes).slice(0, 2000);
    setSavingTopicId(topic.id);
    try {
      await onSaveTopicProgress(topic, {
        status: curr.status,
        completedLabs: curr.completedLabs,
        confidence: curr.confidence,
        notes: nextNotes,
      });
      setSavedNoticeId(topic.id);
      window.setTimeout(() => setSavedNoticeId((prev) => (prev === topic.id ? null : prev)), 2000);
    } finally {
      setSavingTopicId(null);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Phase Index */}
      <aside className="lg:col-span-4 bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] rounded-lg divide-y divide-slate-200 dark:divide-[#1F2937]">
        <div className="px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Operator Curriculum (8 Phases)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Select a MITRE ATT&amp;CK stage to inspect topics and labs.
          </p>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-[#1F2937]">
          {RED_TEAM_ROADMAP.map((phase) => {
            const mastered = phase.topics.filter(
              (t) => topicProgress[t.id]?.status === 'mastered',
            ).length;
            const isSelected = phase.id === selectedPhase.id;
            const isCurrentActive = phase.id === activePhaseId;

            return (
              <button
                key={phase.id}
                type="button"
                onClick={() => {
                  setSelectedPhaseId(phase.id);
                  setExpandedTopicId(phase.topics[0]?.id || null);
                }}
                className={`w-full text-left px-5 py-3.5 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-slate-50 dark:bg-[#161F30]'
                    : 'hover:bg-slate-50/60 dark:hover:bg-[#161F30]/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono">{phase.tacticCode}</span>
                  <span className="font-mono tabular-nums">
                    {mastered}/{phase.topics.length}
                  </span>
                </div>
                <p
                  className={`text-sm font-medium mt-1 ${
                    isSelected
                      ? 'text-[#DC2626] dark:text-[#EF4444]'
                      : 'text-slate-900 dark:text-slate-100'
                  }`}
                >
                  0{phase.order}. {phase.title}
                </p>
                {isCurrentActive && (
                  <p className="text-xs text-[#16A34A] mt-0.5 font-medium">Active focus phase</p>
                )}
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right Phase Detail & Topic Checklists */}
      <section className="lg:col-span-8 bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] rounded-lg">
        <div className="p-6 border-b border-slate-200 dark:border-[#1F2937] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
              Phase 0{selectedPhase.order} · {selectedPhase.tacticCode}
            </p>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              {selectedPhase.title}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {selectedPhase.description}
            </p>
          </div>

          {isAuthenticated && activePhaseId !== selectedPhase.id && (
            <button
              type="button"
              onClick={() => void onSetActivePhase(selectedPhase.id)}
              className="px-3.5 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-[#334155] text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E293B] transition-colors whitespace-nowrap shrink-0 self-start cursor-pointer"
            >
              Set as Active Phase
            </button>
          )}
        </div>

        <div className="divide-y divide-slate-200 dark:divide-[#1F2937]">
          {selectedPhase.topics.map((topic) => {
            const progress = getProgress(topic);
            const isExpanded = expandedTopicId === topic.id;
            const completedCount = progress.completedLabs.length;
            const currentNotes = draftNotes[topic.id] ?? progress.notes;

            return (
              <div key={topic.id} className="p-6">
                <button
                  type="button"
                  onClick={() => setExpandedTopicId(isExpanded ? null : topic.id)}
                  className="w-full text-left flex items-start justify-between gap-4 cursor-pointer"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono">{topic.mitreId}</span>
                      <span aria-hidden="true">·</span>
                      <span>{topic.tactic}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{topic.estimatedHours} hrs est.</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-medium ${
                          progress.status === 'mastered'
                            ? 'text-[#16A34A]'
                            : progress.status === 'in_progress'
                              ? 'text-[#D97706]'
                              : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {STATUS_LABELS[progress.status]}
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                      {topic.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 pt-1">
                    <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {completedCount}/{topic.labs.length} labs
                    </span>
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                </button>

                {isExpanded && (
                  <div className="mt-5 pt-5 border-t border-slate-200 dark:border-[#1F2937] space-y-6">
                    <div className="space-y-2">
                      <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                        {topic.summary}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Core concepts: {topic.keyConcepts.join(' · ')}
                      </p>
                    </div>

                    {/* Status & Confidence Controls */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1.5">
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
                          Topic Mastery Status
                        </span>
                        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#0B0F17] rounded-md border border-slate-200 dark:border-[#1F2937]">
                          {(['not_started', 'in_progress', 'mastered'] as TopicStatus[]).map((st) => (
                            <button
                              key={st}
                              type="button"
                              disabled={savingTopicId === topic.id}
                              onClick={() => void handleStatusChange(topic, st)}
                              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                                progress.status === st
                                  ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white'
                                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                              }`}
                            >
                              {STATUS_LABELS[st]}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
                          Operator Confidence (1–5)
                        </span>
                        <div className="inline-flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((score) => (
                            <button
                              key={score}
                              type="button"
                              disabled={savingTopicId === topic.id}
                              onClick={() => void handleConfidenceChange(topic, score)}
                              className={`w-8 h-8 text-xs font-mono tabular-nums font-medium rounded-md border transition-colors cursor-pointer ${
                                progress.confidence === score
                                  ? 'bg-[#DC2626] border-[#DC2626] text-white'
                                  : 'bg-slate-50 dark:bg-[#0B0F17] border-slate-200 dark:border-[#334155] text-slate-700 dark:text-slate-300 hover:border-slate-400'
                              }`}
                            >
                              {score}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Hands-on Debian Lab Checklist */}
                    <div className="space-y-3">
                      <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Hands-On Lab Checklist
                      </h4>
                      <div className="divide-y divide-slate-200 dark:divide-[#1F2937] border border-slate-200 dark:border-[#1F2937] rounded-md bg-slate-50/50 dark:bg-[#0B0F17]">
                        {topic.labs.map((lab) => {
                          const done = progress.completedLabs.includes(lab.id);
                          return (
                            <div key={lab.id} className="p-3.5 flex items-start gap-3">
                              <button
                                type="button"
                                disabled={savingTopicId === topic.id}
                                onClick={() => void handleToggleLab(topic, lab.id)}
                                className="mt-0.5 text-slate-400 hover:text-[#DC2626] transition-colors shrink-0 cursor-pointer"
                                aria-label={done ? `Uncheck ${lab.label}` : `Check ${lab.label}`}
                              >
                                {done ? (
                                  <CheckSquare className="w-4 h-4 text-[#16A34A]" />
                                ) : (
                                  <Square className="w-4 h-4" />
                                )}
                              </button>
                              <div className="min-w-0 space-y-1">
                                <p
                                  className={`text-sm ${
                                    done
                                      ? 'line-through text-slate-400 dark:text-slate-500'
                                      : 'text-slate-800 dark:text-slate-200'
                                  }`}
                                >
                                  {lab.label}
                                </p>
                                <p className="text-xs font-mono text-slate-500 dark:text-slate-400 break-all">
                                  {lab.debianHint}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Operator Notes */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor={`notes-${topic.id}`}
                          className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                        >
                          Personal Lab Notes
                        </label>
                        {savedNoticeId === topic.id && (
                          <span className="inline-flex items-center gap-1 text-xs text-[#16A34A]">
                            <Check className="w-3.5 h-3.5" />
                            Saved to cloud
                          </span>
                        )}
                      </div>
                      <textarea
                        id={`notes-${topic.id}`}
                        rows={3}
                        maxLength={2000}
                        value={currentNotes}
                        onChange={(e) =>
                          setDraftNotes((prev) => ({ ...prev, [topic.id]: e.target.value }))
                        }
                        placeholder="Record flags, edge cases, or mistakes from your Debian lab..."
                        className="w-full px-3 py-2 text-sm rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-[#334155] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#DC2626]"
                      />
                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={savingTopicId === topic.id}
                          onClick={() => void handleSaveNotes(topic)}
                          className="px-3.5 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-[#334155] text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E293B] transition-colors cursor-pointer"
                        >
                          {savingTopicId === topic.id ? 'Saving...' : 'Save Notes'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
