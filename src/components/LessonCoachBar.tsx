import React, { useMemo, useState } from 'react';
import { Award, BookOpen, CheckCircle2, ChevronDown, ChevronRight, ChevronUp, HelpCircle, RotateCcw, Sparkles } from 'lucide-react';
import { CURRICULUM } from '../data/curriculum';
import { getChapterGuideByModuleId, getTermById } from '../data/glossary';
import { LessonModule, LessonStep, StepEvaluation } from '../types/dj';

interface LessonCoachBarProps {
  moduleIndex: number;
  stepIndex: number;
  completedModuleIds: string[];
  currentModule: LessonModule;
  currentStep: LessonStep;
  evaluation: StepEvaluation;
  holdProgress: number; // 0..1 when step requires holding
  stepPassed: boolean;
  moduleComplete: boolean;
  allModulesComplete: boolean;
  totalXp: number;
  onSelectModule: (index: number) => void;
  onNextStep: () => void;
  onResetModule: () => void;
  onSwitchToSandbox: () => void;
  onOpenGuide: (tab: 'roadmap' | 'glossary', termId?: string) => void;
}

function getRankTitle(completedCount: number): string {
  if (completedCount >= 8) return 'Headliner Hero';
  if (completedCount >= 6) return 'Resident DJ';
  if (completedCount >= 4) return 'Club Pro';
  if (completedCount >= 2) return 'Club Opener';
  if (completedCount >= 1) return 'Warm-Up Selector';
  return 'Bedroom Rookie';
}

