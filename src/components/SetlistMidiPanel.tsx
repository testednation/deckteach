import React from 'react';
import {
  ArrowUpDown,
  Cable,
  ListMusic,
  Play,
  Plus,
  Sparkles,
  Square,
  Trash2
} from 'lucide-react';
import { MIDI_ACTION_META, MidiDeviceInfo, MidiMessageEvent } from '../audio/midiController';
import { DeckId, MidiActionId, MidiMapping, TrackMeta } from '../types/dj';
import { InfotipTarget } from './Infotip';

interface SetlistMidiPanelProps {
  allTracks: TrackMeta[];
  setlistIds: string[];
  onAddToSetlist: (trackId: string) => void;
  onRemoveFromSetlist: (trackId: string) => void;
  onSortSetlistHarmonic: () => void;
  onLoadTrack: (deckId: DeckId, track: TrackMeta) => void;
  // Demo DJ Automated Transition
  demoActive: boolean;
  demoCaption: string | null;
  onToggleDemoTransition: () => void;
  // Web MIDI Bridge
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

export const SetlistMidiPanel: React.FC<SetlistMidiPanelProps> = ({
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
  const setlistTracks = setlistIds
    .map((id) => allTracks.find((t) => t.id === id))
    .filter((t): t is TrackMeta => Boolean(t));

  const unqueuedTracks = allTracks.filter((t) => !setlistIds.includes(t.id));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
      {/* Left: Setlist Queue + Harmonic Sort + Watch Demo DJ Transition */}
      <div className="lg:col-span-7 rounded-2xl sm:rounded-xl border border-[#222836] bg-[#131720] p-3.5 sm:p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#1E2432]">
          <div className="flex items-center gap-2">
            <ListMusic className="w-4 h-4 text-sky-400 shrink-0" />
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-100">Setlist Planner &amp; Live Demo DJ</h3>
              <p className="text-[11px] text-slate-400">
                Queue tracks, harmonic-sort by Camelot key, or watch a live reference transition
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onSortSetlistHarmonic}
              disabled={setlistTracks.length < 2}
              className="min-h-[36px] sm:min-h-0 px-2.5 py-1 rounded-lg border border-[#252D40] bg-[#0D1017] text-[11px] font-medium text-slate-300 hover:border-emerald-400/60 hover:text-emerald-300 transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-40"
            >
              <ArrowUpDown className="w-3 h-3" />
              <span>Harmonic Sort</span>
            </button>

            <button
              type="button"
              onClick={onToggleDemoTransition}
              className={`min-h-[36px] sm:min-h-0 px-3 py-1 rounded-lg border text-[11px] font-display font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                demoActive
                  ? 'bg-rose-500/20 text-rose-300 border-rose-500/60'
                  : 'bg-sky-500 text-slate-950 border-sky-400 hover:bg-sky-400'
              }`}
            >
              {demoActive ? <Square className="w-3 h-3 fill-current" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>{demoActive ? 'Stop Demo DJ' : 'Watch Demo DJ'}</span>
            </button>
          </div>
        </div>

        {/* Live Demo DJ Coaching Caption */}
        {demoCaption && (
          <div className="rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-2 text-xs text-sky-200 flex items-center gap-2">
            <Play className="w-3.5 h-3.5 text-sky-400 shrink-0 fill-current" />
            <span>{demoCaption}</span>
          </div>
        )}

        {/* Queued Setlist */}
        <div className="flex flex-col gap-1.5 max-h-[210px] overflow-y-auto pr-0.5">
          {setlistTracks.map((track, idx) => (
            <div
              key={track.id}
              className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-[#0D1017] border border-[#1E2432]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="font-mono text-[10px] text-slate-500 w-4 shrink-0">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-100 truncate">{track.title}</div>
                  <div className="font-mono text-[10px] text-slate-400">
                    {track.bpm} BPM · Key {track.camelotKey} · {track.genre}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onLoadTrack('A', track)}
                  className="px-2 py-1 rounded border border-sky-500/40 bg-sky-500/10 text-sky-300 font-mono text-[10px] font-semibold hover:bg-sky-500/20 cursor-pointer"
                >
                  A
                </button>
                <button
                  type="button"
                  onClick={() => onLoadTrack('B', track)}
                  className="px-2 py-1 rounded border border-amber-500/40 bg-amber-500/10 text-amber-300 font-mono text-[10px] font-semibold hover:bg-amber-500/20 cursor-pointer"
                >
                  B
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${track.title} from setlist`}
                  onClick={() => onRemoveFromSetlist(track.id)}
                  className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
          {setlistTracks.length === 0 && (
            <p className="text-xs text-slate-500 py-3 text-center">
              Your setlist is empty. Add tracks below to build a harmonic club set.
            </p>
          )}
        </div>

        {/* Quick Add from Crate */}
        {unqueuedTracks.length > 0 && (
          <div className="pt-2 border-t border-[#1E2432] flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <span className="font-mono text-[10px] text-slate-500 shrink-0">Add:</span>
            {unqueuedTracks.slice(0, 6).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onAddToSetlist(t.id)}
                className="shrink-0 px-2 py-1 rounded border border-[#232B3E] bg-[#0D1017] text-[10px] text-slate-300 hover:border-sky-400/60 hover:text-white flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-2.5 h-2.5 text-sky-400" />
                <span>{t.title}</span>
                <span className="font-mono text-slate-500">{t.camelotKey}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Right: Web MIDI Controller Bridge & Interactive MIDI Learn */}
      <InfotipTarget tipId="midiControl">
        <div className="lg:col-span-5 rounded-2xl sm:rounded-xl border border-[#222836] bg-[#131720] p-3.5 sm:p-4 flex flex-col gap-3 h-full">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#1E2432]">
            <div className="flex items-center gap-2">
              <Cable className="w-4 h-4 text-amber-400 shrink-0" />
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-100">Web MIDI Controller</h3>
                <p className="text-[11px] text-slate-400 font-mono">
                  {midiConnected
                    ? `${midiDevices.length} device${midiDevices.length === 1 ? '' : 's'} detected`
                    : midiSupported
                    ? 'USB MIDI ready'
                    : 'Desktop Chrome/Edge required'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onConnectMidi}
              className={`min-h-[36px] sm:min-h-0 px-3 py-1 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                midiConnected
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                  : 'bg-[#181D2A] text-slate-200 border-[#2C354A] hover:border-amber-400/60'
              }`}
            >
              {midiConnected ? 'Connected' : 'Connect MIDI'}
            </button>
          </div>

          {midiError && (
            <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2.5 py-1.5">
              {midiError}
            </p>
          )}

          {lastMidiMessage && (
            <div className="font-mono text-[10px] text-sky-300 bg-[#0D1017] border border-[#1E2432] rounded px-2.5 py-1.5 flex items-center justify-between">
              <span className="truncate">{lastMidiMessage.deviceName}</span>
              <span className="shrink-0">
                {lastMidiMessage.type.toUpperCase()} #{lastMidiMessage.code} · Val {lastMidiMessage.value}
              </span>
            </div>
          )}

          <div className="flex flex-col gap-1 max-h-[215px] overflow-y-auto pr-0.5">
            {MIDI_ACTION_META.map((item) => {
              const binding = midiMapping[item.id];
              const isLearning = midiLearningAction === item.id;
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-[#0D1017] border border-[#1E2432]"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-slate-200 truncate">{item.label}</div>
                    <div className="font-mono text-[10px] text-slate-500">
                      {binding
                        ? `${binding.type.toUpperCase()} #${binding.code} (Ch ${binding.channel + 1})`
                        : 'Unmapped'}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={!midiConnected}
                      onClick={() => onStartMidiLearn(isLearning ? null : item.id)}
                      className={`px-2 py-1 rounded font-mono text-[10px] font-semibold border transition-colors cursor-pointer disabled:opacity-40 ${
                        isLearning
                          ? 'bg-amber-500 text-slate-950 border-amber-300'
                          : 'bg-[#181D2A] text-slate-300 border-[#283146] hover:border-sky-400'
                      }`}
                    >
                      {isLearning ? 'Move Knob…' : 'Learn'}
                    </button>
                    {binding && (
                      <button
                        type="button"
                        onClick={() => onClearMidiBinding(item.id)}
                        className="px-1.5 py-1 rounded font-mono text-[10px] text-slate-500 hover:text-rose-300 cursor-pointer"
                      >
                        ×
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </InfotipTarget>
    </div>
  );
};
