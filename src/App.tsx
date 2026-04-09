/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Disc, Flame, Trash2, Shuffle, Music, CheckCircle2, AlertCircle, Upload } from 'lucide-react';

interface Track {
  name: string;
  dur: string;
  active: boolean;
  url?: string;
}

const PRESETS = [
  ["Bohemian Rhapsody — Queen","Hotel California — Eagles","Sweet Child O Mine — Guns N Roses","Smells Like Teen Spirit — Nirvana","Billie Jean — Michael Jackson","Lose Yourself — Eminem","Wonderwall — Oasis","Mr Brightside — The Killers","Under the Bridge — RHCP","Black — Pearl Jam"],
  ["Blinding Lights — The Weeknd","Shape of You — Ed Sheeran","As It Was — Harry Styles","Golden Hour — JVKE","Anti-Hero — Taylor Swift","Flowers — Miley Cyrus","Levitating — Dua Lipa","Stay — The Kid LAROI","Heat Waves — Glass Animals","Montero — Lil Nas X"],
  ["Sandstorm — Darude","Around The World — Daft Punk","One More Time — Daft Punk","Blue — Eiffel 65","Kernkraft 400 — Zombie Nation","Freed from Desire — GALA","Rhythm Is a Dancer — SNAP!","Insomnia — Faithless","Calabria — Enur","Show Me Love — Robin S"],
  ["Creep — Radiohead","Fake Plastic Trees — Radiohead","Come As You Are — Nirvana","Black Hole Sun — Soundgarden","Today — Smashing Pumpkins","Zombie — The Cranberries","Basket Case — Green Day","Semi-Charmed Life — Third Eye Blind","Iris — Goo Goo Dolls","What's My Age Again — Blink-182"]
];

