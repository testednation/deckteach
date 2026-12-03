export type DeckId = 'A' | 'B';

export type AppMode = 'academy' | 'sandbox';

export type StemName = 'drums' | 'bass' | 'synth' | 'hats';

export type StemState = Record<StemName, boolean>;

export type CrossfaderCurve = 'blend' | 'cut';

export type CueMixMode = 'stereo' | 'split';

export type SequencerTrackId = 'kick' | 'clap' | 'hat' | 'rim';

export interface SequencerState {
  playing: boolean;
  volume: number;
  steps: Record<SequencerTrackId, boolean[]>;
}

export interface TrackMeta {
  id: string;
  title: string;
  artist: string;
  genre: string;
  bpm: number;
  camelotKey: string;
  musicalKey: string;
  bars: number;
  accentColor: string;
  coverImage?: string;
  svgPattern?: 'rings' | 'horizon' | 'grid' | 'waves' | 'prism' | 'pulse';
  description: string;
  isCustom?: boolean;
  /** Synthesis preset identifier for procedural audio generation */
  synthPreset:
    | 'midnight_pulse'
    | 'solar_drift'
    | 'velvet_groove'
    | 'warehouse_94'
    | 'afterhours_haze'
    | 'daybreak_horizon'
    | 'concrete_jungle'
    | 'midnight_808'
    | 'neon_rush'
    | 'sunset_breeze'
    | 'custom';
}

export type FXType = 'echo' | 'reverb' | 'gate';

export type FXTarget = 'A' | 'B' | 'MASTER';

export interface FXState {
  active: boolean;
  type: FXType;
  target: FXTarget;
  /** X axis (0..1): Echo time / Reverb tone / Gate speed */
  x: number;
  /** Y axis (0..1): Wet mix depth */
  y: number;
}

export type SamplerPadId = 'airhorn' | 'subdrop' | 'riser' | 'siren' | 'spinback' | 'claproll';

export interface SamplerPadMeta {
  id: SamplerPadId;
  label: string;
  shortLabel: string;
  shortcut: string;
  accent: string;
  description: string;
}

export interface WaveformData {
  bins: number;
  low: Float32Array;
  mid: Float32Array;
  high: Float32Array;
  duration: number;
}

export interface HotCue {
  index: number;
  time: number | null; // seconds into track
  label: string;
}

export interface DeckState {
  id: DeckId;
  trackId: string;
  isPlaying: boolean;
  /** Playback rate multiplier (e.g. 1.0 = native BPM, 0.9 to 1.1 = +/-10%) */
  tempoRate: number;
  /** Effective BPM = track.bpm * tempoRate */
  effectiveBpm: number;
  /** Current temporary pitch bend nudge (-0.06 to +0.06) */
  nudgeAmount: number;
  /** Main cue point in seconds */
  cuePoint: number;
  /** Hot cues 1-4 */
  hotCues: (number | null)[];
  /** Loop state */
  loopActive: boolean;
  loopBeats: 1 | 2 | 4 | 8;
  loopStart: number;
  loopEnd: number;
  /** EQ values in dB (-26 to +6) */
  eqHigh: number;
  eqMid: number;
  eqLow: number;
  /** Instant EQ kill switches */
  killHigh: boolean;
  killMid: boolean;
  killLow: boolean;
  /** Bi-directional Color FX filter (-1 = full LPF, 0 = bypass, +1 = full HPF) */
  filter: number;
  /** Channel fader volume (0 to 1) */
  volume: number;
  /** Live 4-stem active toggles (true = audible, false = muted) */
  stems: StemState;
  /** Slip mode keeps background playhead advancing while looping */
  slipMode: boolean;
  /** Semitone pitch/key shift (-2 to +2) */
  keyShift: number;
  /** Pre-Fader Listen headphone cue toggle */
  cuePfl: boolean;
  /** True during vinyl motor brake deceleration */
  isBraking: boolean;
}

