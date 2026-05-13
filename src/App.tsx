import { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Square, RotateCcw, ChevronsLeft, Maximize, Minimize, Pause, ChevronUp, ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// --- Audio Utility ---
// Optimized for modern browser security (Interaction requirement)
class BuzzerService {
  private audioCtx: AudioContext | null = null;
  private intervalId: NodeJS.Timeout | null = null;

  public async resume() {
    if (!this.audioCtx) {
      this.audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    if (this.audioCtx.state === 'suspended') {
      await this.audioCtx.resume();
    }
  }

  public async playStartBeep() {
    await this.resume();
    if (!this.audioCtx) return;
    
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, this.audioCtx.currentTime);
    
    gain.gain.setValueAtTime(0, this.audioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(0.1, this.audioCtx.currentTime + 0.05);
    gain.gain.linearRampToValueAtTime(0, this.audioCtx.currentTime + 0.15);
    
    osc.connect(gain).connect(this.audioCtx.destination);
    osc.start();
    osc.stop(this.audioCtx.currentTime + 0.15);
  }

  public async startRhythm() {
    await this.resume();
    if (!this.audioCtx || this.intervalId) return;

    let beat = 0;
    const bpm = 120;
    const quarterNoteTime = 60 / bpm; // 0.5s

    const playBeep = () => {
      if (!this.audioCtx) return;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(880, this.audioCtx.currentTime);
      gain.gain.setValueAtTime(0, this.audioCtx.currentTime);
      gain.gain.linearRampToValueAtTime(0.2, this.audioCtx.currentTime + 0.05);
      gain.gain.linearRampToValueAtTime(0, this.audioCtx.currentTime + 0.35);
      osc.connect(gain).connect(this.audioCtx.destination);
      osc.start();
      osc.stop(this.audioCtx.currentTime + 0.35);
    };

    const tick = () => {
      const pos = beat % 12; // 3 measures of 4 beats = 12 steps
      if (pos === 0 || pos === 1 || pos === 2 || pos === 4 || pos === 5 || pos === 6) {
        playBeep();
      }
      beat++;
    };

    tick();
    this.intervalId = setInterval(tick, quarterNoteTime * 1000);
  }

  public stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }
}

const buzzer = new BuzzerService();

export default function App() {
  const [setTime, setSetTime] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('ritmo_kids_last_set');
      return saved ? Math.min(3600, Math.max(0, parseInt(saved, 10))) : 60;
    } catch { return 60; }
  });
  const [isRunning, setIsRunning] = useState(false);
  const [remainingTime, setRemainingTime] = useState(0);
  const [isDone, setIsDone] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [restartTrigger, setRestartTrigger] = useState(0);
  
  const containerRef = useRef<HTMLDivElement>(null);
  const startTimeRef = useRef<number | null>(null);
  const frameRef = useRef<number | null>(null);

  // Persistence with throttle/debounce equivalent
  useEffect(() => {
    const timer = setTimeout(() => {
      localStorage.setItem('ritmo_kids_last_set', setTime.toString());
    }, 500);
    return () => clearTimeout(timer);
  }, [setTime]);

  // Handle Fullscreen state
  useEffect(() => {
    const handleFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  // Timer Core Loop - Timestamp based for max accuracy
  useEffect(() => {
    if (isRunning) {
      startTimeRef.current = Date.now() - (setTime - remainingTime) * 1000;
      
      const tick = () => {
        if (!startTimeRef.current) return;
        const now = Date.now();
        const elapsed = (now - startTimeRef.current) / 1000;
        const nextTime = Math.max(0, setTime - elapsed);
        
        setRemainingTime(Math.ceil(nextTime));

        if (nextTime <= 0) {
          setIsRunning(false);
          setIsDone(true);
          buzzer.startRhythm();
          if (frameRef.current) cancelAnimationFrame(frameRef.current);
          return;
        }
        
        frameRef.current = requestAnimationFrame(tick);
      };
      
      frameRef.current = requestAnimationFrame(tick);
    } else {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    }
    
    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, [isRunning, setTime]);

  // Handle browser visibility change to ensure timer stays sync if needed
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && isRunning && startTimeRef.current) {
        // Syncing on return to tab
        const now = Date.now();
        const elapsed = (now - startTimeRef.current) / 1000;
        setRemainingTime(Math.max(0, Math.ceil(setTime - elapsed)));
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [isRunning, setTime]);

  // Sync remaining time when timer starts or setTime changes (if not running)
  useEffect(() => {
    if (!isRunning && !isDone) {
      setRemainingTime(setTime);
    }
  }, [setTime, isRunning, isDone]);

  // --- ACTIONS ---

  const vibrate = (pattern: number | number[] = 50) => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(pattern);
    }
  };

  const handleToggleTimer = useCallback(async () => {
    vibrate();
    await buzzer.resume();
    
    if (isDone) {
      setIsDone(false);
      buzzer.stop();
      setRemainingTime(setTime);
      setTimeout(() => {
        buzzer.playStartBeep();
        setIsRunning(true);
      }, 50);
      return;
    }
    if (isRunning) {
      setIsRunning(false);
      return;
    }
    if (setTime > 0) {
      setRemainingTime(setTime);
      buzzer.playStartBeep();
      setIsRunning(true);
    }
  }, [isRunning, isDone, setTime]);

  const handleStop = () => {
    vibrate(100);
    setIsRunning(false);
    setIsDone(false);
    buzzer.stop();
    setRemainingTime(setTime);
  };

  const handleRestart = () => {
    vibrate([50, 30, 50]);
    if (!isRunning && !isDone) {
      setSetTime(0);
      return;
    }
    handleStop();
    setRestartTrigger(prev => prev + 1);
    setTimeout(() => {
      buzzer.playStartBeep();
      setRemainingTime(setTime);
      setIsRunning(true);
    }, 150);
  };

  const handleReset = () => {
    vibrate(100);
    handleStop();
    setSetTime(0);
  };

  const adjustTime = (delta: number) => {
    vibrate(30);
    if (isDone) {
      setIsDone(false);
      buzzer.stop();
    }
    setSetTime(prev => Math.min(3600, Math.max(0, prev + delta)));
  };

  const toggleFs = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen();
    }
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div 
      ref={containerRef}
      className={`h-[100dvh] w-full flex flex-col items-center justify-between pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] transition-all duration-1000 overflow-hidden select-none ${isRunning ? 'bg-black' : 'bg-[#F0F9FF]'}`}
    >
      
      {/* HEADER: Presets & Fullscreen (Hidden when running) */}
      <AnimatePresence>
        {!isRunning && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="w-full h-20 sm:h-24 flex justify-between items-center max-w-2xl px-6 z-50 mt-4"
          >
            <div className="flex gap-4 sm:gap-6">
              {[1, 2, 5, 10].map(v => (
                <button
                  key={v}
                  onClick={() => adjustTime(v * 60)}
                  aria-label={`Aggiungi ${v} minuti`}
                  className="w-12 h-12 flex items-center justify-center text-xl font-medium rounded-lg bg-white text-slate-600 shadow-sm border border-slate-200 active:bg-sky-50 active:scale-95 transition-all"
                >
                  {v}
                </button>
              ))}
            </div>
            <button 
              onClick={toggleFs}
              aria-label={isFullscreen ? "Esci da schermo intero" : "Schermo intero"}
              className="w-12 h-12 flex items-center justify-center rounded-2xl bg-sky-100 text-sky-500 hover:bg-sky-200 active:scale-90"
            >
              {isFullscreen ? <Minimize size={24} /> : <Maximize size={24} />}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CENTER: Display & Aura */}
      <div className="flex-1 flex flex-col items-center justify-center w-full relative z-10 px-4">
        
        {/* Breathing Aura Filter (Asus Style) - Faster & More Visible */}
        <AnimatePresence>
          {isRunning && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-0">
              {/* Primary Pulse */}
              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: [0.2, 0.6, 0.2], scale: [1, 1.4, 1] }}
                transition={{ repeat: Infinity, duration: 2.5, ease: "easeInOut" }}
                className="absolute w-[280px] h-[280px] sm:w-[520px] sm:h-[520px] rounded-full bg-sky-500/50 blur-[100px] sm:blur-[150px]"
              />
              {/* Secondary Fast Inner Glow */}
              <motion.div
                animate={{ opacity: [0.1, 0.4, 0.1], scale: [0.8, 1.1, 0.8] }}
                transition={{ repeat: Infinity, duration: 1.2, ease: "linear" }}
                className="absolute w-[200px] h-[200px] sm:w-[300px] sm:h-[300px] rounded-full bg-sky-400/30 blur-[60px] sm:blur-[100px]"
              />
            </div>
          )}
        </AnimatePresence>

        {/* The Time Display - With Feedback */}
        <div className="relative group">
          <motion.div 
            key={restartTrigger}
            initial={restartTrigger > 0 ? { scale: 1.2, opacity: 0 } : false}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 300, damping: 20 }}
            className={`relative px-12 py-8 sm:px-24 sm:py-16 rounded-[48px] sm:rounded-[64px] transition-all duration-700 z-10 border-2 ${isRunning ? 'bg-white/0 border-sky-400/10 scale-110 shadow-[0_0_100px_rgba(56,189,248,0.1)]' : 'bg-white shadow-[0_24px_48px_-12px_rgba(0,0,0,0.06)] border-transparent'}`}
          >
            <span 
              aria-label={`Tempo impostato: ${formatTime(setTime)}`}
              className={`text-[6.5rem] sm:text-[14rem] font-mono tracking-tighter leading-none tabular-nums transition-all duration-1000 font-thin ${isRunning ? 'text-sky-400/20 drop-shadow-[0_0_15px_rgba(56,189,248,0.1)]' : 'text-slate-800'}`}
            >
              {formatTime(setTime)}
            </span>
          </motion.div>
        </div>

        {/* Adjuster Wheel (Matching the drawing exactly) */}
        <AnimatePresence>
          {!isRunning && (
            <div className="flex flex-col items-center gap-8">
              <motion.div 
                initial={{ opacity: 0, scale: 0.8, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.8, y: 40 }}
                className="w-64 h-64 sm:w-80 sm:h-80 rounded-full flex flex-col overflow-hidden shadow-[0_32px_80px_-16px_rgba(14,165,233,0.18)] z-20 border-8 border-white bg-white relative"
              >
                {/* Horizontal Divider Line from Drawing */}
                <div className="absolute top-1/2 left-0 w-full h-[2px] bg-sky-50 z-10" />

                {/* Top Segment (+30s) */}
                <button 
                  onClick={() => adjustTime(30)} 
                  aria-label="Aggiungi 30 secondi"
                  className="h-1/2 w-full flex flex-col items-center justify-center bg-white hover:bg-sky-50 text-sky-500 active:bg-sky-100 transition-all group px-4"
                >
                  <ChevronUp size={64} strokeWidth={4} className="group-active:-translate-y-2 transition-transform text-sky-600" />
                  <span className="text-3xl sm:text-4xl font-black tracking-tighter text-sky-500 uppercase -mt-2">+30"</span>
                </button>
                
                {/* Bottom Segment (-30s) */}
                <button 
                  onClick={() => adjustTime(-30)} 
                  aria-label="Togli 30 secondi"
                  className="h-1/2 w-full flex flex-col items-center justify-center bg-white hover:bg-sky-50 text-sky-400 active:bg-sky-100 transition-all group px-4"
                >
                  <span className="text-3xl sm:text-4xl font-black tracking-tighter text-sky-500 uppercase -mb-2">-30"</span>
                  <ChevronDown size={64} strokeWidth={4} className="group-active:translate-y-2 transition-transform text-sky-600" />
                </button>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>

      {/* FOOTER: Controls - Dynamic Spacing */}
      <div className={`w-full max-w-xl grid grid-cols-4 gap-4 px-6 mb-12 sm:mb-24 z-50 items-center transition-all duration-700 ${isRunning ? 'translate-y-8 sm:translate-y-4' : 'translate-y-0'}`}>
        
        {/* RESET Button */}
        <button
          onClick={handleReset}
          aria-label="Resetta tempo"
          className={`h-16 w-16 mx-auto rounded-[28px] flex items-center justify-center transition-all active:scale-90 ${
            isRunning ? 'bg-zinc-900/50 text-zinc-900 border-zinc-900' : 'bg-white text-rose-200 shadow-md border border-rose-50'
          }`}
        >
          <RotateCcw size={28} />
        </button>

        {/* PRIMARY Action Group (Play & Stop) */}
        <div className="col-span-2 flex gap-3 sm:gap-6 relative">
          <AnimatePresence>
            {isRunning && (
              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: [0.1, 0.3, 0.1], scale: [1, 1.2, 1] }}
                transition={{ repeat: Infinity, duration: 1.5 }}
                className="absolute inset-0 -m-4 bg-sky-400/20 blur-2xl rounded-[44px] pointer-events-none z-0"
              />
            )}
          </AnimatePresence>

          <button
            onClick={handleToggleTimer}
            aria-label={isRunning ? "Pausa" : "Inizia"}
            className={`flex-1 h-24 sm:h-28 rounded-[36px] sm:rounded-[44px] flex items-center justify-center transition-all active:scale-95 shadow-2xl relative overflow-hidden z-10 ${
              isDone ? 'bg-rose-500 text-white' : isRunning ? 'bg-sky-500 text-white shadow-sky-500/30' : 'bg-sky-600 text-white'
            }`}
          >
            <AnimatePresence mode="wait">
              {isDone ? (
                <motion.div key="done" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="flex flex-col items-center gap-1">
                   <RotateCcw size={36} />
                   <span className="text-[8px] font-bold uppercase tracking-widest">Ancora</span>
                </motion.div>
              ) : isRunning ? (
                <motion.div key="pause" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
                  <Pause size={40} fill="white" />
                </motion.div>
              ) : (
                <motion.div key="play" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
                  <Play size={48} fill="white" className="ml-1" />
                </motion.div>
              )}
            </AnimatePresence>
          </button>

          <button
            onClick={handleStop}
            aria-label="Ferma"
            className={`flex-1 h-24 sm:h-28 rounded-[36px] sm:rounded-[44px] flex items-center justify-center transition-all active:scale-95 bg-white shadow-xl border-b-4 border-slate-100 ${
              isRunning || isDone ? 'text-sky-400 border-sky-100' : 'text-slate-200'
            }`}
          >
             <Square size={36} fill={isRunning || isDone ? "#38bdf8" : "currentColor"} />
          </button>
        </div>
        
        {/* RESTART Button (Double Arrows) */}
        <button
          onClick={handleRestart}
          aria-label="Ricomincia sessione"
          className={`h-16 w-16 mx-auto rounded-[28px] flex items-center justify-center transition-all active:scale-90 ${
            isRunning ? 'bg-zinc-900 text-sky-400 border border-sky-900/30' : 'bg-white text-sky-200 shadow-md border border-sky-50'
          }`}
        >
          <ChevronsLeft size={36} strokeWidth={isRunning ? 2.5 : 2} />
        </button>
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@100;300;500&display=swap');
        
        body {
          overflow: hidden;
          margin: 0;
          padding: 0;
          background-color: #000;
          touch-action: manipulation;
        }

        * {
          -webkit-tap-highlight-color: transparent;
        }

        @keyframes flutter {
          0%, 100% { opacity: 0.1; }
          50% { opacity: 0.4; }
        }
      `}} />
    </div>
  );
}
