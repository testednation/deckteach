import React from 'react';
import { Grid3X3, Play, Square, Volume2 } from 'lucide-react';
import { SEQUENCER_PRESETS } from '../data/drills';
import { SequencerState, SequencerTrackId } from '../types/dj';
import { InfotipTarget } from './Infotip';

interface StepSequencerPanelProps {
  sequencer: SequencerState;
  activeStep: number;
  syncedBpm: number;
  onChange: (next: SequencerState) => void;
}

const ROWS: { id: SequencerTrackId; label: string; color: string; activeClass: string }[] = [
  { id: 'kick', label: 'Kick', color: 'text-sky-400', activeClass: 'bg-sky-500 border-sky-300 text-slate-950' },
  { id: 'clap', label: 'Clap', color: 'text-amber-400', activeClass: 'bg-amber-500 border-amber-300 text-slate-950' },
  { id: 'hat', label: 'Hi-Hat', color: 'text-emerald-400', activeClass: 'bg-emerald-500 border-emerald-300 text-slate-950' },
  { id: 'rim', label: 'Rim', color: 'text-violet-400', activeClass: 'bg-violet-500 border-violet-300 text-slate-950' }
];

export const StepSequencerPanel: React.FC<StepSequencerPanelProps> = ({
  sequencer,
  activeStep,
  syncedBpm,
  onChange
}) => {
  const toggleStep = (row: SequencerTrackId, idx: number) => {
    const nextRow = [...sequencer.steps[row]];
    nextRow[idx] = !nextRow[idx];
    onChange({
      ...sequencer,
      steps: {
        ...sequencer.steps,
        [row]: nextRow
      }
    });
  };

  const applyPreset = (steps: Record<SequencerTrackId, boolean[]>) => {
    onChange({
      ...sequencer,
      steps: {
        kick: [...steps.kick],
        clap: [...steps.clap],
        hat: [...steps.hat],
        rim: [...steps.rim]
      }
    });
  };

  return (
    <InfotipTarget tipId="stepSequencer">
      <div className="rounded-2xl sm:rounded-xl border border-[#222836] bg-[#131720] p-3.5 sm:p-4 flex flex-col gap-3.5">
        {/* Top Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2.5 border-b border-[#1E2432]">
          <div className="flex items-center gap-2.5">
            <Grid3X3 className="w-4 h-4 text-sky-400 shrink-0" />
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-100">
                8-Step Remix Drum Sequencer
              </h3>
              <p className="text-[11px] text-slate-400 font-mono">
                Synced to active deck · {syncedBpm.toFixed(1)} BPM · 8th-Note Grid
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onChange({ ...sequencer, playing: !sequencer.playing })}
              className={`min-h-[40px] sm:min-h-0 px-3.5 py-1.5 rounded-lg border font-display text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                sequencer.playing
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                  : 'bg-[#181D2A] text-slate-200 border-[#2C354A] hover:border-slate-400'
              }`}
            >
              {sequencer.playing ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              <span>{sequencer.playing ? 'Stop Groove' : 'Start Groove'}</span>
            </button>

            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0D1017] border border-[#1E2432]">
              <Volume2 className="w-3.5 h-3.5 text-slate-400" />
              <input
                type="range"
                aria-label="Drum Sequencer Volume"
                min={0}
                max={1}
                step={0.02}
                value={sequencer.volume}
                onChange={(e) => onChange({ ...sequencer, volume: parseFloat(e.target.value) })}
                className="w-20 accent-sky-400 cursor-pointer touch-none"
              />
              <span className="font-mono text-[10px] text-slate-400 w-7 text-right tabular-nums">
                {Math.round(sequencer.volume * 100)}%
              </span>
            </div>
          </div>
        </div>

        {/* Presets Row */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-mono text-slate-500 mr-1">Patterns:</span>
          {SEQUENCER_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.steps)}
              className="min-h-[34px] sm:min-h-0 px-2.5 py-1 rounded-md border border-[#252D40] bg-[#0D1017] text-[11px] font-medium text-slate-300 hover:border-sky-400/60 hover:text-white transition-colors cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* 4 x 8 Step Matrix */}
        <div className="flex flex-col gap-2 overflow-x-auto pb-1">
          {/* Beat Number Header */}
          <div className="grid grid-cols-[64px_repeat(8,minmax(36px,1fr))] gap-1.5 items-center min-w-[380px]">
            <span className="font-mono text-[10px] text-slate-500">BEAT</span>
            {['1', '&', '2', '&', '3', '&', '4', '&'].map((label, idx) => (
              <div
                key={idx}
                className={`text-center font-mono text-[10px] font-semibold py-0.5 rounded ${
                  activeStep === idx
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : idx % 2 === 0
                    ? 'text-slate-300'
                    : 'text-slate-500'
                }`}
              >
                {label}
              </div>
            ))}
          </div>

          {ROWS.map((row) => (
            <div
              key={row.id}
              className="grid grid-cols-[64px_repeat(8,minmax(36px,1fr))] gap-1.5 items-center min-w-[380px]"
            >
              <span className={`font-mono text-xs font-semibold ${row.color}`}>{row.label}</span>
              {sequencer.steps[row.id].map((on, stepIdx) => {
                const isPlayhead = activeStep === stepIdx;
                return (
                  <button
                    key={stepIdx}
                    type="button"
                    aria-label={`${row.label} step ${stepIdx + 1}`}
                    onClick={() => toggleStep(row.id, stepIdx)}
                    className={`h-11 sm:h-9 rounded-lg sm:rounded-md border font-mono text-[10px] font-bold transition-all cursor-pointer select-none ${
                      on
                        ? `${row.activeClass} shadow-sm`
                        : 'bg-[#0A0D14] border-[#212839] text-slate-600 hover:border-slate-500'
                    } ${isPlayhead ? 'ring-2 ring-white/80 scale-[1.03]' : ''}`}
                  >
                    {on ? '●' : ''}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </InfotipTarget>
  );
};
