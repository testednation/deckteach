import {
  CrossfaderCurve,
  CueMixMode,
  DeckId,
  DeckState,
  FXState,
  LiveDeckTelemetry,
  LiveTelemetry,
  MixerState,
  SamplerPadId,
  SequencerState,
  SequencerTrackId,
  StemName,
  StemState,
  TrackMeta,
  WaveformData
} from '../types/dj';
import { analyzeWaveform, synthesizeTrackBuffer } from './synthGenerator';

interface DeckAudioNodes {
  source: AudioBufferSourceNode | null;
  stemSplitter: ChannelSplitterNode;
  stereoInput: GainNode;
  stereoBypassGain: GainNode;
  stereoCrossoverGain: GainNode;
  stereoDrumFilter: BiquadFilterNode;
  stereoBassFilter: BiquadFilterNode;
  stereoSynthFilter: BiquadFilterNode;
  stereoHatFilter: BiquadFilterNode;
  stemGains: Record<StemName, GainNode>;
  stemSummer: GainNode;
  lowEq: BiquadFilterNode;
  midEq: BiquadFilterNode;
  highEq: BiquadFilterNode;
  colorFilter: BiquadFilterNode;
  channelGain: GainNode;
  crossfadeGain: GainNode;
  fxSendGain: GainNode;
  pflSendGain: GainNode;
  analyser: AnalyserNode;
  timeDomainData: Uint8Array<ArrayBuffer>;
}

interface DeckPlaybackCursor {
  trackId: string;
  buffer: AudioBuffer | null;
  nativeBpm: number;
  isPlaying: boolean;
  /** Exact track offset in seconds at anchorCtxTime */
  anchorOffset: number;
  /** AudioContext.currentTime when anchorOffset was recorded */
  anchorCtxTime: number;
  /** Base tempo multiplier */
  tempoRate: number;
  /** Temporary pitch bend nudge */
  nudgeAmount: number;
  /** Harmonic pitch shift in semitones (-2 to +2) */
  keyShift: number;
  /** Stem enable state */
  stems: StemState;
  /** Loop state */
  loopActive: boolean;
  loopStart: number;
  loopEnd: number;
  /** Slip mode background playhead */
  slipMode: boolean;
  slipOriginOffset: number;
  slipStartCtxTime: number;
  /** Vinyl brake spin-down state */
  isBraking: boolean;
  brakeStartPerf: number;
  brakeDurationMs: number;
  brakeTimer: number | null;
  /** Running vinyl platter angle in degrees */
  platterAngle: number;
  lastFrameTime: number;
}

const DEFAULT_STEMS: StemState = {
  drums: true,
  bass: true,
  synth: true,
  hats: true
};

