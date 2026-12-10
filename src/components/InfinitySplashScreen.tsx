import React, { useEffect, useRef } from 'react';
import { motion } from 'motion/react';

interface InfinitySplashScreenProps {
  brandName?: string;
  logoUrl?: string;
}

interface PathPoint {
  x: number;
  y: number;
}

interface SparkleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
  hue: 'white' | 'cyan' | 'indigo';
}

const LOGICAL_WIDTH = 280;
const LOGICAL_HEIGHT = 120;
const SAMPLE_COUNT = 720;
const INFINITY_PATH_D =
  'M 140 60 C 172 14, 236 14, 236 60 C 236 106, 172 106, 140 60 C 108 14, 44 14, 44 60 C 44 106, 108 106, 140 60 Z';

export const InfinitySplashScreen: React.FC<InfinitySplashScreenProps> = ({
  brandName = 'FADI KING STORE',
  logoUrl,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(LOGICAL_WIDTH * dpr);
    canvas.height = Math.round(LOGICAL_HEIGHT * dpr);

    // Pre-sample uniform arc-length coordinates along the symmetric figure-8 infinity curve
    const svgNs = 'http://www.w3.org/2000/svg';
    const pathEl = document.createElementNS(svgNs, 'path');
    pathEl.setAttribute('d', INFINITY_PATH_D);
    const totalLen = pathEl.getTotalLength();

    const points: PathPoint[] = new Array(SAMPLE_COUNT);
    for (let i = 0; i < SAMPLE_COUNT; i++) {
      const pt = pathEl.getPointAtLength((i / SAMPLE_COUNT) * totalLen);
      points[i] = { x: pt.x, y: pt.y };
    }

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const particles: SparkleParticle[] = [];
    let rafId = 0;
    let lastTime = performance.now();
    // Start slightly into the first right-upper sweep matching the video's iconic pose
    let progress = 0.09;
    const cycleDurationMs = 2150;

    const drawInfinityFrame = (headNorm: number, dtSec: number) => {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

      // 1. Subtle translucent obsidian infinity base track
      ctx.beginPath();
      for (let i = 0; i <= SAMPLE_COUNT; i++) {
        const p = points[i % SAMPLE_COUNT];
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.065)';
      ctx.lineWidth = 5.4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Slight crisp inner bevel highlight along base track
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.04)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // 2. Luminous comet trail (outer neon aura -> electric cyan -> razor pure-white core)
      const trailFraction = 0.36;
      const trailSteps = Math.round(SAMPLE_COUNT * trailFraction);
      const headIdx = Math.floor(headNorm * SAMPLE_COUNT) % SAMPLE_COUNT;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Layer A: Wide Indigo / Electric Blue atmospheric aura
      for (let s = 0; s < trailSteps; s++) {
        const t = s / trailSteps; // 0 at tail tip, 1 at comet head
        const idx0 = (headIdx - trailSteps + s + SAMPLE_COUNT * 2) % SAMPLE_COUNT;
        const idx1 = (idx0 + 1) % SAMPLE_COUNT;
        const p0 = points[idx0];
        const p1 = points[idx1];

        const ease = t * t;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.strokeStyle = `rgba(67, 97, 255, ${(0.34 * ease).toFixed(4)})`;
        ctx.lineWidth = 2.5 + 14.5 * ease;
        ctx.stroke();
      }

      // Layer B: Vibrant Electric Cyan-Blue body
      const cyanSteps = Math.round(trailSteps * 0.88);
      for (let s = 0; s < cyanSteps; s++) {
        const t = s / cyanSteps;
        const idx0 = (headIdx - cyanSteps + s + SAMPLE_COUNT * 2) % SAMPLE_COUNT;
        const idx1 = (idx0 + 1) % SAMPLE_COUNT;
        const p0 = points[idx0];
        const p1 = points[idx1];

        const ease = Math.pow(t, 1.7);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        const r = Math.round(37 + 80 * ease);
        const g = Math.round(99 + 115 * ease);
        const b = 255;
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(0.75 * ease).toFixed(4)})`;
        ctx.lineWidth = 1.0 + 7.0 * ease;
        ctx.stroke();
      }

      // Layer C: Razor-bright pure white tapered leading beam
      const coreSteps = Math.round(trailSteps * 0.62);
      for (let s = 0; s < coreSteps; s++) {
        const t = s / coreSteps;
        const idx0 = (headIdx - coreSteps + s + SAMPLE_COUNT * 2) % SAMPLE_COUNT;
        const idx1 = (idx0 + 1) % SAMPLE_COUNT;
        const p0 = points[idx0];
        const p1 = points[idx1];

        const ease = Math.pow(t, 1.45);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.strokeStyle = `rgba(240, 249, 255, ${(0.96 * ease).toFixed(4)})`;
        ctx.lineWidth = 0.7 + 4.9 * ease;
        ctx.stroke();
      }

      // 3. Intense radiant bloom flare at the comet head
      const headPt = points[headIdx];
      const haloGrad = ctx.createRadialGradient(headPt.x, headPt.y, 0, headPt.x, headPt.y, 26);
      haloGrad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
      haloGrad.addColorStop(0.18, 'rgba(186, 230, 253, 0.75)');
      haloGrad.addColorStop(0.45, 'rgba(59, 130, 246, 0.36)');
      haloGrad.addColorStop(0.75, 'rgba(99, 102, 241, 0.14)');
      haloGrad.addColorStop(1, 'rgba(37, 99, 235, 0)');
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(headPt.x, headPt.y, 26, 0, Math.PI * 2);
      ctx.fill();

      // Solid white hot center dot
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(headPt.x, headPt.y, 3.0, 0, Math.PI * 2);
      ctx.fill();

      // 4. Micro-sparkle stardust drifting cleanly along the tail
      if (!reducedMotion && dtSec > 0) {
        if (Math.random() < 0.72 && particles.length < 28) {
          const offsetBack = Math.floor(Math.random() * coreSteps * 0.75);
          const spawnPt = points[(headIdx - offsetBack + SAMPLE_COUNT * 2) % SAMPLE_COUNT];
          const angle = Math.random() * Math.PI * 2;
          const speed = 4 + Math.random() * 14;
          const huePick = Math.random();
          particles.push({
            x: spawnPt.x + (Math.random() - 0.5) * 4,
            y: spawnPt.y + (Math.random() - 0.5) * 4,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            radius: 0.55 + Math.random() * 1.15,
            life: 0,
            maxLife: 0.35 + Math.random() * 0.45,
            hue: huePick > 0.65 ? 'white' : huePick > 0.25 ? 'cyan' : 'indigo',
          });
        }

        for (let i = particles.length - 1; i >= 0; i--) {
          const sp = particles[i];
          sp.life += dtSec;
          if (sp.life >= sp.maxLife) {
            particles.splice(i, 1);
            continue;
          }
          sp.x += sp.vx * dtSec;
          sp.y += sp.vy * dtSec;
          const alpha = (1 - sp.life / sp.maxLife) * 0.9;
          ctx.fillStyle =
            sp.hue === 'white'
              ? `rgba(255, 255, 255, ${alpha.toFixed(3)})`
              : sp.hue === 'cyan'
              ? `rgba(125, 211, 252, ${alpha.toFixed(3)})`
              : `rgba(129, 140, 248, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.radius * (1 - (sp.life / sp.maxLife) * 0.4), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
      ctx.restore();
    };

    if (reducedMotion) {
      drawInfinityFrame(0.14, 0);
      return;
    }

    const tick = (now: number) => {
      const dtMs = Math.min(40, Math.max(1, now - lastTime));
      lastTime = now;
      progress = (progress + dtMs / cycleDurationMs) % 1;
      drawInfinityFrame(progress, dtMs / 1000);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.02 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      role="status"
      aria-live="polite"
      aria-label={`Loading ${brandName}`}
      className="fixed inset-0 z-[100] bg-[#020307] flex flex-col items-center justify-center overflow-hidden select-none px-6"
    >
      {/* Subtle deep obsidian ambient radial halo behind infinity loop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute w-[340px] h-[200px] rounded-full bg-radial from-blue-600/20 via-indigo-700/8 to-transparent blur-2xl animate-splash-ambient"
      />

      <div className="relative z-10 flex flex-col items-center">
        {/* Neon Infinity Loop Canvas */}
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="w-[240px] h-[103px] sm:w-[280px] sm:h-[120px] block"
        />

        {/* Subtle Loading... caption matching reference video */}
        <span className="mt-1 text-[11px] sm:text-xs font-medium tracking-[0.14em] text-slate-400/85">
          Loading...
        </span>

        {/* Compact multi-color radiant FADI KING STORE title directly beneath */}
        <div className="mt-2.5 flex flex-col items-center gap-1.5">
          {logoUrl && (
            <img
              src={logoUrl}
              alt={brandName}
              className="w-10 h-10 rounded-xl object-cover border border-cyan-300/50 shadow-[0_0_16px_rgba(56,189,248,0.35)] mb-0.5"
            />
          )}
          <div className="h-px w-12 bg-gradient-to-r from-transparent via-cyan-400/50 to-transparent" />
          <span className="font-display font-extrabold text-[11px] sm:text-xs tracking-[0.28em] uppercase bg-clip-text text-transparent animate-brand-color-sweep drop-shadow-[0_0_12px_rgba(56,189,248,0.45)] text-center">
            {brandName}
          </span>
        </div>
      </div>
    </motion.div>
  );
};