const rndDur = () => {
  let m = 2 + Math.floor(Math.random() * 5);
  let s = Math.floor(Math.random() * 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
};

export default function App() {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [burning, setBurning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState({ icon: '💿', msg: 'Ready — add tracks and burn your disc' });
  const [speed, setSpeed] = useState(8);
  const [songInput, setSongInput] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [currentWritingTrack, setCurrentWritingTrack] = useState<string | null>(null);
  const [isBurned, setIsBurned] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [shareNote, setShareNote] = useState('');
  const [isSharedView, setIsSharedView] = useState(false);
  const [loadedNote, setLoadedNote] = useState<string | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);

  const burnTimerRef = useRef<NodeJS.Timeout | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const addSong = () => {
    const name = songInput.trim();
    if (!name) return;
    if (tracks.length >= 20) {
      showToast('Max 20 tracks per disc!');
      return;
    }
    setTracks([...tracks, { name, dur: rndDur(), active: false }]);
    setSongInput('');
    showToast('Track added!');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    if (tracks.length + files.length > 20) {
      showToast('Max 20 tracks per disc!');
      return;
    }

    Array.from(files).forEach((file: File) => {
      const url = URL.createObjectURL(file);
      const isAudio = file.type.startsWith('audio');
      const media = isAudio ? new Audio(url) : document.createElement('video');
      
      const handleMetadata = () => {
        const m = Math.floor(media.duration / 60);
        const s = Math.floor(media.duration % 60);
        const durationStr = `${m}:${s < 10 ? '0' : ''}${s}`;
        
        setTracks(prev => [...prev, { 
          name: file.name.replace(/\.[^/.]+$/, ""), 
          dur: durationStr, 
          active: false,
          url: url
        }]);
      };

      if (isAudio) {
        (media as HTMLAudioElement).onloadedmetadata = handleMetadata;
      } else {
        (media as HTMLVideoElement).onloadedmetadata = handleMetadata;
      }
      
      media.onerror = () => {
        setTracks(prev => [...prev, { 
          name: file.name.replace(/\.[^/.]+$/, ""), 
          dur: rndDur(), 
          active: false 
        }]);
        URL.revokeObjectURL(url);
      };
    });
    
    showToast(`${files.length} file(s) added!`);
    e.target.value = '';
  };

  const delTrack = (index: number) => {
    if (burning) return;
    setTracks(tracks.filter((_, i) => i !== index));
  };

  const shuffleTracks = () => {
    if (burning) return;
    const shuffled = [...tracks];
    for (let i = shuffled.length - 1; i > 0; i--) {
      let j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    setTracks(shuffled);
    showToast('Shuffled!');
  };

  const clearAll = () => {
    if (burning) return;
    tracks.forEach(t => {
      if (t.url) URL.revokeObjectURL(t.url);
    });
    setTracks([]);
    setStatus({ icon: '💿', msg: 'Ready — add tracks and burn your disc' });
    setProgress(0);
    setCurrentWritingTrack(null);
    setIsBurned(false);
    setIsPlaying(false);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
  };

  const loadPreset = () => {
    if (burning) return;
    const set = PRESETS[Math.floor(Math.random() * PRESETS.length)];
    setTracks(set.map(n => ({ name: n, dur: rndDur(), active: false })));
    showToast('Preset loaded!');
  };

  const burnDisc = () => {
    if (burning || tracks.length === 0) return;
    setBurning(true);
    setProgress(0);
    setIsBurned(false);
    setIsPlaying(false);
    setStatus({ icon: '🔥', msg: `Burning at ${speed}x speed...` });

    const duration = Math.max(2000, 10000 - speed * 150);
    let currentProgress = 0;
    const intervalTime = 80;
    const step = 100 / (duration / intervalTime);

    burnTimerRef.current = setInterval(() => {
      currentProgress = Math.min(100, currentProgress + step);
      setProgress(currentProgress);

      const tIdx = Math.min(tracks.length - 1, Math.floor((currentProgress / 100) * tracks.length));
      
      setTracks(prev => prev.map((t, i) => ({ ...t, active: i === tIdx })));
      setCurrentWritingTrack(tracks[tIdx].name);

      if (currentProgress >= 100) {
        if (burnTimerRef.current) clearInterval(burnTimerRef.current);
        setBurning(false);
        setTracks(prev => prev.map(t => ({ ...t, active: false })));
        setStatus({ icon: '✅', msg: `Disc burned! ${tracks.length} tracks ready to play.` });
        setCurrentWritingTrack('Burn complete ✓');
        setIsBurned(true);
        showToast('🎉 Burn complete! Enjoy your mix.');
      }
    }, intervalTime);
  };

  const togglePlay = () => {
    if (!isBurned || tracks.length === 0) return;

    if (isPlaying) {
      audioRef.current?.pause();
      setIsPlaying(false);
    } else {
      playTrack(currentTrackIndex);
    }
  };

  const playTrack = (index: number) => {
    if (!isBurned || !tracks[index]) return;

    const track = tracks[index];
    if (audioRef.current) {
      audioRef.current.pause();
    }

    if (track.url) {
      const audio = new Audio(track.url);
      audioRef.current = audio;
      audio.play().catch(e => console.error("Playback failed", e));
      audio.onended = () => {
        if (index + 1 < tracks.length) {
          playTrack(index + 1);
        } else {
          setIsPlaying(false);
          setCurrentTrackIndex(0);
        }
      };
      setIsPlaying(true);
      setCurrentTrackIndex(index);
    } else {
      showToast("No audio source for preset tracks!");
      // Simulate playback for presets
      setIsPlaying(true);
      setCurrentTrackIndex(index);
      setTimeout(() => {
        if (index + 1 < tracks.length) {
          playTrack(index + 1);
        } else {
          setIsPlaying(false);
          setCurrentTrackIndex(0);
        }
      }, 3000); // 3 second simulation
    }
  };

  const nextTrack = () => {
    if (currentTrackIndex + 1 < tracks.length) {
      playTrack(currentTrackIndex + 1);
    }
  };

  const prevTrack = () => {
    if (currentTrackIndex > 0) {
      playTrack(currentTrackIndex - 1);
    }
  };

  useEffect(() => {
    // Check for shared disc in URL
    const params = new URLSearchParams(window.location.search);
    const sharedData = params.get('disc');
    if (sharedData) {
      try {
        const decoded = JSON.parse(decodeURIComponent(atob(sharedData)));
        if (decoded.tracks && Array.isArray(decoded.tracks)) {
          setTracks(decoded.tracks.map((t: any) => ({ ...t, active: false })));
          if (decoded.note) setLoadedNote(decoded.note);
          setIsBurned(true);
          setIsSharedView(true);
          setStatus({ icon: '💿', msg: 'Shared disc loaded! Ready to play.' });
        }
      } catch (e) {
        console.error("Failed to load shared disc", e);
        showToast("Invalid share link!");
      }
    }

    return () => {
      if (burnTimerRef.current) clearInterval(burnTimerRef.current);
    };
  }, []);

  const generateShareLink = () => {
    const data = {
      tracks: tracks.map(t => ({ name: t.name, dur: t.dur })),
      note: shareNote
    };
    const encoded = btoa(encodeURIComponent(JSON.stringify(data)));
    const url = new URL(window.location.href);
    url.searchParams.set('disc', encoded);
    
    navigator.clipboard.writeText(url.toString());
    showToast("Share link copied to clipboard!");
    setShowShareModal(false);
  };

  const totalSecs = tracks.reduce((a, t) => {
    let [m, s] = t.dur.split(':').map(Number);
    return a + m * 60 + s;
  }, 0);
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  return (
    <div className="relative z-10 w-full max-w-[580px] mx-auto py-8 px-4">
      <header className="text-center mb-8">
        <h1 className="font-vt323 text-[64px] tracking-[4px] text-[var(--accent)] leading-none mb-1 drop-shadow-[0_0_30px_rgba(255,107,53,0.5)]">
          BURN CD
        </h1>
        <div className="text-[11px] text-[var(--muted)] tracking-[3px] uppercase">
          Virtual Mix Disc Creator — v2.6
        </div>
      </header>

      {/* Disc Viewer */}
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded p-6 mb-4">
        <div className="text-[10px] text-[var(--muted)] tracking-[3px] uppercase mb-4 border-b border-[var(--border)] pb-2">
          Disc Preview
        </div>

        <div className="flex justify-center items-center py-6 select-none">
          <svg className={`overflow-visible ${burning ? 'disc-spinning' : 'disc-idle'}`} width="200" height="200" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <radialGradient id="discGrad" cx="45%" cy="40%" r="60%">
                <stop offset="0%" stopColor="#dedad4"/>
                <stop offset="40%" stopColor="#c4bfb9"/>
                <stop offset="70%" stopColor="#b0aba4"/>
                <stop offset="100%" stopColor="#9a958f"/>
              </radialGradient>
              <radialGradient id="holo" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ff6b35" stopOpacity="0.15"/>
                <stop offset="30%" stopColor="#4db8ff" stopOpacity="0.1"/>
                <stop offset="60%" stopColor="#4dff9e" stopOpacity="0.08"/>
                <stop offset="100%" stopColor="#ff6b35" stopOpacity="0.05"/>
              </radialGradient>
            </defs>
            <g className="origin-[100px_100px]">
              <circle cx="100" cy="100" r="96" fill="#c8c3bc" stroke="#8a8580" strokeWidth="0.5"/>
              <circle cx="100" cy="100" r="88" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="0.5"/>
              <circle cx="100" cy="100" r="76" fill="none" stroke="rgba(0,0,0,0.08)" strokeWidth="0.5"/>
              <circle cx="100" cy="100" r="64" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="0.5"/>
              <circle cx="100" cy="100" r="52" fill="none" stroke="rgba(0,0,0,0.06)" strokeWidth="0.5"/>
              <circle cx="100" cy="100" r="40" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="0.5"/>
              <circle cx="100" cy="100" r="96" fill="url(#holo)"/>
              <circle cx="100" cy="100" r="20" fill="#e8e3dc" stroke="#b0aba4" strokeWidth="0.5"/>
              <circle cx="100" cy="100" r="8" fill="#d4cfc8" stroke="#9a958f" strokeWidth="0.5"/>
              <circle cx="100" cy="100" r="3.5" fill="#2a2a3a"/>
              <text x="100" y="97" textAnchor="middle" fontFamily="'VT323', monospace" fontSize="7" fill="#555050" letterSpacing="1">BURN-CD</text>
              <text x="100" y="106" textAnchor="middle" fontFamily="monospace" fontSize="4" fill="#888380">MIX DISC</text>
            </g>
          </svg>
        </div>

        <div className="font-vt323 text-[28px] text-[var(--info)] text-center tracking-[2px] mb-1.5 drop-shadow-[0_0_10px_rgba(77,184,255,0.4)]">
          {String(tracks.length).padStart(2, '0')} TRK {timeStr}
        </div>

        <div className="bg-[var(--surface2)] border border-[var(--border)] border-l-[3px] border-l-[var(--accent)] p-[10px_14px] text-[13px] flex items-center gap-[10px] mb-4 rounded-[0_4px_4px_0]">
          <span className="text-[16px] shrink-0">{status.icon}</span>
          <span className="text-[var(--text)]">{status.msg}</span>
        </div>

        {loadedNote && (
          <div className="mb-4 p-3 bg-[rgba(77,184,255,0.05)] border border-[var(--info)] rounded italic text-[12px] text-[var(--info)]">
            " {loadedNote} "
          </div>
        )}

        {isBurned && (
          <div className="bg-[var(--surface2)] border border-[var(--border)] p-4 mb-4 rounded flex flex-col items-center gap-3">
            <div className="text-[11px] text-[var(--accent)] font-vt323 text-lg tracking-widest uppercase">
              Now Playing: {tracks[currentTrackIndex]?.name || '---'}
            </div>
            <div className="flex items-center gap-6">
              <button 
                onClick={prevTrack}
                className="text-[var(--muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
                title="Previous Track"
              >
                <Shuffle size={20} className="rotate-180" />
              </button>
              <button 
                onClick={togglePlay}
                className="w-12 h-12 rounded-full bg-[var(--accent)] flex items-center justify-center text-white shadow-[0_0_15px_rgba(255,107,53,0.4)] hover:bg-[var(--accent2)] transition-all cursor-pointer"
              >
                {isPlaying ? (
                  <div className="flex gap-1">
                    <div className="w-1.5 h-4 bg-white rounded-full" />
                    <div className="w-1.5 h-4 bg-white rounded-full" />
                  </div>
                ) : (
                  <div className="ml-1 w-0 h-0 border-t-[8px] border-t-transparent border-l-[14px] border-l-white border-b-[8px] border-b-transparent" />
                )}
              </button>
              <button 
                onClick={nextTrack}
                className="text-[var(--muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
                title="Next Track"
              >
                <Shuffle size={20} />
              </button>
            </div>
            <div className="text-[10px] text-[var(--muted)] uppercase tracking-tighter">
              Track {currentTrackIndex + 1} of {tracks.length}
            </div>
            
            {!isSharedView && (
              <button 
                onClick={() => setShowShareModal(true)}
                className="mt-2 text-[10px] text-[var(--accent)] border border-[var(--accent)] px-3 py-1 rounded hover:bg-[var(--accent)] hover:text-white transition-all cursor-pointer uppercase tracking-widest"
              >
                Share this disc
              </button>
            )}
          </div>
        )}

        {(burning || progress > 0) && (
          <div className="mb-4">
            <div className="flex justify-between text-[11px] text-[var(--muted)] mb-1.5">
              <span>{currentWritingTrack || 'Initialising...'}</span>
              <span>{Math.round(progress)}%</span>
            </div>
            <div className="h-1 bg-[var(--border)] rounded-full overflow-hidden">
              <motion.div 
                className="h-full bg-gradient-to-r from-[var(--accent2)] to-[var(--accent)] shadow-[0_0_8px_rgba(255,107,53,0.6)]"
                initial={{ width: 0 }}
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.1 }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Tracklist Card */}
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded p-6 mb-4">
        <div className="text-[10px] text-[var(--muted)] tracking-[3px] uppercase mb-4 border-b border-[var(--border)] pb-2 flex justify-between">
          <span>Tracklist</span>
          <span className="normal-case tracking-normal">
            {tracks.length === 0 ? '(empty)' : `(${tracks.length} track${tracks.length !== 1 ? 's' : ''} · ${timeStr})`}
          </span>
        </div>

        <div className="mb-4 min-h-[40px]">
          {tracks.length === 0 ? (
            <div className="text-[12px] text-[var(--muted)] py-2 italic">
              No tracks yet. Add songs below or load a preset.
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              {tracks.map((track, i) => (
                <div 
                  key={i}
                  className={`flex items-center gap-2.5 p-[9px_10px] border border-[var(--border)] rounded-[3px] bg-[var(--surface2)] transition-colors ${track.active ? 'border-[var(--accent)] bg-[rgba(255,107,53,0.06)]' : 'hover:border-[var(--border2)]'}`}
                >
                  <span className="text-[16px] text-[var(--muted)] min-w-[20px] font-vt323">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span className="flex-1 text-[12px] text-[var(--text)] truncate">
                    {track.name}
                  </span>
                  <span className="text-[11px] text-[var(--muted)] shrink-0">
                    {track.dur}
                  </span>
                  <button 
                    onClick={() => delTrack(i)}
                    className="text-[18px] text-[var(--muted)] leading-none cursor-pointer shrink-0 px-0.5 hover:text-red-500 transition-colors"
                    disabled={burning}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex gap-2 mb-3">
          <input 
            type="text" 
            value={songInput}
            onChange={(e) => setSongInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addSong()}
            placeholder="e.g. Never Gonna Give You Up — Rick Astley" 
            maxLength={70}
            className="flex-1 p-[10px_12px] bg-[var(--surface2)] border border-[var(--border)] rounded-[3px] color-[var(--text)] font-space-mono text-[12px] outline-none focus:border-[var(--accent)] transition-colors"
          />
          <input 
            type="file" 
            ref={fileInputRef}
            onChange={handleFileUpload}
            accept="audio/mp3,audio/mpeg,video/mp4"
            multiple
            className="hidden"
          />
          <button 
            onClick={() => fileInputRef.current?.click()}
            className="p-[10px_12px] bg-transparent border border-[var(--border2)] rounded-[3px] text-[var(--text)] font-space-mono text-[11px] cursor-pointer hover:bg-[var(--surface2)] active:scale-95 transition-all flex items-center gap-2"
            title="Upload MP3/MP4 files"
          >
            <Upload size={14} />
          </button>
          <button 
            onClick={addSong}
            className="p-[10px_12px] bg-transparent border border-[var(--border2)] rounded-[3px] text-[var(--text)] font-space-mono text-[11px] cursor-pointer hover:bg-[var(--surface2)] active:scale-95 transition-all"
          >
            + ADD
          </button>
        </div>

        <div className="flex items-center gap-3.5 mb-4">
          <span className="text-[11px] text-[var(--muted)] tracking-[1px] uppercase min-w-[80px]">Burn spd</span>
          <input 
            type="range" 
            min="1" 
            max="52" 
            step="1" 
            value={speed} 
            onChange={(e) => setSpeed(parseInt(e.target.value))}
            className="flex-1 h-[3px] bg-[var(--border2)] rounded-full appearance-none outline-none cursor-pointer accent-[var(--accent)]"
          />
          <span className="font-vt323 text-[24px] text-[var(--accent)] min-w-[44px] text-right">{speed}x</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-[1fr_1fr_1fr_1.4fr] gap-2">
          <button onClick={loadPreset} className="p-[10px_8px] bg-transparent border border-[var(--border2)] rounded-[3px] text-[var(--text)] font-space-mono text-[11px] cursor-pointer hover:bg-[var(--surface2)] active:scale-95 transition-all">
            🎵 Preset
          </button>
          <button onClick={shuffleTracks} className="p-[10px_8px] bg-transparent border border-[var(--border2)] rounded-[3px] text-[var(--text)] font-space-mono text-[11px] cursor-pointer hover:bg-[var(--surface2)] active:scale-95 transition-all">
            ⇄ Shuffle
          </button>
          <button onClick={clearAll} className="p-[10px_8px] bg-transparent border border-red-900/40 text-red-400 rounded-[3px] font-space-mono text-[11px] cursor-pointer hover:bg-red-900/10 active:scale-95 transition-all">
            ✕ Clear
          </button>
          <button 
            onClick={burnDisc} 
            disabled={burning || tracks.length === 0}
            className="p-[10px_8px] bg-[var(--accent)] border border-[var(--accent)] text-white font-bold tracking-[1px] rounded-[3px] font-space-mono text-[11px] cursor-pointer hover:bg-[var(--accent2)] hover:border-[var(--accent2)] active:scale-95 disabled:opacity-35 disabled:cursor-not-allowed transition-all shadow-[0_0_16px_rgba(255,107,53,0.4)] disabled:shadow-none"
          >
            🔥 BURN DISC
          </button>
        </div>
      </div>

      <footer className="text-center text-[10px] text-[var(--muted)] mt-8 tracking-[2px] uppercase">
        BurnCD &copy; 2004–2026 — Not responsible for scratched discs
      </footer>

      {/* Share Modal */}
      <AnimatePresence>
        {showShareModal && (
          <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowShareModal(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative bg-[var(--surface)] border border-[var(--border2)] p-6 rounded-lg w-full max-w-md shadow-[0_0_50px_rgba(0,0,0,0.8)]"
            >
              <h2 className="font-vt323 text-2xl text-[var(--accent)] mb-4 tracking-widest uppercase">Share Your Mix</h2>
              <p className="text-[11px] text-[var(--muted)] mb-4 uppercase tracking-wider">Add a personal note to your burned disc:</p>
              <textarea 
                value={shareNote}
                onChange={(e) => setShareNote(e.target.value)}
                placeholder="e.g. For my best friend... Enjoy the vibes!"
                className="w-full h-24 bg-[var(--surface2)] border border-[var(--border)] rounded p-3 text-[12px] text-[var(--text)] font-space-mono outline-none focus:border-[var(--accent)] transition-colors mb-4 resize-none"
              />
              <div className="flex gap-3">
                <button 
                  onClick={() => setShowShareModal(false)}
                  className="flex-1 p-2 border border-[var(--border2)] text-[var(--muted)] rounded text-[11px] uppercase tracking-widest hover:bg-[var(--surface2)] transition-all"
                >
                  Cancel
                </button>
                <button 
                  onClick={generateShareLink}
                  className="flex-[2] p-2 bg-[var(--accent)] text-white rounded text-[11px] font-bold uppercase tracking-widest hover:bg-[var(--accent2)] transition-all shadow-[0_0_15px_rgba(255,107,53,0.3)]"
                >
                  Copy Share Link
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div 
            initial={{ opacity: 0, y: 20, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: 20, x: '-50%' }}
            className="fixed bottom-8 left-1/2 bg-[var(--surface)] border border-[var(--border2)] border-l-[3px] border-l-[var(--success)] text-[var(--text)] font-space-mono text-[12px] p-[10px_20px] rounded shadow-[0_4px_20px_rgba(0,0,0,0.5)] z-[999] whitespace-nowrap pointer-events-none"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
