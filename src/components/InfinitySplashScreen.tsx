import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';

interface InfinitySplashScreenProps {
  brandName?: string;
}

const ANON_MASK_URL = '/assets/aistudio/splash_anon_mask.jpg';
const ANON_GLITCH_URL = '/assets/aistudio/splash_anon_glitch.jpg';

const MATRIX_GLYPHS = [
  { char: 'A', top: '12%', left: '11%', red: false, delay: 0.1 },
  { char: '7', top: '18%', left: '84%', red: true, delay: 0.35 },
  { char: 'K', top: '26%', left: '19%', red: false, delay: 0.2 },
  { char: '0', top: '31%', left: '78%', red: false, delay: 0.5 },
  { char: 'X', top: '44%', left: '8%', red: true, delay: 0.28 },
  { char: '4', top: '52%', left: '89%', red: false, delay: 0.15 },
  { char: 'R', top: '64%', left: '14%', red: false, delay: 0.42 },
  { char: '9', top: '68%', left: '82%', red: true, delay: 0.3 },
  { char: 'F', top: '79%', left: '22%', red: false, delay: 0.55 },
  { char: 'N', top: '83%', left: '74%', red: false, delay: 0.22 },
  { char: '2', top: '14%', left: '54%', red: true, delay: 0.48 },
  { char: 'M', top: '74%', left: '46%', red: false, delay: 0.18 },
];

