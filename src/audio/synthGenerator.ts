import { TrackMeta, WaveformData } from '../types/dj';

const SAMPLE_RATE = 44100;

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** Deterministic PRNG so rendered tracks sound identical & musical across sessions */
function createRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Create shared stereo noise buffer for hi-hats, claps, and shakers */
function createNoiseBuffer(ctx: BaseAudioContext, durationSec: number, seed: number): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * durationSec);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  const rng = createRng(seed);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      data[i] = rng() * 2 - 1;
    }
  }
  return buffer;
}

function triggerKick(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  time: number,
  punchFreq: number,
  baseFreq: number,
  decay: number,
  gainAmount: number
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(punchFreq, time);
  osc.frequency.exponentialRampToValueAtTime(baseFreq, time + 0.055);
  osc.frequency.exponentialRampToValueAtTime(Math.max(28, baseFreq * 0.72), time + decay);

  gain.gain.setValueAtTime(0.001, time);
  gain.gain.linearRampToValueAtTime(gainAmount, time + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.001, time + decay);

  // Subtle click transient for clear beat-grid definition
  const clickOsc = ctx.createOscillator();
  const clickGain = ctx.createGain();
  clickOsc.type = 'triangle';
  clickOsc.frequency.setValueAtTime(920, time);
  clickOsc.frequency.exponentialRampToValueAtTime(140, time + 0.014);
  clickGain.gain.setValueAtTime(gainAmount * 0.25, time);
  clickGain.gain.exponentialRampToValueAtTime(0.001, time + 0.015);

  osc.connect(gain);
  gain.connect(dest);
  clickOsc.connect(clickGain);
  clickGain.connect(dest);

  osc.start(time);
  osc.stop(time + decay + 0.02);
  clickOsc.start(time);
  clickOsc.stop(time + 0.02);
}

function triggerHat(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  noiseBuf: AudioBuffer,
  time: number,
  open: boolean,
  gainAmount: number,
  pan = 0
) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;

  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(open ? 6800 : 8800, time);

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(open ? 9800 : 11200, time);
  bp.Q.setValueAtTime(1.1, time);

  const gain = ctx.createGain();
  const dur = open ? 0.2 : 0.045;
  gain.gain.setValueAtTime(0.001, time);
  gain.gain.linearRampToValueAtTime(gainAmount, time + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

  const panner = ctx.createStereoPanner();
  panner.pan.setValueAtTime(pan, time);

  src.connect(hp);
  hp.connect(bp);
  bp.connect(gain);
  gain.connect(panner);
  panner.connect(dest);

  src.start(time);
  src.stop(time + dur + 0.02);
}

function triggerClap(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  noiseBuf: AudioBuffer,
  time: number,
  gainAmount: number
) {
  const offsets = [0, 0.011, 0.022];
  offsets.forEach((off, idx) => {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1450, time + off);
    bp.Q.setValueAtTime(1.4, time + off);

    const g = ctx.createGain();
    const isLast = idx === offsets.length - 1;
    const dur = isLast ? 0.16 : 0.022;
    g.gain.setValueAtTime(0.001, time + off);
    g.gain.linearRampToValueAtTime(gainAmount * (isLast ? 1 : 0.7), time + off + 0.003);
    g.gain.exponentialRampToValueAtTime(0.001, time + off + dur);

    src.connect(bp);
    bp.connect(g);
    g.connect(dest);
    src.start(time + off);
    src.stop(time + off + dur + 0.01);
  });
}

function triggerBassNote(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  time: number,
  midi: number,
  dur: number,
  wave: OscillatorType,
  cutoff: number,
  resonance: number,
  gainAmount: number
) {
  const osc = ctx.createOscillator();
  const sub = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  const freq = midiToFreq(midi);
  osc.type = wave;
  osc.frequency.setValueAtTime(freq, time);
  sub.type = 'sine';
  sub.frequency.setValueAtTime(freq, time);

  filter.type = 'lowpass';
  filter.Q.setValueAtTime(resonance, time);
  filter.frequency.setValueAtTime(cutoff * 2.2, time);
  filter.frequency.exponentialRampToValueAtTime(Math.max(95, cutoff * 0.55), time + Math.min(dur, 0.24));

  gain.gain.setValueAtTime(0.001, time);
  gain.gain.linearRampToValueAtTime(gainAmount, time + 0.008);
  gain.gain.setValueAtTime(gainAmount * 0.78, time + dur * 0.65);
  gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

  const subGain = ctx.createGain();
  subGain.gain.setValueAtTime(0.55, time);

  osc.connect(filter);
  sub.connect(subGain);
  subGain.connect(filter);
  filter.connect(gain);
  gain.connect(dest);

  osc.start(time);
  sub.start(time);
  osc.stop(time + dur + 0.02);
  sub.stop(time + dur + 0.02);
}

