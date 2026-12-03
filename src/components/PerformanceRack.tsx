import React, { useRef, useState } from 'react';
import {
  Award,
  Circle,
  Download,
  Grid3X3,
  ListMusic,
  Lock,
  Radio,
  Sparkles,
  Square,
  Trash2,
  Unlock,
  Zap
} from 'lucide-react';
import { MidiDeviceInfo, MidiMessageEvent } from '../audio/midiController';
import { DailyDrill } from '../data/drills';
import { SAMPLER_PADS } from '../data/tracks';
import {
  DeckId,
  FXState,
  FXTarget,
  FXType,
  GigReport,
  MidiActionId,
  MidiMapping,
  SamplerPadId,
  SequencerState,
  TrackMeta
} from '../types/dj';
import { GigDrillsPanel } from './GigDrillsPanel';
import { InfotipTarget } from './Infotip';
import { SetlistMidiPanel } from './SetlistMidiPanel';
import { StepSequencerPanel } from './StepSequencerPanel';

export type StudioRackTab = 'fx' | 'sequencer' | 'gig' | 'setlist';

interface PerformanceRackProps {
  activeTab: StudioRackTab;
  onTabChange: (tab: StudioRackTab) => void;
  fx: FXState;
  onFxChange: (next: FXState) => void;
  onTriggerPad: (padId: SamplerPadId) => void;
  activePadId: SamplerPadId | null;
  highlightedControls: string[];
  isRecording: boolean;
  recordingSeconds: number;
  recordedUrl: string | null;
  onToggleRecord: () => void;
  onClearRecording: () => void;
  // Step Sequencer
  sequencer: SequencerState;
  sequencerStep: number;
  syncedBpm: number;
  onSequencerChange: (next: SequencerState) => void;
  // Gig Mode & Daily Drills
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
  // Setlist, Demo DJ & Web MIDI
  allTracks: TrackMeta[];
  setlistIds: string[];
  onAddToSetlist: (trackId: string) => void;
  onRemoveFromSetlist: (trackId: string) => void;
  onSortSetlistHarmonic: () => void;
  onLoadTrack: (deckId: DeckId, track: TrackMeta) => void;
  demoActive: boolean;
  demoCaption: string | null;
  onToggleDemoTransition: () => void;
  midiSupported: boolean;
  midiConnected: boolean;
  midiDevices: MidiDeviceInfo[];
  midiError: string | null;
  midiMapping: MidiMapping;
  midiLearningAction: MidiActionId | null;
  lastMidiMessage: MidiMessageEvent | null;
  onConnectMidi: () => void;
  onStartMidiLearn: (action: MidiActionId | null) => void;
  onClearMidiBinding: (action: MidiActionId) => void;
}

