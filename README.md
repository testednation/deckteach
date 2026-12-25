<p align="left"><img src="assets/icon.png" width="96" alt="deckteach icon"></p>

# Deckcraft (deckteach)

An interactive zero-to-hero DJ academy and dual-deck mixing studio that
teaches beatmatching, looping, and EQ control with real-time Web Audio
synthesis.

## Features

- Dual deck units with mixer, rotary knobs, and dual waveform display
- Step-by-step curriculum, lesson coach bar, tutorial guide, and gig drills
- Step sequencer and performance rack
- Track crate, setlist/MIDI panel, and MIDI controller support
  (`src/audio/midiController.ts`)
- DJ glossary and infotips; synthesized audio via `src/audio/DJEngine.ts`
  and `synthGenerator.ts`

## Run

```sh
npm install
npm run dev
```

The dev server runs on port 3000.

## Build

```sh
npm run build
npm run preview
npm run lint
```

Built with React, TypeScript, Vite, and Tailwind CSS.

**Mirrors:** [GitHub](https://github.com/testednation/deckteach) · [GitLab](https://gitlab.com/ibay770/deckteach) · [GitFlic](https://gitflic.ru/project/ibay770/deckteach)