export class DJEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private masterAnalyserL: AnalyserNode | null = null;
  private masterAnalyserR: AnalyserNode | null = null;
  private masterDataL: Uint8Array<ArrayBuffer> = new Uint8Array(256);
  private masterDataR: Uint8Array<ArrayBuffer> = new Uint8Array(256);

  // Split Cue / PFL Headphone monitoring nodes
  private pflBus: GainNode | null = null;
  private normalOutGain: GainNode | null = null;
  private splitOutGain: GainNode | null = null;

  private nodes: Record<DeckId, DeckAudioNodes | null> = { A: null, B: null };
  private buffers: Map<string, AudioBuffer> = new Map();
  private waveforms: Map<string, WaveformData> = new Map();
  private tracksMap: Map<string, TrackMeta> = new Map();

  private cursors: Record<DeckId, DeckPlaybackCursor> = {
    A: this.createEmptyCursor('midnight_pulse', 122),
    B: this.createEmptyCursor('solar_drift', 126)
  };

  private crossfader = 0;
  private crossfaderCurve: CrossfaderCurve = 'blend';
  private cueMix: CueMixMode = 'stereo';
  private masterVolume = 0.85;
  private masterMuted = false;

  // Live Beat FX bus nodes
  private fxInputBus: GainNode | null = null;
  private echoDelay: DelayNode | null = null;
  private echoFeedback: GainNode | null = null;
  private echoFilter: BiquadFilterNode | null = null;
  private echoWetGain: GainNode | null = null;
  private reverbConvolver: ConvolverNode | null = null;
  private reverbTone: BiquadFilterNode | null = null;
  private reverbWetGain: GainNode | null = null;
  private gateGain: GainNode | null = null;
  private gateLfo: OscillatorNode | null = null;
  private gateLfoDepth: GainNode | null = null;
  private fxState: FXState = {
    active: false,
    type: 'echo',
    target: 'MASTER',
    x: 0.5,
    y: 0.5
  };

  // Master Mix Recorder state
  private recordDest: MediaStreamAudioDestinationNode | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private isRecordingFlag = false;

  // 8-Step Live Drum Sequencer state
  private sequencer: SequencerState = {
    playing: false,
    volume: 0.72,
    steps: {
      kick: [true, false, true, false, true, false, true, false],
      clap: [false, false, true, false, false, false, true, false],
      hat: [false, true, false, true, false, true, false, true],
      rim: [false, false, false, true, false, false, false, false]
    }
  };
  private seqTimer: number | null = null;
  private seqNextStepTime = 0;
  private seqScheduleStep = 0;
  private seqDisplayStep = -1;
  private seqStepQueue: { step: number; time: number }[] = [];

  private createEmptyCursor(trackId: string, nativeBpm: number): DeckPlaybackCursor {
    return {
      trackId,
      buffer: null,
      nativeBpm,
      isPlaying: false,
      anchorOffset: 0,
      anchorCtxTime: 0,
      tempoRate: 1.0,
      nudgeAmount: 0,
      keyShift: 0,
      stems: { ...DEFAULT_STEMS },
      loopActive: false,
      loopStart: 0,
      loopEnd: 2,
      slipMode: false,
      slipOriginOffset: 0,
      slipStartCtxTime: 0,
      isBraking: false,
      brakeStartPerf: 0,
      brakeDurationMs: 850,
      brakeTimer: null,
      platterAngle: 0,
      lastFrameTime: performance.now()
    };
  }

  public registerTracks(tracks: TrackMeta[]) {
    tracks.forEach((t) => this.tracksMap.set(t.id, t));
  }

  public async ensureAudioContext(): Promise<AudioContext> {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterMuted ? 0 : this.masterVolume;

      // Rhythmic Beat Gate stage in master signal path
      this.gateGain = this.ctx.createGain();
      this.gateGain.gain.value = 1;
      this.gateLfo = this.ctx.createOscillator();
      this.gateLfo.type = 'sine';
      this.gateLfo.frequency.value = 4;
      this.gateLfoDepth = this.ctx.createGain();
      this.gateLfoDepth.gain.value = 0;
      this.gateLfo.connect(this.gateLfoDepth);
      this.gateLfoDepth.connect(this.gateGain.gain);
      this.gateLfo.start();

      // Parallel Beat FX Send/Return Bus (Dub Echo + Club Reverb)
      this.fxInputBus = this.ctx.createGain();
      this.fxInputBus.gain.value = 1;

      this.echoDelay = this.ctx.createDelay(2.0);
      this.echoDelay.delayTime.value = 0.375;
      this.echoFeedback = this.ctx.createGain();
      this.echoFeedback.gain.value = 0.45;
      this.echoFilter = this.ctx.createBiquadFilter();
      this.echoFilter.type = 'lowpass';
      this.echoFilter.frequency.value = 2800;
      this.echoWetGain = this.ctx.createGain();
      this.echoWetGain.gain.value = 0;

      this.fxInputBus.connect(this.echoDelay);
      this.echoDelay.connect(this.echoFilter);
      this.echoFilter.connect(this.echoFeedback);
      this.echoFeedback.connect(this.echoDelay);
      this.echoFilter.connect(this.echoWetGain);
      this.echoWetGain.connect(this.gateGain);

      // Club Reverb Convolver with synthesized stereo room impulse
      this.reverbConvolver = this.ctx.createConvolver();
      this.reverbConvolver.buffer = this.buildReverbImpulse(this.ctx, 2.2, 2.6);
      this.reverbTone = this.ctx.createBiquadFilter();
      this.reverbTone.type = 'lowpass';
      this.reverbTone.frequency.value = 5200;
      this.reverbWetGain = this.ctx.createGain();
      this.reverbWetGain.gain.value = 0;

      this.fxInputBus.connect(this.reverbConvolver);
      this.reverbConvolver.connect(this.reverbTone);
      this.reverbTone.connect(this.reverbWetGain);
      this.reverbWetGain.connect(this.gateGain);

      this.limiter = this.ctx.createDynamicsCompressor();
      this.limiter.threshold.value = -2.5;
      this.limiter.knee.value = 4;
      this.limiter.ratio.value = 12;
      this.limiter.attack.value = 0.002;
      this.limiter.release.value = 0.08;

      const splitter = this.ctx.createChannelSplitter(2);
      this.masterAnalyserL = this.ctx.createAnalyser();
      this.masterAnalyserR = this.ctx.createAnalyser();
      this.masterAnalyserL.fftSize = 512;
      this.masterAnalyserR.fftSize = 512;
      this.masterDataL = new Uint8Array(this.masterAnalyserL.fftSize);
      this.masterDataR = new Uint8Array(this.masterAnalyserR.fftSize);

      // Output matrix: Stereo vs Split Cue (Master Mono -> Left ear, PFL Cue Mono -> Right ear)
      this.normalOutGain = this.ctx.createGain();
      this.normalOutGain.gain.value = this.cueMix === 'stereo' ? 1 : 0;

      this.pflBus = this.ctx.createGain();
      this.pflBus.gain.value = 0.9;

      const masterMonoDownmix = this.ctx.createGain();
      masterMonoDownmix.channelCount = 1;
      masterMonoDownmix.channelCountMode = 'explicit';
      masterMonoDownmix.gain.value = 0.85;

      const cueMonoDownmix = this.ctx.createGain();
      cueMonoDownmix.channelCount = 1;
      cueMonoDownmix.channelCountMode = 'explicit';
      cueMonoDownmix.gain.value = 0.95;

      const splitMerger = this.ctx.createChannelMerger(2);
      this.splitOutGain = this.ctx.createGain();
      this.splitOutGain.gain.value = this.cueMix === 'split' ? 1 : 0;

      this.masterGain.connect(this.gateGain);
      this.gateGain.connect(this.limiter);

      // Normal Stereo Output
      this.limiter.connect(this.normalOutGain);
      this.normalOutGain.connect(this.ctx.destination);

      // Split Cue Output
      this.limiter.connect(masterMonoDownmix);
      this.pflBus.connect(cueMonoDownmix);
      masterMonoDownmix.connect(splitMerger, 0, 0);
      cueMonoDownmix.connect(splitMerger, 0, 1);
      splitMerger.connect(this.splitOutGain);
      this.splitOutGain.connect(this.ctx.destination);

      // Metering & Recording (always stereo Master)
      this.limiter.connect(splitter);
      splitter.connect(this.masterAnalyserL, 0);
      splitter.connect(this.masterAnalyserR, 1);

      this.recordDest = this.ctx.createMediaStreamDestination();
      this.limiter.connect(this.recordDest);

      this.nodes.A = this.createDeckGraph(this.ctx, this.masterGain, this.fxInputBus, this.pflBus);
      this.nodes.B = this.createDeckGraph(this.ctx, this.masterGain, this.fxInputBus, this.pflBus);
      this.applyCrossfader(this.crossfader, this.crossfaderCurve);
      this.applyFXParams(this.fxState);
    }

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    return this.ctx;
  }

  private buildReverbImpulse(ctx: AudioContext, durationSec: number, decay: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        data[i] = (Math.random() * 2 - 1) * env * 0.65;
      }
    }
    return impulse;
  }

  private createDeckGraph(
    ctx: AudioContext,
    masterDest: AudioNode,
    fxBus: AudioNode,
    pflBus: AudioNode
  ): DeckAudioNodes {
    // 4-Channel Discrete Stem Routing (for synthesized built-in tracks)
    const stemSplitter = ctx.createChannelSplitter(4);
    const stemGains: Record<StemName, GainNode> = {
      drums: ctx.createGain(),
      bass: ctx.createGain(),
      synth: ctx.createGain(),
      hats: ctx.createGain()
    };
    const stemSummer = ctx.createGain();
    stemSummer.gain.value = 1;

    stemSplitter.connect(stemGains.drums, 0);
    stemSplitter.connect(stemGains.bass, 1);
    stemSplitter.connect(stemGains.synth, 2);
    stemSplitter.connect(stemGains.hats, 3);

    stemGains.drums.connect(stemSummer);
    stemGains.bass.connect(stemSummer);
    stemGains.synth.connect(stemSummer);
    stemGains.hats.connect(stemSummer);

    // Stereo Upload Fallback Crossover (used when buffer.numberOfChannels < 4)
    const stereoInput = ctx.createGain();
    const stereoBypassGain = ctx.createGain();
    stereoBypassGain.gain.value = 1;
    const stereoCrossoverGain = ctx.createGain();
    stereoCrossoverGain.gain.value = 0;

    const stereoBassFilter = ctx.createBiquadFilter();
    stereoBassFilter.type = 'lowpass';
    stereoBassFilter.frequency.value = 210;

    const stereoDrumFilter = ctx.createBiquadFilter();
    stereoDrumFilter.type = 'bandpass';
    stereoDrumFilter.frequency.value = 340;
    stereoDrumFilter.Q.value = 0.85;

    const stereoSynthFilter = ctx.createBiquadFilter();
    stereoSynthFilter.type = 'bandpass';
    stereoSynthFilter.frequency.value = 1250;
    stereoSynthFilter.Q.value = 0.7;

    const stereoHatFilter = ctx.createBiquadFilter();
    stereoHatFilter.type = 'highpass';
    stereoHatFilter.frequency.value = 3600;

    stereoInput.connect(stereoBypassGain);
    stereoBypassGain.connect(stemSummer);

    stereoInput.connect(stereoCrossoverGain);
    stereoCrossoverGain.connect(stereoDrumFilter);
    stereoCrossoverGain.connect(stereoBassFilter);
    stereoCrossoverGain.connect(stereoSynthFilter);
    stereoCrossoverGain.connect(stereoHatFilter);

    stereoDrumFilter.connect(stemGains.drums);
    stereoBassFilter.connect(stemGains.bass);
    stereoSynthFilter.connect(stemGains.synth);
    stereoHatFilter.connect(stemGains.hats);

    // 3-Band EQ + Color Filter + Channel Gain
    const lowEq = ctx.createBiquadFilter();
    lowEq.type = 'lowshelf';
    lowEq.frequency.value = 250;
    lowEq.gain.value = 0;

    const midEq = ctx.createBiquadFilter();
    midEq.type = 'peaking';
    midEq.frequency.value = 1100;
    midEq.Q.value = 0.9;
    midEq.gain.value = 0;

    const highEq = ctx.createBiquadFilter();
    highEq.type = 'highshelf';
    highEq.frequency.value = 4000;
    highEq.gain.value = 0;

    const colorFilter = ctx.createBiquadFilter();
    colorFilter.type = 'allpass';
    colorFilter.frequency.value = 1000;
    colorFilter.Q.value = 1;

    const channelGain = ctx.createGain();
    channelGain.gain.value = 0.9;

    const crossfadeGain = ctx.createGain();
    crossfadeGain.gain.value = 1;

    const fxSendGain = ctx.createGain();
    fxSendGain.gain.value = 0;

    const pflSendGain = ctx.createGain();
    pflSendGain.gain.value = 0;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;

    stemSummer.connect(lowEq);
    lowEq.connect(midEq);
    midEq.connect(highEq);
    highEq.connect(colorFilter);
    colorFilter.connect(channelGain);
    channelGain.connect(analyser);

    // Pre-fader Cue send (tapped post-EQ, pre-crossfader)
    colorFilter.connect(pflSendGain);
    pflSendGain.connect(pflBus);

    analyser.connect(crossfadeGain);
    crossfadeGain.connect(masterDest);
    crossfadeGain.connect(fxSendGain);
    fxSendGain.connect(fxBus);

    return {
      source: null,
      stemSplitter,
      stereoInput,
      stereoBypassGain,
      stereoCrossoverGain,
      stereoDrumFilter,
      stereoBassFilter,
      stereoSynthFilter,
      stereoHatFilter,
      stemGains,
      stemSummer,
      lowEq,
      midEq,
      highEq,
      colorFilter,
      channelGain,
      crossfadeGain,
      fxSendGain,
      pflSendGain,
      analyser,
      timeDomainData: new Uint8Array(analyser.fftSize)
    };
  }

  /** Pre-render & cache a synthesized 4-stem track buffer + 3-band waveform */
  public async prepareTrack(track: TrackMeta): Promise<WaveformData> {
    this.tracksMap.set(track.id, track);
    const existingWave = this.waveforms.get(track.id);
    if (existingWave && this.buffers.has(track.id)) {
      return existingWave;
    }
    const buffer = await synthesizeTrackBuffer(track);
    const wave = analyzeWaveform(buffer, 640);
    this.buffers.set(track.id, buffer);
    this.waveforms.set(track.id, wave);
    return wave;
  }

  /** Register a user-uploaded decoded AudioBuffer */
  public registerCustomTrack(track: TrackMeta, buffer: AudioBuffer): WaveformData {
    this.tracksMap.set(track.id, track);
    const wave = analyzeWaveform(buffer, 640);
    this.buffers.set(track.id, buffer);
    this.waveforms.set(track.id, wave);
    return wave;
  }

  public getWaveform(trackId: string): WaveformData | null {
    return this.waveforms.get(trackId) || null;
  }

  public getTrackDuration(trackId: string): number {
    const buf = this.buffers.get(trackId);
    if (buf) return buf.duration;
    const meta = this.tracksMap.get(trackId);
    if (!meta) return 32;
    return (meta.bars * 4 * 60) / meta.bpm;
  }

  private getEffectiveRate(cursor: DeckPlaybackCursor): number {
    return Math.max(0.75, Math.min(1.25, cursor.tempoRate + cursor.nudgeAmount));
  }

  /** Compute exact current playback position in seconds (handling looping seamlessly) */
  public getDeckPosition(deckId: DeckId): number {
    const c = this.cursors[deckId];
    const dur = c.buffer ? c.buffer.duration : this.getTrackDuration(c.trackId);
    if (!c.isPlaying || !this.ctx) {
      return ((c.anchorOffset % dur) + dur) % dur;
    }

    const elapsed = Math.max(0, this.ctx.currentTime - c.anchorCtxTime);
    const rate = this.getEffectiveRate(c);
    let pos = c.anchorOffset + elapsed * rate;

    if (c.loopActive && c.loopEnd > c.loopStart + 0.05) {
      const loopLen = c.loopEnd - c.loopStart;
      if (pos >= c.loopStart) {
        pos = c.loopStart + ((pos - c.loopStart) % loopLen);
      }
    } else if (dur > 0) {
      pos = ((pos % dur) + dur) % dur;
    }
    return pos;
  }

  private commitAnchor(deckId: DeckId) {
    const c = this.cursors[deckId];
    if (!this.ctx) return;
    c.anchorOffset = this.getDeckPosition(deckId);
    c.anchorCtxTime = this.ctx.currentTime;
  }

  private clearBrakeTimer(deckId: DeckId) {
    const c = this.cursors[deckId];
    if (c.brakeTimer !== null) {
      window.clearTimeout(c.brakeTimer);
      c.brakeTimer = null;
    }
    c.isBraking = false;
  }

  private stopSource(deckId: DeckId) {
    this.clearBrakeTimer(deckId);
    const node = this.nodes[deckId];
    if (node && node.source) {
      try {
        node.source.onended = null;
        node.source.stop();
        node.source.disconnect();
      } catch {
        // already stopped
      }
      node.source = null;
    }
  }

  private updateStemRoutingForBuffer(deckId: DeckId) {
    const node = this.nodes[deckId];
    const c = this.cursors[deckId];
    if (!node || !this.ctx) return;
    const now = this.ctx.currentTime;

    const allOn = c.stems.drums && c.stems.bass && c.stems.synth && c.stems.hats;
    const isStereoFallback = !c.buffer || c.buffer.numberOfChannels < 4;

    if (isStereoFallback) {
      node.stereoBypassGain.gain.setTargetAtTime(allOn ? 1 : 0, now, 0.015);
      node.stereoCrossoverGain.gain.setTargetAtTime(allOn ? 0 : 1.15, now, 0.015);
    } else {
      node.stereoBypassGain.gain.setTargetAtTime(0, now, 0.01);
      node.stereoCrossoverGain.gain.setTargetAtTime(0, now, 0.01);
    }

    (Object.keys(c.stems) as StemName[]).forEach((stem) => {
      node.stemGains[stem].gain.setTargetAtTime(c.stems[stem] ? 1 : 0, now, 0.012);
    });
  }

  private startSourceAt(deckId: DeckId, offset: number) {
    if (!this.ctx) return;
    const node = this.nodes[deckId];
    const c = this.cursors[deckId];
    if (!node || !c.buffer) return;

    this.stopSource(deckId);

    const dur = c.buffer.duration;
    const safeOffset = ((offset % dur) + dur) % dur;

    const src = this.ctx.createBufferSource();
    src.buffer = c.buffer;
    src.loop = true;

    if (c.loopActive && c.loopEnd > c.loopStart + 0.05) {
      src.loopStart = c.loopStart;
      src.loopEnd = Math.min(dur, c.loopEnd);
    } else {
      src.loopStart = 0;
      src.loopEnd = dur;
    }

    const rate = this.getEffectiveRate(c);
    src.playbackRate.setValueAtTime(rate, this.ctx.currentTime);
    src.detune.setValueAtTime(c.keyShift * 100, this.ctx.currentTime);

    // Route 4-channel synthesized buffers to discrete stem splitter; stereo/mono uploads to crossover input
    if (c.buffer.numberOfChannels >= 4) {
      src.connect(node.stemSplitter);
    } else {
      src.connect(node.stereoInput);
    }

    this.updateStemRoutingForBuffer(deckId);

    src.start(0, safeOffset);
    node.source = src;
    c.anchorOffset = safeOffset;
    c.anchorCtxTime = this.ctx.currentTime;
    c.isPlaying = true;
    c.isBraking = false;
  }

  public async loadTrack(deckId: DeckId, track: TrackMeta, startPosition = 0, autoPlay = false): Promise<WaveformData> {
    const wave = await this.prepareTrack(track);
    const buffer = this.buffers.get(track.id) || null;
    const c = this.cursors[deckId];

    this.stopSource(deckId);
    c.trackId = track.id;
    c.buffer = buffer;
    c.nativeBpm = track.bpm;
    c.isPlaying = false;
    c.anchorOffset = startPosition;
    c.anchorCtxTime = this.ctx ? this.ctx.currentTime : 0;
    c.loopActive = false;
    c.nudgeAmount = 0;
    c.keyShift = 0;
    c.stems = { ...DEFAULT_STEMS };

    if (autoPlay && this.ctx && this.ctx.state === 'running') {
      this.startSourceAt(deckId, startPosition);
    }

    return wave;
  }

  public async play(deckId: DeckId): Promise<void> {
    await this.ensureAudioContext();
    const c = this.cursors[deckId];
    if (!c.buffer) {
      const meta = this.tracksMap.get(c.trackId);
      if (meta) {
        await this.prepareTrack(meta);
        c.buffer = this.buffers.get(meta.id) || null;
      }
    }
    if (!c.buffer) return;
    if (c.isPlaying && !c.isBraking) return;
    this.startSourceAt(deckId, c.anchorOffset);
  }

  public pause(deckId: DeckId): void {
    const c = this.cursors[deckId];
    if (!c.isPlaying) return;
    this.commitAnchor(deckId);
    this.stopSource(deckId);
    c.isPlaying = false;
  }

  /** Smooth vinyl turntable motor spin-down stop */
  public vinylBrake(deckId: DeckId, onComplete: () => void): void {
    const c = this.cursors[deckId];
    const node = this.nodes[deckId];
    if (!c.isPlaying || c.isBraking || !this.ctx || !node?.source) {
      onComplete();
      return;
    }

    const brakeSec = 0.85;
    const now = this.ctx.currentTime;
    const currentPos = this.getDeckPosition(deckId);
    const currentRate = this.getEffectiveRate(c);

    c.isBraking = true;
    c.brakeStartPerf = performance.now();
    c.brakeDurationMs = brakeSec * 1000;

    try {
      node.source.playbackRate.cancelScheduledValues(now);
      node.source.playbackRate.setValueAtTime(currentRate, now);
      node.source.playbackRate.exponentialRampToValueAtTime(0.001, now + brakeSec);
    } catch {
      // ignore scheduling edge case
    }

    c.brakeTimer = window.setTimeout(() => {
      const dur = c.buffer ? c.buffer.duration : this.getTrackDuration(c.trackId);
      const stopPos = dur > 0 ? (currentPos + currentRate * brakeSec * 0.28) % dur : 0;
      c.anchorOffset = stopPos;
      c.anchorCtxTime = this.ctx ? this.ctx.currentTime : 0;
      this.stopSource(deckId);
      c.isPlaying = false;
      c.isBraking = false;
      onComplete();
    }, brakeSec * 1000 + 20);
  }

  public seek(deckId: DeckId, targetSeconds: number): void {
    const c = this.cursors[deckId];
    const dur = c.buffer ? c.buffer.duration : this.getTrackDuration(c.trackId);
    const wrapped = dur > 0 ? ((targetSeconds % dur) + dur) % dur : 0;

    if (c.isPlaying && this.ctx && c.buffer) {
      this.startSourceAt(deckId, wrapped);
    } else {
      c.anchorOffset = wrapped;
      c.anchorCtxTime = this.ctx ? this.ctx.currentTime : 0;
    }
  }

  public scrub(deckId: DeckId, deltaSeconds: number): void {
    const pos = this.getDeckPosition(deckId);
    this.seek(deckId, pos + deltaSeconds);
  }

  public setTempoRate(deckId: DeckId, rate: number): void {
    const c = this.cursors[deckId];
    const clamped = Math.max(0.9, Math.min(1.1, rate));
    if (c.isPlaying && this.ctx) {
      this.commitAnchor(deckId);
    }
    c.tempoRate = clamped;
    const node = this.nodes[deckId];
    if (node?.source && this.ctx && !c.isBraking) {
      node.source.playbackRate.setTargetAtTime(this.getEffectiveRate(c), this.ctx.currentTime, 0.015);
    }
  }

  public setNudge(deckId: DeckId, amount: number): void {
    const c = this.cursors[deckId];
    const clamped = Math.max(-0.08, Math.min(0.08, amount));
    if (c.isPlaying && this.ctx) {
      this.commitAnchor(deckId);
    }
    c.nudgeAmount = clamped;
    const node = this.nodes[deckId];
    if (node?.source && this.ctx && !c.isBraking) {
      node.source.playbackRate.setTargetAtTime(this.getEffectiveRate(c), this.ctx.currentTime, 0.01);
    }
  }

  public setLoop(deckId: DeckId, active: boolean, loopStart: number, loopEnd: number): void {
    const c = this.cursors[deckId];
    const pos = this.getDeckPosition(deckId);
    const wasLooping = c.loopActive;
    c.loopActive = active;
    c.loopStart = loopStart;
    c.loopEnd = loopEnd;

    const node = this.nodes[deckId];
    if (c.isPlaying && node?.source && c.buffer && this.ctx) {
      if (active) {
        if (!wasLooping && c.slipMode) {
          c.slipOriginOffset = pos;
          c.slipStartCtxTime = this.ctx.currentTime;
        }
        const clampedPos = pos >= loopStart && pos < loopEnd ? pos : loopStart;
        this.startSourceAt(deckId, clampedPos);
      } else {
        // Slip Mode: snap forward to where the invisible background playhead would be!
        if (wasLooping && c.slipMode && c.slipStartCtxTime > 0) {
          const elapsed = Math.max(0, this.ctx.currentTime - c.slipStartCtxTime);
          const slipTarget = c.slipOriginOffset + elapsed * this.getEffectiveRate(c);
          c.slipStartCtxTime = 0;
          this.startSourceAt(deckId, slipTarget);
        } else {
          this.commitAnchor(deckId);
          node.source.loopStart = 0;
          node.source.loopEnd = c.buffer.duration;
        }
      }
    }
  }

  /** Sync target deck's BPM and exact beat phase to match source deck */
  public syncDeckTo(deckId: DeckId, referenceDeckId: DeckId): number {
    const target = this.cursors[deckId];
    const ref = this.cursors[referenceDeckId];

    const refEffBpm = ref.nativeBpm * ref.tempoRate;
    const neededRate = Math.max(0.9, Math.min(1.1, refEffBpm / target.nativeBpm));
    this.setTempoRate(deckId, neededRate);

    const refPos = this.getDeckPosition(referenceDeckId);
    const refBeatDur = 60 / ref.nativeBpm;
    const refBeatPhase = (refPos / refBeatDur) % 1;

    const targetPos = this.getDeckPosition(deckId);
    const targetBeatDur = 60 / target.nativeBpm;
    const currentBeatNum = Math.floor(targetPos / targetBeatDur);
    const snappedPos = (currentBeatNum + refBeatPhase) * targetBeatDur;
    this.seek(deckId, snappedPos);

    return neededRate;
  }

  public applyDeckAudioParams(deck: DeckState): void {
    const c = this.cursors[deck.id];
    c.slipMode = deck.slipMode;
    c.keyShift = deck.keyShift;
    c.stems = { ...deck.stems };

    const node = this.nodes[deck.id];
    if (!node || !this.ctx) return;
    const now = this.ctx.currentTime;

    // 4-Stem routing & mute gains
    this.updateStemRoutingForBuffer(deck.id);

    // Harmonic Key Shift via detune (100 cents per semitone)
    if (node.source) {
      node.source.detune.setTargetAtTime(deck.keyShift * 100, now, 0.02);
    }

    // PFL Pre-Fader Cue send
    node.pflSendGain.gain.setTargetAtTime(deck.cuePfl ? 1 : 0, now, 0.015);

    node.lowEq.gain.setTargetAtTime(deck.killLow ? -42 : deck.eqLow, now, 0.015);
    node.midEq.gain.setTargetAtTime(deck.killMid ? -42 : deck.eqMid, now, 0.015);
    node.highEq.gain.setTargetAtTime(deck.killHigh ? -42 : deck.eqHigh, now, 0.015);

    // Bi-directional Color FX filter
    if (Math.abs(deck.filter) < 0.03) {
      node.colorFilter.type = 'allpass';
      node.colorFilter.Q.setTargetAtTime(0.7, now, 0.02);
    } else if (deck.filter < 0) {
      node.colorFilter.type = 'lowpass';
      const norm = 1 + deck.filter;
      const freq = 140 * Math.pow(130, norm);
      node.colorFilter.frequency.setTargetAtTime(freq, now, 0.02);
      node.colorFilter.Q.setTargetAtTime(2.6, now, 0.02);
    } else {
      node.colorFilter.type = 'highpass';
      const norm = deck.filter;
      const freq = 45 * Math.pow(145, norm);
      node.colorFilter.frequency.setTargetAtTime(freq, now, 0.02);
      node.colorFilter.Q.setTargetAtTime(2.4, now, 0.02);
    }

    node.channelGain.gain.setTargetAtTime(deck.volume, now, 0.015);
  }

  public applyMixerParams(mixer: MixerState): void {
    this.crossfader = mixer.crossfader;
    this.crossfaderCurve = mixer.crossfaderCurve;
    this.cueMix = mixer.cueMix;
    this.masterVolume = mixer.masterVolume;
    this.masterMuted = mixer.masterMuted;
    this.applyCrossfader(mixer.crossfader, mixer.crossfaderCurve);

    if (this.ctx) {
      const now = this.ctx.currentTime;
      if (this.masterGain) {
        this.masterGain.gain.setTargetAtTime(mixer.masterMuted ? 0 : mixer.masterVolume, now, 0.015);
      }
      if (this.normalOutGain && this.splitOutGain) {
        this.normalOutGain.gain.setTargetAtTime(mixer.cueMix === 'stereo' ? 1 : 0, now, 0.02);
        this.splitOutGain.gain.setTargetAtTime(mixer.cueMix === 'split' ? 1 : 0, now, 0.02);
      }
    }
  }

  private applyCrossfader(x: number, curve: CrossfaderCurve): void {
    const clamped = Math.max(0, Math.min(1, x));
    let gainA: number;
    let gainB: number;

    if (curve === 'cut') {
      // Sharp hip-hop/scratch curve: full volume across middle 76%, crisp 12% edge cut-in
      gainA = clamped > 0.88 ? Math.max(0, (1 - clamped) / 0.12) : 1;
      gainB = clamped < 0.12 ? Math.max(0, clamped / 0.12) : 1;
    } else {
      // Smooth equal-power DJ blend curve
      gainA = Math.cos(clamped * Math.PI * 0.5);
      gainB = Math.sin(clamped * Math.PI * 0.5);
    }

    if (this.ctx) {
      const now = this.ctx.currentTime;
      this.nodes.A?.crossfadeGain.gain.setTargetAtTime(gainA, now, 0.01);
      this.nodes.B?.crossfadeGain.gain.setTargetAtTime(gainB, now, 0.01);
    }
  }

  /** Apply live XY Beat FX (Tempo-Synced Dub Echo, Club Reverb, or Rhythmic Gate) */
  public applyFXParams(fx: FXState): void {
    this.fxState = fx;
    if (!this.ctx || !this.echoDelay || !this.echoFeedback || !this.echoWetGain || !this.reverbWetGain || !this.reverbTone || !this.gateGain || !this.gateLfo || !this.gateLfoDepth) {
      return;
    }

    const now = this.ctx.currentTime;
    const activeBpm =
      fx.target === 'B'
        ? this.cursors.B.nativeBpm * this.cursors.B.tempoRate
        : this.cursors.A.nativeBpm * this.cursors.A.tempoRate;
    const beatSec = 60 / Math.max(70, activeBpm);

    const sendA = fx.active && (fx.target === 'A' || fx.target === 'MASTER') ? 1 : 0;
    const sendB = fx.active && (fx.target === 'B' || fx.target === 'MASTER') ? 1 : 0;
    this.nodes.A?.fxSendGain.gain.setTargetAtTime(sendA, now, 0.02);
    this.nodes.B?.fxSendGain.gain.setTargetAtTime(sendB, now, 0.02);

    const wet = fx.active ? Math.max(0.05, Math.min(1, fx.y)) : 0;

    if (fx.active && fx.type === 'echo') {
      const divisions = [0.25, 0.375, 0.5, 0.75, 1.0];
      const divIdx = Math.min(divisions.length - 1, Math.floor(fx.x * divisions.length));
      const delaySec = Math.min(1.5, beatSec * divisions[divIdx]);
      this.echoDelay.delayTime.setTargetAtTime(delaySec, now, 0.03);
      this.echoFeedback.gain.setTargetAtTime(0.28 + wet * 0.42, now, 0.03);
      this.echoWetGain.gain.setTargetAtTime(wet * 0.78, now, 0.02);
      this.reverbWetGain.gain.setTargetAtTime(0, now, 0.03);
      this.gateLfoDepth.gain.setTargetAtTime(0, now, 0.02);
      this.gateGain.gain.setTargetAtTime(1, now, 0.02);
    } else if (fx.active && fx.type === 'reverb') {
      const toneFreq = 600 + fx.x * 7400;
      this.reverbTone.frequency.setTargetAtTime(toneFreq, now, 0.03);
      this.reverbWetGain.gain.setTargetAtTime(wet * 0.9, now, 0.03);
      this.echoWetGain.gain.setTargetAtTime(0, now, 0.04);
      this.gateLfoDepth.gain.setTargetAtTime(0, now, 0.02);
      this.gateGain.gain.setTargetAtTime(1, now, 0.02);
    } else if (fx.active && fx.type === 'gate') {
      const mults = [1, 2, 3, 4];
      const m = mults[Math.min(mults.length - 1, Math.floor(fx.x * mults.length))];
      const rateHz = (activeBpm / 60) * m;
      this.gateLfo.frequency.setTargetAtTime(rateHz, now, 0.02);
      const depth = wet * 0.45;
      this.gateGain.gain.setTargetAtTime(1 - depth, now, 0.02);
      this.gateLfoDepth.gain.setTargetAtTime(depth, now, 0.02);
      this.echoWetGain.gain.setTargetAtTime(0, now, 0.04);
      this.reverbWetGain.gain.setTargetAtTime(0, now, 0.04);
    } else {
      this.echoWetGain.gain.setTargetAtTime(0, now, 0.06);
      this.reverbWetGain.gain.setTargetAtTime(0, now, 0.06);
      this.gateLfoDepth.gain.setTargetAtTime(0, now, 0.02);
      this.gateGain.gain.setTargetAtTime(1, now, 0.02);
    }
  }

  /** Sync & run the live 8-step drum machine / remix sequencer */
  public async setSequencerState(next: SequencerState): Promise<void> {
    const wasPlaying = this.sequencer.playing;
    this.sequencer = {
      playing: next.playing,
      volume: next.volume,
      steps: {
        kick: [...next.steps.kick],
        clap: [...next.steps.clap],
        hat: [...next.steps.hat],
        rim: [...next.steps.rim]
      }
    };

    if (next.playing && !wasPlaying) {
      const ctx = await this.ensureAudioContext();
      this.seqScheduleStep = 0;
      this.seqStepQueue = [];
      this.seqNextStepTime = ctx.currentTime + 0.04;
      if (this.seqTimer !== null) window.clearInterval(this.seqTimer);
      this.seqTimer = window.setInterval(() => this.runSequencerScheduler(), 25);
    } else if (!next.playing && wasPlaying) {
      if (this.seqTimer !== null) {
        window.clearInterval(this.seqTimer);
        this.seqTimer = null;
      }
      this.seqStepQueue = [];
      this.seqDisplayStep = -1;
    }
  }

  private getSequencerBpm(): number {
    if (this.cursors.A.isPlaying) return this.cursors.A.nativeBpm * this.cursors.A.tempoRate;
    if (this.cursors.B.isPlaying) return this.cursors.B.nativeBpm * this.cursors.B.tempoRate;
    return this.cursors.A.nativeBpm * this.cursors.A.tempoRate || 124;
  }

  private runSequencerScheduler() {
    if (!this.ctx || !this.sequencer.playing || !this.masterGain) return;
    const lookaheadSec = 0.11;
    const bpm = Math.max(70, Math.min(185, this.getSequencerBpm()));
    // 8 steps per 4-beat bar = eighth notes (half-beat per step)
    const stepDur = 60 / bpm / 2;

    while (this.seqNextStepTime < this.ctx.currentTime + lookaheadSec) {
      const step = this.seqScheduleStep;
      const t = this.seqNextStepTime;
      const vol = this.sequencer.volume;

      (['kick', 'clap', 'hat', 'rim'] as SequencerTrackId[]).forEach((trackId) => {
        if (this.sequencer.steps[trackId][step]) {
          this.scheduleSequencerHit(trackId, t, vol);
        }
      });

      this.seqStepQueue.push({ step, time: t });
      this.seqScheduleStep = (step + 1) % 8;
      this.seqNextStepTime += stepDur;
    }
  }

  private scheduleSequencerHit(trackId: SequencerTrackId, time: number, vol: number) {
    if (!this.ctx || !this.masterGain || vol <= 0.01) return;
    const ctx = this.ctx;

    if (trackId === 'kick') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(148, time);
      osc.frequency.exponentialRampToValueAtTime(46, time + 0.09);
      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(0.62 * vol, time + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.24);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(time);
      osc.stop(time + 0.26);
    } else if (trackId === 'clap') {
      const len = Math.floor(ctx.sampleRate * 0.14);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1450;
      bp.Q.value = 1.4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(0.42 * vol, time + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.13);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      src.start(time);
      src.stop(time + 0.14);
    } else if (trackId === 'hat') {
      const len = Math.floor(ctx.sampleRate * 0.065);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 6800;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(0.24 * vol, time + 0.002);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.06);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.masterGain);
      src.start(time);
      src.stop(time + 0.065);
    } else {
      // Crisp percussive woodblock / rimshot
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(920, time);
      osc.frequency.exponentialRampToValueAtTime(410, time + 0.045);
      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(0.36 * vol, time + 0.002);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.055);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(time);
      osc.stop(time + 0.06);
    }
  }

  /** Synthesize and fire studio-grade one-shot DJ Sampler Pads directly into the Master Bus */
  public async triggerSamplerPad(padId: SamplerPadId): Promise<void> {
    const ctx = await this.ensureAudioContext();
    if (!this.masterGain) return;
    const now = ctx.currentTime;

    if (padId === 'subdrop') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(125, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.85);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.68, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.1);
    } else if (padId === 'riser') {
      const dur = 1.4;
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 3.2;
      bp.frequency.setValueAtTime(280, now);
      bp.frequency.exponentialRampToValueAtTime(5200, now + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.01, now);
      g.gain.linearRampToValueAtTime(0.32, now + dur * 0.92);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      src.start(now);
      src.stop(now + dur + 0.02);
    } else if (padId === 'airhorn') {
      const freqs = [392, 493.88, 587.33];
      const masterG = ctx.createGain();
      masterG.gain.setValueAtTime(0.001, now);
      masterG.gain.linearRampToValueAtTime(0.24, now + 0.015);
      masterG.gain.setValueAtTime(0.22, now + 0.42);
      masterG.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2600;
      lp.connect(masterG);
      masterG.connect(this.masterGain);
      freqs.forEach((f, idx) => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(f * 0.92, now);
        o.frequency.exponentialRampToValueAtTime(f * (1 + idx * 0.004), now + 0.045);
        o.connect(lp);
        o.start(now);
        o.stop(now + 0.75);
      });
    } else if (padId === 'siren') {
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(760, now);
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(7.5, now);
      lfoG.gain.setValueAtTime(240, now);
      lfo.connect(lfoG);
      lfoG.connect(osc.frequency);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1100;
      bp.Q.value = 2;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.16, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
      osc.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      lfo.start(now);
      osc.stop(now + 0.95);
      lfo.stop(now + 0.95);
    } else if (padId === 'spinback') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(1450, now + 0.36);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.52);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(800, now);
      bp.frequency.exponentialRampToValueAtTime(3200, now + 0.36);
      g.gain.setValueAtTime(0.01, now);
      g.gain.linearRampToValueAtTime(0.28, now + 0.25);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.58);
    } else {
      const hits = [0, 0.14, 0.28, 0.42, 0.52, 0.62, 0.72, 0.8, 0.87, 0.93, 0.99, 1.04];
      const len = Math.floor(ctx.sampleRate * 0.08);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      hits.forEach((off, idx) => {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1400 + idx * 140;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now + off);
        g.gain.linearRampToValueAtTime(0.14 + idx * 0.014, now + off + 0.003);
        g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.065);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.masterGain!);
        src.start(now + off);
        src.stop(now + off + 0.075);
      });
    }
  }

  /** Start recording the live Master Bus output */
  public async startRecording(): Promise<boolean> {
    await this.ensureAudioContext();
    if (!this.recordDest || typeof MediaRecorder === 'undefined') return false;
    if (this.isRecordingFlag) return true;
    this.recordedChunks = [];
    const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : MediaRecorder.isTypeSupported('audio/webm')
      ? 'audio/webm'
      : '';
    this.mediaRecorder = mimeType
      ? new MediaRecorder(this.recordDest.stream, { mimeType })
      : new MediaRecorder(this.recordDest.stream);

    this.mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) this.recordedChunks.push(e.data);
    };
    this.mediaRecorder.start(200);
    this.isRecordingFlag = true;
    return true;
  }

  /** Stop recording and return a downloadable audio Blob URL */
  public stopRecording(): Promise<string | null> {
    return new Promise((resolve) => {
      if (!this.mediaRecorder || !this.isRecordingFlag) {
        resolve(null);
        return;
      }
      this.mediaRecorder.onstop = () => {
        const blob = new Blob(this.recordedChunks, {
          type: this.mediaRecorder?.mimeType || 'audio/webm'
        });
        this.isRecordingFlag = false;
        resolve(blob.size > 0 ? URL.createObjectURL(blob) : null);
      };
      this.mediaRecorder.stop();
    });
  }

  private computeRms(analyser: AnalyserNode | null, data: Uint8Array<ArrayBuffer>): number {
    if (!analyser) return 0;
    analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i++) {
      const v = (data[i] - 128) / 128;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / data.length);
    return Math.min(1, rms * 2.8);
  }

  public getTelemetry(): LiveTelemetry {
    const now = performance.now();

    // Sync sequencer display step to AudioContext time
    if (this.sequencer.playing && this.ctx) {
      while (this.seqStepQueue.length > 0 && this.seqStepQueue[0].time <= this.ctx.currentTime + 0.02) {
        this.seqDisplayStep = this.seqStepQueue.shift()!.step;
      }
    } else {
      this.seqDisplayStep = -1;
    }

    const buildDeckTelemetry = (id: DeckId): LiveDeckTelemetry => {
      const c = this.cursors[id];
      const pos = this.getDeckPosition(id);
      const dur = c.buffer ? c.buffer.duration : this.getTrackDuration(c.trackId);
      const beatDur = 60 / c.nativeBpm;
      const beatIndex = pos / beatDur;
      const wholeBeat = Math.floor(beatIndex);
      const bar = Math.floor(wholeBeat / 4) + 1;
      const beatInBar = (wholeBeat % 4) + 1;
      const beatPhase = ((beatIndex % 1) + 1) % 1;

      const dt = Math.min(0.1, (now - c.lastFrameTime) / 1000);
      c.lastFrameTime = now;
      if (c.isPlaying) {
        let rateMult = this.getEffectiveRate(c);
        if (c.isBraking) {
          const progress = Math.min(1, (now - c.brakeStartPerf) / c.brakeDurationMs);
          rateMult *= Math.pow(1 - progress, 2.2);
        }
        c.platterAngle = (c.platterAngle + dt * 200 * rateMult) % 360;
      }

      const node = this.nodes[id];
      const vuLevel = c.isPlaying && node ? this.computeRms(node.analyser, node.timeDomainData) : 0;

      return {
        position: pos,
        duration: dur,
        beatIndex,
        bar,
        beatInBar,
        beatPhase,
        vuLevel,
        platterAngle: c.platterAngle
      };
    };

    const telA = buildDeckTelemetry('A');
    const telB = buildDeckTelemetry('B');

    const effBpmA = this.cursors.A.nativeBpm * this.cursors.A.tempoRate;
    const effBpmB = this.cursors.B.nativeBpm * this.cursors.B.tempoRate;
    const bpmDelta = Math.abs(effBpmA - effBpmB);

    let diff = telB.beatPhase - telA.beatPhase;
    if (diff > 0.5) diff -= 1;
    if (diff < -0.5) diff += 1;

    const phaseErrorPct = Math.min(100, Math.abs(diff) * 200);

    const anyPlaying = this.cursors.A.isPlaying || this.cursors.B.isPlaying || this.sequencer.playing;
    const masterVuL = anyPlaying && !this.masterMuted ? this.computeRms(this.masterAnalyserL, this.masterDataL) : 0;
    const masterVuR = anyPlaying && !this.masterMuted ? this.computeRms(this.masterAnalyserR, this.masterDataR) : 0;

    return {
      A: telA,
      B: telB,
      masterVuL,
      masterVuR,
      bpmDelta,
      phaseOffset: diff,
      phaseErrorPct,
      sequencerStep: this.seqDisplayStep
    };
  }

  public dispose() {
    if (this.seqTimer !== null) {
      window.clearInterval(this.seqTimer);
      this.seqTimer = null;
    }
    this.stopSource('A');
    this.stopSource('B');
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const djEngine = new DJEngine();
