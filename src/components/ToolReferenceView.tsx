import React, { useState } from 'react';
import { Check, Copy, Loader2, Sparkles, Trash2 } from 'lucide-react';
import { RED_TEAM_ROADMAP, TOOL_COMMANDS } from '../data/curriculum';
import { SavedSnippet, ToolCommand } from '../types/redtrace';

interface ToolReferenceViewProps {
  isAuthenticated: boolean;
  onSignIn: () => void;
  savedSnippets: SavedSnippet[];
  onSaveSnippet: (input: {
    tool: string;
    phaseId: string;
    title: string;
    command: string;
    notes: string;
  }) => Promise<SavedSnippet>;
  onDeleteSnippet: (snippetId: string) => Promise<void>;
}

interface AdaptedResult {
  adaptedCommand: string;
  flagBreakdown: Array<{ flag: string; meaning: string }>;
  debianNotes: string;
  opsecWarning: string;
}

export function ToolReferenceView({
  isAuthenticated,
  onSignIn,
  savedSnippets,
  onSaveSnippet,
  onDeleteSnippet,
}: ToolReferenceViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [phaseFilter, setPhaseFilter] = useState<string>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeCmd, setActiveCmd] = useState<ToolCommand | null>(null);
  const [adaptContext, setAdaptContext] = useState('');
  const [adapting, setAdapting] = useState(false);
  const [adaptError, setAdaptError] = useState<string | null>(null);
  const [adaptedResult, setAdaptedResult] = useState<AdaptedResult | null>(null);
  const [savingAdapted, setSavingAdapted] = useState(false);

  const filteredCommands = TOOL_COMMANDS.filter((item) => {
    const matchesPhase = phaseFilter === 'all' || item.phaseId === phaseFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.tool.toLowerCase().includes(q) ||
      item.title.toLowerCase().includes(q) ||
      item.command.toLowerCase().includes(q) ||
      item.mitreId.toLowerCase().includes(q);
    return matchesPhase && matchesSearch;
  });

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  const handleAdapt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCmd) return;
    setAdapting(true);
    setAdaptError(null);
    setAdaptedResult(null);

    try {
      const res = await fetch('/api/ai/adapt-command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tool: activeCmd.tool,
          baseCommand: activeCmd.command,
          contextNote: adaptContext.trim() || 'Explain each flag and provide a clean Debian lab variation.',
          targetEnvironment: 'Ubuntu/Debian Linux Workstation (Authorized Lab)',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to adapt command.');
      }
      setAdaptedResult(data as AdaptedResult);
    } catch (err) {
      setAdaptError(err instanceof Error ? err.message : 'Failed to adapt command.');
    } finally {
      setAdapting(false);
    }
  };

  const handleSaveAdapted = async () => {
    if (!activeCmd || !adaptedResult) return;
    if (!isAuthenticated) {
      onSignIn();
      return;
    }
    setSavingAdapted(true);
    try {
      await onSaveSnippet({
        tool: activeCmd.tool,
        phaseId: activeCmd.phaseId,
        title: `${activeCmd.tool}: ${adaptContext.trim().slice(0, 80) || activeCmd.title}`,
        command: adaptedResult.adaptedCommand,
        notes: `${adaptedResult.debianNotes} OpSec: ${adaptedResult.opsecWarning}`.slice(0, 1400),
      });
      setActiveCmd(null);
      setAdaptedResult(null);
      setAdaptContext('');
    } finally {
      setSavingAdapted(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Search & Phase Filter */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] rounded-lg p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Debian Operator Command &amp; Payload Reference
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Curated CLI workflows with Debian installation hints, OpSec footprints, and AI flag explanations.
            </p>
          </div>

          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tool, flag, or MITRE ID..."
            className="px-3.5 py-2 text-sm rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-[#334155] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#DC2626] lg:w-72"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-200 dark:border-[#1F2937]">
          <button
            type="button"
            onClick={() => setPhaseFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              phaseFilter === 'all'
                ? 'bg-slate-900 text-white dark:bg-[#1E293B] dark:text-white'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#161F30]'
            }`}
          >
            All Phases
          </button>
          {RED_TEAM_ROADMAP.filter((p) =>
            TOOL_COMMANDS.some((cmd) => cmd.phaseId === p.id),
          ).map((phase) => (
            <button
              key={phase.id}
              type="button"
              onClick={() => setPhaseFilter(phase.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                phaseFilter === phase.id
                  ? 'bg-slate-900 text-white dark:bg-[#1E293B] dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#161F30]'
              }`}
            >
              0{phase.order}. {phase.title.split('&')[0].trim()}
            </button>
          ))}
        </div>
      </section>

      {/* AI Command Adapter Drawer/Panel */}
      {activeCmd && (
        <section className="bg-white dark:bg-[#111827] border border-[#DC2626]/50 rounded-lg p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-mono text-[#DC2626]">
                AI Command Instructor · {activeCmd.tool}
              </p>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Explain or Adapt: {activeCmd.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveCmd(null);
                setAdaptedResult(null);
                setAdaptError(null);
              }}
              className="px-3 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-[#334155] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#161F30] cursor-pointer"
            >
              Close
            </button>
          </div>

          <form onSubmit={handleAdapt} className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={adaptContext}
              onChange={(e) => setAdaptContext(e.target.value)}
              placeholder="Describe your lab scenario (e.g. route via proxychains or target port 8443)"
              maxLength={350}
              className="flex-1 px-3.5 py-2 text-sm rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-[#334155] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#DC2626]"
            />
            <button
              type="submit"
              disabled={adapting}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-md bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-60 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {adapting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Adapting...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Explain &amp; Adapt</span>
                </>
              )}
            </button>
          </form>

          {adaptError && (
            <div className="p-3 rounded-md bg-red-500/10 border border-red-500/20 text-sm text-red-600 dark:text-red-400">
              {adaptError}
            </div>
          )}

          {adaptedResult && (
            <div className="pt-4 border-t border-slate-200 dark:border-[#1F2937] space-y-4">
              <div className="p-4 rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-[#1F2937] flex items-start justify-between gap-4">
                <code className="text-xs sm:text-sm font-mono text-slate-900 dark:text-slate-100 break-all">
                  {adaptedResult.adaptedCommand}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopy('adapted', adaptedResult.adaptedCommand)}
                  className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white shrink-0 cursor-pointer"
                  aria-label="Copy adapted command"
                >
                  {copiedId === 'adapted' ? (
                    <Check className="w-4 h-4 text-[#16A34A]" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Flag Breakdown
                  </p>
                  <ul className="space-y-1.5">
                    {adaptedResult.flagBreakdown.map((item, i) => (
                      <li key={i} className="text-xs text-slate-700 dark:text-slate-300">
                        <code className="font-mono text-[#DC2626] dark:text-[#EF4444]">
                          {item.flag}
                        </code>{' '}
                        — {item.meaning}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
                  <div>
                    <p className="font-semibold text-slate-500 dark:text-slate-400 mb-1">
                      Debian Workstation Notes
                    </p>
                    <p>{adaptedResult.debianNotes}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-500 dark:text-slate-400 mb-1">
                      OpSec Consideration
                    </p>
                    <p>{adaptedResult.opsecWarning}</p>
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={savingAdapted}
                  onClick={() => void handleSaveAdapted()}
                  className="px-4 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-[#334155] text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E293B] transition-colors cursor-pointer"
                >
                  {savingAdapted ? 'Saving...' : 'Save to My Snippets'}
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Command Reference List */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] rounded-lg divide-y divide-slate-200 dark:divide-[#1F2937]">
        {filteredCommands.map((cmd) => (
          <div key={cmd.id} className="p-6 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {cmd.tool}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{cmd.phaseLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{cmd.mitreId}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`font-medium ${
                      cmd.opsecLevel === 'Low Noise'
                        ? 'text-[#16A34A]'
                        : cmd.opsecLevel === 'Moderate'
                          ? 'text-[#D97706]'
                          : 'text-[#DC2626]'
                    }`}
                  >
                    OpSec: {cmd.opsecLevel}
                  </span>
                </div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  {cmd.title}
                </h3>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setActiveCmd(cmd);
                    setAdaptedResult(null);
                    setAdaptError(null);
                  }}
                  className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-[#334155] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E293B] transition-colors whitespace-nowrap cursor-pointer"
                >
                  Adapt with AI
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopy(cmd.id, cmd.command)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-slate-900 dark:bg-[#1E293B] text-white hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {copiedId === cmd.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <pre className="p-3.5 rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-[#1F2937] text-xs font-mono text-slate-900 dark:text-slate-100 overflow-x-auto">
              <code>{cmd.command}</code>
            </pre>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <p>{cmd.notes}</p>
              <p className="font-mono shrink-0">Install: {cmd.debianInstall}</p>
            </div>
          </div>
        ))}
      </section>

      {/* User Saved Snippets */}
      {isAuthenticated && (
        <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] rounded-lg">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-[#1F2937] flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              My Saved Command Adaptations
            </h3>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {savedSnippets.length}
            </span>
          </div>

          {savedSnippets.length > 0 ? (
            <div className="divide-y divide-slate-200 dark:divide-[#1F2937]">
              {savedSnippets.map((snippet) => (
                <div key={snippet.id} className="p-6 space-y-2.5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{snippet.tool}</p>
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {snippet.title}
                      </h4>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleCopy(snippet.id, snippet.command)}
                        className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
                        aria-label="Copy saved snippet"
                      >
                        {copiedId === snippet.id ? (
                          <Check className="w-4 h-4 text-[#16A34A]" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteSnippet(snippet.id)}
                        className="p-1.5 text-slate-400 hover:text-[#DC2626] cursor-pointer"
                        aria-label="Delete saved snippet"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <pre className="p-3 rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-[#1F2937] text-xs font-mono text-slate-900 dark:text-slate-100 overflow-x-auto">
                    <code>{snippet.command}</code>
                  </pre>
                  {snippet.notes && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">{snippet.notes}</p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="px-6 py-8 text-sm text-slate-500 dark:text-slate-400">
              Click Adapt with AI on any command above and save tailored Debian lab variations to your cloud profile.
            </div>
          )}
        </section>
      )}
    </div>
  );
}
