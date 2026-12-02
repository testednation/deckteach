import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Disc3, FolderOpen, HelpCircle, Keyboard, Pause, Play, RotateCcw, Sliders, Sparkles } from 'lucide-react';
import { djEngine } from './audio/DJEngine';
import { estimateBpmFromBuffer } from './audio/synthGenerator';
import { DeckUnit } from './components/DeckUnit';
import { DualWaveformDisplay } from './components/DualWaveformDisplay';
import { InfotipProvider } from './components/Infotip';
import { LessonCoachBar } from './components/LessonCoachBar';
import { MixerUnit } from './components/MixerUnit';
import { PerformanceRack } from './components/PerformanceRack';
import { ShortcutsModal } from './components/ShortcutsModal';
import { TrackCrateDrawer } from './components/TrackCrateDrawer';
import { CURRICULUM } from './data/curriculum';
import { BUILT_IN_TRACKS, SAMPLER_PADS } from './data/tracks';
import {
  AppMode,
  DeckId,
  DeckState,
  FXState,
  LessonActionFlags,
  LiveTelemetry,
  MixerState,
  SamplerPadId,
  TrackMeta,
  WaveformData
} from './types/dj';

const STORAGE_KEY_PROGRESS = 'deckcraft_completed_modules_v1';

function createInitialDeck(id: DeckId, track: TrackMeta): DeckState {
  return {
    id,
    trackId: track.id,
    isPlaying: false,
    tempoRate: 1.0,
    effectiveBpm: track.bpm,
    nudgeAmount: 0,
    cuePoint: 0,
    hotCues: [null, null, null, null],
    loopActive: false,
    loopBeats: 4,
    loopStart: 0,
    loopEnd: (4 * 60) / track.bpm,
    eqHigh: 0,
    eqMid: 0,
    eqLow: 0,
    killHigh: false,
    killMid: false,
    killLow: false,
    filter: 0,
    volume: 0.9
  };
}

const INITIAL_TELEMETRY: LiveTelemetry = {
  A: {
    position: 0,
    duration: 31.5,
    beatIndex: 0,
    bar: 1,
    beatInBar: 1,
    beatPhase: 0,
    vuLevel: 0,
    platterAngle: 0
  },
  B: {
    position: 0,
    duration: 30.5,
    beatIndex: 0,
    bar: 1,
    beatInBar: 1,
    beatPhase: 0,
    vuLevel: 0,
    platterAngle: 0
  },
  masterVuL: 0,
  masterVuR: 0,
  bpmDelta: 0,
  phaseOffset: 0,
  phaseErrorPct: 0
};

const EMPTY_ACTION_FLAGS: LessonActionFlags = {
  movedCrossfaderCenter: false,
  returnedCrossfaderA: false,
  usedCueA: false,
  usedLoopHalve: false,
  touchedNudgeB: false,
  usedBeatFx: false,
  triggeredSampler: false
};

/** Play a subtle studio confirmation chime using Web Audio when passing a tutorial step */
function playStepChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const freqs = [523.25, 659.25, 783.99];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.055);
      gain.gain.setValueAtTime(0.001, now + idx * 0.055);
      gain.gain.linearRampToValueAtTime(0.06, now + idx * 0.055 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.055 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.3);
    });
    window.setTimeout(() => ctx.close().catch(() => {}), 700);
  } catch {
    // ignore if audio blocked
  }
}