export interface MixerState {
  /** Crossfader position: 0 = full Deck A, 0.5 = center blend, 1 = full Deck B */
  crossfader: number;
  /** Crossfader response curve */
  crossfaderCurve: CrossfaderCurve;
  /** Master output volume: 0 to 1 */
  masterVolume: number;
  /** Master mute toggle */
  masterMuted: boolean;
  /** Stereo normal vs Split Cue (Master Left / PFL Cue Right) */
  cueMix: CueMixMode;
  /** True when 1-tap auto-crossfade is running */
  autoFadeActive: boolean;
}

export interface LiveDeckTelemetry {
  position: number; // seconds
  duration: number; // seconds
  beatIndex: number; // continuous beat float
  bar: number; // 1-indexed bar
  beatInBar: number; // 1..4
  beatPhase: number; // 0..1 within current beat
  vuLevel: number; // 0..1
  platterAngle: number; // degrees
}

export interface LiveTelemetry {
  A: LiveDeckTelemetry;
  B: LiveDeckTelemetry;
  masterVuL: number;
  masterVuR: number;
  bpmDelta: number; // abs(A.effectiveBpm - B.effectiveBpm)
  /** Normalized phase difference between Deck A and Deck B beats: -0.5 to +0.5 (0 = perfectly locked) */
  phaseOffset: number;
  phaseErrorPct: number; // 0% to 100%
  /** Active step index (0..7) of the live beat-synced drum sequencer, or -1 if stopped */
  sequencerStep: number;
}

export interface GigReport {
  grade: 'S' | 'A' | 'B' | 'C';
  overall: number;
  bpmScore: number;
  phaseScore: number;
  bassClarityScore: number;
  harmonicScore: number;
  transitionArcScore: number;
  summary: string;
}

export type MidiActionId =
  | 'playA'
  | 'playB'
  | 'crossfader'
  | 'tempoA'
  | 'tempoB'
  | 'eqLowA'
  | 'eqMidA'
  | 'eqHighA'
  | 'eqLowB'
  | 'eqMidB'
  | 'eqHighB'
  | 'filterA'
  | 'filterB';

export interface MidiBinding {
  type: 'cc' | 'note';
  channel: number;
  code: number;
}

export type MidiMapping = Partial<Record<MidiActionId, MidiBinding>>;

export interface StepEvaluation {
  completed: boolean;
  progressLabel: string;
  statusText: string;
  progressPct: number; // 0 to 100
}

export interface LessonStep {
  id: string;
  title: string;
  instruction: string;
  hint: string;
  highlightControls: string[];
  /** Minimum hold duration in seconds once condition is satisfied (default 0) */
  holdSeconds?: number;
  evaluate: (
    decks: Record<DeckId, DeckState>,
    mixer: MixerState,
    telemetry: LiveTelemetry,
    history: LessonActionFlags
  ) => StepEvaluation;
}

export interface LessonSetup {
  trackA: string;
  trackB: string;
  deckAPlaying?: boolean;
  deckBPlaying?: boolean;
  deckAPosition?: number;
  deckBPosition?: number;
  deckATempoRate?: number;
  deckBTempoRate?: number;
  crossfader?: number;
  deckALow?: number;
  deckBLow?: number;
  deckAMid?: number;
  deckBMid?: number;
  deckAHigh?: number;
  deckBHigh?: number;
  deckAVolume?: number;
  deckBVolume?: number;
}

export interface LessonModule {
  id: string;
  number: string;
  title: string;
  skillArea: 'Fundamentals' | 'Beatmatching' | 'EQ Control' | 'Looping' | 'Beat FX' | 'Sampler' | 'Full Mix';
  difficulty: 'Zero' | 'Beginner' | 'Intermediate' | 'Pro' | 'Hero';
  summary: string;
  xpReward: number;
  setup: LessonSetup;
  steps: LessonStep[];
}

export interface LessonActionFlags {
  movedCrossfaderCenter: boolean;
  returnedCrossfaderA: boolean;
  usedCueA: boolean;
  usedLoopHalve: boolean;
  touchedNudgeB: boolean;
  usedBeatFx: boolean;
  triggeredSampler: boolean;
}

export interface InfotipData {
  id: string;
  title: string;
  shortcut?: string;
  summary: string;
  proTip: string;
}
