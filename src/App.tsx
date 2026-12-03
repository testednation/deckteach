import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  Disc3,
  FolderOpen,
  HelpCircle,
  Keyboard,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  Sparkles
} from 'lucide-react';
import { djEngine } from './audio/DJEngine';
import { midiBridge, MidiDeviceInfo, MidiMessageEvent } from './audio/midiController';
import { estimateBpmFromBuffer } from './audio/synthGenerator';
import { DeckUnit } from './components/DeckUnit';
import { DualWaveformDisplay } from './components/DualWaveformDisplay';
import { InfotipProvider } from './components/Infotip';
import { LessonCoachBar } from './components/LessonCoachBar';
import { MixerUnit } from './components/MixerUnit';
import { PerformanceRack, StudioRackTab } from './components/PerformanceRack';
import { ShortcutsModal } from './components/ShortcutsModal';
import { TrackCrateDrawer } from './components/TrackCrateDrawer';
import { GuideTab, TutorialGuideModal } from './components/TutorialGuideModal';
import { CURRICULUM } from './data/curriculum';
import { DAILY_DRILLS, DailyDrill, SEQUENCER_PRESETS } from './data/drills';
import { areKeysCompatible, BUILT_IN_TRACKS, SAMPLER_PADS, shiftCamelotKey } from './data/tracks';
import {
  AppMode,
  DeckId,
  DeckState,
  FXState,
  GigReport,
  LessonActionFlags,
  LiveTelemetry,
  MidiActionId,
  MidiMapping,
  MixerState,
  SamplerPadId,
  SequencerState,
  StemName,
  TrackMeta,
  WaveformData
} from './types/dj';

const STORAGE_KEY_PROGRESS = 'deckcraft_completed_modules_v1';
const STORAGE_KEY_HOTCUES = 'deckcraft_hotcues_v1';
const STORAGE_KEY_SETLIST = 'deckcraft_setlist_v1';
const STORAGE_KEY_DRILLS = 'deckcraft_drills_v1';
const STORAGE_KEY_MIDI = 'deckcraft_midi_v1';

function loadSavedHotCues(trackId: string): (number | null)[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_HOTCUES);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, (number | null)[]>;
      const list = parsed[trackId];
      if (Array.isArray(list) && list.length === 4) {
        return list.map((v) => (typeof v === 'number' ? v : null));
      }
    }
  } catch {
    // ignore
  }
  return [null, null, null, null];
}

function persistHotCues(trackId: string, cues: (number | null)[]) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_HOTCUES);
    const parsed = raw ? (JSON.parse(raw) as Record<string, (number | null)[]>) : {};
    parsed[trackId] = cues;
    localStorage.setItem(STORAGE_KEY_HOTCUES, JSON.stringify(parsed));
  } catch {
    // ignore
  }
}

