import React from 'react';
import { Award, CheckCircle2, Flame, Play, RotateCcw, Square, Timer } from 'lucide-react';
import { DAILY_DRILLS, DailyDrill } from '../data/drills';
import { GigReport } from '../types/dj';
import { InfotipTarget } from './Infotip';

interface GigDrillsPanelProps {
  gigActive: boolean;
  gigSecondsLeft: number;
  gigReport: GigReport | null;
  onStartGig: () => void;
  onStopGig: () => void;
  activeDrillId: string | null;
  drillSecondsLeft: number;
  completedDrills: Set<string>;
  drillStatusMessage: string | null;
  onStartDrill: (drill: DailyDrill) => void;
  onStopDrill: () => void;
}

const GRADE_STYLE: Record<GigReport['grade'], string> = {
  S: 'text-emerald-400 border-emerald-400/60 bg-emerald-500/15',
  A: 'text-sky-400 border-sky-400/60 bg-sky-500/15',
  B: 'text-amber-300 border-amber-400/60 bg-amber-500/15',
  C: 'text-rose-300 border-rose-400/60 bg-rose-500/15'
};

export const GigDrillsPanel: React.FC<GigDrillsPanelProps> = ({
  gigActive,
  gigSecondsLeft,
  gigReport,
  onStartGig,
  onStopGig,
  activeDrillId,
  drillSecondsLeft,
  completedDrills,
  drillStatusMessage,
  onStartDrill,
  onStopDrill
}) => {
  const activeDrill = DAILY_DRILLS.find((d) => d.id === activeDrillId) || null;

  return (
    <InfotipTarget tipId="gigMode">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
        {/* Left: 60-Second Live Transition Grader (Gig Mode) */}
        <div className="lg:col-span-5 rounded-2xl sm:rounded-xl border border-[#222836] bg-[#131720] p-3.5 sm:p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#1E2432]">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-emerald-400 shrink-0" />
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-100">Gig Mode Transition Grader</h3>
                <p className="text-[11px] text-slate-400">60-second live mix evaluation</p>
              </div>
            </div>

            {gigActive ? (
              <button
                type="button"
                onClick={onStopGig}
                className="min-h-[38px] sm:min-h-0 px-3 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/50 text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>Finish · {gigSecondsLeft}s</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onStartGig}
                className="min-h-[38px] sm:min-h-0 px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-display font-semibold hover:bg-emerald-400 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{gigReport ? 'Run Again' : 'Start 60s Gig'}</span>
              </button>
            )}
          </div>

          {gigActive ? (
            <div className="flex flex-col gap-3 py-2">
              <div className="flex items-center justify-between font-mono text-xs">
                <span className="text-emerald-400 font-semibold">LIVE EVALUATION IN PROGRESS</span>
                <span className="text-slate-200 tabular-nums">{gigSecondsLeft}s left</span>
              </div>
              <div className="h-2 rounded-full bg-[#0A0D13] overflow-hidden border border-[#1E2432]">
                <div
                  className="h-full bg-emerald-400 transition-all duration-300"
                  style={{ width: `${((60 - gigSecondsLeft) / 60) * 100}%` }}
                />
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Play both decks, lock their BPM &amp; beat phase, avoid low-end bass clashes, and glide smoothly across the crossfader. Click <strong className="text-slate-200">Finish</strong> anytime to generate your scorecard early.
              </p>
            </div>
          ) : gigReport ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`w-14 h-14 rounded-xl border-2 flex flex-col items-center justify-center shrink-0 ${GRADE_STYLE[gigReport.grade]}`}
                >
                  <span className="font-display text-2xl font-bold leading-none">{gigReport.grade}</span>
                  <span className="font-mono text-[10px] mt-0.5 tabular-nums">{gigReport.overall}/100</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{gigReport.summary}</p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 pt-1">
                {[
                  { label: 'BPM', val: gigReport.bpmScore },
                  { label: 'Phase', val: gigReport.phaseScore },
                  { label: 'Bass EQ', val: gigReport.bassClarityScore },
                  { label: 'Key', val: gigReport.harmonicScore },
                  { label: 'Arc', val: gigReport.transitionArcScore }
                ].map((m) => (
                  <div
                    key={m.label}
                    className="rounded-lg bg-[#0D1017] border border-[#1E2432] px-2 py-1.5 text-center"
                  >
                    <div className="font-mono text-[10px] text-slate-500">{m.label}</div>
                    <div className="font-mono text-xs font-semibold text-slate-100 tabular-nums mt-0.5">
                      {m.val}%
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="py-3 text-xs text-slate-400 leading-relaxed space-y-2">
              <p>
                Put your mixing skills under real club pressure. Gig Mode samples your live telemetry every 250ms across 5 pro criteria:
              </p>
              <div className="font-mono text-[11px] text-slate-300">
                BPM Lock · Beat Phase · Bass-Swap Clarity · Harmonic Key Fit · Crossfader Arc
              </div>
            </div>
          )}
        </div>

        {/* Right: Timed Daily DJ Challenges */}
        <div className="lg:col-span-7 rounded-2xl sm:rounded-xl border border-[#222836] bg-[#131720] p-3.5 sm:p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#1E2432]">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-amber-400 shrink-0" />
              <h3 className="font-display text-sm font-semibold text-slate-100">Daily Timed DJ Drills</h3>
              <span className="font-mono text-[11px] text-slate-400">
                · {completedDrills.size}/{DAILY_DRILLS.length} Passed
              </span>
            </div>

            {activeDrill && (
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold text-amber-300 tabular-nums flex items-center gap-1">
                  <Timer className="w-3.5 h-3.5" />
                  {drillSecondsLeft}s
                </span>
                <button
                  type="button"
                  onClick={onStopDrill}
                  className="px-2 py-1 rounded border border-[#2A3348] bg-[#181D2A] text-[11px] text-slate-300 hover:text-white cursor-pointer flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  Cancel
                </button>
              </div>
            )}
          </div>

          {drillStatusMessage && (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300 font-medium">
              {drillStatusMessage}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {DAILY_DRILLS.map((drill) => {
              const isRunning = activeDrillId === drill.id;
              const isDone = completedDrills.has(drill.id);
              return (
                <div
                  key={drill.id}
                  className={`rounded-xl sm:rounded-lg border p-2.5 flex flex-col justify-between gap-2 transition-colors ${
                    isRunning
                      ? 'bg-[#172132] border-sky-400/70'
                      : isDone
                      ? 'bg-[#101A19] border-emerald-500/35'
                      : 'bg-[#0D1017] border-[#1E2432]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                        {isDone && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                        {drill.title}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400 shrink-0">
                        {drill.category} · {drill.durationSec}s
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400 leading-relaxed">{drill.summary}</p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#1A202E]">
                    <span className="font-mono text-[10px] text-slate-500 truncate">{drill.goalLabel}</span>
                    <button
                      type="button"
                      onClick={() => (isRunning ? onStopDrill() : onStartDrill(drill))}
                      className={`shrink-0 px-2.5 py-1 rounded font-mono text-[10px] font-semibold border transition-colors cursor-pointer ${
                        isRunning
                          ? 'bg-amber-500/20 text-amber-300 border-amber-400/60'
                          : 'bg-[#181D2A] text-slate-200 border-[#2C354A] hover:border-sky-400'
                      }`}
                    >
                      {isRunning ? `Live · ${drillSecondsLeft}s` : isDone ? 'Retry' : 'Start'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </InfotipTarget>
  );
};
