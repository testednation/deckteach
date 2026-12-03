import React, { useRef, useState } from 'react';
import {
  Disc3,
  FastForward,
  Headphones,
  Minus,
  Pause,
  Play,
  Plus,
  Power,
  RefreshCw,
  Repeat,
  RotateCcw
} from 'lucide-react';
import { shiftCamelotKey } from '../data/tracks';
import { DeckId, DeckState, LiveDeckTelemetry, StemName, TrackMeta } from '../types/dj';
import { InfotipTarget } from './Infotip';

interface DeckUnitProps {
  deck: DeckState;
  track: TrackMeta;
  telemetry: LiveDeckTelemetry;
  highlightedControls: string[];
  activeKeys: Set<string>;
  compact?: boolean;
  onTogglePlay: (deckId: DeckId) => void;
  onCue: (deckId: DeckId) => void;
  onSync: (deckId: DeckId) => void;
  onTempoChange: (deckId: DeckId, rate: number) => void;
  onNudgeStart: (deckId: DeckId, dir: -1 | 1) => void;
  onNudgeEnd: (deckId: DeckId) => void;
  onScrub: (deckId: DeckId, deltaSeconds: number) => void;
  onTriggerLoop: (deckId: DeckId, beats: 1 | 2 | 4 | 8) => void;
  onExitLoop: (deckId: DeckId) => void;
  onHotCue: (deckId: DeckId, index: number, clear: boolean) => void;
  onToggleStem: (deckId: DeckId, stem: StemName, solo: boolean) => void;
  onToggleSlip: (deckId: DeckId) => void;
  onVinylBrake: (deckId: DeckId) => void;
  onKeyShiftChange: (deckId: DeckId, nextShift: number) => void;
  onToggleCuePfl: (deckId: DeckId) => void;
  onOpenCrateForDeck: (deckId: DeckId) => void;
}

const STEM_LABELS: { id: StemName; label: string }[] = [
  { id: 'drums', label: 'Drums' },
  { id: 'bass', label: 'Bass' },
  { id: 'synth', label: 'Synth' },
  { id: 'hats', label: 'Hats' }
];

