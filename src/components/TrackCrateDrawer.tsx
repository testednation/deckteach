import React, { useMemo, useRef, useState } from 'react';
import { Compass, Disc3, Music2, Upload, X } from 'lucide-react';
import { areKeysCompatible } from '../data/tracks';
import { DeckId, TrackMeta } from '../types/dj';

interface TrackCrateDrawerProps {
  open: boolean;
  targetDeck: DeckId | null;
  tracks: TrackMeta[];
  loadedTrackA: string;
  loadedTrackB: string;
  activeKeyReference: string;
  onClose: () => void;
  onLoadTrack: (deckId: DeckId, trackId: string) => void;
  onUploadAudio: (file: File, targetDeck: DeckId) => Promise<void>;
}

const CAMELOT_WHEEL = [
  { num: 12, minor: '12A', minorName: 'Dbm', major: '12B', majorName: 'E' },
  { num: 1, minor: '1A', minorName: 'Abm', major: '1B', majorName: 'B' },
  { num: 2, minor: '2A', minorName: 'Ebm', major: '2B', majorName: 'F#' },
  { num: 3, minor: '3A', minorName: 'Bbm', major: '3B', majorName: 'Db' },
  { num: 4, minor: '4A', minorName: 'Fm', major: '4B', majorName: 'Ab' },
  { num: 5, minor: '5A', minorName: 'Cm', major: '5B', majorName: 'Eb' },
  { num: 6, minor: '6A', minorName: 'Gm', major: '6B', majorName: 'Bb' },
  { num: 7, minor: '7A', minorName: 'Dm', major: '7B', majorName: 'F' },
  { num: 8, minor: '8A', minorName: 'Am', major: '8B', majorName: 'C' },
  { num: 9, minor: '9A', minorName: 'Em', major: '9B', majorName: 'G' },
  { num: 10, minor: '10A', minorName: 'Bm', major: '10B', majorName: 'D' },
  { num: 11, minor: '11A', minorName: 'F#m', major: '11B', majorName: 'A' }
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad)
  };
}

function describeRingSector(cx: number, cy: number, rInner: number, rOuter: number, startAngle: number, endAngle: number) {
  const p1 = polarToCartesian(cx, cy, rOuter, startAngle);
  const p2 = polarToCartesian(cx, cy, rOuter, endAngle);
  const p3 = polarToCartesian(cx, cy, rInner, endAngle);
  const p4 = polarToCartesian(cx, cy, rInner, startAngle);
  return [
    `M ${p1.x} ${p1.y}`,
    `A ${rOuter} ${rOuter} 0 0 1 ${p2.x} ${p2.y}`,
    `L ${p3.x} ${p3.y}`,
    `A ${rInner} ${rInner} 0 0 0 ${p4.x} ${p4.y}`,
    'Z'
  ].join(' ');
}