export const LessonCoachBar: React.FC<LessonCoachBarProps> = ({
  moduleIndex,
  stepIndex,
  completedModuleIds,
  currentModule,
  currentStep,
  evaluation,
  holdProgress,
  stepPassed,
  moduleComplete,
  allModulesComplete,
  totalXp,
  onSelectModule,
  onNextStep,
  onResetModule,
  onSwitchToSandbox,
  onOpenGuide
}) => {
  const [showHint, setShowHint] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const [mobileCollapsed, setMobileCollapsed] = useState(false);

  const chapterGuide = useMemo(() => getChapterGuideByModuleId(currentModule.id), [currentModule.id]);
  const chapterTerms = useMemo(
    () =>
      (chapterGuide?.termIds || [])
        .map((id) => getTermById(id))
        .filter((t): t is NonNullable<typeof t> => Boolean(t)),
    [chapterGuide]
  );

  const rank = getRankTitle(completedModuleIds.length);
  const needsHold = (currentStep.holdSeconds || 0) > 0;
  const effectivePct = needsHold && evaluation.completed ? Math.round(holdProgress * 100) : evaluation.progressPct;

  return (
    <section
      aria-label="Interactive DJ Academy Lesson Coach"
      className="rounded-2xl sm:rounded-xl border border-[#222836] bg-[#131720] overflow-hidden"
    >
      {/* Module Strip Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-3 sm:px-4 py-2 border-b border-[#1E2432] bg-[#0D1017]">
        <div className="flex items-center gap-1 overflow-x-auto max-w-full pb-0.5 sm:pb-0">
          {CURRICULUM.map((mod, idx) => {
            const isCurrent = idx === moduleIndex;
            const isDone = completedModuleIds.includes(mod.id);
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => {
                  setShowHint(false);
                  onSelectModule(idx);
                }}
                className={`min-h-[38px] sm:min-h-0 px-3 sm:px-2.5 py-1.5 rounded-lg sm:rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                  isCurrent
                    ? 'bg-[#1D2434] text-white border border-[#34405A]'
                    : isDone
                    ? 'text-emerald-300/90 hover:bg-[#161B27]'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-[#161B27]'
                }`}
              >
                <span className="font-mono text-[11px] opacity-75">{mod.number}.</span>
                <span>{mod.skillArea}</span>
                {isDone && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
              </button>
            );
          })}
        </div>

        {/* Unboxed Progress Metadata + Guide & Mobile Collapse */}
        <div className="flex items-center justify-between sm:justify-end gap-2.5 w-full sm:w-auto text-[11px] sm:text-xs text-slate-400 whitespace-nowrap shrink-0">
          <div className="flex items-center gap-2">
            <span className="font-medium text-slate-200">{rank}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-amber-400 tabular-nums">{totalXp} XP</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {completedModuleIds.length}/{CURRICULUM.length}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenGuide('roadmap')}
              className="min-h-[34px] sm:min-h-0 px-2.5 py-1 rounded-lg sm:rounded-md border border-[#262E42] bg-[#141925] text-[11px] font-medium text-sky-300 hover:text-white hover:border-sky-400/60 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>01–08 Guide</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileCollapsed((c) => !c)}
              aria-label={mobileCollapsed ? 'Expand lesson coach' : 'Collapse lesson coach'}
              className="sm:hidden min-h-[34px] px-2 py-1 rounded-lg border border-[#262E42] bg-[#141925] text-[11px] text-slate-300 flex items-center gap-1 cursor-pointer"
            >
              <span>{mobileCollapsed ? 'Coach' : 'Hide'}</span>
              {mobileCollapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Active Coaching Panel */}
      {allModulesComplete && moduleComplete ? (
        <div className="px-4 sm:px-5 py-4 flex flex-wrap items-center justify-between gap-4 bg-[#10191C]">
          <div className="flex items-start gap-3">
            <Award className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                Zero to Hero Complete — Headliner Rank Unlocked
              </h2>
              <p className="mt-0.5 text-sm text-slate-300 max-w-2xl">
                You nailed deck transport, BPM pitch matching, beat-grid alignment, bass-swap EQ, looping, live Beat FX, and sampler drops. Jump into Free Sandbox to mix all 10 studio grooves or record your own live set.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
            <button
              type="button"
              onClick={onResetModule}
              className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 px-3.5 py-2 rounded-xl sm:rounded-lg border border-[#2C354A] text-xs font-medium text-slate-300 hover:text-white hover:border-slate-500 transition-colors cursor-pointer whitespace-nowrap"
            >
              Replay Challenge
            </button>
            <button
              type="button"
              onClick={onSwitchToSandbox}
              className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 px-4 py-2 rounded-xl sm:rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold hover:bg-emerald-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              Enter Free Sandbox
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Compact 1-line mobile strip when user collapses Coach Bar */}
          {mobileCollapsed && (
            <div className="sm:hidden px-3.5 py-2.5 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setMobileCollapsed(false)}
                className="min-w-0 flex-1 text-left cursor-pointer"
              >
                <div className="text-xs font-semibold text-slate-100 truncate">
                  {currentModule.number}: {currentStep.title}
                </div>
                <div className="text-[11px] font-mono text-slate-400 truncate">
                  {evaluation.progressLabel} ·{' '}
                  <span className={stepPassed ? 'text-emerald-400 font-semibold' : 'text-amber-300'}>
                    {stepPassed ? 'PASS' : evaluation.statusText}
                  </span>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowHint(false);
                  onNextStep();
                }}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 cursor-pointer ${
                  stepPassed
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-[#1D2434] text-slate-300 border border-[#303B54]'
                }`}
              >
                {stepPassed ? 'Next' : 'Skip'}
              </button>
            </div>
          )}

          <div
            className={`${
              mobileCollapsed ? 'hidden sm:flex' : 'flex'
            } px-4 sm:px-5 py-3 sm:py-3.5 flex-col lg:flex-row lg:items-center justify-between gap-3.5 sm:gap-4`}
          >
          {/* Left: Step Instruction */}
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
              <span className="font-mono text-sky-400 font-semibold">
                {currentModule.number}: {currentModule.title}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">
                Step {stepIndex + 1}/{currentModule.steps.length}
              </span>
              <span className="hidden sm:inline" aria-hidden="true">·</span>
              <span className="hidden sm:inline">{currentModule.difficulty}</span>
            </div>

            <h2 className="mt-1 font-display text-base sm:text-[17px] font-semibold text-slate-100 leading-snug">
              <span className="font-mono text-sky-400 mr-1.5 tabular-nums">
                {currentModule.number}.{stepIndex + 1}
              </span>
              {currentStep.title}
            </h2>
            <p className="mt-0.5 text-[13px] text-slate-300 leading-relaxed max-w-3xl">
              {currentStep.instruction}
            </p>

            {/* Quick Inline Terminology Access for Active Chapter */}
            {chapterTerms.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                <button
                  type="button"
                  onClick={() => setShowTerms((v) => !v)}
                  className="text-sky-400 hover:text-sky-300 font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>{showTerms ? 'Hide Lesson Terms' : `Lesson Terms (${chapterTerms.length})`}</span>
                </button>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-400">
                  {chapterTerms.map((term, i) => (
                    <React.Fragment key={term.id}>
                      {i > 0 && <span aria-hidden="true" className="text-slate-600">/</span>}
                      <button
                        type="button"
                        onClick={() => onOpenGuide('glossary', term.id)}
                        className="hover:text-sky-300 underline decoration-slate-700 hover:decoration-sky-400 underline-offset-2 transition-colors cursor-pointer"
                      >
                        {term.term.split('(')[0].trim()}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
              </div>
            )}

            {showTerms && chapterTerms.length > 0 && (
              <div className="mt-2.5 pt-2.5 border-t border-[#1E2432] max-w-3xl">
                <dl className="divide-y divide-[#1C2230]">
                  {chapterTerms.map((term) => (
                    <div key={term.id} className="py-1.5 grid grid-cols-1 sm:grid-cols-[185px_1fr] gap-0.5 sm:gap-3 text-xs">
                      <dt className="font-semibold text-slate-100">
                        <span className="font-mono text-sky-400/80 mr-1.5">{term.number}.</span>
                        {term.term}
                      </dt>
                      <dd className="text-slate-300 leading-relaxed">{term.shortDef}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {showHint && (
              <p className="mt-2 text-xs text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-lg px-3 py-2 max-w-2xl">
                <span className="font-semibold text-amber-400">Hint: </span>
                {currentStep.hint}
              </p>
            )}
          </div>

          {/* Right: Real-Time Objective Meter & Action Controls */}
          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2.5 shrink-0 lg:min-w-[290px]">
            {/* Live Telemetry Objective Bar */}
            <div className="w-full sm:w-64 lg:w-full rounded-xl sm:rounded-lg bg-[#0B0E14] border border-[#1E2432] px-3 py-2">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-mono text-slate-400 truncate">{evaluation.progressLabel}</span>
                <span
                  className={`font-mono font-semibold whitespace-nowrap ${
                    stepPassed
                      ? 'text-emerald-400'
                      : evaluation.completed
                      ? 'text-sky-300'
                      : 'text-amber-300'
                  }`}
                >
                  {stepPassed
                    ? 'PASS'
                    : needsHold && evaluation.completed
                    ? `HOLD ${Math.round(holdProgress * 100)}%`
                    : evaluation.statusText}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#191F2D] overflow-hidden">
                <div
                  style={{ width: `${stepPassed ? 100 : effectivePct}%` }}
                  className={`h-full transition-all duration-150 ${
                    stepPassed ? 'bg-emerald-400' : evaluation.completed ? 'bg-sky-400' : 'bg-amber-400'
                  }`}
                />
              </div>
            </div>

            {/* Step Controls */}
            <div className="grid grid-cols-3 sm:flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowHint((h) => !h)}
                className="min-h-[44px] sm:min-h-0 px-2.5 py-2 sm:py-1.5 rounded-xl sm:rounded-md border border-[#283044] bg-[#181D2A] text-xs font-medium text-slate-300 hover:text-white hover:border-slate-500 transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>{showHint ? 'Hide' : 'Hint'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowHint(false);
                  onResetModule();
                }}
                className="min-h-[44px] sm:min-h-0 px-2.5 py-2 sm:py-1.5 rounded-xl sm:rounded-md border border-[#283044] bg-[#181D2A] text-xs font-medium text-slate-300 hover:text-white hover:border-slate-500 transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowHint(false);
                  onNextStep();
                }}
                className={`min-h-[44px] sm:min-h-0 px-3 sm:px-3.5 py-2 sm:py-1.5 rounded-xl sm:rounded-md text-xs font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap ${
                  stepPassed
                    ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 shadow-[0_0_16px_rgba(16,185,129,0.3)]'
                    : 'bg-[#1D2434] text-slate-300 border border-[#303B54] hover:text-white'
                }`}
              >
                {moduleComplete ? (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{moduleIndex < CURRICULUM.length - 1 ? 'Next' : 'Finish'}</span>
                  </>
                ) : (
                  <>
                    <span>{stepPassed ? 'Next' : 'Skip'}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          </div>
          </div>
        </>
      )}
    </section>
  );
};
