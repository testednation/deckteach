import React from 'react';
import { ArrowLeftRight, Headphones, Volume2, VolumeX } from 'lucide-react';
import { DeckId, DeckState, LiveTelemetry, MixerState } from '../types/dj';
import { InfotipTarget } from './Infotip';
import { RotaryKnob } from './RotaryKnob';

interface MixerUnitProps {
  deckA: DeckState;
  deckB: DeckState;
  mixer: MixerState;
  telemetry: LiveTelemetry;
  highlightedControls: string[];
  onEqChange: (deckId: DeckId, band: 'high' | 'mid' | 'low', value: number) => void;
  onToggleKill: (deckId: DeckId, band: 'high' | 'mid' | 'low') => void;
  onFilterChange: (deckId: DeckId, value: number) => void;
  onVolumeChange: (deckId: DeckId, value: number) => void;
  onCrossfaderChange: (value: number) => void;
  onMasterVolumeChange: (value: number) => void;
  onToggleMasterMute: () => void;
  onToggleCuePfl: (deckId: DeckId) => void;
  onToggleCueMix: () => void;
  onToggleCrossfaderCurve: () => void;
  onTriggerAutoCrossfade: () => void;
}

const VuMeterBar: React.FC<{ level: number; segments?: number; label?: string }> = ({
  level,
  segments = 12,
  label
}) => {
  const lit = Math.round(Math.min(1, Math.max(0, level)) * segments);
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="flex flex-col-reverse gap-[2px] p-1 rounded bg-[#07090F] border border-[#1E2432]">
        {Array.from({ length: segments }).map((_, i) => {
          const isLit = i < lit;
          const color =
            i >= segments - 2
              ? isLit
                ? 'bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.7)]'
                : 'bg-red-950/40'
              : i >= segments - 4
              ? isLit
                ? 'bg-amber-400'
                : 'bg-amber-950/35'
              : isLit
              ? 'bg-emerald-400'
              : 'bg-emerald-950/35';
          return <div key={i} className={`w-2.5 h-[5px] rounded-[1px] transition-colors duration-75 ${color}`} />;
        })}
      </div>
      {label && <span className="font-mono text-[9px] text-slate-500">{label}</span>}
    </div>
  );
};