function formatRecTime(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function getFxAxisReadout(fx: FXState): string {
  const wetPct = Math.round(fx.y * 100);
  if (fx.type === 'echo') {
    const divisions = ['1/8', '1/4', '3/8', '1/2', '3/4', '1 Bar'];
    const idx = Math.min(divisions.length - 1, Math.floor(fx.x * divisions.length));
    return `${divisions[idx]} Echo · Wet ${wetPct}%`;
  }
  if (fx.type === 'reverb') {
    const tone = fx.x < 0.35 ? 'Dark Hall' : fx.x < 0.7 ? 'Club Room' : 'Bright Plate';
    return `${tone} · Wet ${wetPct}%`;
  }
  const rate = fx.x < 0.35 ? '1/4 Gate' : fx.x < 0.7 ? '1/8 Gate' : '1/16 Chop';
  return `${rate} · Depth ${wetPct}%`;
}

export const PerformanceRack: React.FC<PerformanceRackProps> = ({
  activeTab,
  onTabChange,
  fx,
  onFxChange,
  onTriggerPad,
  activePadId,
  highlightedControls,
  isRecording,
  recordingSeconds,
  recordedUrl,
  onToggleRecord,
  onClearRecording,
  sequencer,
  sequencerStep,
  syncedBpm,
  onSequencerChange,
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
  onStopDrill,
  allTracks,
  setlistIds,
  onAddToSetlist,
  onRemoveFromSetlist,
  onSortSetlistHarmonic,
  onLoadTrack,
  demoActive,
  demoCaption,
  onToggleDemoTransition,
  midiSupported,
  midiConnected,
  midiDevices,
  midiError,
  midiMapping,
  midiLearningAction,
  lastMidiMessage,
  onConnectMidi,
  onStartMidiLearn,
  onClearMidiBinding
}) => {
  const [latchMode, setLatchMode] = useState(true);
  const draggingRef = useRef(false);

  const fxHighlighted = highlightedControls.includes('beatFxPad');
  const padsHighlighted = highlightedControls.includes('samplerPads');

  const updateFromPointer = (e: React.PointerEvent<HTMLDivElement>, active: boolean) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    onFxChange({ ...fx, active, x, y });
  };

  const handlePadDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    updateFromPointer(e, true);
  };

  const handlePadMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateFromPointer(e, true);
  };

  const handlePadUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    if (!latchMode) {
      onFxChange({ ...fx, active: false });
    }
  };

  const fxTypes: { id: FXType; label: string }[] = [
    { id: 'echo', label: 'Echo' },
    { id: 'reverb', label: 'Reverb' },
    { id: 'gate', label: 'Gate' }
  ];

  const fxTargets: { id: FXTarget; label: string }[] = [
    { id: 'A', label: 'Deck A' },
    { id: 'B', label: 'Deck B' },
    { id: 'MASTER', label: 'Master' }
  ];

  const tabs: { id: StudioRackTab; label: string; icon: React.ReactNode; badge?: string }[] = [
    {
      id: 'fx',
      label: 'Beat FX & Sampler',
      icon: <Sparkles className="w-3.5 h-3.5" />,
      badge: fx.active ? 'ON' : undefined
    },
    {
      id: 'sequencer',
      label: 'Drum Sequencer',
      icon: <Grid3X3 className="w-3.5 h-3.5" />,
      badge: sequencer.playing ? 'PLAY' : undefined
    },
    {
      id: 'gig',
      label: 'Gig & Drills',
      icon: <Award className="w-3.5 h-3.5" />,
      badge: gigActive ? `${gigSecondsLeft}s` : activeDrillId ? `${drillSecondsLeft}s` : undefined
    },
    {
      id: 'setlist',
      label: 'Setlist & MIDI',
      icon: <ListMusic className="w-3.5 h-3.5" />,
      badge: demoActive ? 'DEMO' : midiConnected ? 'MIDI' : undefined
    }
  ];

  return (
    <section aria-label="Studio Performance Suite" className="flex flex-col gap-3">
      {/* 4-Tab Studio Suite Navigation */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`min-h-[40px] sm:min-h-0 px-3 py-2 sm:py-1.5 rounded-lg border text-xs font-display font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#192234] text-white border-sky-400/60'
                  : 'bg-[#11151F] text-slate-400 border-[#222836] hover:text-slate-200 hover:border-slate-500'
              }`}
            >
              <span className={active ? 'text-sky-400' : 'text-slate-500'}>{tab.icon}</span>
              <span>{tab.label}</span>
              {tab.badge && (
                <span className="font-mono text-[10px] text-emerald-400 ml-0.5">· {tab.badge}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Beat FX XY Pad + Sampler + Mix Recorder */}
      {activeTab === 'fx' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
          {/* Left: Live Beat FX XY Touch Pad */}
          <div className="lg:col-span-5 rounded-2xl sm:rounded-xl border border-[#222836] bg-[#131720] p-3.5 sm:p-4 flex flex-col justify-between gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#1E2432]">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-sky-400 shrink-0" />
                <h3 className="font-display text-sm font-semibold text-slate-100">Beat FX XY Pad</h3>
                <span className="font-mono text-[11px] text-slate-400">
                  · {fx.active ? 'ON' : 'BYPASS'}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setLatchMode((v) => !v)}
                  title={latchMode ? 'Latch Mode: FX stays on after release' : 'Momentary Mode: FX active only while touching pad'}
                  className={`min-h-[36px] sm:min-h-0 px-2.5 py-1 rounded-lg sm:rounded-md border text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer ${
                    latchMode
                      ? 'bg-[#1D2434] border-sky-400/50 text-sky-300'
                      : 'bg-[#0D1017] border-[#252D40] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {latchMode ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                  <span>{latchMode ? 'Latch' : 'Hold'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onFxChange({ ...fx, active: !fx.active })}
                  className={`min-h-[36px] sm:min-h-0 px-3 py-1 rounded-lg sm:rounded-md border text-[11px] font-mono font-semibold transition-colors cursor-pointer ${
                    fx.active
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                      : 'bg-[#181D2A] text-slate-300 border-[#2B3448] hover:border-slate-500'
                  }`}
                >
                  {fx.active ? 'FX ON' : 'FX OFF'}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center rounded-lg bg-[#0D1017] border border-[#1E2432] p-0.5">
                {fxTypes.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onFxChange({ ...fx, type: item.id })}
                    className={`min-h-[36px] sm:min-h-0 px-3 sm:px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      fx.type === item.id
                        ? 'bg-sky-500 text-slate-950 font-semibold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center rounded-lg bg-[#0D1017] border border-[#1E2432] p-0.5">
                {fxTargets.map((tgt) => (
                  <button
                    key={tgt.id}
                    type="button"
                    onClick={() => onFxChange({ ...fx, target: tgt.id })}
                    className={`min-h-[36px] sm:min-h-0 px-2.5 sm:px-2 py-1 rounded-md font-mono text-[11px] font-medium transition-colors cursor-pointer ${
                      fx.target === tgt.id
                        ? tgt.id === 'A'
                          ? 'bg-sky-500/25 text-sky-300'
                          : tgt.id === 'B'
                          ? 'bg-amber-500/25 text-amber-300'
                          : 'bg-emerald-500/25 text-emerald-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tgt.label}
                  </button>
                ))}
              </div>
            </div>

            <InfotipTarget tipId="beatFxPad">
              <div
                role="slider"
                aria-label="Beat FX XY Touch Pad"
                aria-valuenow={Math.round(fx.y * 100)}
                aria-valuemin={0}
                aria-valuemax={100}
                tabIndex={0}
                onPointerDown={handlePadDown}
                onPointerMove={handlePadMove}
                onPointerUp={handlePadUp}
                onPointerCancel={handlePadUp}
                className={`relative h-[148px] sm:h-[136px] w-full rounded-xl border bg-[#0A0D13] overflow-hidden select-none touch-none cursor-crosshair ${
                  fxHighlighted
                    ? 'tutorial-highlight border-sky-400'
                    : fx.active
                    ? 'border-sky-400/60 shadow-[inset_0_0_24px_rgba(56,189,248,0.14)]'
                    : 'border-[#252D40]'
                }`}
              >
                <div
                  className="pointer-events-none absolute inset-0 opacity-30"
                  style={{
                    backgroundImage:
                      'linear-gradient(to right, #232B3D 1px, transparent 1px), linear-gradient(to bottom, #232B3D 1px, transparent 1px)',
                    backgroundSize: '25% 25%'
                  }}
                />

                <div
                  className="pointer-events-none absolute inset-0 transition-opacity duration-150"
                  style={{
                    opacity: fx.active ? 0.9 : 0.25,
                    background: `radial-gradient(circle at ${fx.x * 100}% ${(1 - fx.y) * 100}%, ${
                      fx.type === 'echo'
                        ? 'rgba(56,189,248,0.34)'
                        : fx.type === 'reverb'
                        ? 'rgba(168,85,247,0.34)'
                        : 'rgba(245,158,11,0.34)'
                    }, transparent 58%)`
                  }}
                />

                <div
                  className="pointer-events-none absolute top-0 bottom-0 w-px bg-sky-400/40"
                  style={{ left: `${fx.x * 100}%` }}
                />
                <div
                  className="pointer-events-none absolute left-0 right-0 h-px bg-sky-400/40"
                  style={{ top: `${(1 - fx.y) * 100}%` }}
                />

                <div
                  style={{
                    left: `${fx.x * 100}%`,
                    top: `${(1 - fx.y) * 100}%`,
                    transform: 'translate(-50%, -50%)'
                  }}
                  className={`pointer-events-none absolute w-6 h-6 rounded-full border-2 transition-transform ${
                    fx.active
                      ? 'bg-sky-400/30 border-sky-300 shadow-[0_0_16px_rgba(56,189,248,0.75)] scale-110'
                      : 'bg-slate-800/70 border-slate-500'
                  }`}
                >
                  <div className="w-2 h-2 rounded-full bg-white absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
                </div>

                <div className="pointer-events-none absolute top-2 left-2.5 right-2.5 flex items-center justify-between text-[10px] font-mono text-slate-400">
                  <span>WET DEPTH ↑</span>
                  <span className={fx.active ? 'text-sky-300 font-semibold' : 'text-slate-400'}>
                    {getFxAxisReadout(fx)}
                  </span>
                </div>
                <div className="pointer-events-none absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[10px] font-mono text-slate-500">
                  <span>{fx.active ? 'Drag to sculpt live' : 'Touch & drag to engage FX'}</span>
                  <span>{fx.type === 'echo' ? 'TIME →' : fx.type === 'reverb' ? 'BRIGHTNESS →' : 'SPEED →'}</span>
                </div>
              </div>
            </InfotipTarget>
          </div>

          {/* Right: 6 Performance Sampler Pads + Live Mix Recorder */}
          <div className="lg:col-span-7 rounded-2xl sm:rounded-xl border border-[#222836] bg-[#131720] p-3.5 sm:p-4 flex flex-col justify-between gap-3.5">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#1E2432]">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-400 shrink-0" />
                <h3 className="font-display text-sm font-semibold text-slate-100">Performance Sampler Pads</h3>
              </div>
              <span className="font-mono text-[11px] text-slate-400 hidden sm:inline">
                Shift + 1–6 · Live One-Shots
              </span>
              <span className="font-mono text-[11px] text-slate-400 sm:hidden">
                Tap to Fire
              </span>
            </div>

            <InfotipTarget tipId="samplerPads">
              <div
                className={`grid grid-cols-2 sm:grid-cols-3 gap-2 ${
                  padsHighlighted ? 'tutorial-highlight p-1 rounded-xl' : ''
                }`}
              >
                {SAMPLER_PADS.map((pad) => {
                  const isHit = activePadId === pad.id;
                  return (
                    <button
                      key={pad.id}
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        onTriggerPad(pad.id);
                      }}
                      style={{
                        borderColor: isHit ? pad.accent : undefined,
                        boxShadow: isHit ? `0 0 18px ${pad.accent}55` : undefined
                      }}
                      className={`relative min-h-[58px] sm:min-h-[60px] px-3 py-2 rounded-xl sm:rounded-lg border text-left transition-all duration-100 select-none touch-manipulation cursor-pointer active:scale-[0.97] overflow-hidden ${
                        isHit
                          ? 'bg-[#1D2436] text-white'
                          : 'bg-[#0D1017] border-[#252D40] text-slate-200 hover:bg-[#161C29] hover:border-slate-500'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-display text-xs sm:text-[13px] font-semibold truncate">
                          {pad.label}
                        </span>
                        <span className="hidden sm:inline font-mono text-[10px] text-slate-500 shrink-0">
                          {pad.shortcut}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-400 truncate">{pad.shortLabel} One-Shot</p>
                      <div
                        style={{
                          backgroundColor: pad.accent,
                          opacity: isHit ? 1 : 0.45
                        }}
                        className="absolute bottom-0 left-0 right-0 h-[3px] transition-opacity"
                      />
                    </button>
                  );
                })}
              </div>
            </InfotipTarget>

            {/* Master Mix Recorder Strip */}
            <InfotipTarget tipId="mixRecorder">
              <div className="pt-2.5 border-t border-[#1E2432] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onToggleRecord}
                    className={`min-h-[44px] sm:min-h-0 px-3.5 py-2 sm:py-1.5 rounded-xl sm:rounded-lg border text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                      isRecording
                        ? 'bg-rose-500 text-white border-rose-400 shadow-[0_0_14px_rgba(244,63,94,0.4)]'
                        : 'bg-[#181D2A] text-slate-200 border-[#2C354A] hover:border-rose-400/60 hover:text-white'
                    }`}
                  >
                    {isRecording ? (
                      <>
                        <Square className="w-3.5 h-3.5 fill-current" />
                        <span className="font-mono tabular-nums">Stop Rec · {formatRecTime(recordingSeconds)}</span>
                      </>
                    ) : (
                      <>
                        <Circle className="w-3.5 h-3.5 text-rose-400 fill-rose-400" />
                        <span>Record Live Mix</span>
                      </>
                    )}
                  </button>

                  {!recordedUrl && (
                    <div className="flex items-center gap-1.5 text-xs text-slate-400">
                      <Radio className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span className="line-clamp-1">
                        {isRecording ? 'Capturing master bus + FX + sampler...' : 'Capture your live set as audio'}
                      </span>
                    </div>
                  )}
                </div>

                {recordedUrl && (
                  <div className="flex flex-wrap items-center gap-2 flex-1 sm:justify-end">
                    <audio controls src={recordedUrl} className="h-9 max-w-full sm:max-w-[230px] rounded-lg" />
                    <a
                      href={recordedUrl}
                      download="deckcraft-live-mix.webm"
                      className="min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold hover:bg-emerald-400 transition-colors flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Save</span>
                    </a>
                    <button
                      type="button"
                      onClick={onClearRecording}
                      aria-label="Discard recorded mix"
                      className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 p-2 sm:p-1.5 rounded-lg border border-[#2A3246] bg-[#181D2A] text-slate-400 hover:text-rose-300 hover:border-rose-500/40 transition-colors flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </InfotipTarget>
          </div>
        </div>
      )}

      {/* Tab 2: 8-Step Drum Sequencer */}
      {activeTab === 'sequencer' && (
        <StepSequencerPanel
          sequencer={sequencer}
          activeStep={sequencerStep}
          syncedBpm={syncedBpm}
          onChange={onSequencerChange}
        />
      )}

      {/* Tab 3: Gig Mode Transition Grader & Timed Drills */}
      {activeTab === 'gig' && (
        <GigDrillsPanel
          gigActive={gigActive}
          gigSecondsLeft={gigSecondsLeft}
          gigReport={gigReport}
          onStartGig={onStartGig}
          onStopGig={onStopGig}
          activeDrillId={activeDrillId}
          drillSecondsLeft={drillSecondsLeft}
          completedDrills={completedDrills}
          drillStatusMessage={drillStatusMessage}
          onStartDrill={onStartDrill}
          onStopDrill={onStopDrill}
        />
      )}

      {/* Tab 4: Setlist Planner, Demo DJ & Web MIDI Controller */}
      {activeTab === 'setlist' && (
        <SetlistMidiPanel
          allTracks={allTracks}
          setlistIds={setlistIds}
          onAddToSetlist={onAddToSetlist}
          onRemoveFromSetlist={onRemoveFromSetlist}
          onSortSetlistHarmonic={onSortSetlistHarmonic}
          onLoadTrack={onLoadTrack}
          demoActive={demoActive}
          demoCaption={demoCaption}
          onToggleDemoTransition={onToggleDemoTransition}
          midiSupported={midiSupported}
          midiConnected={midiConnected}
          midiDevices={midiDevices}
          midiError={midiError}
          midiMapping={midiMapping}
          midiLearningAction={midiLearningAction}
          lastMidiMessage={lastMidiMessage}
          onConnectMidi={onConnectMidi}
          onStartMidiLearn={onStartMidiLearn}
          onClearMidiBinding={onClearMidiBinding}
        />
      )}
    </section>
  );
};
