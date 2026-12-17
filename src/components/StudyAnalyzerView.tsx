import React, { useState } from 'react';
import { CheckCircle2, Loader2, Trash2, XCircle } from 'lucide-react';
import { StudyAnalysis } from '../types/redtrace';

interface StudyAnalyzerViewProps {
  isAuthenticated: boolean;
  onSignIn: () => void;
  analyses: StudyAnalysis[];
  onAnalyzeMaterial: (input: {
    sourceType: 'text' | 'url';
    content: string;
    titleHint: string;
  }) => Promise<StudyAnalysis>;
  onSubmitQuiz: (analysis: StudyAnalysis, selectedAnswers: Record<string, number>) => Promise<StudyAnalysis>;
  onDeleteAnalysis: (analysisId: string) => Promise<void>;
}

export function StudyAnalyzerView({
  isAuthenticated,
  onSignIn,
  analyses,
  onAnalyzeMaterial,
  onSubmitQuiz,
  onDeleteAnalysis,
}: StudyAnalyzerViewProps) {
  const [sourceType, setSourceType] = useState<'text' | 'url'>('text');
  const [titleHint, setTitleHint] = useState('');
  const [content, setContent] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(analyses[0]?.id || null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [submittingQuiz, setSubmittingQuiz] = useState(false);

  const activeAnalysis = analyses.find((a) => a.id === selectedId) || analyses[0] || null;

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onSignIn();
      return;
    }
    if (content.trim().length < 10) {
      setError('Provide at least 10 characters of study notes or a valid https:// URL.');
      return;
    }

    setAnalyzing(true);
    setError(null);
    try {
      const created = await onAnalyzeMaterial({
        sourceType,
        content: content.trim(),
        titleHint: titleHint.trim(),
      });
      setSelectedId(created.id);
      setQuizAnswers({});
      setContent('');
      setTitleHint('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to analyze study material.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleQuizSubmit = async () => {
    if (!activeAnalysis) return;
    setSubmittingQuiz(true);
    setError(null);
    try {
      await onSubmitQuiz(activeAnalysis, quizAnswers);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save quiz score.');
    } finally {
      setSubmittingQuiz(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Input Form */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] rounded-lg p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Analyze Study Material &amp; Generate Knowledge Check
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Paste CTF/HTB writeups, CVE notes, terminal output, or a public blog URL for Gemini tactical breakdown.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#0B0F17] rounded-md border border-slate-200 dark:border-[#1F2937] self-start">
            <button
              type="button"
              onClick={() => setSourceType('text')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                sourceType === 'text'
                  ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Paste Text / Notes
            </button>
            <button
              type="button"
              onClick={() => setSourceType('url')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                sourceType === 'url'
                  ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Analyze URL
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-md bg-red-500/10 border border-red-500/20 text-sm text-red-600 dark:text-red-400">
            {error}
          </div>
        )}

        <form onSubmit={handleAnalyze} className="space-y-4">
          <input
            type="text"
            value={titleHint}
            onChange={(e) => setTitleHint(e.target.value)}
            placeholder="Optional title (e.g. Kerberoasting with Impacket or ADCS ESC1 Notes)"
            maxLength={160}
            className="w-full px-3.5 py-2 text-sm rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-[#334155] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#DC2626]"
          />

          {sourceType === 'url' ? (
            <input
              type="url"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="https://attack.mitre.org/techniques/T1558/003/"
              className="w-full px-3.5 py-2 text-sm font-mono rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-[#334155] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#DC2626]"
            />
          ) : (
            <textarea
              rows={5}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Paste technical writeup excerpt, terminal logs, or study notes here..."
              className="w-full px-3.5 py-2.5 text-sm rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-[#334155] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#DC2626]"
            />
          )}

          <div className="flex items-center justify-end">
            <button
              type="submit"
              disabled={analyzing}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium rounded-md bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-60 text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              {analyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Analyzing with Gemini...</span>
                </>
              ) : (
                <span>Analyze &amp; Build Quiz</span>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Saved Analyses & Active Brief */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-4 bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] rounded-lg divide-y divide-slate-200 dark:divide-[#1F2937]">
          <div className="px-5 py-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Saved Study Briefs
            </h3>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {analyses.length}
            </span>
          </div>

          {analyses.length > 0 ? (
            <div className="divide-y divide-slate-200 dark:divide-[#1F2937]">
              {analyses.map((item) => {
                const isSelected = activeAnalysis?.id === item.id;
                return (
                  <div
                    key={item.id}
                    className={`px-5 py-3.5 flex items-start justify-between gap-2 transition-colors ${
                      isSelected ? 'bg-slate-50 dark:bg-[#161F30]' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(item.id);
                        setQuizAnswers({});
                      }}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <p
                        className={`text-sm font-medium truncate ${
                          isSelected
                            ? 'text-[#DC2626] dark:text-[#EF4444]'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                        {item.sourceType.toUpperCase()} ·{' '}
                        {item.quizCompleted ? `Quiz ${item.quizScore}%` : 'Quiz pending'}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => void onDeleteAnalysis(item.id)}
                      className="p-1.5 text-slate-400 hover:text-[#DC2626] transition-colors shrink-0 cursor-pointer"
                      aria-label={`Delete ${item.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-6 text-sm text-slate-500 dark:text-slate-400">
              No study briefs analyzed yet. Submit notes or a URL above to store your first tactical breakdown.
            </div>
          )}
        </aside>

        <section className="lg:col-span-8 bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] rounded-lg">
          {activeAnalysis ? (
            <div className="divide-y divide-slate-200 dark:divide-[#1F2937]">
              <div className="p-6 space-y-2">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {activeAnalysis.mitreTechniques.join(' · ') || 'General Red Team Study'}
                </p>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                  {activeAnalysis.title}
                </h3>
                {activeAnalysis.sourceRef && (
                  <p className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                    Source: {activeAnalysis.sourceRef}
                  </p>
                )}
              </div>

              <div className="p-6 space-y-2">
                <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Attack Chain &amp; Core Mechanics
                </h4>
                <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                  {activeAnalysis.attackChainSummary}
                </p>
              </div>

              <div className="p-6 space-y-2">
                <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Debian CLI &amp; Lab Breakdown
                </h4>
                <p className="text-sm font-mono text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line bg-slate-50 dark:bg-[#0B0F17] p-4 rounded-md border border-slate-200 dark:border-[#1F2937]">
                  {activeAnalysis.cliBreakdown}
                </p>
              </div>

              <div className="p-6 space-y-2">
                <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  OpSec &amp; Detection Telemetry
                </h4>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {activeAnalysis.opsecNotes}
                </p>
              </div>

              {/* Interactive Quiz */}
              <div className="p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-base font-semibold text-slate-900 dark:text-white">
                      Retention Quiz
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Test your comprehension before logging this material as mastered.
                    </p>
                  </div>
                  {activeAnalysis.quizCompleted && (
                    <span className="text-sm font-mono tabular-nums font-semibold text-[#16A34A]">
                      Score: {activeAnalysis.quizScore}%
                    </span>
                  )}
                </div>

                <div className="space-y-5">
                  {activeAnalysis.quiz.map((q, qIdx) => {
                    const chosen = activeAnalysis.quizCompleted
                      ? q.selectedIndex
                      : quizAnswers[q.id];

                    return (
                      <div key={q.id} className="space-y-2.5">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {qIdx + 1}. {q.question}
                        </p>
                        <div className="grid grid-cols-1 gap-2">
                          {q.options.map((opt, optIdx) => {
                            const isPicked = chosen === optIdx;
                            const isRight = q.correctIndex === optIdx;

                            let optionStyle =
                              'border-slate-200 dark:border-[#334155] bg-slate-50 dark:bg-[#0B0F17] text-slate-700 dark:text-slate-300 hover:border-slate-400';

                            if (activeAnalysis.quizCompleted) {
                              if (isRight) {
                                optionStyle =
                                  'border-[#16A34A] bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
                              } else if (isPicked && !isRight) {
                                optionStyle =
                                  'border-[#DC2626] bg-red-500/10 text-red-700 dark:text-red-300';
                              }
                            } else if (isPicked) {
                              optionStyle =
                                'border-[#DC2626] bg-red-500/10 text-slate-900 dark:text-white';
                            }

                            return (
                              <button
                                key={optIdx}
                                type="button"
                                disabled={activeAnalysis.quizCompleted}
                                onClick={() =>
                                  setQuizAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                                }
                                className={`w-full text-left px-3.5 py-2.5 text-sm rounded-md border flex items-center justify-between gap-3 transition-colors cursor-pointer disabled:cursor-default ${optionStyle}`}
                              >
                                <span>{opt}</span>
                                {activeAnalysis.quizCompleted && isRight && (
                                  <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                                )}
                                {activeAnalysis.quizCompleted && isPicked && !isRight && (
                                  <XCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
                                )}
                              </button>
                            );
                          })}
                        </div>

                        {activeAnalysis.quizCompleted && (
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Explanation: {q.explanation}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>

                {!activeAnalysis.quizCompleted && (
                  <div className="pt-2 flex justify-end">
                    <button
                      type="button"
                      disabled={
                        submittingQuiz ||
                        Object.keys(quizAnswers).length < activeAnalysis.quiz.length
                      }
                      onClick={() => void handleQuizSubmit()}
                      className="px-4 py-2 text-sm font-medium rounded-md bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-white transition-colors cursor-pointer"
                    >
                      {submittingQuiz ? 'Grading...' : 'Submit Quiz & Save Score'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="p-10 text-center space-y-2">
              <p className="text-base font-medium text-slate-900 dark:text-white">
                No Study Brief Selected
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Paste study notes or a writeup URL above to generate an attack-chain breakdown and quiz.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