export default function App() {
  const [mode, setMode] = useState<AppMode>('academy');
  const [tracks, setTracks] = useState<TrackMeta[]>(BUILT_IN_TRACKS);
  const [waveforms, setWaveforms] = useState<Record<string, WaveformData>>({});
  const [readyTracks, setReadyTracks] = useState<boolean>(false);

  const [decks, setDecks] = useState<Record<DeckId, DeckState>>({
    A: createInitialDeck('A', BUILT_IN_TRACKS[0]),
    B: createInitialDeck('B', BUILT_IN_TRACKS[4])
  });

  const [mixer, setMixer] = useState<MixerState>({
    crossfader: 0,
    masterVolume: 0.85,
    masterMuted: false
  });

  const [telemetry, setTelemetry] = useState<LiveTelemetry>(INITIAL_TELEMETRY);

  // Academy curriculum state
  const [moduleIndex, setModuleIndex] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);
  const [stepPassed, setStepPassed] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);
  const [actionFlags, setActionFlags] = useState<LessonActionFlags>(EMPTY_ACTION_FLAGS);
  const [completedModuleIds, setCompletedModuleIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_PROGRESS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  // UI Overlays & Helpers
  const [infotipsEnabled, setInfotipsEnabled] = useState(true);
  const [inspectAllShortcuts, setInspectAllShortcuts] = useState(false);
  const [crateOpen, setCrateOpen] = useState(false);
  const [crateTargetDeck, setCrateTargetDeck] = useState<DeckId | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [activeKeys, setActiveKeys] = useState<Set<string>>(new Set());
  const [mobilePanel, setMobilePanel] = useState<'A' | 'mixer' | 'B' | 'fx'>('A');

  // Live Beat FX, Sampler Pads & Master Mix Recorder state
  const [fx, setFx] = useState<FXState>({
    active: false,
    type: 'echo',
    target: 'A',
    x: 0.5,
    y: 0.6
  });
  const [activePadId, setActivePadId] = useState<SamplerPadId | null>(null);
  const padTimeoutRef = useRef<number | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);

  // Refs for fresh state inside rAF and keyboard handlers
  const decksRef = useRef(decks);
  decksRef.current = decks;
  const mixerRef = useRef(mixer);
  mixerRef.current = mixer;
  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;
  const actionFlagsRef = useRef(actionFlags);
  actionFlagsRef.current = actionFlags;
  const holdAccumRef = useRef(0);
  const stepPassedRef = useRef(stepPassed);
  stepPassedRef.current = stepPassed;
  const modeRef = useRef(mode);
  modeRef.current = mode;

  const currentModule = CURRICULUM[moduleIndex];
  const currentStep = currentModule.steps[stepIndex];

  const trackA = useMemo(
    () => tracks.find((t) => t.id === decks.A.trackId) || BUILT_IN_TRACKS[0],
    [tracks, decks.A.trackId]
  );
  const trackB = useMemo(
    () => tracks.find((t) => t.id === decks.B.trackId) || BUILT_IN_TRACKS[1],
    [tracks, decks.B.trackId]
  );

  // Save completed modules
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_PROGRESS, JSON.stringify(completedModuleIds));
    } catch {
      // ignore
    }
  }, [completedModuleIds]);

  // Pre-synthesize initial studio tracks on mount and warm up the rest seamlessly
  useEffect(() => {
    let cancelled = false;
    djEngine.registerTracks(BUILT_IN_TRACKS);

    const bootstrap = async () => {
      // Render initial two deck tracks immediately for instant visual waveforms
      const initialA = BUILT_IN_TRACKS[0];
      const initialB = BUILT_IN_TRACKS[4];
      const [waveA, waveB] = await Promise.all([
        djEngine.loadTrack('A', initialA, 0, false),
        djEngine.loadTrack('B', initialB, 0, false)
      ]);
      if (cancelled) return;
      setWaveforms((prev) => ({
        ...prev,
        [initialA.id]: waveA,
        [initialB.id]: waveB
      }));
      setReadyTracks(true);

      // Warm up the remaining 4 tracks sequentially in the background
      for (const t of BUILT_IN_TRACKS) {
        if (cancelled) return;
        if (t.id === initialA.id || t.id === initialB.id) continue;
        const w = await djEngine.prepareTrack(t);
        if (cancelled) return;
        setWaveforms((prev) => ({ ...prev, [t.id]: w }));
      }
    };

    bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  // Push EQ, filter, and volume state into Web Audio nodes whenever deck state updates
  useEffect(() => {
    djEngine.applyDeckAudioParams(decks.A);
    djEngine.applyDeckAudioParams(decks.B);
  }, [decks]);

  // Push mixer state into Web Audio engine
  useEffect(() => {
    djEngine.applyMixerParams(mixer);
  }, [mixer]);

  // Push Beat FX state into Web Audio engine
  useEffect(() => {
    djEngine.applyFXParams(fx);
  }, [fx]);

  // Live Mix Recorder elapsed timer
  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => {
      setRecordingSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRecording]);

  // Revoke previous object URL when clearing/unmounting
  useEffect(() => {
    return () => {
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    };
  }, [recordedUrl]);

  // Core Deck & Mixer Handlers
  const loadTrackOnDeck = useCallback(async (deckId: DeckId, trackId: string, startPosition = 0, autoPlay = false) => {
    const track = tracksRef.current.find((t) => t.id === trackId);
    if (!track) return;
    if (autoPlay) {
      await djEngine.ensureAudioContext();
    }
    const wave = await djEngine.loadTrack(deckId, track, startPosition, autoPlay);
    setWaveforms((prev) => ({ ...prev, [track.id]: wave }));
    setDecks((prev) => ({
      ...prev,
      [deckId]: {
        ...prev[deckId],
        trackId: track.id,
        isPlaying: autoPlay,
        tempoRate: 1.0,
        effectiveBpm: track.bpm,
        nudgeAmount: 0,
        cuePoint: startPosition,
        hotCues: [null, null, null, null],
        loopActive: false,
        loopStart: 0,
        loopEnd: (4 * 60) / track.bpm
      }
    }));
  }, []);

  const applyLessonModuleSetup = useCallback(
    async (modIdx: number, allowAutoPlay: boolean) => {
      const mod = CURRICULUM[modIdx];
      if (!mod) return;
      const s = mod.setup;
      const tA = tracksRef.current.find((t) => t.id === s.trackA) || BUILT_IN_TRACKS[0];
      const tB = tracksRef.current.find((t) => t.id === s.trackB) || BUILT_IN_TRACKS[1];

      if (allowAutoPlay && (s.deckAPlaying || s.deckBPlaying)) {
        await djEngine.ensureAudioContext();
      }

      const [waveA, waveB] = await Promise.all([
        djEngine.loadTrack('A', tA, s.deckAPosition ?? 0, Boolean(allowAutoPlay && s.deckAPlaying)),
        djEngine.loadTrack('B', tB, s.deckBPosition ?? 0, Boolean(allowAutoPlay && s.deckBPlaying))
      ]);

      const rateA = s.deckATempoRate ?? 1.0;
      const rateB = s.deckBTempoRate ?? 1.0;
      djEngine.setTempoRate('A', rateA);
      djEngine.setTempoRate('B', rateB);

      setWaveforms((prev) => ({ ...prev, [tA.id]: waveA, [tB.id]: waveB }));

      const nextDeckA: DeckState = {
        ...createInitialDeck('A', tA),
        isPlaying: Boolean(allowAutoPlay && s.deckAPlaying),
        tempoRate: rateA,
        effectiveBpm: tA.bpm * rateA,
        cuePoint: s.deckAPosition ?? 0,
        eqLow: s.deckALow ?? 0,
        eqMid: s.deckAMid ?? 0,
        eqHigh: s.deckAHigh ?? 0,
        volume: s.deckAVolume ?? 0.9
      };

      const nextDeckB: DeckState = {
        ...createInitialDeck('B', tB),
        isPlaying: Boolean(allowAutoPlay && s.deckBPlaying),
        tempoRate: rateB,
        effectiveBpm: tB.bpm * rateB,
        cuePoint: s.deckBPosition ?? 0,
        eqLow: s.deckBLow ?? 0,
        eqMid: s.deckBMid ?? 0,
        eqHigh: s.deckBHigh ?? 0,
        volume: s.deckBVolume ?? 0.9
      };

      setDecks({ A: nextDeckA, B: nextDeckB });
      setMixer((prev) => ({
        ...prev,
        crossfader: s.crossfader ?? 0
      }));
      setFx((prev) => ({ ...prev, active: false }));
      setStepIndex(0);
      setStepPassed(false);
      setHoldProgress(0);
      holdAccumRef.current = 0;
      setActionFlags(EMPTY_ACTION_FLAGS);
    },
    []
  );

  const handleTogglePlay = useCallback(async (deckId: DeckId) => {
    const currentlyPlaying = decksRef.current[deckId].isPlaying;
    if (currentlyPlaying) {
      djEngine.pause(deckId);
      setDecks((prev) => ({
        ...prev,
        [deckId]: { ...prev[deckId], isPlaying: false }
      }));
    } else {
      await djEngine.play(deckId);
      djEngine.applyDeckAudioParams(decksRef.current[deckId]);
      djEngine.applyMixerParams(mixerRef.current);
      setDecks((prev) => ({
        ...prev,
        [deckId]: { ...prev[deckId], isPlaying: true }
      }));
    }
  }, []);

  const handleCue = useCallback((deckId: DeckId) => {
    const deck = decksRef.current[deckId];
    const currentPos = djEngine.getDeckPosition(deckId);
    if (deckId === 'A') {
      setActionFlags((f) => ({ ...f, usedCueA: true }));
    }

    if (deck.isPlaying) {
      djEngine.pause(deckId);
      djEngine.seek(deckId, deck.cuePoint);
      setDecks((prev) => ({
        ...prev,
        [deckId]: { ...prev[deckId], isPlaying: false }
      }));
    } else if (Math.abs(currentPos - deck.cuePoint) > 0.15) {
      // Save new Cue point at current paused position
      setDecks((prev) => ({
        ...prev,
        [deckId]: { ...prev[deckId], cuePoint: currentPos }
      }));
    } else {
      // Already at cue point — snap clean
      djEngine.seek(deckId, deck.cuePoint);
    }
  }, []);

  const handleSync = useCallback((deckId: DeckId) => {
    const other: DeckId = deckId === 'A' ? 'B' : 'A';
    const track = tracksRef.current.find((t) => t.id === decksRef.current[deckId].trackId);
    if (!track) return;
    const syncedRate = djEngine.syncDeckTo(deckId, other);
    setDecks((prev) => ({
      ...prev,
      [deckId]: {
        ...prev[deckId],
        tempoRate: syncedRate,
        effectiveBpm: track.bpm * syncedRate
      }
    }));
  }, []);

  const handleTempoChange = useCallback((deckId: DeckId, rate: number) => {
    const clamped = Math.max(0.9, Math.min(1.1, rate));
    const track = tracksRef.current.find((t) => t.id === decksRef.current[deckId].trackId);
    const nativeBpm = track ? track.bpm : 122;
    djEngine.setTempoRate(deckId, clamped);
    setDecks((prev) => ({
      ...prev,
      [deckId]: {
        ...prev[deckId],
        tempoRate: clamped,
        effectiveBpm: nativeBpm * clamped
      }
    }));
  }, []);

  const handleNudgeStart = useCallback((deckId: DeckId, dir: -1 | 1) => {
    const amount = dir * 0.045;
    djEngine.setNudge(deckId, amount);
    if (deckId === 'B') {
      setActionFlags((f) => ({ ...f, touchedNudgeB: true }));
    }
    setDecks((prev) => ({
      ...prev,
      [deckId]: { ...prev[deckId], nudgeAmount: amount }
    }));
  }, []);

  const handleNudgeEnd = useCallback((deckId: DeckId) => {
    djEngine.setNudge(deckId, 0);
    setDecks((prev) => ({
      ...prev,
      [deckId]: { ...prev[deckId], nudgeAmount: 0 }
    }));
  }, []);

  const handleSeek = useCallback((deckId: DeckId, seconds: number) => {
    djEngine.seek(deckId, seconds);
  }, []);

  const handleScrub = useCallback((deckId: DeckId, deltaSeconds: number) => {
    djEngine.scrub(deckId, deltaSeconds);
  }, []);

  const handleTriggerLoop = useCallback((deckId: DeckId, beats: 1 | 2 | 4 | 8) => {
    const deck = decksRef.current[deckId];
    const track = tracksRef.current.find((t) => t.id === deck.trackId);
    if (!track) return;

    // Clicking the already-active loop size toggles it off cleanly
    if (deck.loopActive && deck.loopBeats === beats) {
      djEngine.setLoop(deckId, false, deck.loopStart, deck.loopEnd);
      setDecks((prev) => ({
        ...prev,
        [deckId]: { ...prev[deckId], loopActive: false }
      }));
      return;
    }

    const beatDur = 60 / track.bpm;
    const dur = djEngine.getTrackDuration(track.id);
    const pos = djEngine.getDeckPosition(deckId);
    // Keep existing loopStart if resizing an active loop, otherwise snap to nearest beat boundary
    const loopStart = deck.loopActive
      ? deck.loopStart
      : Math.floor(pos / beatDur) * beatDur;
    const loopLen = beats * beatDur;
    const loopEnd = Math.min(dur, loopStart + loopLen);

    if (deck.loopActive && beats < deck.loopBeats) {
      setActionFlags((f) => ({ ...f, usedLoopHalve: true }));
    }

    djEngine.setLoop(deckId, true, loopStart, loopEnd);
    setDecks((prev) => ({
      ...prev,
      [deckId]: {
        ...prev[deckId],
        loopActive: true,
        loopBeats: beats,
        loopStart,
        loopEnd
      }
    }));
  }, []);

  const handleExitLoop = useCallback((deckId: DeckId) => {
    const deck = decksRef.current[deckId];
    if (!deck.loopActive) return;
    djEngine.setLoop(deckId, false, deck.loopStart, deck.loopEnd);
    setDecks((prev) => ({
      ...prev,
      [deckId]: { ...prev[deckId], loopActive: false }
    }));
  }, []);

  const handleHotCue = useCallback(async (deckId: DeckId, index: number, clear: boolean) => {
    const deck = decksRef.current[deckId];
    const existing = deck.hotCues[index];

    if (clear) {
      const nextCues = [...deck.hotCues];
      nextCues[index] = null;
      setDecks((prev) => ({
        ...prev,
        [deckId]: { ...prev[deckId], hotCues: nextCues }
      }));
      return;
    }

    if (existing === null) {
      const pos = djEngine.getDeckPosition(deckId);
      const nextCues = [...deck.hotCues];
      nextCues[index] = pos;
      setDecks((prev) => ({
        ...prev,
        [deckId]: { ...prev[deckId], hotCues: nextCues }
      }));
    } else {
      djEngine.seek(deckId, existing);
      if (!deck.isPlaying) {
        await djEngine.play(deckId);
        setDecks((prev) => ({
          ...prev,
          [deckId]: { ...prev[deckId], isPlaying: true }
        }));
      }
    }
  }, []);

  const handleEqChange = useCallback((deckId: DeckId, band: 'high' | 'mid' | 'low', value: number) => {
    setDecks((prev) => {
      const d = prev[deckId];
      if (band === 'high') return { ...prev, [deckId]: { ...d, eqHigh: value, killHigh: false } };
      if (band === 'mid') return { ...prev, [deckId]: { ...d, eqMid: value, killMid: false } };
      return { ...prev, [deckId]: { ...d, eqLow: value, killLow: false } };
    });
  }, []);

  const handleToggleKill = useCallback((deckId: DeckId, band: 'high' | 'mid' | 'low') => {
    setDecks((prev) => {
      const d = prev[deckId];
      if (band === 'high') return { ...prev, [deckId]: { ...d, killHigh: !d.killHigh } };
      if (band === 'mid') return { ...prev, [deckId]: { ...d, killMid: !d.killMid } };
      return { ...prev, [deckId]: { ...d, killLow: !d.killLow } };
    });
  }, []);

  const handleFilterChange = useCallback((deckId: DeckId, value: number) => {
    setDecks((prev) => ({
      ...prev,
      [deckId]: { ...prev[deckId], filter: value }
    }));
  }, []);

  const handleVolumeChange = useCallback((deckId: DeckId, value: number) => {
    setDecks((prev) => ({
      ...prev,
      [deckId]: { ...prev[deckId], volume: value }
    }));
  }, []);

  const handleCrossfaderChange = useCallback((value: number) => {
    const clamped = Math.max(0, Math.min(1, value));
    setMixer((prev) => ({ ...prev, crossfader: clamped }));
    setActionFlags((prev) => {
      let moved = prev.movedCrossfaderCenter;
      let returned = prev.returnedCrossfaderA;
      if (clamped >= 0.4 && clamped <= 0.6) moved = true;
      if (moved && clamped <= 0.15) returned = true;
      if (moved === prev.movedCrossfaderCenter && returned === prev.returnedCrossfaderA) return prev;
      return { ...prev, movedCrossfaderCenter: moved, returnedCrossfaderA: returned };
    });
  }, []);

  const handleResetMixerFlat = useCallback(() => {
    setDecks((prev) => ({
      A: { ...prev.A, eqHigh: 0, eqMid: 0, eqLow: 0, killHigh: false, killMid: false, killLow: false, filter: 0, volume: 0.9 },
      B: { ...prev.B, eqHigh: 0, eqMid: 0, eqLow: 0, killHigh: false, killMid: false, killLow: false, filter: 0, volume: 0.9 }
    }));
    setMixer((prev) => ({ ...prev, crossfader: 0.5 }));
    setFx((prev) => ({ ...prev, active: false }));
  }, []);

  const handleFxChange = useCallback((next: FXState) => {
    setFx(next);
    if (next.active) {
      setActionFlags((prev) => (prev.usedBeatFx ? prev : { ...prev, usedBeatFx: true }));
    }
  }, []);

  const handleTriggerPad = useCallback(async (padId: SamplerPadId) => {
    setActivePadId(padId);
    if (padTimeoutRef.current) window.clearTimeout(padTimeoutRef.current);
    padTimeoutRef.current = window.setTimeout(() => setActivePadId(null), 320);
    setActionFlags((prev) => (prev.triggeredSampler ? prev : { ...prev, triggeredSampler: true }));
    await djEngine.triggerSamplerPad(padId);
  }, []);

  const handleToggleRecord = useCallback(async () => {
    if (isRecording) {
      const url = await djEngine.stopRecording();
      setIsRecording(false);
      if (url) {
        setRecordedUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return url;
        });
      }
    } else {
      setRecordingSeconds(0);
      const started = await djEngine.startRecording();
      if (started) {
        setIsRecording(true);
      }
    }
  }, [isRecording]);

  const handleClearRecording = useCallback(() => {
    setRecordedUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setRecordingSeconds(0);
  }, []);

  const handleUploadAudio = useCallback(async (file: File, targetDeck: DeckId) => {
    const ctx = await djEngine.ensureAudioContext();
    const arrayBuffer = await file.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    const detectedBpm = estimateBpmFromBuffer(audioBuffer);
    const cleanName = file.name.replace(/\.[^/.]+$/, '');
    const customId = `custom_${Date.now()}`;

    const customTrack: TrackMeta = {
      id: customId,
      title: cleanName,
      artist: 'Local Import',
      genre: 'Custom Audio',
      bpm: detectedBpm,
      camelotKey: '—',
      musicalKey: 'Detected',
      bars: Math.max(4, Math.round((audioBuffer.duration * detectedBpm) / 240)),
      accentColor: targetDeck === 'A' ? '#38BDF8' : '#F59E0B',
      description: `User-imported audio file (${Math.round(audioBuffer.duration)}s · ~${detectedBpm} BPM estimated).`,
      isCustom: true,
      synthPreset: 'custom'
    };

    const wave = djEngine.registerCustomTrack(customTrack, audioBuffer);
    setTracks((prev) => [customTrack, ...prev]);
    setWaveforms((prev) => ({ ...prev, [customId]: wave }));
    await djEngine.loadTrack(targetDeck, customTrack, 0, false);
    setDecks((prev) => ({
      ...prev,
      [targetDeck]: createInitialDeck(targetDeck, customTrack)
    }));
    setMode('sandbox');
  }, []);

  // Telemetry ticker (~30fps) & Live Academy Step Evaluator
  useEffect(() => {
    let rafId = 0;
    let lastTick = performance.now();

    const loop = (now: number) => {
      const dt = (now - lastTick) / 1000;
      if (dt >= 0.033) {
        lastTick = now;
        const tel = djEngine.getTelemetry();
        setTelemetry(tel);

        // Live lesson verification when in Academy mode
        if (modeRef.current === 'academy' && !stepPassedRef.current) {
          const mod = CURRICULUM[moduleIndex];
          const step = mod?.steps[stepIndex];
          if (step) {
            const evalRes = step.evaluate(decksRef.current, mixerRef.current, tel, actionFlagsRef.current);
            const holdReq = step.holdSeconds || 0;

            if (evalRes.completed) {
              if (holdReq <= 0) {
                stepPassedRef.current = true;
                setStepPassed(true);
                setHoldProgress(1);
                playStepChime();
                if (stepIndex === mod.steps.length - 1) {
                  setCompletedModuleIds((prev) => (prev.includes(mod.id) ? prev : [...prev, mod.id]));
                }
              } else {
                holdAccumRef.current = Math.min(holdReq, holdAccumRef.current + dt);
                const prog = holdAccumRef.current / holdReq;
                setHoldProgress(prog);
                if (holdAccumRef.current >= holdReq) {
                  stepPassedRef.current = true;
                  setStepPassed(true);
                  playStepChime();
                  if (stepIndex === mod.steps.length - 1) {
                    setCompletedModuleIds((prev) => (prev.includes(mod.id) ? prev : [...prev, mod.id]));
                  }
                }
              }
            } else if (holdAccumRef.current > 0) {
              holdAccumRef.current = Math.max(0, holdAccumRef.current - dt * 1.5);
              setHoldProgress(holdReq > 0 ? holdAccumRef.current / holdReq : 0);
            }
          }
        }
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [moduleIndex, stepIndex]);

  // Global Keyboard Shortcuts (Left hand = Deck A, Right hand = Deck B, Arrows = Crossfader)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' && (e.target as HTMLInputElement).type !== 'range') return;
      if (tag === 'TEXTAREA') return;

      const key = e.key.toLowerCase();

      if (key === 'escape') {
        setCrateOpen(false);
        setShortcutsOpen(false);
        return;
      }

      if (key === '?' || key === '/') {
        e.preventDefault();
        setShortcutsOpen((s) => !s);
        return;
      }

      if (key === 'h') {
        e.preventDefault();
        setInspectAllShortcuts((v) => !v);
        setInfotipsEnabled(true);
        return;
      }

      // Track pressed keys for visual button feedback
      if (!e.repeat) {
        setActiveKeys((prev) => {
          const next = new Set(prev);
          next.add(key);
          return next;
        });
      }

      // Transport
      if (key === ' ' || (key === 'q' && !e.shiftKey)) {
        if (!e.repeat) {
          e.preventDefault();
          handleTogglePlay('A');
        }
        return;
      }
      if (key === 'q' && e.shiftKey) {
        if (!e.repeat) {
          e.preventDefault();
          handleCue('A');
        }
        return;
      }
      if (key === 'enter' || (key === 'p' && !e.shiftKey)) {
        if (!e.repeat) {
          e.preventDefault();
          handleTogglePlay('B');
        }
        return;
      }
      if (key === 'p' && e.shiftKey) {
        if (!e.repeat) {
          e.preventDefault();
          handleCue('B');
        }
        return;
      }

      // Momentary Pitch Bend Nudges
      if (key === 'w' && !e.repeat) {
        handleNudgeStart('A', -1);
        return;
      }
      if (key === 'e' && !e.repeat) {
        handleNudgeStart('A', 1);
        return;
      }
      if (key === 'u' && !e.repeat) {
        handleNudgeStart('B', -1);
        return;
      }
      if (key === 'i' && !e.repeat) {
        handleNudgeStart('B', 1);
        return;
      }

      // Tempo Pitch Steps (+/- 0.2 BPM)
      if (key === 'r' || key === 't') {
        e.preventDefault();
        const t = tracksRef.current.find((tr) => tr.id === decksRef.current.A.trackId);
        const stepRate = 0.2 / (t?.bpm || 122);
        handleTempoChange('A', decksRef.current.A.tempoRate + (key === 't' ? stepRate : -stepRate));
        return;
      }
      if (key === '[' || key === ']') {
        e.preventDefault();
        const t = tracksRef.current.find((tr) => tr.id === decksRef.current.B.trackId);
        const stepRate = 0.2 / (t?.bpm || 126);
        handleTempoChange('B', decksRef.current.B.tempoRate + (key === ']' ? stepRate : -stepRate));
        return;
      }

      // Performance Sampler Pads (Shift + 1..6)
      if (e.shiftKey && !e.repeat && e.code.startsWith('Digit')) {
        const digit = parseInt(e.code.replace('Digit', ''), 10);
        if (digit >= 1 && digit <= SAMPLER_PADS.length) {
          e.preventDefault();
          handleTriggerPad(SAMPLER_PADS[digit - 1].id);
          return;
        }
      }

      // Auto-Loops (Deck A: 1,2,3,4 & Z exit; Deck B: 7,8,9,0 & M exit)
      if (!e.repeat && !e.shiftKey) {
        if (key === '1') handleTriggerLoop('A', 1);
        else if (key === '2') handleTriggerLoop('A', 2);
        else if (key === '3') handleTriggerLoop('A', 4);
        else if (key === '4') handleTriggerLoop('A', 8);
        else if (key === 'z') handleExitLoop('A');
        else if (key === '7') handleTriggerLoop('B', 1);
        else if (key === '8') handleTriggerLoop('B', 2);
        else if (key === '9') handleTriggerLoop('B', 4);
        else if (key === '0') handleTriggerLoop('B', 8);
        else if (key === 'm') handleExitLoop('B');
        // EQ Kill Switches
        else if (key === 'a') handleToggleKill('A', 'low');
        else if (key === 's') handleToggleKill('A', 'mid');
        else if (key === 'd') handleToggleKill('A', 'high');
        else if (key === 'j') handleToggleKill('B', 'low');
        else if (key === 'k') handleToggleKill('B', 'mid');
        else if (key === 'l') handleToggleKill('B', 'high');
        // Beat Sync
        else if (key === 'x') handleSync('A');
        else if (key === 'n') handleSync('B');
        // Crossfader Center
        else if (key === 'c') handleCrossfaderChange(0.5);
      }

      // Crossfader Glide Left / Right
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleCrossfaderChange(mixerRef.current.crossfader - 0.05);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleCrossfaderChange(mixerRef.current.crossfader + 0.05);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      setActiveKeys((prev) => {
        if (!prev.has(key)) return prev;
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
      if (key === 'w' || key === 'e') handleNudgeEnd('A');
      if (key === 'u' || key === 'i') handleNudgeEnd('B');
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    handleCrossfaderChange,
    handleCue,
    handleExitLoop,
    handleNudgeEnd,
    handleNudgeStart,
    handleSync,
    handleTempoChange,
    handleToggleKill,
    handleTogglePlay,
    handleTriggerLoop,
    handleTriggerPad
  ]);

  // Academy Navigation Handlers
  const handleSelectModule = useCallback(
    (idx: number) => {
      setModuleIndex(idx);
      setMode('academy');
      applyLessonModuleSetup(idx, true);
    },
    [applyLessonModuleSetup]
  );

  const handleNextStep = useCallback(() => {
    const mod = CURRICULUM[moduleIndex];
    if (stepIndex < mod.steps.length - 1) {
      setStepIndex((s) => s + 1);
      setStepPassed(false);
      setHoldProgress(0);
      holdAccumRef.current = 0;
    } else if (moduleIndex < CURRICULUM.length - 1) {
      const nextIdx = moduleIndex + 1;
      setModuleIndex(nextIdx);
      applyLessonModuleSetup(nextIdx, true);
    } else {
      // Completed final hero module — mark complete
      setCompletedModuleIds((prev) => (prev.includes(mod.id) ? prev : [...prev, mod.id]));
      setStepPassed(true);
    }
  }, [applyLessonModuleSetup, moduleIndex, stepIndex]);

  const handleResetModule = useCallback(() => {
    applyLessonModuleSetup(moduleIndex, true);
  }, [applyLessonModuleSetup, moduleIndex]);

  // Current live step evaluation for UI display
  const currentEvaluation = useMemo(
    () => currentStep.evaluate(decks, mixer, telemetry, actionFlags),
    [currentStep, decks, mixer, telemetry, actionFlags]
  );

  const moduleComplete = stepPassed && stepIndex === currentModule.steps.length - 1;
  const allModulesComplete = completedModuleIds.length >= CURRICULUM.length;
  const totalXp = useMemo(
    () =>
      CURRICULUM.reduce(
        (acc, mod) => acc + (completedModuleIds.includes(mod.id) ? mod.xpReward : 0),
        0
      ),
    [completedModuleIds]
  );

  const highlightedControls =
    mode === 'academy' && !stepPassed ? currentStep.highlightControls : [];

  // Helper to detect which console panel(s) contain highlighted controls for current Academy step
  const panelHasTarget = useMemo(() => {
    const hasA = highlightedControls.some((c) =>
      ['playA', 'cueA', 'syncA', 'platterA', 'nudgeA', 'tempoA', 'loopA', 'hotCuesA'].includes(c)
    );
    const hasB = highlightedControls.some((c) =>
      ['playB', 'cueB', 'syncB', 'platterB', 'nudgeB', 'tempoB', 'loopB', 'hotCuesB'].includes(c)
    );
    const hasMixer = highlightedControls.some((c) =>
      [
        'crossfader',
        'eqLowA',
        'eqMidA',
        'eqHighA',
        'eqLowB',
        'eqMidB',
        'eqHighB',
        'filterA',
        'filterB',
        'volumeA',
        'volumeB'
      ].includes(c)
    );
    const hasFx = highlightedControls.some((c) => ['beatFxPad', 'samplerPads'].includes(c));
    return { A: hasA, mixer: hasMixer, B: hasB, fx: hasFx };
  }, [highlightedControls]);

  // On mobile, smoothly focus the relevant deck/mixer/FX panel whenever a new Academy step begins
  useEffect(() => {
    if (mode !== 'academy') return;
    const first = currentStep.highlightControls[0];
    if (!first) return;
    if (['playA', 'cueA', 'syncA', 'platterA', 'nudgeA', 'tempoA', 'loopA', 'hotCuesA'].includes(first)) {
      setMobilePanel('A');
    } else if (['playB', 'cueB', 'syncB', 'platterB', 'nudgeB', 'tempoB', 'loopB', 'hotCuesB'].includes(first)) {
      setMobilePanel('B');
    } else if (['beatFxPad', 'samplerPads'].includes(first)) {
      setMobilePanel('fx');
    } else if (
      [
        'crossfader',
        'eqLowA',
        'eqMidA',
        'eqHighA',
        'eqLowB',
        'eqMidB',
        'eqHighB',
        'filterA',
        'filterB',
        'volumeA',
        'volumeB'
      ].includes(first)
    ) {
      setMobilePanel('mixer');
    }
  }, [mode, moduleIndex, stepIndex, currentStep.highlightControls]);

  const activeKeyRef = decks.A.isPlaying ? trackA.camelotKey : trackB.camelotKey;

  return (
    <InfotipProvider enabled={infotipsEnabled} inspectAll={inspectAllShortcuts}>
      <div className="min-h-screen flex flex-col bg-[#0B0D12] text-[#E8ECF4]">
        {/* Top Bar: static on mobile (keeps fixed chrome <7% via bottom dock), sticky on desktop */}
        <header className="static md:sticky top-0 z-30 border-b border-[#1D2331] bg-[#0B0D12]/95 backdrop-blur-md">
          <div className="max-w-[1440px] mx-auto px-3.5 sm:px-5 h-14 flex items-center justify-between gap-4 md:gap-8">
            {/* Zone 1: Single-element Brand Wordmark */}
            <button
              type="button"
              onClick={() => setMode('academy')}
              className="font-display text-lg font-bold tracking-tight text-white hover:text-sky-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Deckcraft
            </button>

            {/* Zone 2: Clean Single-Line Text Navigation Links */}
            <nav aria-label="Primary navigation" className="flex items-center gap-4 sm:gap-6 text-sm font-medium">
              <button
                type="button"
                onClick={() => setMode('academy')}
                className={`min-h-[40px] md:min-h-0 py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === 'academy'
                    ? 'border-sky-400 text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-100'
                }`}
              >
                Academy
              </button>
              <button
                type="button"
                onClick={() => setMode('sandbox')}
                className={`min-h-[40px] md:min-h-0 py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === 'sandbox'
                    ? 'border-amber-400 text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-100'
                }`}
              >
                Sandbox
              </button>
              <button
                type="button"
                onClick={() => {
                  setCrateTargetDeck(null);
                  setCrateOpen(true);
                }}
                className="hidden md:inline-flex py-1 border-b-2 border-transparent text-slate-400 hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Track Crate
              </button>
              <button
                type="button"
                onClick={() => setShortcutsOpen(true)}
                className="hidden md:inline-flex py-1 border-b-2 border-transparent text-slate-400 hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Shortcuts
              </button>
            </nav>

            {/* Zone 3: 1 Primary Action Button */}
            <div className="shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (window.innerWidth < 768) {
                    // On touch screens, toggle Tap-to-Inspect Infotips mode cleanly
                    const next = !inspectAllShortcuts;
                    setInfotipsEnabled(true);
                    setInspectAllShortcuts(next);
                  } else {
                    setInfotipsEnabled((v) => !v);
                  }
                }}
                className={`min-h-[40px] md:min-h-0 px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  inspectAllShortcuts
                    ? 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                    : 'bg-[#19202E] text-slate-300 border border-[#2C354A] hover:text-white'
                } ${
                  infotipsEnabled
                    ? 'md:bg-sky-500 md:text-slate-950 md:border-transparent md:hover:bg-sky-400'
                    : 'md:bg-[#19202E] md:text-slate-300 md:border-[#2C354A] md:hover:text-white'
                }`}
              >
                <span className="md:hidden">{inspectAllShortcuts ? 'Tap Tips On' : 'Tap Tips'}</span>
                <span className="hidden md:inline">{infotipsEnabled ? 'Infotips On' : 'Infotips Off'}</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Studio Console Container (bottom padding leaves room for fixed mobile dock) */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-3 sm:px-5 pt-3 sm:py-4 pb-20 xl:pb-4 flex flex-col gap-3 sm:gap-3.5">
          {/* Top Context Strip: Academy Coach OR Sandbox Studio Bar */}
          {mode === 'academy' ? (
            <LessonCoachBar
              moduleIndex={moduleIndex}
              stepIndex={stepIndex}
              completedModuleIds={completedModuleIds}
              currentModule={currentModule}
              currentStep={currentStep}
              evaluation={currentEvaluation}
              holdProgress={holdProgress}
              stepPassed={stepPassed}
              moduleComplete={moduleComplete}
              allModulesComplete={allModulesComplete}
              totalXp={totalXp}
              onSelectModule={handleSelectModule}
              onNextStep={handleNextStep}
              onResetModule={handleResetModule}
              onSwitchToSandbox={() => setMode('sandbox')}
            />
          ) : (
            <section
              aria-label="Free Sandbox Studio Controls"
              className="rounded-2xl sm:rounded-xl border border-[#222836] bg-[#131720] px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3 sm:gap-4"
            >
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <span className="font-mono font-semibold text-amber-400">Free Sandbox</span>
                  <span aria-hidden="true">·</span>
                  <span>Unrestricted 2-Deck Practice Studio</span>
                </div>
                <p className="mt-0.5 text-xs sm:text-sm text-slate-300">
                  Mix all 10 studio grooves with live Beat FX, sampler pads, and mix recording—or load your own MP3 / WAV.
                  <span className="hidden sm:inline">
                    {' '}Hover any control for live tips, or press <kbd className="font-mono text-xs px-1.5 py-0.5 rounded bg-[#0A0D13] border border-[#262E42] text-slate-200">?</kbd> for keyboard shortcuts.
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => {
                    setCrateTargetDeck(null);
                    setCrateOpen(true);
                  }}
                  className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 px-3 py-2 sm:py-1.5 rounded-xl sm:rounded-md bg-amber-500 text-slate-950 text-xs font-semibold hover:bg-amber-400 transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>Crate / Upload</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInfotipsEnabled(true);
                    setInspectAllShortcuts((v) => !v);
                  }}
                  className={`hidden sm:flex px-3 py-1.5 rounded-md border text-xs font-medium transition-colors items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    inspectAllShortcuts
                      ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                      : 'bg-[#181D2A] border-[#293145] text-slate-300 hover:text-white'
                  }`}
                >
                  <Keyboard className="w-3.5 h-3.5" />
                  <span>{inspectAllShortcuts ? 'Hide Key Labels' : 'Show Key Labels'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetMixerFlat}
                  className="min-h-[44px] sm:min-h-0 px-3 py-2 sm:py-1.5 rounded-xl sm:rounded-md border border-[#293145] bg-[#181D2A] text-xs font-medium text-slate-300 hover:text-white transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Flat EQ</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('academy')}
                  className="min-h-[44px] sm:min-h-0 px-3 py-2 sm:py-1.5 rounded-xl sm:rounded-md border border-[#293145] bg-[#181D2A] text-xs font-medium text-slate-300 hover:text-white transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Sliders className="w-3.5 h-3.5" />
                  <span>Academy</span>
                </button>
              </div>
            </section>
          )}

          {/* Stacked 60fps Dual Waveforms & Live Beatmatch Phase Meter */}
          <DualWaveformDisplay
            deckA={decks.A}
            deckB={decks.B}
            trackA={trackA}
            trackB={trackB}
            waveformA={waveforms[trackA.id] || null}
            waveformB={waveforms[trackB.id] || null}
            telemetry={telemetry}
            highlightedControls={highlightedControls}
            onSeek={handleSeek}
          />

          {/* Mobile Quick Transport & Crossfader Strip (<xl only) so Play A/B + Crossfader are always 1 tap away */}
          <div
            className={`xl:hidden rounded-2xl border border-[#222836] bg-[#131720] px-2.5 py-2 flex items-center gap-2 ${
              highlightedControls.includes('crossfader') && mobilePanel !== 'mixer' ? 'tutorial-highlight' : ''
            }`}
          >
            <button
              type="button"
              onClick={() => handleTogglePlay('A')}
              aria-label={decks.A.isPlaying ? 'Pause Deck A' : 'Play Deck A'}
              className={`min-h-[42px] px-2.5 rounded-xl border text-xs font-mono font-semibold flex items-center gap-1 shrink-0 cursor-pointer active:scale-95 transition-transform ${
                decks.A.isPlaying
                  ? 'bg-sky-500 text-slate-950 border-sky-400'
                  : 'bg-[#19202E] text-sky-300 border-[#2C354A]'
              }`}
            >
              {decks.A.isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              <span>A</span>
            </button>

            <input
              type="range"
              aria-label="Quick Mobile Crossfader"
              min={0}
              max={1}
              step={0.005}
              value={mixer.crossfader}
              onChange={(e) => handleCrossfaderChange(parseFloat(e.target.value))}
              className="flex-1 min-w-0 dj-fader-h touch-none"
            />

            <button
              type="button"
              onClick={() => handleCrossfaderChange(0.5)}
              title="Snap Crossfader to Center"
              className="min-h-[36px] font-mono text-[10px] text-slate-400 px-1.5 py-1 rounded-lg bg-[#0D1017] border border-[#222838] cursor-pointer shrink-0 tabular-nums"
            >
              {Math.round(mixer.crossfader * 100)}%
            </button>

            <button
              type="button"
              onClick={() => handleTogglePlay('B')}
              aria-label={decks.B.isPlaying ? 'Pause Deck B' : 'Play Deck B'}
              className={`min-h-[42px] px-2.5 rounded-xl border text-xs font-mono font-semibold flex items-center gap-1 shrink-0 cursor-pointer active:scale-95 transition-transform ${
                decks.B.isPlaying
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-[#19202E] text-amber-300 border-[#2C354A]'
              }`}
            >
              {decks.B.isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              <span>B</span>
            </button>
          </div>

          {/* Main 3-Column DJ Hardware Console (desktop shows all 3; <xl focuses active tab to eliminate vertical scrolling) */}
          <section
            aria-label="Dual-deck mixing console"
            className="grid grid-cols-1 xl:grid-cols-[1fr_340px_1fr] gap-3.5 items-stretch"
          >
            <div className={mobilePanel === 'A' ? 'block' : 'hidden xl:block'}>
              <DeckUnit
                deck={decks.A}
                track={trackA}
                telemetry={telemetry.A}
                highlightedControls={highlightedControls}
                activeKeys={activeKeys}
                onTogglePlay={handleTogglePlay}
                onCue={handleCue}
                onSync={handleSync}
                onTempoChange={handleTempoChange}
                onNudgeStart={handleNudgeStart}
                onNudgeEnd={handleNudgeEnd}
                onScrub={handleScrub}
                onTriggerLoop={handleTriggerLoop}
                onExitLoop={handleExitLoop}
                onHotCue={handleHotCue}
                onOpenCrateForDeck={(id) => {
                  setCrateTargetDeck(id);
                  setCrateOpen(true);
                }}
              />
            </div>

            <div className={mobilePanel === 'mixer' ? 'block' : 'hidden xl:block'}>
              <MixerUnit
                deckA={decks.A}
                deckB={decks.B}
                mixer={mixer}
                telemetry={telemetry}
                highlightedControls={highlightedControls}
                onEqChange={handleEqChange}
                onToggleKill={handleToggleKill}
                onFilterChange={handleFilterChange}
                onVolumeChange={handleVolumeChange}
                onCrossfaderChange={handleCrossfaderChange}
                onMasterVolumeChange={(val) => setMixer((prev) => ({ ...prev, masterVolume: val }))}
                onToggleMasterMute={() => setMixer((prev) => ({ ...prev, masterMuted: !prev.masterMuted }))}
              />
            </div>

            <div className={mobilePanel === 'B' ? 'block' : 'hidden xl:block'}>
              <DeckUnit
                deck={decks.B}
                track={trackB}
                telemetry={telemetry.B}
                highlightedControls={highlightedControls}
                activeKeys={activeKeys}
                onTogglePlay={handleTogglePlay}
                onCue={handleCue}
                onSync={handleSync}
                onTempoChange={handleTempoChange}
                onNudgeStart={handleNudgeStart}
                onNudgeEnd={handleNudgeEnd}
                onScrub={handleScrub}
                onTriggerLoop={handleTriggerLoop}
                onExitLoop={handleExitLoop}
                onHotCue={handleHotCue}
                onOpenCrateForDeck={(id) => {
                  setCrateTargetDeck(id);
                  setCrateOpen(true);
                }}
              />
            </div>
          </section>

          {/* Beat FX XY Touch Pad, 6 Performance Sampler Pads & Master Mix Recorder */}
          <div className={mobilePanel === 'fx' ? 'block' : 'hidden xl:block'}>
            <PerformanceRack
              fx={fx}
              onFxChange={handleFxChange}
              onTriggerPad={handleTriggerPad}
              activePadId={activePadId}
              highlightedControls={highlightedControls}
              isRecording={isRecording}
              recordingSeconds={recordingSeconds}
              recordedUrl={recordedUrl}
              onToggleRecord={handleToggleRecord}
              onClearRecording={handleClearRecording}
            />
          </div>

          {/* Compact Utility Footer (desktop/tablet) */}
          <footer className="hidden sm:flex mt-1 pt-3 border-t border-[#1A202D] flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1.5 text-slate-400">
                <Disc3 className="w-3.5 h-3.5" />
                <span>{readyTracks ? '10 Studio Grooves Loaded' : 'Synthesizing Studio Grooves...'}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>Hover any knob, platter, or fader for interactive infotips</span>
            </div>

            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => {
                  setInfotipsEnabled(true);
                  setInspectAllShortcuts((v) => !v);
                }}
                className="hover:text-slate-200 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>{inspectAllShortcuts ? 'Hide Key Labels (H)' : 'Overlay Key Labels (H)'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShortcutsOpen(true)}
                className="hover:text-slate-200 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Keyboard className="w-3.5 h-3.5" />
                <span>Full Shortcuts Map (?)</span>
              </button>
            </div>
          </footer>
        </main>

        {/* Mobile / Tablet Fixed Bottom Thumb-Zone Navigation Dock (<xl only, 56px tall = ~6.9% viewport) */}
        <nav
          aria-label="Mobile console switcher"
          className="xl:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[#222836] bg-[#0B0D12]/95 backdrop-blur-md pb-safe"
        >
          <div className="grid grid-cols-5 h-14 max-w-2xl mx-auto">
            <button
              type="button"
              onClick={() => setMobilePanel('A')}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors cursor-pointer ${
                mobilePanel === 'A' ? 'text-sky-400' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Disc3 className={`w-5 h-5 ${decks.A.isPlaying ? 'animate-spin' : ''}`} style={{ animationDuration: '4s' }} />
              <span className="text-[10px] font-semibold tracking-tight">
                Deck A{panelHasTarget.A && mobilePanel !== 'A' ? ' •' : ''}
              </span>
              {mobilePanel === 'A' && <span className="absolute top-0 inset-x-3 h-0.5 bg-sky-400 rounded-full" />}
            </button>

            <button
              type="button"
              onClick={() => setMobilePanel('mixer')}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors cursor-pointer ${
                mobilePanel === 'mixer' ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sliders className="w-5 h-5" />
              <span className="text-[10px] font-semibold tracking-tight">
                Mixer{panelHasTarget.mixer && mobilePanel !== 'mixer' ? ' •' : ''}
              </span>
              {mobilePanel === 'mixer' && <span className="absolute top-0 inset-x-3 h-0.5 bg-emerald-400 rounded-full" />}
            </button>

            <button
              type="button"
              onClick={() => setMobilePanel('B')}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors cursor-pointer ${
                mobilePanel === 'B' ? 'text-amber-400' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Disc3 className={`w-5 h-5 ${decks.B.isPlaying ? 'animate-spin' : ''}`} style={{ animationDuration: '4s' }} />
              <span className="text-[10px] font-semibold tracking-tight">
                Deck B{panelHasTarget.B && mobilePanel !== 'B' ? ' •' : ''}
              </span>
              {mobilePanel === 'B' && <span className="absolute top-0 inset-x-3 h-0.5 bg-amber-400 rounded-full" />}
            </button>

            <button
              type="button"
              onClick={() => setMobilePanel('fx')}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors cursor-pointer ${
                mobilePanel === 'fx' ? 'text-purple-400' : fx.active || isRecording ? 'text-sky-300' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sparkles className="w-5 h-5" />
              <span className="text-[10px] font-semibold tracking-tight">
                FX & Pads{panelHasTarget.fx && mobilePanel !== 'fx' ? ' •' : ''}
              </span>
              {mobilePanel === 'fx' && <span className="absolute top-0 inset-x-3 h-0.5 bg-purple-400 rounded-full" />}
            </button>

            <button
              type="button"
              onClick={() => {
                setCrateTargetDeck(mobilePanel === 'B' ? 'B' : mobilePanel === 'A' ? 'A' : null);
                setCrateOpen(true);
              }}
              className="relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
            >
              <FolderOpen className="w-5 h-5" />
              <span className="text-[10px] font-semibold tracking-tight">Crate</span>
            </button>
          </div>
        </nav>

        {/* Modals */}
        <TrackCrateDrawer
          open={crateOpen}
          targetDeck={crateTargetDeck}
          tracks={tracks}
          loadedTrackA={decks.A.trackId}
          loadedTrackB={decks.B.trackId}
          activeKeyReference={activeKeyRef}
          onClose={() => setCrateOpen(false)}
          onLoadTrack={(deckId, trackId) => loadTrackOnDeck(deckId, trackId, 0, false)}
          onUploadAudio={handleUploadAudio}
        />

        <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      </div>
    </InfotipProvider>
  );
}