export const InfinitySplashScreen: React.FC<InfinitySplashScreenProps> = ({
  brandName = 'FADI KING STORE',
}) => {
  const [progress, setProgress] = useState(0);
  const [glitchPhase, setGlitchPhase] = useState(false);

  useEffect(() => {
    const start = performance.now();
    const duration = 1950;
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const pct = Math.min(100, Math.round((elapsed / duration) * 100));
      setProgress(pct);
      if (elapsed >= 780) {
        setGlitchPhase(true);
      }
      if (elapsed < duration) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const statusText =
    progress < 32
      ? 'INITIALIZING SYSTEM'
      : progress < 68
      ? 'LOADING VIP TOOLKIT'
      : progress < 96
      ? 'SYNCING STOREFRONT'
      : 'ACCESS GRANTED';

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.03 }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      role="status"
      aria-live="polite"
      aria-label={`Loading ${brandName}`}
      className="fixed inset-0 z-[100] bg-[#060609] flex flex-col items-center justify-center overflow-hidden select-none"
    >
      {/* Layer 1: Clean pixelated hacker mask (Phase 1) */}
      <motion.img
        src={ANON_MASK_URL}
        alt=""
        aria-hidden="true"
        decoding="async"
        initial={{ scale: 1.08, opacity: 0.25 }}
        animate={{
          scale: glitchPhase ? 1.03 : 1.0,
          opacity: glitchPhase ? 0.18 : 0.92,
        }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center"
      />

      {/* Layer 2: Crimson shattered glitch mask (Phase 2) */}
      <motion.img
        src={ANON_GLITCH_URL}
        alt=""
        aria-hidden="true"
        decoding="async"
        initial={{ opacity: 0, scale: 1.12 }}
        animate={{
          opacity: glitchPhase ? 0.92 : 0,
          scale: glitchPhase ? 1.02 : 1.1,
        }}
        transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
        className={`pointer-events-none absolute inset-0 w-full h-full object-cover object-center ${
          glitchPhase ? 'animate-anon-glitch-shift' : ''
        }`}
      />

      {/* Layer 3: Subtle crimson core glow + deep cinematic vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_46%,rgba(225,29,46,0.16)_0%,rgba(6,6,9,0.52)_52%,rgba(4,4,7,0.92)_100%)]"
      />

      {/* Layer 4: Fine CRT scanlines + sweeping laser scanline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.14] bg-[repeating-linear-gradient(0deg,transparent,transparent_2px,rgba(255,255,255,0.22)_3px)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#EF4444]/85 to-transparent shadow-[0_0_16px_rgba(239,68,68,0.9)] animate-anon-scanline-sweep"
      />

      {/* Layer 5: Floating matrix code glyphs & crimson pixel dots */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {MATRIX_GLYPHS.map((g, idx) => (
          <motion.span
            key={idx}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: [0.15, 0.72, 0.2], y: [-4, 4, -4] }}
            transition={{
              duration: 1.8,
              delay: g.delay,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            style={{ top: g.top, left: g.left }}
            className={`absolute font-mono text-[10px] sm:text-xs font-bold tracking-widest ${
              g.red
                ? 'text-[#EF4444] drop-shadow-[0_0_6px_rgba(239,68,68,0.8)]'
                : 'text-slate-200/75'
            }`}
          >
            {g.char}
          </motion.span>
        ))}

        {/* Horizontal glitch slice bars */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: glitchPhase ? [0, 0.85, 0, 0.5, 0] : 0 }}
          transition={{ duration: 0.9, repeat: Infinity, repeatDelay: 0.25 }}
          className="absolute top-[36%] left-[8%] w-[34%] h-[2px] bg-[#EF4444]/80 shadow-[0_0_8px_rgba(239,68,68,0.9)]"
        />
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: glitchPhase ? [0, 0.7, 0, 0.4, 0] : 0 }}
          transition={{ duration: 0.8, delay: 0.2, repeat: Infinity, repeatDelay: 0.35 }}
          className="absolute top-[58%] right-[10%] w-[28%] h-[1.5px] bg-white/75"
        />
      </div>

      {/* Layer 6: Minimal cyber targeting corner brackets */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-5 sm:inset-8 max-w-[440px] mx-auto">
        <span className="absolute top-0 left-0 w-5 h-5 border-t-[1.5px] border-l-[1.5px] border-[#EF4444]/85" />
        <span className="absolute top-0 right-0 w-5 h-5 border-t-[1.5px] border-r-[1.5px] border-white/55" />
        <span className="absolute bottom-0 left-0 w-5 h-5 border-b-[1.5px] border-l-[1.5px] border-white/55" />
        <span className="absolute bottom-0 right-0 w-5 h-5 border-b-[1.5px] border-r-[1.5px] border-[#EF4444]/85" />
      </div>

      {/* Center Brand Glitch Lockup & Progress Bar */}
      <div className="relative z-10 w-full max-w-[340px] px-6 flex flex-col items-center text-center mt-8">
        {/* Small crimson eyebrow crosshair tag */}
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="flex items-center gap-2 mb-2.5"
        >
          <span className="w-6 h-[1px] bg-[#EF4444]/85" />
          <span className="font-mono text-[9.5px] font-bold tracking-[0.28em] text-[#F87171] uppercase">
            VIP ACCESS
          </span>
          <span className="w-6 h-[1px] bg-[#EF4444]/85" />
        </motion.div>

        {/* RGB-Split Glitch Title */}
        <div className="relative inline-block">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 font-display italic font-black text-[26px] sm:text-[31px] tracking-[0.1em] uppercase text-[#EF4444] animate-anon-glitch-text-red whitespace-nowrap"
          >
            {brandName}
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 font-display italic font-black text-[26px] sm:text-[31px] tracking-[0.1em] uppercase text-cyan-300 animate-anon-glitch-text-cyan whitespace-nowrap"
          >
            {brandName}
          </span>
          <motion.h1
            initial={{ opacity: 0, scale: 0.94, letterSpacing: '0.2em' }}
            animate={{ opacity: 1, scale: 1, letterSpacing: '0.1em' }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="relative font-display italic font-black text-[26px] sm:text-[31px] uppercase text-white drop-shadow-[0_2px_18px_rgba(0,0,0,0.95)] whitespace-nowrap"
          >
            {brandName}
          </motion.h1>
        </div>

        <p className="mt-1.5 font-mono text-[9px] sm:text-[10px] tracking-[0.26em] uppercase text-slate-300/90 drop-shadow-[0_1px_8px_rgba(0,0,0,0.9)]">
          THE ULTIMATE VIP DIGITAL STORE
        </p>

        {/* Thin Crimson Cyber Loading Bar */}
        <div className="mt-7 w-full max-w-[230px]">
          <div className="flex items-center justify-between font-mono text-[9px] tracking-[0.16em] text-slate-300/90 mb-1.5">
            <span className="inline-flex items-center gap-1">
              <span>{statusText}</span>
              <span className="inline-block w-[4px] h-[9px] bg-[#EF4444] animate-anon-blink-cursor" />
            </span>
            <span className="font-bold text-[#F87171] tabular-nums">{progress}%</span>
          </div>
          <div className="relative h-[3px] w-full rounded-full bg-white/15 overflow-hidden">
            <motion.div
              style={{ width: `${progress}%` }}
              className="h-full rounded-full bg-gradient-to-r from-[#991B1B] via-[#EF4444] to-[#FCA5A5] shadow-[0_0_12px_rgba(239,68,68,0.95)] transition-[width] duration-75"
            />
          </div>
        </div>
      </div>
    </motion.div>
  );
};