function triggerChordStab(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  time: number,
  midiNotes: number[],
  dur: number,
  cutoff: number,
  gainAmount: number,
  wave: OscillatorType = 'triangle',
  pan = 0
) {
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.setValueAtTime(1.6, time);
  filter.frequency.setValueAtTime(cutoff * 1.8, time);
  filter.frequency.exponentialRampToValueAtTime(Math.max(240, cutoff * 0.65), time + dur);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, time);
  gain.gain.linearRampToValueAtTime(gainAmount, time + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

  const panner = ctx.createStereoPanner();
  panner.pan.setValueAtTime(pan, time);

  filter.connect(gain);
  gain.connect(panner);
  panner.connect(dest);

  midiNotes.forEach((m, i) => {
    const osc = ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(midiToFreq(m), time);
    osc.detune.setValueAtTime((i % 2 === 0 ? -1 : 1) * 5.5, time);
    osc.connect(filter);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  });
}

function triggerPluck(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  time: number,
  midi: number,
  dur: number,
  cutoff: number,
  gainAmount: number,
  pan = 0
) {
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  const panner = ctx.createStereoPanner();

  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(midiToFreq(midi), time);

  filter.type = 'lowpass';
  filter.Q.setValueAtTime(3.2, time);
  filter.frequency.setValueAtTime(cutoff * 2.5, time);
  filter.frequency.exponentialRampToValueAtTime(340, time + dur);

  gain.gain.setValueAtTime(0.001, time);
  gain.gain.linearRampToValueAtTime(gainAmount, time + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

  panner.pan.setValueAtTime(pan, time);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(panner);
  panner.connect(dest);

  osc.start(time);
  osc.stop(time + dur + 0.02);
}

/** Synthesize a complete, loop-seamless 16-bar studio groove AudioBuffer */
export async function synthesizeTrackBuffer(track: TrackMeta): Promise<AudioBuffer> {
  const beatDur = 60 / track.bpm;
  const stepDur = beatDur / 4; // 16th note
  const totalBeats = track.bars * 4;
  const totalSteps = totalBeats * 4;
  const duration = totalBeats * beatDur;

  const ctx = new OfflineAudioContext(2, Math.ceil(duration * SAMPLE_RATE), SAMPLE_RATE);

  // Warm bus compressor so grooves punch cleanly like mastered club tracks
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.setValueAtTime(-12, 0);
  comp.knee.setValueAtTime(10, 0);
  comp.ratio.setValueAtTime(4, 0);
  comp.attack.setValueAtTime(0.005, 0);
  comp.release.setValueAtTime(0.12, 0);

  const masterOut = ctx.createGain();
  masterOut.gain.setValueAtTime(0.88, 0);
  comp.connect(masterOut);
  masterOut.connect(ctx.destination);

  const noiseBuf = createNoiseBuffer(ctx, 0.35, track.bpm * 17 + track.title.length * 31);

  for (let step = 0; step < totalSteps; step++) {
    const t = step * stepDur;
    const bar = Math.floor(step / 16); // 0..15
    const stepInBar = step % 16; // 0..15
    const beatInBar = Math.floor(stepInBar / 4); // 0..3
    const isQuarter = stepInBar % 4 === 0;
    const phraseProg = (bar % 8) / 8; // evolving filter movement

    if (track.synthPreset === 'midnight_pulse') {
      // Deep House (122 BPM, A Minor - 8A)
      if (isQuarter) triggerKick(ctx, comp, t, 145, 45, 0.32, 0.72);
      if (stepInBar % 4 === 2) triggerHat(ctx, comp, noiseBuf, t, true, 0.14, 0.12);
      if (stepInBar % 2 === 1) triggerHat(ctx, comp, noiseBuf, t, false, 0.06, -0.18);
      if (stepInBar === 4 || stepInBar === 12) triggerClap(ctx, comp, noiseBuf, t, 0.19);

      // Deep warm sub bass pattern (Am9 -> Fmaj7 -> G6 -> Em7)
      const roots = [33, 33, 29, 31]; // A1, A1, F1, G1
      const root = roots[Math.floor((bar % 4))];
      if (stepInBar === 0 || stepInBar === 3 || stepInBar === 6 || stepInBar === 10 || stepInBar === 14) {
        const note = stepInBar === 14 ? root + 7 : stepInBar === 6 ? root + 3 : root;
        triggerBassNote(ctx, comp, t, note, stepDur * 2.2, 'sawtooth', 320 + phraseProg * 140, 2.5, 0.38);
      }

      // Lush Rhodes-style deep house chord stabs
      const chords: number[][] = [
        [57, 60, 64, 67, 71], // Am9
        [57, 60, 64, 67, 71],
        [53, 57, 60, 64, 67], // Fmaj9
        [55, 59, 62, 64, 67]  // G6
      ];
      if (stepInBar === 0 || stepInBar === 6 || (bar % 2 === 1 && stepInBar === 11)) {
        triggerChordStab(
          ctx,
          comp,
          t,
          chords[bar % 4],
          stepDur * (stepInBar === 0 ? 5.5 : 3.2),
          900 + phraseProg * 750,
          0.11,
          'triangle',
          stepInBar === 6 ? -0.25 : 0.2
        );
      }

      // Evolving high shimmer arp in bars 8..15
      if (bar >= 8 && (stepInBar % 2 === 0)) {
        const arpNotes = [69, 72, 76, 79, 76, 72, 74, 71];
        triggerPluck(ctx, comp, t, arpNotes[(step / 2) % arpNotes.length], stepDur * 1.6, 1400 + phraseProg * 900, 0.065, ((step % 4) - 1.5) * 0.25);
      }
    } else if (track.synthPreset === 'solar_drift') {
      // Melodic Techno (126 BPM, A Minor - 8A)
      if (isQuarter) triggerKick(ctx, comp, t, 170, 48, 0.28, 0.78);
      if (stepInBar % 4 === 2) triggerHat(ctx, comp, noiseBuf, t, true, 0.16, -0.1);
      if (stepInBar % 2 === 0) triggerHat(ctx, comp, noiseBuf, t, false, 0.055, 0.18);
      if (stepInBar === 4 || stepInBar === 12) triggerClap(ctx, comp, noiseBuf, t, 0.22);

      // Driving rolling 16th-note techno bass (offbeat rolling pulse)
      const bassRoots = [33, 33, 36, 31]; // A1, A1, C2, G1
      const r = bassRoots[Math.floor((bar % 4))];
      if (stepInBar % 4 !== 0) {
        const oct = stepInBar % 4 === 3 ? 12 : 0;
        triggerBassNote(ctx, comp, t, r + oct, stepDur * 0.92, 'sawtooth', 420 + phraseProg * 360, 4.2, 0.34);
      }

      // Hypnotic resonant melodic techno arp
      const motif = [69, 72, 76, 72, 81, 76, 74, 72, 69, 72, 76, 79, 76, 74, 72, 71];
      if (stepInBar % 2 === 0 || (bar >= 4 && stepInBar % 4 === 3)) {
        const n = motif[stepInBar % motif.length];
        triggerPluck(ctx, comp, t, n, stepDur * 1.8, 1200 + phraseProg * 1400, 0.095, Math.sin(step * 0.5) * 0.35);
      }

      // Atmospheric dark pad every 2 bars
      if (stepInBar === 0 && bar % 2 === 0) {
        triggerChordStab(ctx, comp, t, [57, 64, 69, 72], beatDur * 6, 750 + phraseProg * 500, 0.075, 'sawtooth', 0);
      }
    } else if (track.synthPreset === 'velvet_groove') {
      // Funky Nu-Disco (118 BPM, E Minor - 9A)
      if (isQuarter) triggerKick(ctx, comp, t, 150, 50, 0.25, 0.72);
      if (stepInBar % 4 === 2) triggerHat(ctx, comp, noiseBuf, t, true, 0.17, 0.14);
      triggerHat(ctx, comp, noiseBuf, t, false, stepInBar % 2 === 0 ? 0.065 : 0.04, -0.14);
      if (stepInBar === 4 || stepInBar === 12) triggerClap(ctx, comp, noiseBuf, t, 0.24);

      // Bouncy octave disco bassline (Em -> C -> D -> Bm)
      const roots = [40, 36, 38, 35]; // E2, C2, D2, B1
      const r = roots[bar % 4];
      const pattern = [0, -1, 12, 0, -1, 0, 12, -1, 0, -1, 12, 7, -1, 10, 12, -1];
      const interval = pattern[stepInBar];
      if (interval >= 0) {
        triggerBassNote(ctx, comp, t, r + interval, stepDur * 1.15, 'sawtooth', 620 + phraseProg * 280, 2.2, 0.36);
      }

      // Funky syncopated disco chord stabs
      const chords = [
        [64, 67, 71, 74],
        [60, 64, 67, 71],
        [62, 66, 69, 74],
        [59, 62, 66, 71]
      ];
      if (stepInBar === 2 || stepInBar === 6 || stepInBar === 10 || stepInBar === 14) {
        triggerChordStab(ctx, comp, t, chords[bar % 4], stepDur * 1.7, 1900, 0.11, 'triangle', stepInBar % 4 === 2 ? 0.28 : -0.28);
      }
    } else if (track.synthPreset === 'warehouse_94') {
      // Classic Acid House (128 BPM, D Minor - 7A)
      if (isQuarter) triggerKick(ctx, comp, t, 185, 46, 0.27, 0.8);
      if (stepInBar % 4 === 2) triggerHat(ctx, comp, noiseBuf, t, true, 0.19, 0.1);
      if (stepInBar % 2 === 1) triggerHat(ctx, comp, noiseBuf, t, false, 0.075, -0.15);
      if (stepInBar === 4 || stepInBar === 12) triggerClap(ctx, comp, noiseBuf, t, 0.26);

      // Squelchy 303 Acid bassline
      const acidNotes = [38, 38, 50, 38, 41, 38, 45, 50, 38, 48, 38, 41, 45, 38, 50, 48];
      const acidAccents = [1, 0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 0, 1, 0];
      if (stepInBar % 2 === 0 || acidAccents[stepInBar]) {
        const res = 7.5 + phraseProg * 5.5;
        const cut = (acidAccents[stepInBar] ? 950 : 480) + phraseProg * 750;
        triggerBassNote(ctx, comp, t, acidNotes[stepInBar], stepDur * 0.9, 'sawtooth', cut, res, 0.34);
      }

      // Raw house organ stab on beat 1 & offbeat
      if (stepInBar === 0 || (bar % 2 === 1 && stepInBar === 10)) {
        triggerChordStab(ctx, comp, t, [62, 65, 69, 72], stepDur * 2.4, 1600, 0.095, 'square', bar % 2 === 0 ? -0.2 : 0.2);
      }
    } else if (track.synthPreset === 'afterhours_haze') {
      // Minimal Tech (124 BPM, A Minor - 8A)
      if (isQuarter) triggerKick(ctx, comp, t, 155, 44, 0.3, 0.76);
      if (stepInBar % 4 === 2) triggerHat(ctx, comp, noiseBuf, t, true, 0.13, -0.16);
      if (stepInBar === 3 || stepInBar === 7 || stepInBar === 11 || stepInBar === 15) {
        triggerHat(ctx, comp, noiseBuf, t, false, 0.075, 0.22);
      }
      if (stepInBar === 4 || stepInBar === 12) triggerClap(ctx, comp, noiseBuf, t, 0.16);

      // Hypnotic minimal sub groove
      if (stepInBar === 2 || stepInBar === 6 || stepInBar === 10 || stepInBar === 14) {
        const note = stepInBar === 14 ? 36 : stepInBar === 10 ? 31 : 33;
        triggerBassNote(ctx, comp, t, note, stepDur * 1.8, 'triangle', 260 + phraseProg * 120, 2.0, 0.44);
      }

      // Dub chord echo stab (great for looping!)
      if (stepInBar === 3 || stepInBar === 6 || stepInBar === 9) {
        const decayFactor = stepInBar === 3 ? 1 : stepInBar === 6 ? 0.55 : 0.28;
        triggerChordStab(
          ctx,
          comp,
          t,
          [57, 60, 64, 67],
          stepDur * 2.0,
          1100 * decayFactor + 350,
          0.11 * decayFactor,
          'sawtooth',
          stepInBar === 6 ? -0.35 : 0.35
        );
      }
    } else if (track.synthPreset === 'sunset_breeze') {
      // Afro / Organic House (120 BPM, E Minor - 9A)
      if (isQuarter) triggerKick(ctx, comp, t, 138, 46, 0.28, 0.72);
      // Syncopated organic shaker groove
      triggerHat(ctx, comp, noiseBuf, t, false, stepInBar % 4 === 2 ? 0.11 : 0.045, (stepInBar % 2 === 0 ? -0.22 : 0.22));
      if (stepInBar === 4 || stepInBar === 12) triggerClap(ctx, comp, noiseBuf, t, 0.15);
      // Conga/wood percussion syncopation
      if (stepInBar === 3 || stepInBar === 6 || stepInBar === 11 || stepInBar === 14) {
        triggerPluck(ctx, comp, t, stepInBar === 6 ? 55 : 52, stepDur * 0.6, 650, 0.13, stepInBar > 8 ? 0.3 : -0.3);
      }

      // Warm rolling Afro sub bass (Em -> C -> D -> Em)
      const roots = [40, 40, 36, 38];
      const r = roots[bar % 4] - 12;
      if (stepInBar === 0 || stepInBar === 6 || stepInBar === 10) {
        triggerBassNote(ctx, comp, t, r, stepDur * 2.6, 'triangle', 260 + phraseProg * 120, 1.5, 0.44);
      }

      // Melodic marimba/kalimba plucks
      const kalimba = [64, 67, 71, 74, 71, 67, 69, 64];
      if (stepInBar === 0 || stepInBar === 3 || stepInBar === 6 || stepInBar === 8 || stepInBar === 11 || stepInBar === 14) {
        const note = kalimba[(step + bar) % kalimba.length];
        triggerPluck(ctx, comp, t, note, stepDur * 1.4, 1500 + phraseProg * 800, 0.1, Math.sin(step) * 0.35);
      }
      if (stepInBar === 0 && bar % 2 === 0) {
        triggerChordStab(ctx, comp, t, [52, 59, 64, 67], beatDur * 5, 950, 0.08, 'triangle', 0);
      }
    } else if (track.synthPreset === 'neon_rush') {
      // Peak-Time Techno (132 BPM, G Minor - 6A)
      if (isQuarter) triggerKick(ctx, comp, t, 195, 44, 0.3, 0.84);
      // Relentless 16th-note techno hats + offbeat open hat
      if (stepInBar % 4 === 2) triggerHat(ctx, comp, noiseBuf, t, true, 0.18, 0.08);
      triggerHat(ctx, comp, noiseBuf, t, false, stepInBar % 2 === 1 ? 0.08 : 0.04, -0.15);
      if (stepInBar === 4 || stepInBar === 12) triggerClap(ctx, comp, noiseBuf, t, 0.25);

      // Industrial rolling sub rumble (Gm - 6A)
      if (stepInBar % 4 !== 0) {
        const note = bar % 4 === 3 ? 34 : 31; // G1 / Bb1
        triggerBassNote(ctx, comp, t, note, stepDur * 0.9, 'sawtooth', 320 + phraseProg * 420, 5.0, 0.36);
      }
      // Hypnotic dark techno stab
      if (stepInBar === 2 || stepInBar === 6 || (bar % 2 === 1 && stepInBar === 14)) {
        triggerChordStab(
          ctx,
          comp,
          t,
          [55, 58, 62, 67],
          stepDur * 1.8,
          1200 + phraseProg * 1600,
          0.11,
          'sawtooth',
          stepInBar === 6 ? -0.3 : 0.3
        );
      }
    } else if (track.synthPreset === 'midnight_808') {
      // Lo-Fi / Boom-Bap Hip-Hop (96 BPM, A Minor - 8A)
      // Classic hip-hop kick placement + snare on 2 & 4
      if (stepInBar === 0 || stepInBar === 7 || stepInBar === 10) {
        triggerKick(ctx, comp, t, 130, 42, 0.42, 0.78);
      }
      if (stepInBar === 4 || stepInBar === 12) {
        triggerClap(ctx, comp, noiseBuf, t, 0.28);
      }
      if (stepInBar % 2 === 0) {
        triggerHat(ctx, comp, noiseBuf, t, stepInBar === 14, 0.09, stepInBar % 4 === 0 ? -0.15 : 0.15);
      }

      // Warm deep 808 bassline
      const roots = [33, 33, 29, 31]; // A1, A1, F1, G1
      const r = roots[bar % 4];
      if (stepInBar === 0 || stepInBar === 10) {
        triggerBassNote(ctx, comp, t, r, stepDur * 5.2, 'sine', 220, 1.0, 0.48);
      }

      // Dusty jazzy electric piano chords
      const jazzChords = [
        [57, 60, 64, 67, 71],
        [57, 60, 64, 67, 71],
        [53, 57, 60, 64, 67],
        [55, 59, 62, 65, 69]
      ];
      if (stepInBar === 0 || stepInBar === 9) {
        triggerChordStab(ctx, comp, t, jazzChords[bar % 4], stepDur * 5.8, 1050, 0.12, 'triangle', stepInBar === 0 ? -0.18 : 0.18);
      }
    } else if (track.synthPreset === 'concrete_jungle') {
      // Liquid Drum & Bass (172 BPM, D Minor - 7A)
      // Two-step DnB breakbeat: kick on 0 & 10, punchy snare on 4 & 12
      if (stepInBar === 0 || stepInBar === 10) {
        triggerKick(ctx, comp, t, 175, 50, 0.22, 0.78);
      }
      if (stepInBar === 4 || stepInBar === 12) {
        triggerClap(ctx, comp, noiseBuf, t, 0.3);
      }
      if (stepInBar % 2 === 0) {
        triggerHat(ctx, comp, noiseBuf, t, stepInBar === 6 || stepInBar === 14, 0.11, stepInBar % 4 === 0 ? -0.18 : 0.18);
      }

      // Smooth Liquid Reese sub bass (Dm -> Bb -> C -> Am)
      const dnbRoots = [38, 34, 36, 33];
      const r = dnbRoots[bar % 4];
      if (stepInBar === 0 || stepInBar === 8) {
        triggerBassNote(ctx, comp, t, r, stepDur * 7.2, 'sawtooth', 360 + phraseProg * 260, 2.4, 0.38);
      }

      // Floating liquid DnB minor-9th pad
      const dnbChords = [
        [62, 65, 69, 72, 76],
        [58, 62, 65, 69, 72],
        [60, 64, 67, 71, 74],
        [57, 60, 64, 67, 71]
      ];
      if (stepInBar === 0) {
        triggerChordStab(ctx, comp, t, dnbChords[bar % 4], beatDur * 3.8, 1300 + phraseProg * 700, 0.09, 'triangle', 0);
      }
    } else {
      // Daybreak Horizon — Progressive House (125 BPM, E Minor - 9A)
      if (isQuarter) triggerKick(ctx, comp, t, 160, 47, 0.29, 0.76);
      if (stepInBar % 4 === 2) triggerHat(ctx, comp, noiseBuf, t, true, 0.16, 0.12);
      if (stepInBar % 2 === 1) triggerHat(ctx, comp, noiseBuf, t, false, 0.06, -0.12);
      if (stepInBar === 4 || stepInBar === 12) triggerClap(ctx, comp, noiseBuf, t, 0.21);

      // Pumping progressive bassline
      const progRoots = [40, 36, 38, 43]; // E2, C2, D2, G2
      const r = progRoots[bar % 4] - 12;
      if (stepInBar % 2 === 0 && stepInBar % 4 !== 0) {
        triggerBassNote(ctx, comp, t, r, stepDur * 1.6, 'sawtooth', 460 + phraseProg * 340, 2.8, 0.36);
      } else if (stepInBar === 0) {
        triggerBassNote(ctx, comp, t, r, stepDur * 1.4, 'sine', 240, 1.0, 0.32);
      }

      // Bright progressive plucks
      const progChords = [
        [64, 67, 71, 76],
        [60, 64, 67, 72],
        [62, 66, 69, 74],
        [67, 71, 74, 79]
      ];
      const chord = progChords[bar % 4];
      if (stepInBar % 2 === 0) {
        const note = chord[(stepInBar / 2) % chord.length];
        triggerPluck(ctx, comp, t, note, stepDur * 1.8, 1600 + phraseProg * 1400, 0.085, (stepInBar % 4 === 0 ? -0.25 : 0.25));
      }
      if (stepInBar === 0) {
        triggerChordStab(ctx, comp, t, chord, beatDur * 3.5, 1200 + phraseProg * 700, 0.085, 'triangle', 0);
      }
    }

    // Subtle open-hat lift on last beat of bar 8 & bar 16 for clear phrase cues
    if ((bar === 7 || bar === 15) && stepInBar === 14) {
      triggerHat(ctx, comp, noiseBuf, t, true, 0.14, 0);
    }
  }

  return await ctx.startRendering();
}

/**
 * Computes a 3-band spectral envelope (Low / Mid / High) directly from PCM samples
 * using simple single-pole IIR filters so waveforms display authentic DJ frequency color bands.
 */
export function analyzeWaveform(buffer: AudioBuffer, bins = 640): WaveformData {
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : ch0;
  const totalSamples = buffer.length;
  const samplesPerBin = Math.max(1, Math.floor(totalSamples / bins));

  const low = new Float32Array(bins);
  const mid = new Float32Array(bins);
  const high = new Float32Array(bins);

  // Simple 1-pole splitters at ~240Hz and ~2800Hz
  const sr = buffer.sampleRate;
  const alphaLow = 1 - Math.exp((-2 * Math.PI * 240) / sr);
  const alphaHigh = 1 - Math.exp((-2 * Math.PI * 2800) / sr);

  let lpLow = 0;
  let lpHigh = 0;

  // Stride for fast analysis on long uploaded tracks
  const stride = Math.max(1, Math.floor(samplesPerBin / 128));

  for (let b = 0; b < bins; b++) {
    const start = b * samplesPerBin;
    const end = Math.min(totalSamples, start + samplesPerBin);
    let maxL = 0;
    let maxM = 0;
    let maxH = 0;

    for (let i = start; i < end; i += stride) {
      const s = 0.5 * (ch0[i] + ch1[i]);
      lpLow += alphaLow * (s - lpLow);
      lpHigh += alphaHigh * (s - lpHigh);
      const bandLow = lpLow;
      const bandMid = lpHigh - lpLow;
      const bandHigh = s - lpHigh;

      const al = Math.abs(bandLow);
      const am = Math.abs(bandMid);
      const ah = Math.abs(bandHigh);

      if (al > maxL) maxL = al;
      if (am > maxM) maxM = am;
      if (ah > maxH) maxH = ah;
    }

    low[b] = Math.min(1, maxL * 1.25);
    mid[b] = Math.min(1, maxM * 1.45);
    high[b] = Math.min(1, maxH * 1.75);
  }

  return {
    bins,
    low,
    mid,
    high,
    duration: buffer.duration
  };
}

/** Fast energy-onset BPM estimator for user-uploaded MP3/WAV tracks */
export function estimateBpmFromBuffer(buffer: AudioBuffer): number {
  const ch = buffer.getChannelData(0);
  const sr = buffer.sampleRate;
  const maxSamples = Math.min(ch.length, sr * 30); // analyze first 30s
  const frameSize = 1024;
  const hop = 512;
  const frames = Math.floor((maxSamples - frameSize) / hop);
  if (frames < 40) return 124;

  const energies = new Float32Array(frames);
  for (let f = 0; f < frames; f++) {
    let sum = 0;
    const offset = f * hop;
    for (let i = 0; i < frameSize; i += 4) {
      const v = ch[offset + i];
      sum += v * v;
    }
    energies[f] = sum;
  }

  // Onset strength (positive energy flux)
  const flux = new Float32Array(frames);
  for (let f = 1; f < frames; f++) {
    flux[f] = Math.max(0, energies[f] - energies[f - 1]);
  }

  // Autocorrelation over BPM range 90..155
  const fps = sr / hop;
  let bestBpm = 124;
  let bestScore = -1;

  for (let bpm = 92; bpm <= 152; bpm++) {
    const lag = Math.round((60 / bpm) * fps);
    let score = 0;
    for (let i = 0; i < frames - lag; i++) {
      score += flux[i] * flux[i + lag];
    }
    if (score > bestScore) {
      bestScore = score;
      bestBpm = bpm;
    }
  }

  return bestBpm;
}
