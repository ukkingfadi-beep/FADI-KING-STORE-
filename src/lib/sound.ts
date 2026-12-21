const MUTE_KEY = 'fkmd_sound_muted';

let audioCtx: AudioContext | null = null;
let mutedState =
  typeof window !== 'undefined' ? window.localStorage.getItem(MUTE_KEY) === 'true' : false;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctor) {
      audioCtx = new Ctor();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSoundMuted(): boolean {
  return mutedState;
}

export function setSoundMuted(next: boolean): void {
  mutedState = next;
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(MUTE_KEY, next ? 'true' : 'false');
  }
}

/**
 * Synthesizes a subtle, low-volume tactile "tik-tik" click tone via Web Audio API.
 */
export function playTikSound(): void {
  if (mutedState) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1650, now);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.018);

    filter.type = 'highpass';
    filter.frequency.setValueAtTime(600, now);

    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.025);
  } catch {
    // Ignore audio context restrictions
  }
}

export function unlockAudio(): void {
  if (typeof window === 'undefined') return;
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  } catch {
    // Ignore audio context restrictions
  }
}

/**
 * Plays a clear, crisp luxury notification chime + gentle vibration
 * when an admin message, broadcast, or deposit alert arrives.
 */
export function playAlertChime(highPriority = false): void {
  if (mutedState) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(highPriority ? [120, 55, 140] : [90, 45, 90]);
    }
  } catch {
    // Ignore unsupported vibration API
  }

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = highPriority
      ? [783.99, 1046.5, 1318.51, 1567.98]
      : [659.25, 987.77, 1318.51];

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.085;
      const osc = ctx.createOscillator();
      const harmonic = ctx.createOscillator();
      const gain = ctx.createGain();
      const hGain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      harmonic.type = 'triangle';
      harmonic.frequency.setValueAtTime(freq * 2, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(highPriority ? 0.16 : 0.13, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);

      hGain.gain.setValueAtTime(0.0001, start);
      hGain.gain.linearRampToValueAtTime(highPriority ? 0.045 : 0.032, start + 0.012);
      hGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.2);

      osc.connect(gain);
      harmonic.connect(hGain);
      gain.connect(ctx.destination);
      hGain.connect(ctx.destination);

      osc.start(start);
      harmonic.start(start);
      osc.stop(start + 0.46);
      harmonic.stop(start + 0.24);
    });
  } catch {
    // Ignore audio context restrictions
  }
}

/**
 * Plays a distinct crisp two-tone chime when an incoming community chat message arrives.
 */
export function playChatMessageTone(): void {
  if (mutedState) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.06, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.18);
    });
  } catch {
    // Ignore audio context restrictions
  }
}