function createInitialDeck(id: DeckId, track: TrackMeta): DeckState {
  return {
    id,
    trackId: track.id,
    isPlaying: false,
    tempoRate: 1.0,
    effectiveBpm: track.bpm,
    nudgeAmount: 0,
    cuePoint: 0,
    hotCues: loadSavedHotCues(track.id),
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
    volume: 0.9,
    stems: { drums: true, bass: true, synth: true, hats: true },
    slipMode: false,
    keyShift: 0,
    cuePfl: false,
    isBraking: false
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
  phaseErrorPct: 0,
  sequencerStep: -1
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
    // ignore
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
    crossfaderCurve: 'blend',
    cueMix: 'stereo',
    autoFadeActive: false,
    masterVolume: 0.85,
    masterMuted: false
  });

  const [telemetry, setTelemetry] = useState<LiveTelemetry>(INITIAL_TELEMETRY);
  const [blindMode, setBlindMode] = useState(false);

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

  // UI Overlays & Responsive Helpers
  const [infotipsEnabled, setInfotipsEnabled] = useState(true);
  const [inspectAllShortcuts, setInspectAllShortcuts] = useState(false);
  const [crateOpen, setCrateOpen] = useState(false);
  const [crateTargetDeck, setCrateTargetDeck] = useState<DeckId | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideTab, setGuideTab] = useState<GuideTab>('roadmap');
  const [guideFocusTermId, setGuideFocusTermId] = useState<string | null>(null);
  const [activeKeys, setActiveKeys] = useState<Set<string>>(new Set());
  const [mobilePanel, setMobilePanel] = useState<'A' | 'mixer' | 'B' | 'fx'>('A');
  const [studioTab, setStudioTab] = useState<StudioRackTab>('fx');
  const [isPhoneLandscape, setIsPhoneLandscape] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1279px) and (orientation: landscape) and (max-height: 540px)');
    const update = () => setIsPhoneLandscape(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const handleOpenGuide = useCallback((tab: GuideTab, termId?: string) => {
    setGuideTab(tab);
    setGuideFocusTermId(termId ?? null);
    setGuideOpen(true);
  }, []);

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

  // 8-Step Drum Sequencer state
  const [sequencer, setSequencer] = useState<SequencerState>({
    playing: false,
    volume: 0.72,
    steps: {
      kick: [...SEQUENCER_PRESETS[0].steps.kick],
      clap: [...SEQUENCER_PRESETS[0].steps.clap],
      hat: [...SEQUENCER_PRESETS[0].steps.hat],
      rim: [...SEQUENCER_PRESETS[0].steps.rim]
    }
  });

  // Gig Mode Live Transition Grader state
  const [gigActive, setGigActive] = useState(false);
  const [gigSecondsLeft, setGigSecondsLeft] = useState(60);
  const [gigReport, setGigReport] = useState<GigReport | null>(null);
  const gigAccumRef = useRef({
    samples: 0,
    bothPlayingSamples: 0,
    bpmSum: 0,
    phaseSum: 0,
    bassClaritySum: 0,
    harmonicSum: 0,
    minX: 1,
    maxX: 0
  });

  // Daily Timed DJ Drills state
  const [activeDrillId, setActiveDrillId] = useState<string | null>(null);
  const [drillSecondsLeft, setDrillSecondsLeft] = useState(0);
  const [drillStatusMessage, setDrillStatusMessage] = useState<string | null>(null);
  const [completedDrills, setCompletedDrills] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_DRILLS);
      if (raw) return new Set(JSON.parse(raw) as string[]);
    } catch {
      // ignore
    }
    return new Set();
  });

  // Setlist Planner & Demo DJ Transition state
  const [setlistIds, setSetlistIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_SETLIST);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr) && arr.length > 0) return arr;
      }
    } catch {
      // ignore
    }
    return BUILT_IN_TRACKS.slice(0, 5).map((t) => t.id);
  });
  const [demoActive, setDemoActive] = useState(false);
  const [demoCaption, setDemoCaption] = useState<string | null>(null);
  const demoTimersRef = useRef<number[]>([]);

  // Web MIDI Controller Bridge state
  const [midiSupported] = useState(() => midiBridge.isSupported());
  const [midiConnected, setMidiConnected] = useState(false);
  const [midiDevices, setMidiDevices] = useState<MidiDeviceInfo[]>([]);
  const [midiError, setMidiError] = useState<string | null>(null);
  const [midiLearningAction, setMidiLearningAction] = useState<MidiActionId | null>(null);
  const [lastMidiMessage, setLastMidiMessage] = useState<MidiMessageEvent | null>(null);
  const [midiMapping, setMidiMapping] = useState<MidiMapping>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_MIDI);
      if (raw) return JSON.parse(raw) as MidiMapping;
    } catch {
      // ignore
    }
    return {};
  });

  // Auto-crossfade animation ref
  const autoFadeRafRef = useRef<number | null>(null);

  // Refs for fresh state inside rAF, timers, MIDI, and keyboard handlers
  const decksRef = useRef(decks);
  decksRef.current = decks;
  const mixerRef = useRef(mixer);
  mixerRef.current = mixer;
  const fxRef = useRef(fx);
  fxRef.current = fx;
  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;
  const actionFlagsRef = useRef(actionFlags);
  actionFlagsRef.current = actionFlags;
  const holdAccumRef = useRef(0);
  const stepPassedRef = useRef(stepPassed);
  stepPassedRef.current = stepPassed;
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const blindModeRef = useRef(blindMode);
  blindModeRef.current = blindMode;
  const activeDrillIdRef = useRef(activeDrillId);
  activeDrillIdRef.current = activeDrillId;
  const midiLearningRef = useRef(midiLearningAction);
  midiLearningRef.current = midiLearningAction;
  const midiMappingRef = useRef(midiMapping);
  midiMappingRef.current = midiMapping;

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

  // Persist user preferences & progress
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_PROGRESS, JSON.stringify(completedModuleIds));
    } catch {
      // ignore
    }
  }, [completedModuleIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SETLIST, JSON.stringify(setlistIds));
    } catch {
      // ignore
    }
  }, [setlistIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_DRILLS, JSON.stringify(Array.from(completedDrills)));
    } catch {
      // ignore
    }
  }, [completedDrills]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_MIDI, JSON.stringify(midiMapping));
    } catch {
      // ignore
    }
  }, [midiMapping]);

  // Pre-synthesize initial studio tracks on mount and warm up the rest seamlessly
  useEffect(() => {
    let cancelled = false;
    djEngine.registerTracks(BUILT_IN_TRACKS);

    const bootstrap = async () => {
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

  // Push state into Web Audio engine
  useEffect(() => {
    djEngine.applyDeckAudioParams(decks.A);
    djEngine.applyDeckAudioParams(decks.B);
  }, [decks]);

  useEffect(() => {
    djEngine.applyMixerParams(mixer);
  }, [mixer]);

  useEffect(() => {
    djEngine.applyFXParams(fx);
  }, [fx]);

  useEffect(() => {
    djEngine.setSequencerState(sequencer).catch(() => {});
  }, [sequencer]);

  // Live Mix Recorder elapsed timer
  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => {
      setRecordingSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRecording]);

  useEffect(() => {
    return () => {
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    };
  }, [recordedUrl]);

  // Cleanup auto-fade & demo timers on unmount
  useEffect(() => {
    return () => {
      if (autoFadeRafRef.current) cancelAnimationFrame(autoFadeRafRef.current);
      demoTimersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const cancelAutoFade = useCallback(() => {
    if (autoFadeRafRef.current !== null) {
      cancelAnimationFrame(autoFadeRafRef.current);
      autoFadeRafRef.current = null;
    }
    setMixer((prev) => (prev.autoFadeActive ? { ...prev, autoFadeActive: false } : prev));
  }, []);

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
        hotCues: loadSavedHotCues(track.id),
        loopActive: false,
        loopStart: 0,
        loopEnd: (4 * 60) / track.bpm,
        stems: { drums: true, bass: true, synth: true, hats: true },
        keyShift: 0,
        isBraking: false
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

      cancelAutoFade();
      setDecks({ A: nextDeckA, B: nextDeckB });
      setMixer((prev) => ({
        ...prev,
        crossfader: s.crossfader ?? 0,
        autoFadeActive: false
      }));
      setFx((prev) => ({ ...prev, active: false }));
      setStepIndex(0);
      setStepPassed(false);
      setHoldProgress(0);
      holdAccumRef.current = 0;
      setActionFlags(EMPTY_ACTION_FLAGS);
    },
    [cancelAutoFade]
  );

  const handleTogglePlay = useCallback(async (deckId: DeckId) => {
    const currentlyPlaying = decksRef.current[deckId].isPlaying;
    if (currentlyPlaying) {
      djEngine.pause(deckId);
      setDecks((prev) => ({
        ...prev,
        [deckId]: { ...prev[deckId], isPlaying: false, isBraking: false }
      }));
    } else {
      await djEngine.play(deckId);
      djEngine.applyDeckAudioParams(decksRef.current[deckId]);
      djEngine.applyMixerParams(mixerRef.current);
      setDecks((prev) => ({
        ...prev,
        [deckId]: { ...prev[deckId], isPlaying: true, isBraking: false }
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
        [deckId]: { ...prev[deckId], isPlaying: false, isBraking: false }
      }));
    } else if (Math.abs(currentPos - deck.cuePoint) > 0.15) {
      setDecks((prev) => ({
        ...prev,
        [deckId]: { ...prev[deckId], cuePoint: currentPos }
      }));
    } else {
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
    const loopStart = deck.loopActive ? deck.loopStart : Math.floor(pos / beatDur) * beatDur;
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
      persistHotCues(deck.trackId, nextCues);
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
      persistHotCues(deck.trackId, nextCues);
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

  // New Pro Deck Handlers (4-Stems, Slip Mode, Vinyl Brake, Key Shift, PFL Cue)
  const handleToggleStem = useCallback((deckId: DeckId, stem: StemName, solo: boolean) => {
    setDecks((prev) => {
      const cur = prev[deckId].stems;
      let nextStems = { ...cur };
      if (solo) {
        const othersOff = (['drums', 'bass', 'synth', 'hats'] as StemName[])
          .filter((s) => s !== stem)
          .every((s) => !cur[s]);
        if (cur[stem] && othersOff) {
          nextStems = { drums: true, bass: true, synth: true, hats: true };
        } else {
          nextStems = {
            drums: stem === 'drums',
            bass: stem === 'bass',
            synth: stem === 'synth',
            hats: stem === 'hats'
          };
        }
      } else {
        nextStems[stem] = !cur[stem];
      }
      return {
        ...prev,
        [deckId]: { ...prev[deckId], stems: nextStems }
      };
    });
  }, []);

  const handleToggleSlip = useCallback((deckId: DeckId) => {
    setDecks((prev) => ({
      ...prev,
      [deckId]: { ...prev[deckId], slipMode: !prev[deckId].slipMode }
    }));
  }, []);

  const handleVinylBrake = useCallback((deckId: DeckId) => {
    const deck = decksRef.current[deckId];
    if (!deck.isPlaying || deck.isBraking) return;
    setDecks((prev) => ({
      ...prev,
      [deckId]: { ...prev[deckId], isBraking: true }
    }));
    djEngine.vinylBrake(deckId, () => {
      setDecks((prev) => ({
        ...prev,
        [deckId]: { ...prev[deckId], isPlaying: false, isBraking: false }
      }));
    });
  }, []);

  const handleKeyShiftChange = useCallback((deckId: DeckId, nextShift: number) => {
    const clamped = Math.max(-2, Math.min(2, nextShift));
    setDecks((prev) => ({
      ...prev,
      [deckId]: { ...prev[deckId], keyShift: clamped }
    }));
  }, []);

  const handleToggleCuePfl = useCallback((deckId: DeckId) => {
    setDecks((prev) => ({
      ...prev,
      [deckId]: { ...prev[deckId], cuePfl: !prev[deckId].cuePfl }
    }));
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

  const handleCrossfaderChange = useCallback(
    (value: number, fromAuto = false) => {
      if (!fromAuto) cancelAutoFade();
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
    },
    [cancelAutoFade]
  );

  const animateCrossfaderTo = useCallback(
    (target: number, durationMs = 4000) => {
      cancelAutoFade();
      const startVal = mixerRef.current.crossfader;
      const startTime = performance.now();
      setMixer((prev) => ({ ...prev, autoFadeActive: true }));

      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / durationMs);
        // Smooth ease-in-out cubic curve
        const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        const val = startVal + (target - startVal) * eased;
        handleCrossfaderChange(val, true);
        if (t < 1) {
          autoFadeRafRef.current = requestAnimationFrame(step);
        } else {
          autoFadeRafRef.current = null;
          setMixer((prev) => ({ ...prev, autoFadeActive: false }));
        }
      };

      autoFadeRafRef.current = requestAnimationFrame(step);
    },
    [cancelAutoFade, handleCrossfaderChange]
  );

  const handleTriggerAutoCrossfade = useCallback(() => {
    if (mixerRef.current.autoFadeActive) {
      cancelAutoFade();
      return;
    }
    const target = mixerRef.current.crossfader < 0.5 ? 1 : 0;
    animateCrossfaderTo(target, 4000);
  }, [animateCrossfaderTo, cancelAutoFade]);

  const handleResetMixerFlat = useCallback(() => {
    cancelAutoFade();
    setDecks((prev) => ({
      A: {
        ...prev.A,
        eqHigh: 0,
        eqMid: 0,
        eqLow: 0,
        killHigh: false,
        killMid: false,
        killLow: false,
        filter: 0,
        volume: 0.9,
        stems: { drums: true, bass: true, synth: true, hats: true },
        keyShift: 0
      },
      B: {
        ...prev.B,
        eqHigh: 0,
        eqMid: 0,
        eqLow: 0,
        killHigh: false,
        killMid: false,
        killLow: false,
        filter: 0,
        volume: 0.9,
        stems: { drums: true, bass: true, synth: true, hats: true },
        keyShift: 0
      }
    }));
    setMixer((prev) => ({ ...prev, crossfader: 0.5, autoFadeActive: false }));
    setFx((prev) => ({ ...prev, active: false }));
  }, [cancelAutoFade]);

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

  // Gig Mode: Finish & compute scorecard
  const finalizeGigReport = useCallback(() => {
    const acc = gigAccumRef.current;
    const n = Math.max(1, acc.bothPlayingSamples);
    const bpmScore = acc.bothPlayingSamples > 0 ? Math.round((acc.bpmSum / n) * 100) : 45;
    const phaseScore = acc.bothPlayingSamples > 0 ? Math.round((acc.phaseSum / n) * 100) : 45;
    const bassClarityScore = acc.bothPlayingSamples > 0 ? Math.round((acc.bassClaritySum / n) * 100) : 65;
    const harmonicScore = acc.samples > 0 ? Math.round((acc.harmonicSum / acc.samples) * 100) : 80;
    const span = Math.max(0, acc.maxX - acc.minX);
    const transitionArcScore = Math.min(100, Math.round(span * 115));

    const overall = Math.round(
      bpmScore * 0.25 +
        phaseScore * 0.25 +
        bassClarityScore * 0.2 +
        harmonicScore * 0.12 +
        transitionArcScore * 0.18
    );

    const grade: GigReport['grade'] =
      overall >= 90 ? 'S' : overall >= 78 ? 'A' : overall >= 64 ? 'B' : 'C';

    let summary = 'Clean club-ready blend! Tight beatmatching and disciplined low-end EQ kept the dancefloor locked.';
    if (acc.bothPlayingSamples < 6) {
      summary = 'Try overlapping both decks together for longer during the transition so the crowd hears a smooth blend.';
    } else if (bassClarityScore < 72) {
      summary = 'Watch for Low EQ bass clashes when both decks are centered — cut the outgoing Low EQ before swapping.';
    } else if (bpmScore < 75 || phaseScore < 72) {
      summary = 'Dial in exact BPM matching first, then use gentle rim nudges to keep both kicks phase-locked.';
    } else if (transitionArcScore < 65) {
      summary = 'Your beatmatch was solid — complete a fuller crossfader sweep from one deck to the other to finish the handover.';
    }

    setGigActive(false);
    setGigReport({
      grade,
      overall,
      bpmScore,
      phaseScore,
      bassClarityScore,
      harmonicScore,
      transitionArcScore,
      summary
    });
    playStepChime();
  }, []);

  const handleStartGig = useCallback(() => {
    gigAccumRef.current = {
      samples: 0,
      bothPlayingSamples: 0,
      bpmSum: 0,
      phaseSum: 0,
      bassClaritySum: 0,
      harmonicSum: 0,
      minX: mixerRef.current.crossfader,
      maxX: mixerRef.current.crossfader
    };
    setGigReport(null);
    setGigSecondsLeft(60);
    setGigActive(true);
  }, []);

  // Gig Mode 1s countdown + 250ms live metric sampler
  useEffect(() => {
    if (!gigActive) return;

    const sampleId = window.setInterval(() => {
      const tel = djEngine.getTelemetry();
      const dA = decksRef.current.A;
      const dB = decksRef.current.B;
      const mx = mixerRef.current;
      const tA = tracksRef.current.find((t) => t.id === dA.trackId) || BUILT_IN_TRACKS[0];
      const tB = tracksRef.current.find((t) => t.id === dB.trackId) || BUILT_IN_TRACKS[1];

      const acc = gigAccumRef.current;
      acc.samples += 1;
      acc.minX = Math.min(acc.minX, mx.crossfader);
      acc.maxX = Math.max(acc.maxX, mx.crossfader);

      const kA = shiftCamelotKey(tA.camelotKey, dA.keyShift);
      const kB = shiftCamelotKey(tB.camelotKey, dB.keyShift);
      acc.harmonicSum += areKeysCompatible(kA, kB) ? 1 : 0.45;

      if (dA.isPlaying && dB.isPlaying) {
        acc.bothPlayingSamples += 1;
        acc.bpmSum += Math.max(0, 1 - tel.bpmDelta / 3.5);
        acc.phaseSum += Math.max(0, 1 - tel.phaseErrorPct / 65);

        const centered = mx.crossfader >= 0.25 && mx.crossfader <= 0.75;
        const aHasBass = !dA.killLow && dA.stems.bass && dA.eqLow > -10;
        const bHasBass = !dB.killLow && dB.stems.bass && dB.eqLow > -10;
        const bassClash = centered && aHasBass && bHasBass;
        acc.bassClaritySum += bassClash ? 0.35 : 1.0;
      }
    }, 250);

    const secId = window.setInterval(() => {
      setGigSecondsLeft((prev) => {
        if (prev <= 1) {
          finalizeGigReport();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(sampleId);
      window.clearInterval(secId);
    };
  }, [finalizeGigReport, gigActive]);

  // Daily Timed Drills handlers + countdown
  const handleStartDrill = useCallback((drill: DailyDrill) => {
    setDrillStatusMessage(null);
    setActiveDrillId(drill.id);
    setDrillSecondsLeft(drill.durationSec);
    if (drill.setupBlindMode) {
      setBlindMode(true);
    }
  }, []);

  const handleStopDrill = useCallback(() => {
    setActiveDrillId(null);
    setDrillSecondsLeft(0);
  }, []);

  useEffect(() => {
    if (!activeDrillId) return;
    const id = window.setInterval(() => {
      setDrillSecondsLeft((prev) => {
        if (prev <= 1) {
          setActiveDrillId(null);
          setDrillStatusMessage('Time is up on that drill — hit Retry and give it another run!');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeDrillId]);

  // Setlist Planner handlers
  const handleAddToSetlist = useCallback((trackId: string) => {
    setSetlistIds((prev) => (prev.includes(trackId) ? prev : [...prev, trackId]));
  }, []);

  const handleRemoveFromSetlist = useCallback((trackId: string) => {
    setSetlistIds((prev) => prev.filter((id) => id !== trackId));
  }, []);

  const handleSortSetlistHarmonic = useCallback(() => {
    setSetlistIds((prev) => {
      const items = prev
        .map((id) => tracksRef.current.find((t) => t.id === id))
        .filter((t): t is TrackMeta => Boolean(t));
      if (items.length < 2) return prev;

      const sorted: TrackMeta[] = [items[0]];
      const remaining = items.slice(1);
      while (remaining.length > 0) {
        const current = sorted[sorted.length - 1];
        let bestIdx = 0;
        let bestScore = Infinity;
        remaining.forEach((cand, idx) => {
          const harmonicPenalty = areKeysCompatible(current.camelotKey, cand.camelotKey) ? 0 : 100;
          const bpmDist = Math.abs(cand.bpm - current.bpm);
          const score = harmonicPenalty + bpmDist;
          if (score < bestScore) {
            bestScore = score;
            bestIdx = idx;
          }
        });
        sorted.push(remaining.splice(bestIdx, 1)[0]);
      }
      return sorted.map((t) => t.id);
    });
  }, []);

  // Watch Demo DJ Automated Transition
  const stopDemoTransition = useCallback(() => {
    demoTimersRef.current.forEach((id) => window.clearTimeout(id));
    demoTimersRef.current = [];
    cancelAutoFade();
    setDemoActive(false);
    setDemoCaption(null);
  }, [cancelAutoFade]);

  const handleToggleDemoTransition = useCallback(async () => {
    if (demoActive) {
      stopDemoTransition();
      return;
    }

    await djEngine.ensureAudioContext();
    setMode('sandbox');
    setDemoActive(true);
    demoTimersRef.current = [];

    const schedule = (ms: number, fn: () => void) => {
      const id = window.setTimeout(fn, ms);
      demoTimersRef.current.push(id);
    };

    // Step 1: Load Midnight Pulse & Solar Drift, prep Deck B with Low cut, start Deck A
    setDemoCaption('1/5 · Starting Deck A (Midnight Pulse) while cutting Deck B Low EQ to −22 dB.');
    await Promise.all([
      loadTrackOnDeck('A', BUILT_IN_TRACKS[0].id, 0, true),
      loadTrackOnDeck('B', BUILT_IN_TRACKS[1].id, 0, false)
    ]);
    handleCrossfaderChange(0);
    handleEqChange('A', 'low', 0);
    handleEqChange('B', 'low', -22);
    handleFxChange({ active: false, type: 'echo', target: 'A', x: 0.5, y: 0.55 });

    // Step 2: Sync & launch Deck B
    schedule(2400, async () => {
      setDemoCaption('2/5 · Syncing Deck B’s BPM & beat phase to Deck A — both kick drums lock.');
      handleSync('B');
      await djEngine.play('B');
      setDecks((prev) => ({ ...prev, B: { ...prev.B, isPlaying: true } }));
    });

    // Step 3: Smooth glide to center
    schedule(4600, () => {
      setDemoCaption('3/5 · Gliding Crossfader to Center (50%) — Deck B’s hats & synth layer cleanly over Deck A.');
      animateCrossfaderTo(0.5, 2500);
    });

    // Step 4: Clean Bass Swap
    schedule(7800, () => {
      setDemoCaption('4/5 · Bass Swap! Cutting Deck A Low EQ (−22 dB) while restoring Deck B Low EQ (0 dB).');
      handleEqChange('A', 'low', -22);
      handleEqChange('B', 'low', 0);
    });

    // Step 5: Dub Echo Tail + Complete handover to Deck B
    schedule(10400, () => {
      setDemoCaption('5/5 · Engaging Dub Echo tail on Deck A and gliding smoothly to 100% Deck B.');
      handleFxChange({ active: true, type: 'echo', target: 'A', x: 0.48, y: 0.65 });
      animateCrossfaderTo(1.0, 2600);
    });

    schedule(13400, () => {
      djEngine.pause('A');
      setDecks((prev) => ({
        ...prev,
        A: { ...prev.A, isPlaying: false, eqLow: 0 }
      }));
      handleFxChange({ active: false, type: 'echo', target: 'A', x: 0.5, y: 0.55 });
      setDemoCaption('Demo transition complete! Try taking over from Deck B or mixing back into Deck A.');
      setDemoActive(false);
    });
  }, [
    animateCrossfaderTo,
    demoActive,
    handleCrossfaderChange,
    handleEqChange,
    handleFxChange,
    handleSync,
    loadTrackOnDeck,
    stopDemoTransition
  ]);

  // Web MIDI Connection & Live Dispatch
  const handleConnectMidi = useCallback(async () => {
    const res = await midiBridge.connect();
    if (res.ok) {
      setMidiConnected(true);
      setMidiDevices(res.devices);
      setMidiError(null);
    } else {
      setMidiConnected(false);
      setMidiError(res.error || 'Unable to access Web MIDI.');
    }
  }, []);

  useEffect(() => {
    const unsubDevices = midiBridge.onDevicesChange((devs) => {
      setMidiDevices(devs);
    });

    const unsubMsg = midiBridge.onMessage((msg) => {
      setLastMidiMessage(msg);

      // MIDI Learn mode intercepts next incoming control
      if (midiLearningRef.current) {
        const targetAction = midiLearningRef.current;
        setMidiMapping((prev) => ({
          ...prev,
          [targetAction]: { type: msg.type, channel: msg.channel, code: msg.code }
        }));
        setMidiLearningAction(null);
        return;
      }

      // Match against mapped actions
      const map = midiMappingRef.current;
      const norm = msg.value / 127;

      (Object.keys(map) as MidiActionId[]).forEach((action) => {
        const b = map[action];
        if (!b || b.type !== msg.type || b.channel !== msg.channel || b.code !== msg.code) return;

        if (action === 'crossfader') handleCrossfaderChange(norm);
        else if (action === 'playA' && msg.value > 0) handleTogglePlay('A');
        else if (action === 'playB' && msg.value > 0) handleTogglePlay('B');
        else if (action === 'tempoA') handleTempoChange('A', 0.9 + norm * 0.2);
        else if (action === 'tempoB') handleTempoChange('B', 0.9 + norm * 0.2);
        else if (action === 'eqLowA') handleEqChange('A', 'low', -26 + norm * 32);
        else if (action === 'eqLowB') handleEqChange('B', 'low', -26 + norm * 32);
        else if (action === 'filterA') handleFilterChange('A', -1 + norm * 2);
        else if (action === 'filterB') handleFilterChange('B', -1 + norm * 2);
      });
    });

    return () => {
      unsubDevices();
      unsubMsg();
    };
  }, [
    handleCrossfaderChange,
    handleEqChange,
    handleFilterChange,
    handleTempoChange,
    handleTogglePlay
  ]);

  // Telemetry ticker (~30fps) + Academy Step Evaluator + Active Daily Drill Evaluator
  useEffect(() => {
    let rafId = 0;
    let lastTick = performance.now();

    const loop = (now: number) => {
      const dt = (now - lastTick) / 1000;
      if (dt >= 0.033) {
        lastTick = now;
        const tel = djEngine.getTelemetry();
        setTelemetry(tel);

        // Live Daily Drill evaluation
        const drillId = activeDrillIdRef.current;
        if (drillId) {
          const drill = DAILY_DRILLS.find((d) => d.id === drillId);
          if (
            drill &&
            drill.evaluate({
              deckA: decksRef.current.A,
              deckB: decksRef.current.B,
              mixer: mixerRef.current,
              fx: fxRef.current,
              telemetry: tel,
              blindMode: blindModeRef.current
            })
          ) {
            activeDrillIdRef.current = null;
            setActiveDrillId(null);
            setCompletedDrills((prev) => new Set(prev).add(drill.id));
            setDrillStatusMessage(`Passed "${drill.title}"! Clean club technique.`);
            playStepChime();
          }
        }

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

  // Global Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' && (e.target as HTMLInputElement).type !== 'range') return;
      if (tag === 'TEXTAREA') return;

      const key = e.key.toLowerCase();

      if (key === 'escape') {
        setCrateOpen(false);
        setShortcutsOpen(false);
        setGuideOpen(false);
        setMidiLearningAction(null);
        return;
      }

      if (key === '?' || key === '/') {
        e.preventDefault();
        setShortcutsOpen((s) => !s);
        return;
      }

      if (key === 'g') {
        e.preventDefault();
        setGuideFocusTermId(null);
        setGuideTab('roadmap');
        setGuideOpen((o) => !o);
        return;
      }

      if (key === 'h') {
        e.preventDefault();
        setInspectAllShortcuts((v) => !v);
        setInfotipsEnabled(true);
        return;
      }

      if (!e.repeat) {
        setActiveKeys((prev) => {
          const next = new Set(prev);
          next.add(key);
          return next;
        });
      }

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

      if (e.shiftKey && !e.repeat && e.code.startsWith('Digit')) {
        const digit = parseInt(e.code.replace('Digit', ''), 10);
        if (digit >= 1 && digit <= SAMPLER_PADS.length) {
          e.preventDefault();
          handleTriggerPad(SAMPLER_PADS[digit - 1].id);
          return;
        }
      }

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
        else if (key === 'a') handleToggleKill('A', 'low');
        else if (key === 's') handleToggleKill('A', 'mid');
        else if (key === 'd') handleToggleKill('A', 'high');
        else if (key === 'j') handleToggleKill('B', 'low');
        else if (key === 'k') handleToggleKill('B', 'mid');
        else if (key === 'l') handleToggleKill('B', 'high');
        else if (key === 'x') handleSync('A');
        else if (key === 'n') handleSync('B');
        else if (key === 'c') handleCrossfaderChange(0.5);
      }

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
      setCompletedModuleIds((prev) => (prev.includes(mod.id) ? prev : [...prev, mod.id]));
      setStepPassed(true);
    }
  }, [applyLessonModuleSetup, moduleIndex, stepIndex]);

  const handleResetModule = useCallback(() => {
    applyLessonModuleSetup(moduleIndex, true);
  }, [applyLessonModuleSetup, moduleIndex]);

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
      setStudioTab('fx');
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

  const activeKeyRef = decks.A.isPlaying
    ? shiftCamelotKey(trackA.camelotKey, decks.A.keyShift)
    : shiftCamelotKey(trackB.camelotKey, decks.B.keyShift);

  const syncedSeqBpm = decks.A.isPlaying
    ? decks.A.effectiveBpm
    : decks.B.isPlaying
    ? decks.B.effectiveBpm
    : decks.A.effectiveBpm;

  return (
    <InfotipProvider enabled={infotipsEnabled} inspectAll={inspectAllShortcuts}>
      <div className="min-h-screen flex flex-col bg-[#0B0D12] text-[#E8ECF4]">
        {/* Top Bar: 3-Zone Contract */}
        <header className="static md:sticky top-0 z-30 border-b border-[#1D2331] bg-[#0B0D12]/95 backdrop-blur-md">
          <div className="max-w-[1440px] mx-auto px-3.5 sm:px-5 h-14 flex items-center justify-between gap-4 md:gap-8">
            <button
              type="button"
              onClick={() => setMode('academy')}
              className="font-display text-lg font-bold tracking-tight text-white hover:text-sky-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Deckcraft
            </button>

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
                onClick={() => handleOpenGuide('roadmap')}
                className={`min-h-[40px] md:min-h-0 py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  guideOpen
                    ? 'border-sky-400 text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-100'
                }`}
              >
                Guide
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

            <div className="shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (window.innerWidth < 768) {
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

        {/* Main Studio Console Container */}
        <main
          className={`flex-1 w-full max-w-[1440px] mx-auto px-3 sm:px-5 pt-3 sm:py-4 flex flex-col gap-3 sm:gap-3.5 ${
            isPhoneLandscape ? 'pb-4' : 'pb-20 xl:pb-4'
          }`}
        >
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
              onOpenGuide={handleOpenGuide}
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
                  <span>Unrestricted 2-Deck Pro Studio</span>
                </div>
                <p className="mt-0.5 text-xs sm:text-sm text-slate-300">
                  Mix all 10 tracks with live 4-stem separation, Slip Mode, Vinyl Brake, Drum Sequencer, Gig Grader, and MIDI — or upload MP3/WAV.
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
            blindMode={blindMode}
            onToggleBlindMode={() => setBlindMode((v) => !v)}
            onSeek={handleSeek}
          />

          {/* Mobile Quick Transport & Crossfader Strip (<xl portrait only) */}
          {!isPhoneLandscape && (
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
                onClick={handleTriggerAutoCrossfade}
                title="Auto Crossfade A↔B"
                className={`min-h-[36px] px-2 py-1 rounded-lg border font-mono text-[10px] shrink-0 cursor-pointer flex items-center gap-1 ${
                  mixer.autoFadeActive
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/60'
                    : 'bg-[#0D1017] text-slate-400 border-[#222838]'
                }`}
              >
                <ArrowLeftRight className="w-3 h-3" />
                <span className="tabular-nums">{Math.round(mixer.crossfader * 100)}%</span>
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
          )}

          {/* Landscape Dual-Deck Phone Mode OR Standard Desktop/Mobile Console */}
          {isPhoneLandscape ? (
            <section
              aria-label="Landscape Dual-Deck Controller"
              className="grid grid-cols-[1fr_170px_1fr] gap-2 items-stretch"
            >
              <DeckUnit
                compact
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
                onToggleStem={handleToggleStem}
                onToggleSlip={handleToggleSlip}
                onVinylBrake={handleVinylBrake}
                onKeyShiftChange={handleKeyShiftChange}
                onToggleCuePfl={handleToggleCuePfl}
                onOpenCrateForDeck={(id) => {
                  setCrateTargetDeck(id);
                  setCrateOpen(true);
                }}
              />

              {/* Compact Center Landscape Mixer Bridge */}
              <div className="rounded-xl border border-[#222836] bg-[#131720] p-2.5 flex flex-col justify-between gap-2">
                <div className="text-center font-mono text-[10px] text-slate-400">LANDSCAPE MIX</div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleToggleKill('A', 'low')}
                    className={`py-2 rounded border font-mono text-[10px] font-semibold cursor-pointer ${
                      decks.A.killLow
                        ? 'bg-red-500/20 text-red-300 border-red-500/60'
                        : 'bg-[#0D1017] text-sky-300 border-[#242B3E]'
                    }`}
                  >
                    A Low
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleKill('B', 'low')}
                    className={`py-2 rounded border font-mono text-[10px] font-semibold cursor-pointer ${
                      decks.B.killLow
                        ? 'bg-red-500/20 text-red-300 border-red-500/60'
                        : 'bg-[#0D1017] text-amber-300 border-[#242B3E]'
                    }`}
                  >
                    B Low
                  </button>
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between font-mono text-[10px]">
                    <span className="text-sky-400">A</span>
                    <span className="text-slate-400">{Math.round(mixer.crossfader * 100)}%</span>
                    <span className="text-amber-400">B</span>
                  </div>
                  <input
                    type="range"
                    aria-label="Landscape Crossfader"
                    min={0}
                    max={1}
                    step={0.005}
                    value={mixer.crossfader}
                    onChange={(e) => handleCrossfaderChange(parseFloat(e.target.value))}
                    className="w-full dj-fader-h touch-none"
                  />
                  <button
                    type="button"
                    onClick={handleTriggerAutoCrossfade}
                    className="py-1.5 rounded border border-[#252D40] bg-[#0D1017] font-mono text-[10px] text-slate-300 cursor-pointer"
                  >
                    {mixer.autoFadeActive ? 'Fading…' : 'Auto A↔B'}
                  </button>
                </div>
              </div>

              <DeckUnit
                compact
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
                onToggleStem={handleToggleStem}
                onToggleSlip={handleToggleSlip}
                onVinylBrake={handleVinylBrake}
                onKeyShiftChange={handleKeyShiftChange}
                onToggleCuePfl={handleToggleCuePfl}
                onOpenCrateForDeck={(id) => {
                  setCrateTargetDeck(id);
                  setCrateOpen(true);
                }}
              />
            </section>
          ) : (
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
                  onToggleStem={handleToggleStem}
                  onToggleSlip={handleToggleSlip}
                  onVinylBrake={handleVinylBrake}
                  onKeyShiftChange={handleKeyShiftChange}
                  onToggleCuePfl={handleToggleCuePfl}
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
                  onToggleCuePfl={handleToggleCuePfl}
                  onToggleCueMix={() =>
                    setMixer((prev) => ({ ...prev, cueMix: prev.cueMix === 'stereo' ? 'split' : 'stereo' }))
                  }
                  onToggleCrossfaderCurve={() =>
                    setMixer((prev) => ({
                      ...prev,
                      crossfaderCurve: prev.crossfaderCurve === 'blend' ? 'cut' : 'blend'
                    }))
                  }
                  onTriggerAutoCrossfade={handleTriggerAutoCrossfade}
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
                  onToggleStem={handleToggleStem}
                  onToggleSlip={handleToggleSlip}
                  onVinylBrake={handleVinylBrake}
                  onKeyShiftChange={handleKeyShiftChange}
                  onToggleCuePfl={handleToggleCuePfl}
                  onOpenCrateForDeck={(id) => {
                    setCrateTargetDeck(id);
                    setCrateOpen(true);
                  }}
                />
              </div>
            </section>
          )}

          {/* 4-Tab Studio Performance Suite (Beat FX & Sampler | Drum Sequencer | Gig & Drills | Setlist & MIDI) */}
          <div className={mobilePanel === 'fx' ? 'block' : 'hidden xl:block'}>
            <PerformanceRack
              activeTab={studioTab}
              onTabChange={setStudioTab}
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
              sequencer={sequencer}
              sequencerStep={telemetry.sequencerStep}
              syncedBpm={syncedSeqBpm}
              onSequencerChange={setSequencer}
              gigActive={gigActive}
              gigSecondsLeft={gigSecondsLeft}
              gigReport={gigReport}
              onStartGig={handleStartGig}
              onStopGig={finalizeGigReport}
              activeDrillId={activeDrillId}
              drillSecondsLeft={drillSecondsLeft}
              completedDrills={completedDrills}
              drillStatusMessage={drillStatusMessage}
              onStartDrill={handleStartDrill}
              onStopDrill={handleStopDrill}
              allTracks={tracks}
              setlistIds={setlistIds}
              onAddToSetlist={handleAddToSetlist}
              onRemoveFromSetlist={handleRemoveFromSetlist}
              onSortSetlistHarmonic={handleSortSetlistHarmonic}
              onLoadTrack={(deckId, track) => loadTrackOnDeck(deckId, track.id, 0, false)}
              demoActive={demoActive}
              demoCaption={demoCaption}
              onToggleDemoTransition={handleToggleDemoTransition}
              midiSupported={midiSupported}
              midiConnected={midiConnected}
              midiDevices={midiDevices}
              midiError={midiError}
              midiMapping={midiMapping}
              midiLearningAction={midiLearningAction}
              lastMidiMessage={lastMidiMessage}
              onConnectMidi={handleConnectMidi}
              onStartMidiLearn={setMidiLearningAction}
              onClearMidiBinding={(action) =>
                setMidiMapping((prev) => {
                  const next = { ...prev };
                  delete next[action];
                  return next;
                })
              }
            />
          </div>

          {/* Compact Utility Footer */}
          <footer className="hidden sm:flex mt-1 pt-3 border-t border-[#1A202D] flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1.5 text-slate-400">
                <Disc3 className="w-3.5 h-3.5" />
                <span>{readyTracks ? '10 4-Stem Studio Grooves Ready' : 'Synthesizing 4-Stem Grooves...'}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>Hover any knob, stem, or fader for interactive infotips</span>
            </div>

            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => handleOpenGuide('roadmap')}
                className="hover:text-slate-200 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Zero-to-Hero Guide (G)</span>
              </button>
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

        {/* Mobile / Tablet Fixed Bottom Thumb-Zone Navigation Dock (<xl portrait only) */}
        {!isPhoneLandscape && (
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
                  mobilePanel === 'fx'
                    ? 'text-purple-400'
                    : fx.active || isRecording || sequencer.playing || gigActive
                    ? 'text-sky-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sparkles className="w-5 h-5" />
                <span className="text-[10px] font-semibold tracking-tight">
                  Studio{panelHasTarget.fx && mobilePanel !== 'fx' ? ' •' : ''}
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
        )}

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

        <TutorialGuideModal
          open={guideOpen}
          initialTab={guideTab}
          focusTermId={guideFocusTermId}
          currentModuleIndex={moduleIndex}
          completedModuleIds={completedModuleIds}
          onClose={() => setGuideOpen(false)}
          onStartModule={handleSelectModule}
        />
      </div>
    </InfotipProvider>
  );
}