export const TrackCrateDrawer: React.FC<TrackCrateDrawerProps> = ({
  open,
  targetDeck,
  tracks,
  loadedTrackA,
  loadedTrackB,
  activeKeyReference,
  onClose,
  onLoadTrack,
  onUploadAudio
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadDeck, setUploadDeck] = useState<DeckId>(targetDeck || 'B');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'tracks' | 'wheel'>('tracks');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const trackAObj = useMemo(() => tracks.find((t) => t.id === loadedTrackA), [tracks, loadedTrackA]);
  const trackBObj = useMemo(() => tracks.find((t) => t.id === loadedTrackB), [tracks, loadedTrackB]);

  const referenceKey = selectedKey || activeKeyReference || '8A';

  const displayedTracks = useMemo(() => {
    if (!selectedKey) return tracks;
    return tracks.filter((t) => areKeysCompatible(selectedKey, t.camelotKey));
  }, [tracks, selectedKey]);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    try {
      await onUploadAudio(file, targetDeck || uploadDeck);
      onClose();
    } catch {
      setUploadError('Could not decode that audio file. Please try a standard MP3, WAV, or OGG file.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Track Crate Browser"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[88vh] sm:max-h-[85vh] flex flex-col rounded-t-3xl sm:rounded-xl border border-[#283044] bg-[#11151E] shadow-2xl overflow-hidden pb-safe"
      >
        {/* Mobile bottom-sheet drag handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-[#0D1017]">
          <div className="w-10 h-1.5 rounded-full bg-slate-700" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 sm:py-4 border-b border-[#1E2432] bg-[#0D1017]">
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg font-semibold text-white truncate">
              Track Crate {targetDeck ? `— Load Deck ${targetDeck}` : ''}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              10 studio grooves across 10 genres with Camelot keys, or import your own MP3 / WAV.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Track Crate"
            className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 flex items-center justify-center p-2 rounded-xl sm:rounded-lg border border-[#262E42] text-slate-400 hover:text-white hover:border-slate-500 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Bar: Tracks List vs Interactive Camelot Wheel */}
        <div className="px-4 sm:px-5 py-2.5 border-b border-[#1E2432] bg-[#10141E] flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center rounded-lg bg-[#0A0D13] border border-[#232A3B] p-0.5">
            <button
              type="button"
              onClick={() => setActiveTab('tracks')}
              className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === 'tracks'
                  ? 'bg-[#1D2536] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Disc3 className="w-3.5 h-3.5" />
              <span>Tracks ({tracks.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('wheel')}
              className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === 'wheel'
                  ? 'bg-[#1D2536] text-emerald-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Camelot Wheel</span>
            </button>
          </div>

          {selectedKey && (
            <div className="flex items-center gap-2 text-xs">
              <span className="font-mono text-emerald-400">
                Harmonic Filter: {selectedKey} ({displayedTracks.length} match{displayedTracks.length === 1 ? '' : 'es'})
              </span>
              <button
                type="button"
                onClick={() => setSelectedKey(null)}
                className="px-2 py-1 rounded bg-[#181E2C] border border-[#2C354A] text-slate-300 hover:text-white cursor-pointer"
              >
                Show All
              </button>
            </div>
          )}
        </div>

        {/* Interactive Camelot Harmonic Wheel View */}
        {activeTab === 'wheel' ? (
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 md:grid-cols-[260px_1fr] gap-5 items-center">
            <div className="flex flex-col items-center gap-2.5">
              <svg viewBox="0 0 260 260" className="w-[240px] h-[240px] sm:w-[256px] sm:h-[256px] select-none">
                {CAMELOT_WHEEL.map((slot, i) => {
                  const startDeg = i * 30 - 15;
                  const endDeg = i * 30 + 15;
                  const midDeg = i * 30;

                  const keys = [
                    { code: slot.major, label: slot.major, rIn: 84, rOut: 122, textR: 103 },
                    { code: slot.minor, label: slot.minor, rIn: 44, rOut: 82, textR: 63 }
                  ];

                  return keys.map((k) => {
                    const isA = trackAObj?.camelotKey === k.code;
                    const isB = trackBObj?.camelotKey === k.code;
                    const isSelected = selectedKey === k.code;
                    const isCompat = areKeysCompatible(referenceKey, k.code);
                    const hasTrack = tracks.some((t) => t.camelotKey === k.code);

                    let fill = '#141925';
                    let stroke = '#242D40';
                    let textFill = hasTrack ? '#CBD5E1' : '#475569';

                    if (isSelected) {
                      fill = '#059669';
                      stroke = '#34D399';
                      textFill = '#04120E';
                    } else if (isA && isB) {
                      fill = '#1E3A5F';
                      stroke = '#38BDF8';
                      textFill = '#FFFFFF';
                    } else if (isA) {
                      fill = 'rgba(56,189,248,0.28)';
                      stroke = '#38BDF8';
                      textFill = '#E0F2FE';
                    } else if (isB) {
                      fill = 'rgba(245,158,11,0.28)';
                      stroke = '#F59E0B';
                      textFill = '#FEF3C7';
                    } else if (isCompat) {
                      fill = 'rgba(16,185,129,0.2)';
                      stroke = '#10B981';
                      textFill = '#6EE7B7';
                    }

                    const pt = polarToCartesian(130, 130, k.textR, midDeg);
                    return (
                      <g
                        key={k.code}
                        onClick={() => setSelectedKey((prev) => (prev === k.code ? null : k.code))}
                        className="cursor-pointer transition-opacity hover:opacity-90"
                      >
                        <path
                          d={describeRingSector(130, 130, k.rIn, k.rOut, startDeg + 0.8, endDeg - 0.8)}
                          fill={fill}
                          stroke={stroke}
                          strokeWidth={isSelected || isA || isB ? 1.8 : 1}
                        />
                        <text
                          x={pt.x}
                          y={pt.y}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fill={textFill}
                          fontSize="10.5"
                          fontFamily="JetBrains Mono, monospace"
                          fontWeight={isSelected || isA || isB || isCompat ? '700' : '500'}
                        >
                          {k.label}
                        </text>
                      </g>
                    );
                  });
                })}
                {/* Center Hub */}
                <circle cx="130" cy="130" r="39" fill="#0B0E14" stroke="#252E42" strokeWidth="1.5" />
                <text
                  x="130"
                  y="124"
                  textAnchor="middle"
                  fill="#94A3B8"
                  fontSize="9"
                  fontFamily="JetBrains Mono, monospace"
                >
                  KEY REF
                </text>
                <text
                  x="130"
                  y="140"
                  textAnchor="middle"
                  fill="#34D399"
                  fontSize="15"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="700"
                >
                  {referenceKey}
                </text>
              </svg>

              <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] font-mono text-slate-400">
                <span className="text-sky-400">Deck A: {trackAObj?.camelotKey || '—'}</span>
                <span aria-hidden="true">·</span>
                <span className="text-amber-400">Deck B: {trackBObj?.camelotKey || '—'}</span>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-400">Green: Match</span>
              </div>
            </div>

            <div className="flex flex-col gap-3 min-w-0">
              <div>
                <h3 className="font-display text-sm font-semibold text-white">
                  Harmonic Mixing Guide ({referenceKey})
                </h3>
                <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                  Tap any key on the wheel to inspect harmonically compatible tracks. Adjacent steps (±1 hour) or inner/outer pairs (A ↔ B) blend cleanly without clashing vocals or melodies.
                </p>
              </div>

              <div className="divide-y divide-[#1E2432] rounded-xl border border-[#232A3B] bg-[#0D1017] overflow-hidden">
                {displayedTracks.length === 0 ? (
                  <div className="p-4 text-xs text-slate-400 text-center">
                    No built-in tracks in {referenceKey} yet. Try keys 6A–9A or upload your own track.
                  </div>
                ) : (
                  displayedTracks.slice(0, 6).map((track) => (
                    <div key={track.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-100 truncate">{track.title}</div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          {track.camelotKey} · {track.bpm} BPM · {track.genre}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onLoadTrack('A', track.id);
                            onClose();
                          }}
                          className="min-h-[36px] sm:min-h-0 px-2.5 py-1 rounded-md border border-[#2C354A] bg-[#171D2B] text-[11px] font-semibold text-sky-300 hover:border-sky-400 cursor-pointer"
                        >
                          Load A
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onLoadTrack('B', track.id);
                            onClose();
                          }}
                          className="min-h-[36px] sm:min-h-0 px-2.5 py-1 rounded-md border border-[#2C354A] bg-[#171D2B] text-[11px] font-semibold text-amber-300 hover:border-amber-400 cursor-pointer"
                        >
                          Load B
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Upload Custom Audio Bar */}
            <div className="px-4 sm:px-5 py-3 border-b border-[#1E2432] bg-[#141925] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Upload className="w-4 h-4 text-sky-400 shrink-0" />
                <div className="text-xs">
                  <span className="font-medium text-slate-200">Practice with your own music</span>
                  <span className="hidden sm:inline text-slate-400 ml-2">Auto-detects BPM & renders 3-band waveform locally</span>
                </div>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
                {!targetDeck && (
                  <div className="flex items-center rounded-lg bg-[#0B0E14] border border-[#232A3B] p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setUploadDeck('A')}
                      className={`min-h-[36px] sm:min-h-0 px-3 sm:px-2 py-1 rounded-md font-mono cursor-pointer ${
                        uploadDeck === 'A' ? 'bg-sky-500 text-slate-950 font-semibold' : 'text-slate-400'
                      }`}
                    >
                      Deck A
                    </button>
                    <button
                      type="button"
                      onClick={() => setUploadDeck('B')}
                      className={`min-h-[36px] sm:min-h-0 px-3 sm:px-2 py-1 rounded-md font-mono cursor-pointer ${
                        uploadDeck === 'B' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-400'
                      }`}
                    >
                      Deck B
                    </button>
                  </div>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[44px] sm:min-h-0 px-4 sm:px-3.5 py-2 sm:py-1.5 rounded-lg sm:rounded-md bg-sky-500 text-slate-950 text-xs font-semibold hover:bg-sky-400 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  {uploading ? 'Analyzing...' : 'Upload Audio'}
                </button>
              </div>
              {uploadError && <p className="w-full text-xs text-rose-400">{uploadError}</p>}
            </div>

            {/* Track List */}
            <div className="flex-1 overflow-y-auto divide-y divide-[#1C2230]">
              {displayedTracks.map((track) => {
                const onA = loadedTrackA === track.id;
                const onB = loadedTrackB === track.id;
                const harmonic = areKeysCompatible(referenceKey, track.camelotKey);

                return (
                  <div
                    key={track.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 px-4 sm:px-5 py-3.5 hover:bg-[#161B27] transition-colors"
                  >
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      {/* Vinyl Sleeve Thumbnail */}
                      <div className="w-12 h-12 rounded-lg overflow-hidden border border-[#2B3348] bg-[#0B0E14] shrink-0 flex items-center justify-center">
                        {track.coverImage ? (
                          <img
                            src={track.coverImage}
                            alt={track.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : track.isCustom ? (
                          <Music2 className="w-5 h-5 text-sky-400" />
                        ) : (
                          <Disc3 className="w-5 h-5" style={{ color: track.accentColor }} />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-display text-sm font-semibold text-slate-100 truncate">
                            {track.title}
                          </h3>
                          {(onA || onB) && (
                            <span className="font-mono text-[11px] text-slate-400 shrink-0">
                              {onA && onB ? 'On A & B' : onA ? 'Deck A' : 'Deck B'}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
                          <span>{track.artist}</span>
                          <span aria-hidden="true">·</span>
                          <span>{track.genre}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-slate-200">{track.bpm.toFixed(1)} BPM</span>
                          <span aria-hidden="true">·</span>
                          <span className={`font-mono ${harmonic ? 'text-emerald-400' : 'text-slate-300'}`}>
                            {track.camelotKey}{harmonic ? ' · Harmonic' : ''}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500 line-clamp-1 hidden sm:block">{track.description}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onLoadTrack('A', track.id);
                          onClose();
                        }}
                        className={`min-h-[44px] sm:min-h-0 px-3 py-2 sm:py-1.5 rounded-lg sm:rounded-md border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          onA
                            ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                            : 'bg-[#19202E] border-[#2C354A] text-slate-200 hover:border-sky-400 hover:text-sky-300'
                        }`}
                      >
                        Load A
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onLoadTrack('B', track.id);
                          onClose();
                        }}
                        className={`min-h-[44px] sm:min-h-0 px-3 py-2 sm:py-1.5 rounded-lg sm:rounded-md border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          onB
                            ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                            : 'bg-[#19202E] border-[#2C354A] text-slate-200 hover:border-amber-400 hover:text-amber-300'
                        }`}
                      >
                        Load B
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