export const MixerUnit: React.FC<MixerUnitProps> = ({
  deckA,
  deckB,
  mixer,
  telemetry,
  highlightedControls,
  onEqChange,
  onToggleKill,
  onFilterChange,
  onVolumeChange,
  onCrossfaderChange,
  onMasterVolumeChange,
  onToggleMasterMute,
  onToggleCuePfl,
  onToggleCueMix,
  onToggleCrossfaderCurve,
  onTriggerAutoCrossfade
}) => {
  const isHighlighted = (id: string) => highlightedControls.includes(id);

  const renderEqStrip = (deck: DeckState, accentHex: string, keys: { high: string; mid: string; low: string }) => {
    const id = deck.id;
    return (
      <div className="flex flex-col items-center gap-1.5">
        <div className="flex items-center gap-1.5">
          <span className={`font-mono text-[11px] font-semibold ${id === 'A' ? 'text-sky-400' : 'text-amber-400'}`}>
            CH {id}
          </span>
          <InfotipTarget tipId="splitCue">
            <button
              type="button"
              onClick={() => onToggleCuePfl(id)}
              title={`Pre-Fader Cue Deck ${id}`}
              className={`px-1.5 py-0.5 rounded font-mono text-[9px] font-semibold border transition-colors cursor-pointer ${
                deck.cuePfl
                  ? 'bg-sky-500/20 text-sky-300 border-sky-400/60'
                  : 'bg-[#0D1017] text-slate-500 border-[#222838] hover:text-slate-300'
              }`}
            >
              CUE
            </button>
          </InfotipTarget>
        </div>

        {/* HIGH EQ */}
        <InfotipTarget tipId={`eqHigh${id}`}>
          <div className="flex flex-col items-center">
            <RotaryKnob
              label="High"
              value={deck.eqHigh}
              min={-26}
              max={6}
              defaultValue={0}
              accentColor={accentHex}
              size={44}
              killed={deck.killHigh}
              highlighted={isHighlighted(`eqHigh${id}`)}
              onChange={(v) => onEqChange(id, 'high', v)}
            />
            <button
              type="button"
              onClick={() => onToggleKill(id, 'high')}
              className={`mt-1 min-h-[32px] sm:min-h-0 px-2.5 sm:px-2 py-1 sm:py-0.5 rounded font-mono text-[10px] sm:text-[9px] font-semibold border transition-colors cursor-pointer ${
                deck.killHigh
                  ? 'bg-red-500/20 text-red-300 border-red-500/60'
                  : 'bg-[#0D1017] text-slate-400 sm:text-slate-500 border-[#222838] hover:text-slate-300'
              }`}
            >
              KILL<span className="hidden sm:inline"> ({keys.high})</span>
            </button>
          </div>
        </InfotipTarget>

        {/* MID EQ */}
        <InfotipTarget tipId={`eqMid${id}`}>
          <div className="flex flex-col items-center">
            <RotaryKnob
              label="Mid"
              value={deck.eqMid}
              min={-26}
              max={6}
              defaultValue={0}
              accentColor={accentHex}
              size={44}
              killed={deck.killMid}
              highlighted={isHighlighted(`eqMid${id}`)}
              onChange={(v) => onEqChange(id, 'mid', v)}
            />
            <button
              type="button"
              onClick={() => onToggleKill(id, 'mid')}
              className={`mt-1 min-h-[32px] sm:min-h-0 px-2.5 sm:px-2 py-1 sm:py-0.5 rounded font-mono text-[10px] sm:text-[9px] font-semibold border transition-colors cursor-pointer ${
                deck.killMid
                  ? 'bg-red-500/20 text-red-300 border-red-500/60'
                  : 'bg-[#0D1017] text-slate-400 sm:text-slate-500 border-[#222838] hover:text-slate-300'
              }`}
            >
              KILL<span className="hidden sm:inline"> ({keys.mid})</span>
            </button>
          </div>
        </InfotipTarget>

        {/* LOW EQ */}
        <InfotipTarget tipId={`eqLow${id}`}>
          <div className="flex flex-col items-center">
            <RotaryKnob
              label="Low"
              value={deck.eqLow}
              min={-26}
              max={6}
              defaultValue={0}
              accentColor={accentHex}
              size={44}
              killed={deck.killLow}
              highlighted={isHighlighted(`eqLow${id}`)}
              onChange={(v) => onEqChange(id, 'low', v)}
            />
            <button
              type="button"
              onClick={() => onToggleKill(id, 'low')}
              className={`mt-1 min-h-[32px] sm:min-h-0 px-2.5 sm:px-2 py-1 sm:py-0.5 rounded font-mono text-[10px] sm:text-[9px] font-semibold border transition-colors cursor-pointer ${
                deck.killLow
                  ? 'bg-red-500/20 text-red-300 border-red-500/60'
                  : 'bg-[#0D1017] text-slate-400 sm:text-slate-500 border-[#222838] hover:text-slate-300'
              }`}
            >
              KILL<span className="hidden sm:inline"> ({keys.low})</span>
            </button>
          </div>
        </InfotipTarget>

        {/* COLOR FILTER */}
        <InfotipTarget tipId={`filter${id}`}>
          <div className="pt-1 border-t border-[#1E2432] w-full flex justify-center">
            <RotaryKnob
              label="Filter"
              value={deck.filter}
              min={-1}
              max={1}
              defaultValue={0}
              accentColor="#E2E8F0"
              size={44}
              highlighted={isHighlighted(`filter${id}`)}
              formatValue={(v) =>
                Math.abs(v) < 0.04 ? 'FLAT' : v < 0 ? `LP ${Math.round(Math.abs(v) * 100)}` : `HP ${Math.round(v * 100)}`
              }
              onChange={(v) => onFilterChange(id, v)}
            />
          </div>
        </InfotipTarget>
      </div>
    );
  };

  const xfaderPct = Math.round(mixer.crossfader * 100);

  return (
    <div className="flex flex-col justify-between rounded-2xl sm:rounded-xl border border-[#222836] bg-[#131720] p-3.5 sm:p-4 gap-3">
      {/* Top Mixer Master + Split Cue Control Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#1E2432]">
        <div className="flex items-center gap-2">
          <div>
            <span className="font-display text-xs font-semibold text-slate-200">2-Channel Mixer</span>
            <p className="text-[10px] text-slate-500">
              {mixer.cueMix === 'split' ? 'L: Master · R: PFL Cue' : '3-Band Isolator EQ'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <InfotipTarget tipId="splitCue">
            <button
              type="button"
              onClick={onToggleCueMix}
              className={`min-h-[36px] sm:min-h-0 px-2 py-1 rounded-md border font-mono text-[10px] font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                mixer.cueMix === 'split'
                  ? 'bg-sky-500/20 text-sky-300 border-sky-400/60'
                  : 'bg-[#0D1017] text-slate-400 border-[#242B3D] hover:text-slate-200'
              }`}
            >
              <Headphones className="w-3 h-3" />
              <span>{mixer.cueMix === 'split' ? 'Split' : 'Stereo'}</span>
            </button>
          </InfotipTarget>

          <InfotipTarget tipId="masterVolume">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleMasterMute}
                aria-label={mixer.masterMuted ? 'Unmute master output' : 'Mute master output'}
                className={`min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 flex items-center justify-center p-1.5 rounded-lg sm:rounded-md border transition-colors cursor-pointer ${
                  mixer.masterMuted
                    ? 'bg-red-500/20 text-red-300 border-red-500/50'
                    : 'bg-[#19202E] text-slate-300 border-[#2A3347] hover:text-white'
                }`}
              >
                {mixer.masterMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
              <input
                type="range"
                aria-label="Master Volume"
                min={0}
                max={1}
                step={0.01}
                value={mixer.masterVolume}
                onChange={(e) => onMasterVolumeChange(parseFloat(e.target.value))}
                className="w-14 sm:w-16 accent-sky-400 cursor-pointer touch-none"
              />
              <span className="font-mono text-[10px] text-slate-400 w-7 text-right tabular-nums">
                {Math.round(mixer.masterVolume * 100)}%
              </span>
            </div>
          </InfotipTarget>
        </div>
      </div>

      {/* Center Section: CH A EQ + VU Meters + CH B EQ */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-1.5 sm:gap-2">
        {renderEqStrip(deckA, '#38BDF8', { high: 'D', mid: 'S', low: 'A' })}

        {/* Center LED VU Meter Bridge + Channel Volume Faders */}
        <div className="flex flex-col items-center justify-between self-stretch py-1.5 px-1.5 rounded-xl sm:rounded-lg bg-[#0D1017] border border-[#1E2432] gap-3">
          <span className="font-mono text-[10px] text-slate-400">LEVELS</span>
          <div className="flex items-end gap-1 sm:gap-1.5">
            <VuMeterBar level={telemetry.A.vuLevel} label="A" />
            <VuMeterBar level={telemetry.masterVuL} label="L" />
            <VuMeterBar level={telemetry.masterVuR} label="R" />
            <VuMeterBar level={telemetry.B.vuLevel} label="B" />
          </div>

          {/* Dual Channel Volume Faders */}
          <div className="flex items-center justify-center gap-3 pt-2 border-t border-[#1C2230] w-full">
            <InfotipTarget tipId="volumeA">
              <div className="flex flex-col items-center gap-1">
                <div className="relative h-[78px] w-7 flex items-center justify-center touch-none">
                  <input
                    type="range"
                    aria-label="Deck A Channel Volume"
                    min={0}
                    max={1}
                    step={0.01}
                    value={deckA.volume}
                    onChange={(e) => onVolumeChange('A', parseFloat(e.target.value))}
                    style={{ width: '70px', transform: 'rotate(-90deg)' }}
                    className="dj-fader-h touch-none"
                  />
                </div>
                <span className="font-mono text-[10px] text-sky-400 tabular-nums">
                  {Math.round(deckA.volume * 100)}
                </span>
              </div>
            </InfotipTarget>

            <InfotipTarget tipId="volumeB">
              <div className="flex flex-col items-center gap-1">
                <div className="relative h-[78px] w-7 flex items-center justify-center touch-none">
                  <input
                    type="range"
                    aria-label="Deck B Channel Volume"
                    min={0}
                    max={1}
                    step={0.01}
                    value={deckB.volume}
                    onChange={(e) => onVolumeChange('B', parseFloat(e.target.value))}
                    style={{ width: '70px', transform: 'rotate(-90deg)' }}
                    className="dj-fader-h touch-none"
                  />
                </div>
                <span className="font-mono text-[10px] text-amber-400 tabular-nums">
                  {Math.round(deckB.volume * 100)}
                </span>
              </div>
            </InfotipTarget>
          </div>
        </div>

        {renderEqStrip(deckB, '#F59E0B', { high: 'L', mid: 'K', low: 'J' })}
      </div>

      {/* Bottom Crossfader Bay + Curve & Auto-Fade */}
      <InfotipTarget tipId="crossfader">
        <div
          className={`pt-2.5 pb-2 px-3 rounded-xl sm:rounded-lg bg-[#0D1017] border border-[#1E2432] ${
            isHighlighted('crossfader') ? 'tutorial-highlight' : ''
          }`}
        >
          <div className="flex items-center justify-between text-[11px] mb-1.5">
            <span className="font-mono font-semibold text-sky-400">DECK A</span>
            <button
              type="button"
              onClick={() => onCrossfaderChange(0.5)}
              className="min-h-[30px] sm:min-h-0 px-2 font-mono text-[11px] sm:text-[10px] text-slate-300 sm:text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              Center<span className="hidden sm:inline"> (C)</span> · {xfaderPct}%
            </button>
            <span className="font-mono font-semibold text-amber-400">DECK B</span>
          </div>

          <div className="relative flex items-center h-11 sm:h-9 touch-none">
            <div className="pointer-events-none absolute inset-x-3 top-0 flex justify-between opacity-35">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((tick) => (
                <div
                  key={tick}
                  className={`w-[1px] ${tick === 4 ? 'h-2.5 bg-slate-200' : 'h-1.5 bg-slate-500'}`}
                />
              ))}
            </div>
            <input
              type="range"
              aria-label="Master Crossfader"
              min={0}
              max={1}
              step={0.005}
              value={mixer.crossfader}
              onChange={(e) => onCrossfaderChange(parseFloat(e.target.value))}
              className="w-full dj-fader-h relative z-10 touch-none"
            />
          </div>

          {/* Crossfader Curve & 1-Tap Auto-Crossfade Controls */}
          <InfotipTarget tipId="crossfaderCurve">
            <div className="flex items-center justify-between gap-2 pt-1.5 mt-1 border-t border-[#1A202E]">
              <button
                type="button"
                onClick={onToggleCrossfaderCurve}
                className="min-h-[34px] sm:min-h-0 px-2 py-1 rounded border border-[#252D40] bg-[#141925] font-mono text-[10px] text-slate-300 hover:border-slate-500 transition-colors cursor-pointer"
              >
                Curve: <span className="text-sky-300 font-semibold">{mixer.crossfaderCurve === 'blend' ? 'Blend' : 'Cut'}</span>
              </button>

              <button
                type="button"
                onClick={onTriggerAutoCrossfade}
                className={`min-h-[34px] sm:min-h-0 px-2.5 py-1 rounded border font-mono text-[10px] font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                  mixer.autoFadeActive
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/60'
                    : 'bg-[#141925] text-slate-300 border-[#252D40] hover:border-slate-500 hover:text-white'
                }`}
              >
                <ArrowLeftRight className="w-3 h-3" />
                <span>{mixer.autoFadeActive ? 'Fading…' : 'Auto A↔B'}</span>
              </button>
            </div>
          </InfotipTarget>
        </div>
      </InfotipTarget>
    </div>
  );
};
