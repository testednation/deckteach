import React, { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { djEngine } from '../audio/DJEngine';
import { areKeysCompatible, shiftCamelotKey } from '../data/tracks';
import { DeckId, DeckState, LiveTelemetry, TrackMeta, WaveformData } from '../types/dj';
import { InfotipTarget } from './Infotip';

interface DualWaveformDisplayProps {
  deckA: DeckState;
  deckB: DeckState;
  trackA: TrackMeta;
  trackB: TrackMeta;
  waveformA: WaveformData | null;
  waveformB: WaveformData | null;
  telemetry: LiveTelemetry;
  highlightedControls: string[];
  blindMode: boolean;
  onToggleBlindMode: () => void;
  onSeek: (deckId: DeckId, seconds: number) => void;
}

const WINDOW_SECONDS = 8.0;

export const DualWaveformDisplay: React.FC<DualWaveformDisplayProps> = ({
  deckA,
  deckB,
  trackA,
  trackB,
  waveformA,
  waveformB,
  telemetry,
  highlightedControls,
  blindMode,
  onToggleBlindMode,
  onSeek
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ deck: DeckId; lastX: number } | null>(null);
  const [peeking, setPeeking] = useState(false);

  const isMasked = blindMode && !peeking;

  const stateRef = useRef({
    deckA,
    deckB,
    trackA,
    trackB,
    waveformA,
    waveformB
  });
  stateRef.current = { deckA, deckB, trackA, trackB, waveformA, waveformB };

  useEffect(() => {
    let rafId = 0;

    const drawDeckLane = (
      ctx: CanvasRenderingContext2D,
      deck: DeckState,
      track: TrackMeta,
      wave: WaveformData | null,
      pos: number,
      yTop: number,
      laneH: number,
      w: number,
      accentHex: string
    ) => {
      const centerX = w / 2;
      const midY = yTop + laneH / 2;
      const pxPerSec = w / WINDOW_SECONDS;
      const dur = wave?.duration || (track.bars * 4 * 60) / track.bpm;

      ctx.fillStyle = '#07090F';
      ctx.fillRect(0, yTop, w, laneH);

      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(w, midY);
      ctx.stroke();

      if (deck.loopActive && deck.loopEnd > deck.loopStart) {
        for (let wrap = -1; wrap <= 1; wrap++) {
          const sTime = deck.loopStart + wrap * dur;
          const eTime = deck.loopEnd + wrap * dur;
          const x1 = centerX + (sTime - pos) * pxPerSec;
          const x2 = centerX + (eTime - pos) * pxPerSec;
          if (x2 >= 0 && x1 <= w) {
            ctx.fillStyle = deck.id === 'A' ? 'rgba(56, 189, 248, 0.14)' : 'rgba(245, 158, 11, 0.14)';
            ctx.fillRect(x1, yTop, x2 - x1, laneH);
            ctx.strokeStyle = accentHex;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(x1, yTop);
            ctx.lineTo(x1, yTop + laneH);
            ctx.moveTo(x2, yTop);
            ctx.lineTo(x2, yTop + laneH);
            ctx.stroke();
          }
        }
      }

      if (wave) {
        const barStep = 3;
        const maxAmp = laneH * 0.42;
        const startSec = pos - WINDOW_SECONDS / 2;

        for (let x = 0; x < w; x += barStep) {
          const t = startSec + x / pxPerSec;
          const wrapped = ((t % dur) + dur) % dur;
          const bin = Math.min(wave.bins - 1, Math.floor((wrapped / dur) * wave.bins));

          const lVal = wave.low[bin];
          const mVal = wave.mid[bin];
          const hVal = wave.high[bin];

          const lowScale = (deck.killLow || !deck.stems.bass) ? 0.08 : Math.max(0.15, (deck.eqLow + 26) / 30);
          const midScale = (deck.killMid || !deck.stems.synth) ? 0.08 : Math.max(0.15, (deck.eqMid + 26) / 30);
          const highScale = (deck.killHigh || !deck.stems.hats) ? 0.08 : Math.max(0.15, (deck.eqHigh + 26) / 30);

          const lowH = lVal * maxAmp * lowScale;
          const midH = mVal * maxAmp * 0.85 * midScale;
          const highH = hVal * maxAmp * 0.65 * highScale;

          ctx.fillStyle = deck.id === 'A' ? 'rgba(14, 165, 233, 0.55)' : 'rgba(217, 119, 6, 0.55)';
          ctx.fillRect(x, midY - lowH, 2, lowH * 2);

          ctx.fillStyle = deck.id === 'A' ? 'rgba(125, 211, 252, 0.85)' : 'rgba(251, 191, 36, 0.85)';
          ctx.fillRect(x, midY - midH, 2, midH * 2);

          if (highH > 1.5) {
            ctx.fillStyle = 'rgba(241, 245, 249, 0.78)';
            ctx.fillRect(x, midY - highH, 1.5, highH * 2);
          }
        }
      }

      const beatDur = 60 / track.bpm;
      const startBeat = Math.floor((pos - WINDOW_SECONDS / 2) / beatDur) - 1;
      const endBeat = Math.ceil((pos + WINDOW_SECONDS / 2) / beatDur) + 1;

      for (let b = startBeat; b <= endBeat; b++) {
        const beatTime = b * beatDur;
        const bx = centerX + (beatTime - pos) * pxPerSec;
        if (bx < 0 || bx > w) continue;

        const mod4 = ((b % 4) + 4) % 4;
        const isDownbeat = mod4 === 0;
        ctx.strokeStyle = isDownbeat ? 'rgba(248, 113, 113, 0.85)' : 'rgba(148, 163, 184, 0.25)';
        ctx.lineWidth = isDownbeat ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(bx, yTop);
        ctx.lineTo(bx, yTop + laneH);
        ctx.stroke();

        if (isDownbeat) {
          ctx.fillStyle = '#F87171';
          ctx.fillRect(bx - 2, yTop, 4, 4);
        }
      }

      deck.hotCues.forEach((cueTime, idx) => {
        if (cueTime === null) return;
        for (let wrap = -1; wrap <= 1; wrap++) {
          const cx = centerX + (cueTime + wrap * dur - pos) * pxPerSec;
          if (cx >= 0 && cx <= w) {
            ctx.fillStyle = '#10B981';
            ctx.fillRect(cx - 1, yTop, 2, laneH);
            ctx.fillRect(cx - 1, yTop + 2, 13, 12);
            ctx.fillStyle = '#04120D';
            ctx.font = '700 9px "JetBrains Mono", monospace';
            ctx.fillText(String(idx + 1), cx + 2, yTop + 11);
          }
        }
      });
    };

    const render = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const rect = canvas.getBoundingClientRect();
        const w = Math.max(300, Math.floor(rect.width));
        const h = Math.max(100, Math.floor(rect.height));

        if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
          canvas.width = w * dpr;
          canvas.height = h * dpr;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);

          const { deckA: dA, deckB: dB, trackA: tA, trackB: tB, waveformA: wA, waveformB: wB } = stateRef.current;
          const posA = djEngine.getDeckPosition('A');
          const posB = djEngine.getDeckPosition('B');

          const dividerH = 2;
          const laneH = (h - dividerH) / 2;

          drawDeckLane(ctx, dA, tA, wA, posA, 0, laneH, w, '#38BDF8');

          ctx.fillStyle = '#1D2332';
          ctx.fillRect(0, laneH, w, dividerH);

          drawDeckLane(ctx, dB, tB, wB, posB, laneH + dividerH, laneH, w, '#F59E0B');

          const centerX = w / 2;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(centerX, 0);
          ctx.lineTo(centerX, h);
          ctx.stroke();

          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.moveTo(centerX - 5, 0);
          ctx.lineTo(centerX + 5, 0);
          ctx.lineTo(centerX, 6);
          ctx.closePath();
          ctx.fill();

          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isMasked) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relY = e.clientY - rect.top;
    const deck: DeckId = relY < rect.height / 2 ? 'A' : 'B';
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { deck, lastX: e.clientX };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - dragRef.current.lastX;
    dragRef.current.lastX = e.clientX;
    const pxPerSec = rect.width / WINDOW_SECONDS;
    const deltaSec = -dx / pxPerSec;
    const current = djEngine.getDeckPosition(dragRef.current.deck);
    onSeek(dragRef.current.deck, current + deltaSec);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const bothPlaying = deckA.isPlaying && deckB.isPlaying;
  const bpmMatched = telemetry.bpmDelta <= 0.45;
  const phaseLocked = bothPlaying && bpmMatched && telemetry.phaseErrorPct <= 14;

  const keyA = shiftCamelotKey(trackA.camelotKey, deckA.keyShift);
  const keyB = shiftCamelotKey(trackB.camelotKey, deckB.keyShift);
  const hasBothKeys = keyA !== '—' && keyB !== '—';
  const isSameKey = hasBothKeys && keyA === keyB;
  const isHarmonicMatch = hasBothKeys && areKeysCompatible(keyA, keyB);

  const phaseMarkerLeft = Math.max(8, Math.min(92, 50 + telemetry.phaseOffset * 84));
  const phaseHighlight = highlightedControls.includes('phaseMeter');
  const waveHighlight = highlightedControls.includes('waveforms');

  return (
    <section
      aria-label="Dual waveforms and beatmatch phase monitor"
      className="rounded-xl border border-[#222836] bg-[#11151E] overflow-hidden"
    >
      {/* Top Beatmatch, Phase Alignment & Blind Mode Bar */}
      <InfotipTarget tipId="phaseMeter">
        <div
          className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-3 sm:px-4 py-2 border-b border-[#1E2432] bg-[#0D1017] ${
            phaseHighlight ? 'tutorial-highlight' : ''
          }`}
        >
          {/* Left Deck A BPM telemetry */}
          <div className="flex items-center gap-2 sm:gap-3 text-[11px] sm:text-xs">
            <span className="font-mono font-semibold text-sky-400 whitespace-nowrap tabular-nums">
              A · {isMasked ? '•••' : deckA.effectiveBpm.toFixed(1)}
              <span className="hidden sm:inline"> BPM</span>
            </span>
            <span className="hidden md:inline text-slate-600" aria-hidden="true">/</span>
            <span className="hidden md:inline font-mono text-slate-400 tabular-nums">
              Bar {isMasked ? '•.•' : `${telemetry.A.bar}.${telemetry.A.beatInBar}`}
            </span>
          </div>

          {/* Center Phase Alignment Bar */}
          <div className="flex items-center gap-2 sm:gap-3 flex-1 max-w-md min-w-[160px] order-3 sm:order-2 w-full sm:w-auto">
            <span className="font-mono text-[10px] sm:text-[11px] text-slate-400 whitespace-nowrap tabular-nums">
              Δ {isMasked ? '••' : telemetry.bpmDelta.toFixed(1)}
            </span>

            <div className="relative flex-1 h-3 rounded bg-[#07090F] border border-[#23293A] overflow-hidden">
              <div className="absolute inset-y-0 left-[43%] right-[43%] bg-emerald-500/15 border-x border-emerald-500/35" />
              <div className="absolute inset-y-0 left-1/2 w-[1px] bg-slate-500/50" />
              {!isMasked && (
                <div
                  style={{ left: `${phaseMarkerLeft}%` }}
                  className={`absolute top-0.5 bottom-0.5 w-2 -ml-1 rounded-xs transition-colors duration-100 ${
                    phaseLocked
                      ? 'bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.8)]'
                      : bothPlaying
                      ? 'bg-amber-400'
                      : 'bg-slate-600'
                  }`}
                />
              )}
            </div>

            <span
              className={`font-mono text-[10px] sm:text-[11px] font-semibold whitespace-nowrap ${
                isMasked
                  ? 'text-sky-300'
                  : phaseLocked
                  ? 'text-emerald-400'
                  : bothPlaying && bpmMatched
                  ? 'text-amber-300'
                  : bothPlaying
                  ? 'text-rose-400'
                  : 'text-slate-500'
              }`}
            >
              {isMasked
                ? 'BY EAR'
                : !bothPlaying
                ? 'STANDBY'
                : phaseLocked
                ? 'LOCKED'
                : !bpmMatched
                ? 'MATCH BPM'
                : telemetry.phaseOffset > 0
                ? 'NUDGE B −'
                : 'NUDGE B +'}
            </span>
          </div>

          {/* Right Deck B BPM + Blind Mode / Peek Controls */}
          <div className="flex items-center gap-2 text-[11px] sm:text-xs order-2 sm:order-3">
            <span className="font-mono font-semibold text-amber-400 whitespace-nowrap tabular-nums">
              B · {isMasked ? '•••' : deckB.effectiveBpm.toFixed(1)}
              <span className="hidden sm:inline"> BPM</span>
            </span>

            <InfotipTarget tipId="blindMode">
              <div className="flex items-center gap-1 ml-1">
                <button
                  type="button"
                  onClick={onToggleBlindMode}
                  className={`px-2 py-1 rounded border font-mono text-[10px] font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                    blindMode
                      ? 'bg-sky-500/20 text-sky-300 border-sky-400/60'
                      : 'bg-[#141925] text-slate-400 border-[#252D40] hover:text-slate-200'
                  }`}
                >
                  {blindMode ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  <span>Blind</span>
                </button>
                {blindMode && (
                  <button
                    type="button"
                    onPointerDown={() => setPeeking(true)}
                    onPointerUp={() => setPeeking(false)}
                    onPointerLeave={() => setPeeking(false)}
                    onPointerCancel={() => setPeeking(false)}
                    className="px-2 py-1 rounded border border-amber-400/50 bg-amber-500/15 text-amber-300 font-mono text-[10px] font-semibold cursor-pointer select-none touch-none"
                  >
                    Peek
                  </button>
                )}
              </div>
            </InfotipTarget>
          </div>
        </div>
      </InfotipTarget>

      {/* Dual Stacked 60fps Canvas Waveforms with Live BPM & Camelot Key Overlay */}
      <InfotipTarget tipId="waveforms">
        <div className={`relative w-full h-[110px] sm:h-[136px] ${waveHighlight ? 'tutorial-highlight' : ''}`}>
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="w-full h-full block cursor-ew-resize touch-none"
          />

          {/* Blind Ear-Training Veil */}
          {isMasked && (
            <div className="absolute inset-0 z-20 bg-[#090C13]/95 backdrop-blur-sm flex flex-col items-center justify-center gap-1.5 px-4 text-center">
              <div className="flex items-center gap-2 font-mono text-xs font-semibold text-sky-300">
                <EyeOff className="w-4 h-4" />
                <span>BLIND EAR-TRAINING MODE ACTIVE</span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-400 max-w-md">
                Waveforms, BPM readouts, and phase bars are hidden. Listen closely to the kicks, adjust Tempo &amp; Nudge by ear, or hold <strong className="text-amber-300">Peek</strong> to check your alignment.
              </p>
            </div>
          )}

          {/* Deck A Live BPM & Camelot Key Overlay */}
          {!isMasked && (
            <div
              aria-label={`Deck A ${deckA.effectiveBpm.toFixed(1)} BPM, Camelot Key ${keyA}`}
              className="pointer-events-none absolute top-1.5 left-2 z-10 flex items-center gap-1.5 sm:gap-2 rounded bg-[#07090F]/85 backdrop-blur-[2px] border border-[#22293A]/90 px-2 py-0.5 text-[10px] sm:text-[11px] font-mono leading-tight shadow-sm"
            >
              <span className="font-semibold text-sky-400">A</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-100 font-semibold tabular-nums">
                {deckA.effectiveBpm.toFixed(1)} BPM
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className={`font-semibold ${isHarmonicMatch ? 'text-emerald-400' : 'text-sky-300'}`}>
                {keyA}
              </span>
              {deckA.keyShift !== 0 && (
                <span className="text-emerald-300 text-[9px]">
                  {deckA.keyShift > 0 ? `+${deckA.keyShift}st` : `${deckA.keyShift}st`}
                </span>
              )}
              <span className="hidden md:inline text-slate-400 font-sans text-[10px]">
                {trackA.musicalKey}
              </span>
            </div>
          )}

          {/* Deck B Live BPM & Camelot Key Overlay */}
          {!isMasked && (
            <div
              aria-label={`Deck B ${deckB.effectiveBpm.toFixed(1)} BPM, Camelot Key ${keyB}`}
              className="pointer-events-none absolute top-[calc(50%+6px)] left-2 z-10 flex items-center gap-1.5 sm:gap-2 rounded bg-[#07090F]/85 backdrop-blur-[2px] border border-[#22293A]/90 px-2 py-0.5 text-[10px] sm:text-[11px] font-mono leading-tight shadow-sm"
            >
              <span className="font-semibold text-amber-400">B</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-100 font-semibold tabular-nums">
                {deckB.effectiveBpm.toFixed(1)} BPM
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className={`font-semibold ${isHarmonicMatch ? 'text-emerald-400' : 'text-amber-300'}`}>
                {keyB}
              </span>
              {deckB.keyShift !== 0 && (
                <span className="text-emerald-300 text-[9px]">
                  {deckB.keyShift > 0 ? `+${deckB.keyShift}st` : `${deckB.keyShift}st`}
                </span>
              )}
              <span className="hidden md:inline text-slate-400 font-sans text-[10px]">
                {trackB.musicalKey}
              </span>
            </div>
          )}

          {/* Right-Edge Harmonic Mixing Compatibility Overlay */}
          {!isMasked && (
            <div
              aria-label={
                isSameKey
                  ? `Exact harmonic key match ${keyA}`
                  : isHarmonicMatch
                  ? `Harmonic Camelot match between ${keyA} and ${keyB}`
                  : `Key contrast between ${keyA} and ${keyB}`
              }
              className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 z-10 flex items-center gap-1.5 rounded bg-[#07090F]/88 backdrop-blur-[2px] border border-[#242C3F] px-2 py-1 text-[10px] sm:text-[11px] font-mono leading-none shadow-md"
            >
              {!hasBothKeys ? (
                <span className="text-slate-400">KEY · —</span>
              ) : isSameKey ? (
                <>
                  <span className="text-emerald-400 font-semibold">KEY LOCK</span>
                  <span className="hidden sm:inline text-slate-600" aria-hidden="true">·</span>
                  <span className="hidden sm:inline text-emerald-300">{keyA}</span>
                </>
              ) : isHarmonicMatch ? (
                <>
                  <span className="text-emerald-400 font-semibold">HARMONIC</span>
                  <span className="hidden sm:inline text-slate-600" aria-hidden="true">·</span>
                  <span className="hidden sm:inline text-emerald-300">
                    {keyA}↔{keyB}
                  </span>
                </>
              ) : (
                <>
                  <span className="text-amber-300 font-semibold">KEY SHIFT</span>
                  <span className="hidden sm:inline text-slate-600" aria-hidden="true">·</span>
                  <span className="hidden sm:inline text-slate-300">
                    {keyA}/{keyB}
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      </InfotipTarget>
    </section>
  );
};
