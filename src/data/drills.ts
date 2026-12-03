import { DeckState, FXState, LiveTelemetry, MixerState, SequencerTrackId } from '../types/dj';

export interface SequencerPreset {
  id: string;
  label: string;
  steps: Record<SequencerTrackId, boolean[]>;
}

export const SEQUENCER_PRESETS: SequencerPreset[] = [
  {
    id: 'house',
    label: '4x4 House',
    steps: {
      kick: [true, false, true, false, true, false, true, false],
      clap: [false, false, true, false, false, false, true, false],
      hat: [false, true, false, true, false, true, false, true],
      rim: [false, false, false, true, false, false, false, false]
    }
  },
  {
    id: 'breakbeat',
    label: 'Breakbeat',
    steps: {
      kick: [true, false, false, true, false, false, true, false],
      clap: [false, false, true, false, false, false, true, false],
      hat: [true, true, true, false, true, true, true, true],
      rim: [false, true, false, false, false, true, false, false]
    }
  },
  {
    id: 'afro',
    label: 'Afro Perc',
    steps: {
      kick: [true, false, true, false, true, false, true, false],
      clap: [false, false, false, true, false, false, true, false],
      hat: [true, false, true, true, false, true, false, true],
      rim: [true, false, false, true, false, true, true, false]
    }
  },
  {
    id: 'minimal',
    label: 'Minimal Tech',
    steps: {
      kick: [true, false, true, false, true, false, true, false],
      clap: [false, false, false, false, false, false, true, false],
      hat: [false, true, false, true, false, true, true, true],
      rim: [false, false, true, false, false, true, false, false]
    }
  },
  {
    id: 'clear',
    label: 'Clear',
    steps: {
      kick: [false, false, false, false, false, false, false, false],
      clap: [false, false, false, false, false, false, false, false],
      hat: [false, false, false, false, false, false, false, false],
      rim: [false, false, false, false, false, false, false, false]
    }
  }
];

export interface DrillContext {
  deckA: DeckState;
  deckB: DeckState;
  mixer: MixerState;
  fx: FXState;
  telemetry: LiveTelemetry;
  blindMode: boolean;
}

export interface DailyDrill {
  id: string;
  title: string;
  category: 'EQ' | 'Loop' | 'Stems' | 'Ear Training' | 'FX';
  durationSec: number;
  summary: string;
  goalLabel: string;
  setupBlindMode?: boolean;
  evaluate: (ctx: DrillContext) => boolean;
}

export const DAILY_DRILLS: DailyDrill[] = [
  {
    id: 'bass_swap_sprint',
    title: 'Bass-Swap Sprint',
    category: 'EQ',
    durationSec: 45,
    summary: 'Play both decks with crossfader near center, cut Deck A Low EQ below −14 dB, and keep Deck B Low full.',
    goalLabel: 'Both playing · Crossfader centered · Deck A Low cut · Deck B Low full',
    evaluate: ({ deckA, deckB, mixer }) =>
      deckA.isPlaying &&
      deckB.isPlaying &&
      mixer.crossfader >= 0.32 &&
      mixer.crossfader <= 0.68 &&
      (deckA.killLow || deckA.eqLow <= -14) &&
      !deckB.killLow &&
      deckB.eqLow >= -3
  },
  {
    id: 'stem_acapella_blend',
    title: 'Live Stem Mashup',
    category: 'Stems',
    durationSec: 60,
    summary: 'Play both decks near center crossfader while muting Deck B Drums & Bass stems so only Deck B Synth/Hats ride over Deck A’s groove.',
    goalLabel: 'Both playing · Deck B Drums & Bass muted · Deck B Synth active',
    evaluate: ({ deckA, deckB, mixer }) =>
      deckA.isPlaying &&
      deckB.isPlaying &&
      mixer.crossfader >= 0.28 &&
      mixer.crossfader <= 0.72 &&
      !deckB.stems.drums &&
      !deckB.stems.bass &&
      deckB.stems.synth
  },
  {
    id: 'loop_slip_drop',
    title: 'Slip-Mode Loop Roll',
    category: 'Loop',
    durationSec: 45,
    summary: 'Turn on Slip Mode on Deck A while playing and lock a tight 1-beat or 2-beat tension loop.',
    goalLabel: 'Deck A playing · Slip Mode ON · 1 or 2 beat loop active',
    evaluate: ({ deckA }) =>
      deckA.isPlaying &&
      deckA.slipMode &&
      deckA.loopActive &&
      (deckA.loopBeats === 1 || deckA.loopBeats === 2)
  },
  {
    id: 'blind_ear_match',
    title: 'Blind Ear-Training Match',
    category: 'Ear Training',
    durationSec: 90,
    summary: 'With Blind Mode enabled (hiding BPM & waveforms), match both playing decks within 0.8 BPM and tight beat phase purely by ear.',
    goalLabel: 'Blind Mode ON · Both playing · Δ BPM ≤ 0.8 · Phase ≤ 26%',
    setupBlindMode: true,
    evaluate: ({ deckA, deckB, telemetry, blindMode }) =>
      blindMode &&
      deckA.isPlaying &&
      deckB.isPlaying &&
      telemetry.bpmDelta <= 0.8 &&
      telemetry.phaseErrorPct <= 26
  },
  {
    id: 'echo_out_handover',
    title: 'Dub Echo Handover',
    category: 'FX',
    durationSec: 60,
    summary: 'Engage Beat FX Echo on Deck A or Master while sweeping crossfader past 75% toward a playing Deck B.',
    goalLabel: 'Echo FX ON · Deck B playing · Crossfader ≥ 75% right',
    evaluate: ({ deckB, mixer, fx }) =>
      fx.active &&
      fx.type === 'echo' &&
      deckB.isPlaying &&
      mixer.crossfader >= 0.75
  }
];