function formatTime(sec: number): string {
  const safe = Math.max(0, sec);
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  const t = Math.floor((safe % 1) * 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${t}`;
}

export const DeckUnit: React.FC<DeckUnitProps> = ({
  deck,
  track,
  telemetry,
  highlightedControls,
  activeKeys,
  compact = false,
  onTogglePlay,
  onCue,
  onSync,
  onTempoChange,
  onNudgeStart,
  onNudgeEnd,
  onScrub,
  onTriggerLoop,
  onExitLoop,
  onHotCue,
  onToggleStem,
  onToggleSlip,
  onVinylBrake,
  onKeyShiftChange,
  onToggleCuePfl,
  onOpenCrateForDeck
}) => {
  const isA = deck.id === 'A';
  const accentText = isA ? 'text-sky-400' : 'text-amber-400';
  const accentBg = isA ? 'bg-sky-500' : 'bg-amber-500';
  const accentBorder = isA ? 'border-sky-400/50' : 'border-amber-400/50';
  const accentHex = isA ? '#38BDF8' : '#F59E0B';

  const [imgFailed, setImgFailed] = useState(false);
  const platterDragRef = useRef<{ lastAngle: number; active: boolean } | null>(null);
  const platterElRef = useRef<HTMLDivElement | null>(null);

  const isHighlighted = (key: string) => highlightedControls.includes(`${key}${deck.id}`);

  const getPointerAngle = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return Math.atan2(e.clientY - cy, e.clientX - cx);
  };

  const handlePlatterDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    platterDragRef.current = { lastAngle: getPointerAngle(e), active: true };
  };

  const handlePlatterMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!platterDragRef.current?.active) return;
    const angle = getPointerAngle(e);
    let delta = angle - platterDragRef.current.lastAngle;
    if (delta > Math.PI) delta -= Math.PI * 2;
    if (delta < -Math.PI) delta += Math.PI * 2;
    platterDragRef.current.lastAngle = angle;

    if (deck.isPlaying) {
      if (Math.abs(delta) > 0.004) {
        onNudgeStart(deck.id, delta > 0 ? 1 : -1);
      }
    } else {
      onScrub(deck.id, delta * 0.65);
    }
  };

  const handlePlatterUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!platterDragRef.current) return;
    platterDragRef.current = null;
    onNudgeEnd(deck.id);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const pitchPct = (deck.tempoRate - 1) * 100;
  const remaining = Math.max(0, telemetry.duration - telemetry.position);
  const shiftedCamelot = shiftCamelotKey(track.camelotKey, deck.keyShift);

  const playKeyActive = isA
    ? activeKeys.has(' ') || activeKeys.has('q')
    : activeKeys.has('enter') || activeKeys.has('p');
  const nudgeMinusKey = isA ? activeKeys.has('w') : activeKeys.has('u');
  const nudgePlusKey = isA ? activeKeys.has('e') : activeKeys.has('i');
  const syncKey = isA ? activeKeys.has('x') : activeKeys.has('n');

  const loopSizes: (1 | 2 | 4 | 8)[] = [1, 2, 4, 8];

  return (
    <div
      className={`flex flex-col justify-between rounded-2xl sm:rounded-xl border border-[#222836] bg-[#131720] ${
        compact ? 'p-2.5 gap-2' : 'p-3.5 sm:p-4 gap-3'
      }`}
    >
      {/* Track Info Header */}
      <div className="flex items-start justify-between gap-2.5 pb-2.5 border-b border-[#1E2432]">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-xs text-slate-400 flex-wrap">
            <span className={`font-mono font-semibold ${accentText}`}>Deck {deck.id}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{track.genre}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-slate-300 shrink-0">
              Key {shiftedCamelot}
              {deck.keyShift !== 0 && (
                <span className="text-emerald-400 ml-1">
                  ({deck.keyShift > 0 ? `+${deck.keyShift}` : deck.keyShift})
                </span>
              )}
            </span>
          </div>
          <h2 className="mt-0.5 font-display text-sm sm:text-base font-semibold text-slate-100 truncate">
            {track.title}
          </h2>
          {!compact && (
            <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-400">
              <span className="truncate">{track.artist}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-300 tabular-nums shrink-0">
                {formatTime(telemetry.position)} / −{formatTime(remaining)}
              </span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => onOpenCrateForDeck(deck.id)}
          className="min-h-[38px] sm:min-h-0 px-2.5 py-1.5 text-xs font-medium text-slate-300 bg-[#1A202E] border border-[#2B3346] rounded-lg sm:rounded-md hover:text-white hover:border-slate-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Load
        </button>
      </div>

      {/* Main Deck Body: Vinyl Platter + Tempo Fader */}
      <div className="flex items-center justify-between gap-2 sm:gap-3">
        {/* Vinyl Jog Platter */}
        <div className="flex flex-col items-center gap-2 flex-1 min-w-0">
          <InfotipTarget tipId={`platter${deck.id}`}>
            <div
              ref={platterElRef}
              onPointerDown={handlePlatterDown}
              onPointerMove={handlePlatterMove}
              onPointerUp={handlePlatterUp}
              onPointerCancel={handlePlatterUp}
              className={`relative rounded-full bg-[#090B10] border-2 border-[#262D3E] shadow-[inset_0_2px_12px_rgba(0,0,0,0.9),0_8px_24px_rgba(0,0,0,0.5)] flex items-center justify-center cursor-grab active:cursor-grabbing select-none touch-none ${
                compact ? 'w-[116px] h-[116px]' : 'w-[148px] h-[148px] sm:w-[164px] sm:h-[164px]'
              } ${isHighlighted('platter') ? 'tutorial-highlight' : ''}`}
            >
              {/* Outer Strobe Dot Ring */}
              <div
                style={{ transform: `rotate(${telemetry.platterAngle}deg)` }}
                className={`${
                  compact ? 'w-[104px] h-[104px]' : 'w-[132px] h-[132px] sm:w-[148px] sm:h-[148px]'
                } rounded-full border border-dashed border-slate-600/45 flex items-center justify-center relative will-change-transform`}
              >
                {/* Vinyl Grooves */}
                <div
                  className={`${
                    compact ? 'w-[96px] h-[96px]' : 'w-[122px] h-[122px] sm:w-[138px] sm:h-[138px]'
                  } rounded-full bg-[repeating-radial-gradient(circle,#0F131C_0px,#0F131C_2px,#161B26_3px,#0D1017_4px)] border border-[#2A3244] flex items-center justify-center relative overflow-hidden`}
                >
                  <div className="pointer-events-none absolute inset-0 bg-[conic-gradient(from_45deg,transparent_0deg,rgba(255,255,255,0.07)_35deg,transparent_85deg,transparent_180deg,rgba(255,255,255,0.06)_220deg,transparent_270deg)]" />
                  <div
                    style={{ backgroundColor: accentHex }}
                    className="absolute top-1 left-1/2 -translate-x-1/2 w-[3px] h-3.5 rounded-full z-10"
                  />

                  <div
                    className={`${
                      compact ? 'w-[48px] h-[48px]' : 'w-[62px] h-[62px] sm:w-[70px] sm:h-[70px]'
                    } rounded-full overflow-hidden border-2 border-[#2C3448] bg-[#141925] flex items-center justify-center relative z-10 shadow-md`}
                  >
                    {track.coverImage && !imgFailed ? (
                      <img
                        src={track.coverImage}
                        alt={`${track.title} vinyl label`}
                        referrerPolicy="no-referrer"
                        onError={() => setImgFailed(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : track.svgPattern === 'horizon' ? (
                      <svg viewBox="0 0 80 80" className="w-full h-full">
                        <rect width="80" height="80" fill="#171B26" />
                        <circle cx="40" cy="40" r="26" fill="none" stroke="#FBBF24" strokeWidth="2.5" />
                        <line x1="8" y1="44" x2="72" y2="44" stroke="#F59E0B" strokeWidth="2" />
                        <line x1="14" y1="52" x2="66" y2="52" stroke="#D97706" strokeWidth="1.5" />
                      </svg>
                    ) : track.svgPattern === 'waves' ? (
                      <svg viewBox="0 0 80 80" className="w-full h-full">
                        <rect width="80" height="80" fill="#0D1E1A" />
                        <path d="M0 30 Q20 18 40 30 T80 30" fill="none" stroke="#34D399" strokeWidth="2.2" />
                        <path d="M0 44 Q20 32 40 44 T80 44" fill="none" stroke="#10B981" strokeWidth="2" />
                        <path d="M0 58 Q20 46 40 58 T80 58" fill="none" stroke="#059669" strokeWidth="1.6" />
                      </svg>
                    ) : track.svgPattern === 'grid' ? (
                      <svg viewBox="0 0 80 80" className="w-full h-full">
                        <rect width="80" height="80" fill="#1C0F16" />
                        <path d="M20 0 V80 M40 0 V80 M60 0 V80 M0 20 H80 M0 40 H80 M0 60 H80" stroke="#F43F5E" strokeOpacity="0.55" strokeWidth="1.4" />
                        <rect x="24" y="24" width="32" height="32" fill="none" stroke="#FB7185" strokeWidth="2.2" />
                      </svg>
                    ) : track.svgPattern === 'prism' ? (
                      <svg viewBox="0 0 80 80" className="w-full h-full">
                        <rect width="80" height="80" fill="#161226" />
                        <polygon points="40,12 68,62 12,62" fill="none" stroke="#A78BFA" strokeWidth="2.2" />
                        <polygon points="40,24 58,56 22,56" fill="none" stroke="#C4B5FD" strokeWidth="1.5" />
                      </svg>
                    ) : track.svgPattern === 'pulse' ? (
                      <svg viewBox="0 0 80 80" className="w-full h-full">
                        <rect width="80" height="80" fill="#0B1E1F" />
                        <polyline points="4,40 20,40 28,20 36,60 46,28 54,48 62,40 76,40" fill="none" stroke="#2DD4BF" strokeWidth="2.4" strokeLinejoin="round" />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 80 80" className="w-full h-full">
                        <rect width="80" height="80" fill="#0F1724" />
                        <circle cx="40" cy="40" r="28" fill="none" stroke="#22D3EE" strokeWidth="1.5" />
                        <circle cx="40" cy="40" r="19" fill="none" stroke="#38BDF8" strokeWidth="2" />
                        <circle cx="40" cy="40" r="10" fill="none" stroke="#7DD3FC" strokeWidth="1.5" />
                      </svg>
                    )}
                    <div className="absolute w-2.5 h-2.5 rounded-full bg-[#090B10] border border-slate-500/70" />
                  </div>
                </div>
              </div>

              {/* Stationary beat pulse ring overlay */}
              <div
                className={`pointer-events-none absolute inset-1 rounded-full border transition-opacity duration-100 ${accentBorder} ${
                  deck.isPlaying && telemetry.beatPhase < 0.2 ? 'opacity-90' : 'opacity-15'
                }`}
              />
            </div>
          </InfotipTarget>

          {/* Pitch Bend / Nudge Buttons */}
          <InfotipTarget tipId={`nudge${deck.id}`}>
            <div
              className={`flex items-center gap-1.5 ${
                isHighlighted('nudge') ? 'tutorial-highlight p-0.5' : ''
              }`}
            >
              <button
                type="button"
                onPointerDown={() => onNudgeStart(deck.id, -1)}
                onPointerUp={() => onNudgeEnd(deck.id)}
                onPointerLeave={() => onNudgeEnd(deck.id)}
                onPointerCancel={() => onNudgeEnd(deck.id)}
                className={`min-h-[40px] sm:min-h-0 px-2.5 py-1.5 rounded-lg sm:rounded-md border text-xs font-mono font-medium transition-colors cursor-pointer select-none touch-none whitespace-nowrap ${
                  nudgeMinusKey || deck.nudgeAmount < -0.005
                    ? 'bg-slate-200 text-slate-950 border-white'
                    : 'bg-[#181D2A] text-slate-300 border-[#293145] hover:border-slate-500'
                }`}
              >
                − Nudge<span className="hidden sm:inline"> ({isA ? 'W' : 'U'})</span>
              </button>
              <button
                type="button"
                onPointerDown={() => onNudgeStart(deck.id, 1)}
                onPointerUp={() => onNudgeEnd(deck.id)}
                onPointerLeave={() => onNudgeEnd(deck.id)}
                onPointerCancel={() => onNudgeEnd(deck.id)}
                className={`min-h-[40px] sm:min-h-0 px-2.5 py-1.5 rounded-lg sm:rounded-md border text-xs font-mono font-medium transition-colors cursor-pointer select-none touch-none whitespace-nowrap ${
                  nudgePlusKey || deck.nudgeAmount > 0.005
                    ? 'bg-slate-200 text-slate-950 border-white'
                    : 'bg-[#181D2A] text-slate-300 border-[#293145] hover:border-slate-500'
                }`}
              >
                + Nudge<span className="hidden sm:inline"> ({isA ? 'E' : 'I'})</span>
              </button>
            </div>
          </InfotipTarget>
        </div>

        {/* Vertical Tempo / Pitch Fader */}
        <InfotipTarget tipId={`tempo${deck.id}`}>
          <div
            className={`flex flex-col items-center gap-1.5 w-[72px] py-2 px-2 rounded-xl sm:rounded-lg bg-[#0D1017] border border-[#1E2432] shrink-0 ${
              isHighlighted('tempo') ? 'tutorial-highlight' : ''
            }`}
          >
            <span className="text-[10px] font-medium text-slate-400">Tempo</span>
            <span className={`font-mono text-xs font-semibold tabular-nums ${accentText}`}>
              {deck.effectiveBpm.toFixed(1)}
            </span>

            <div className="relative h-[104px] w-10 flex items-center justify-center my-0.5 touch-none">
              <div className="pointer-events-none absolute left-1 right-1 top-1/2 h-[1px] bg-slate-500/50" />
              <input
                type="range"
                aria-label={`Deck ${deck.id} Tempo`}
                min={0.9}
                max={1.1}
                step={0.001}
                value={deck.tempoRate}
                onChange={(e) => onTempoChange(deck.id, parseFloat(e.target.value))}
                style={{ width: '100px', transform: 'rotate(-90deg)' }}
                className="dj-fader-h touch-none"
              />
            </div>

            <button
              type="button"
              onClick={() => onTempoChange(deck.id, 1.0)}
              className="min-h-[28px] sm:min-h-0 px-2 font-mono text-[10px] text-slate-400 hover:text-white transition-colors tabular-nums cursor-pointer"
              title="Reset tempo to 0%"
            >
              {pitchPct >= 0 ? '+' : ''}
              {pitchPct.toFixed(1)}%
            </button>
          </div>
        </InfotipTarget>
      </div>

      {/* Live 4-Stem Separation Row (Drums / Bass / Synth / Hats) */}
      {!compact && (
        <InfotipTarget tipId={`stems${deck.id}`}>
          <div className="flex flex-col gap-1.5 px-2.5 py-2 rounded-xl sm:rounded-lg bg-[#0D1017] border border-[#1E2432]">
            <div className="flex items-center justify-between text-[10px] text-slate-400">
              <span className="font-mono uppercase tracking-wider text-slate-400">Live Stems</span>
              <span className="hidden sm:inline text-slate-500">Click mute · Shift+Click solo</span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {STEM_LABELS.map((stem) => {
                const active = deck.stems[stem.id];
                return (
                  <button
                    key={stem.id}
                    type="button"
                    onClick={(e) => onToggleStem(deck.id, stem.id, e.shiftKey)}
                    className={`min-h-[36px] sm:min-h-0 sm:h-7 rounded-md border font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? isA
                          ? 'bg-sky-500/18 text-sky-300 border-sky-400/50 hover:bg-sky-500/25'
                          : 'bg-amber-500/18 text-amber-300 border-amber-400/50 hover:bg-amber-500/25'
                        : 'bg-[#121621] text-slate-600 border-[#222838] line-through hover:text-slate-400'
                    }`}
                  >
                    {stem.label}
                  </button>
                );
              })}
            </div>
          </div>
        </InfotipTarget>
      )}

      {/* Pro Deck Strip: Slip · Vinyl Brake · Harmonic Key Shift · PFL Cue */}
      {!compact && (
        <div className="grid grid-cols-[1fr_1fr_auto_auto] gap-1.5 items-center">
          <InfotipTarget tipId={`slip${deck.id}`}>
            <button
              type="button"
              onClick={() => onToggleSlip(deck.id)}
              className={`w-full min-h-[38px] sm:min-h-0 sm:h-7 px-2 rounded-lg sm:rounded-md border font-mono text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                deck.slipMode
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/60'
                  : 'bg-[#0D1017] text-slate-400 border-[#222838] hover:text-slate-200 hover:border-slate-500'
              }`}
            >
              <FastForward className="w-3 h-3" />
              <span>Slip</span>
            </button>
          </InfotipTarget>

          <InfotipTarget tipId={`brake${deck.id}`}>
            <button
              type="button"
              onClick={() => onVinylBrake(deck.id)}
              disabled={!deck.isPlaying || deck.isBraking}
              className={`w-full min-h-[38px] sm:min-h-0 sm:h-7 px-2 rounded-lg sm:rounded-md border font-mono text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                deck.isBraking
                  ? 'bg-rose-500/25 text-rose-300 border-rose-500/60'
                  : deck.isPlaying
                  ? 'bg-[#0D1017] text-slate-300 border-[#283044] hover:border-rose-400/60 hover:text-rose-200'
                  : 'bg-[#0D1017] text-slate-600 border-[#1E2432] cursor-not-allowed'
              }`}
            >
              <Power className="w-3 h-3" />
              <span>{deck.isBraking ? 'Braking' : 'Brake'}</span>
            </button>
          </InfotipTarget>

          <InfotipTarget tipId={`keyShift${deck.id}`}>
            <div className="flex items-center rounded-lg sm:rounded-md border border-[#222838] bg-[#0D1017] overflow-hidden min-h-[38px] sm:min-h-0 sm:h-7">
              <button
                type="button"
                aria-label={`Deck ${deck.id} Key Down`}
                onClick={() => onKeyShiftChange(deck.id, Math.max(-2, deck.keyShift - 1))}
                className="px-2 h-full text-slate-400 hover:text-white hover:bg-[#19202E] transition-colors cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onKeyShiftChange(deck.id, 0)}
                title="Reset harmonic key shift to 0"
                className={`px-1.5 h-full font-mono text-[10px] font-semibold tabular-nums cursor-pointer ${
                  deck.keyShift !== 0 ? 'text-emerald-400' : 'text-slate-400'
                }`}
              >
                {deck.keyShift > 0 ? `+${deck.keyShift}` : deck.keyShift === 0 ? 'KEY' : deck.keyShift}
              </button>
              <button
                type="button"
                aria-label={`Deck ${deck.id} Key Up`}
                onClick={() => onKeyShiftChange(deck.id, Math.min(2, deck.keyShift + 1))}
                className="px-2 h-full text-slate-400 hover:text-white hover:bg-[#19202E] transition-colors cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </InfotipTarget>

          <InfotipTarget tipId="splitCue">
            <button
              type="button"
              onClick={() => onToggleCuePfl(deck.id)}
              title="Pre-Fader Headphone Cue (PFL)"
              className={`min-h-[38px] sm:min-h-0 sm:h-7 px-2 rounded-lg sm:rounded-md border font-mono text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                deck.cuePfl
                  ? 'bg-sky-500/20 text-sky-300 border-sky-400/60'
                  : 'bg-[#0D1017] text-slate-400 border-[#222838] hover:text-slate-200'
              }`}
            >
              <Headphones className="w-3 h-3" />
              <span>PFL</span>
            </button>
          </InfotipTarget>
        </div>
      )}

      {/* Auto-Loop Section */}
      <InfotipTarget tipId={`loop${deck.id}`}>
        <div
          className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl sm:rounded-lg bg-[#0D1017] border border-[#1E2432] ${
            isHighlighted('loop') ? 'tutorial-highlight' : ''
          }`}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 shrink-0">
            <Repeat className="w-3.5 h-3.5 text-slate-400" />
            <span className="hidden xs:inline sm:inline">Loop</span>
          </div>
          <div className="flex items-center gap-1 flex-1 justify-end">
            {loopSizes.map((beats) => {
              const active = deck.loopActive && deck.loopBeats === beats;
              return (
                <button
                  key={beats}
                  type="button"
                  onClick={() => onTriggerLoop(deck.id, beats)}
                  className={`min-w-[36px] sm:min-w-0 sm:w-8 h-9 sm:h-7 rounded-lg sm:rounded font-mono text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? `${accentBg} text-slate-950 shadow-sm`
                      : 'bg-[#181D2A] text-slate-300 border border-[#283044] hover:border-slate-500'
                  }`}
                >
                  {beats}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => onExitLoop(deck.id)}
              disabled={!deck.loopActive}
              className={`px-2.5 h-9 sm:h-7 rounded-lg sm:rounded text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                deck.loopActive
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/50 hover:bg-rose-500/30'
                  : 'bg-[#141923] text-slate-600 border border-[#1E2432] cursor-not-allowed'
              }`}
            >
              Exit<span className="hidden sm:inline"> ({isA ? 'Z' : 'M'})</span>
            </button>
          </div>
        </div>
      </InfotipTarget>

      {/* Hot Cues 1–4 */}
      {!compact && (
        <InfotipTarget tipId={`hotCues${deck.id}`}>
          <div className="grid grid-cols-4 gap-1.5">
            {deck.hotCues.map((cueTime, idx) => {
              const isSet = cueTime !== null;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={(e) => onHotCue(deck.id, idx, e.shiftKey)}
                  className={`h-10 sm:h-8 rounded-lg sm:rounded-md border font-mono text-[11px] font-medium transition-colors cursor-pointer flex items-center justify-center gap-1 ${
                    isSet
                      ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300 hover:bg-emerald-500/25'
                      : 'bg-[#0D1017] border-[#222838] text-slate-500 hover:text-slate-300 hover:border-[#343E54]'
                  }`}
                >
                  <span>Cue {idx + 1}</span>
                </button>
              );
            })}
          </div>
        </InfotipTarget>
      )}

      {/* Primary Transport Row: Play / Cue / Sync */}
      <div className="grid grid-cols-3 gap-2 pt-0.5">
        <InfotipTarget tipId={`play${deck.id}`}>
          <button
            type="button"
            onClick={() => onTogglePlay(deck.id)}
            className={`w-full ${
              compact ? 'h-10' : 'h-12 sm:h-11'
            } rounded-xl sm:rounded-lg border font-display text-sm font-semibold flex items-center justify-center gap-1.5 transition-all duration-100 cursor-pointer whitespace-nowrap active:scale-[0.98] ${
              isHighlighted('play') ? 'tutorial-highlight' : ''
            } ${
              deck.isPlaying
                ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-[0_0_16px_rgba(16,185,129,0.3)]'
                : playKeyActive
                ? 'bg-slate-200 text-slate-950 border-white scale-[0.98]'
                : 'bg-[#19202E] text-slate-100 border-[#2E384E] hover:bg-[#222B3D]'
            }`}
          >
            {deck.isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
            <span>{deck.isPlaying ? 'Pause' : 'Play'}</span>
          </button>
        </InfotipTarget>

        <InfotipTarget tipId={`cue${deck.id}`}>
          <button
            type="button"
            onClick={() => onCue(deck.id)}
            className={`w-full ${
              compact ? 'h-10' : 'h-12 sm:h-11'
            } rounded-xl sm:rounded-lg border font-display text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap active:scale-[0.98] ${
              isHighlighted('cue') ? 'tutorial-highlight' : ''
            } bg-[#1A1D28] text-amber-300 border-amber-500/35 hover:bg-amber-500/15 hover:border-amber-400/60`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Cue</span>
          </button>
        </InfotipTarget>

        <InfotipTarget tipId={`sync${deck.id}`}>
          <button
            type="button"
            onClick={() => onSync(deck.id)}
            className={`w-full ${
              compact ? 'h-10' : 'h-12 sm:h-11'
            } rounded-xl sm:rounded-lg border font-display text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap active:scale-[0.98] ${
              isHighlighted('sync') ? 'tutorial-highlight' : ''
            } ${
              syncKey
                ? `${accentBg} text-slate-950 border-white`
                : 'bg-[#181D2A] text-slate-200 border-[#2C354A] hover:border-slate-400'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Sync</span>
          </button>
        </InfotipTarget>
      </div>

      {/* Desktop keyboard shortcut cue */}
      {!compact && (
        <div className="hidden sm:flex items-center justify-between text-[11px] text-slate-500 pt-0.5">
          <span className="flex items-center gap-1.5">
            <Disc3 className="w-3.5 h-3.5 text-slate-500" />
            <span>{isA ? 'Space: Play · R/T: BPM' : 'Enter: Play · [/]: BPM'}</span>
          </span>
          <span className="font-mono text-[10px]">
            {isA ? '1–4: Loop' : '7–0: Loop'}
          </span>
        </div>
      )}
    </div>
  );
};
