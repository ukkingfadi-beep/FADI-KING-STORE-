import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { RotateCcw, Volume2, VolumeX } from 'lucide-react';

interface WelcomeVoiceButtonProps {
  /** Becomes true right after the splash/loading screen finishes and the store is revealed */
  readyToPlay: boolean;
  /** Shared storefront mute state */
  soundMuted: boolean;
  /** Hide on admin panel or full-screen blockers */
  hidden?: boolean;
  onSetSoundMuted: (muted: boolean) => void;
}

const WELCOME_VOICE_ENDPOINT = '/api/welcome-voice';

type VoiceStatus = 'idle' | 'loading' | 'ready' | 'playing' | 'paused' | 'unconfigured' | 'error';

export const WelcomeVoiceButton: React.FC<WelcomeVoiceButtonProps> = ({
  readyToPlay,
  soundMuted,
  hidden = false,
  onSetSoundMuted,
}) => {
  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [awaitingGesture, setAwaitingGesture] = useState(false);
  const [hintText, setHintText] = useState<string | null>(null);
  const [spinKey, setSpinKey] = useState(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const hasPlayedOnceRef = useRef(false);
  const fetchPromiseRef = useRef<Promise<HTMLAudioElement | null> | null>(null);
  const soundMutedRef = useRef(soundMuted);
  const readyToPlayRef = useRef(readyToPlay);
  const hintTimerRef = useRef<number | null>(null);
  const pendingGestureRef = useRef(false);

  soundMutedRef.current = soundMuted;
  readyToPlayRef.current = readyToPlay;

  const showHint = useCallback((text: string) => {
    setHintText(text);
    if (hintTimerRef.current) {
      window.clearTimeout(hintTimerRef.current);
    }
    hintTimerRef.current = window.setTimeout(() => {
      setHintText(null);
      hintTimerRef.current = null;
    }, 3200);
  }, []);

  const cleanupAudioListeners = useCallback((el: HTMLAudioElement | null) => {
    if (!el) return;
    el.onplay = null;
    el.onpause = null;
    el.onended = null;
    el.onerror = null;
  }, []);

  const fetchWelcomeAudio = useCallback(
    async (forceRetry = false): Promise<HTMLAudioElement | null> => {
      if (audioRef.current && !forceRetry) {
        return audioRef.current;
      }
      if (fetchPromiseRef.current && !forceRetry) {
        return fetchPromiseRef.current;
      }

      const promise = (async () => {
        setStatus('loading');
        try {
          const response = await fetch(WELCOME_VOICE_ENDPOINT, {
            method: 'GET',
            headers: { Accept: 'audio/mpeg, application/json' },
          });

          const contentType = (response.headers.get('content-type') || '').toLowerCase();
          if (!response.ok || !contentType.startsWith('audio/')) {
            let errorMsg = 'Voice unavailable right now.';
            let errorCode = '';
            let isUnconfigured = response.status === 503;
            try {
              const rawText = await response.text();
              if (rawText) {
                const parsed = JSON.parse(rawText) as {
                  configured?: boolean;
                  errorCode?: string;
                  error?: string;
                };
                if (parsed.configured === false) isUnconfigured = true;
                if (typeof parsed.errorCode === 'string') errorCode = parsed.errorCode;
                if (typeof parsed.error === 'string' && parsed.error.trim()) {
                  errorMsg = parsed.error.trim();
                }
              }
            } catch {
              // ignore non-JSON body
            }
            setStatus(isUnconfigured ? 'unconfigured' : 'error');
            if (forceRetry) {
              if (isUnconfigured) {
                showHint('Add ELEVENLABS_API_KEY in Secrets to enable voice');
              } else if (errorCode === 'missing_permissions') {
                showHint('Enable Text to Speech permission on your ElevenLabs key');
              } else if (errorCode === 'unusual_activity') {
                showHint('ElevenLabs blocked free-tier request from cloud server');
              } else if (errorCode === 'quota_exceeded') {
                showHint('ElevenLabs credits exhausted — top up to play voice');
              } else if (response.status === 401 || errorCode === 'invalid_api_key') {
                showHint('Invalid ELEVENLABS_API_KEY — check your secret key');
              } else {
                showHint(errorMsg);
              }
            }
            return null;
          }

          const blob = await response.blob();
          if (!blob.size) {
            setStatus('error');
            return null;
          }

          if (audioRef.current) {
            audioRef.current.pause();
            cleanupAudioListeners(audioRef.current);
          }
          if (objectUrlRef.current) {
            URL.revokeObjectURL(objectUrlRef.current);
          }

          const url = URL.createObjectURL(blob);
          objectUrlRef.current = url;
          const audio = new Audio(url);
          audio.preload = 'auto';
          audio.volume = 0.95;

          audio.onplay = () => {
            setStatus('playing');
            setAwaitingGesture(false);
            pendingGestureRef.current = false;
            hasPlayedOnceRef.current = true;
          };
          audio.onpause = () => {
            if (!audio.ended) {
              setStatus('paused');
            }
          };
          audio.onended = () => {
            setStatus('ready');
          };
          audio.onerror = () => {
            setStatus('error');
          };

          audioRef.current = audio;
          setStatus('ready');
          return audio;
        } catch {
          setStatus('error');
          if (forceRetry) {
            showHint('Could not load welcome voice');
          }
          return null;
        } finally {
          fetchPromiseRef.current = null;
        }
      })();

      fetchPromiseRef.current = promise;
      return promise;
    },
    [cleanupAudioListeners, showHint]
  );

  const attemptPlay = useCallback(
    async (audio: HTMLAudioElement, fromStart = false): Promise<boolean> => {
      if (soundMutedRef.current) {
        return false;
      }
      try {
        if (fromStart) {
          audio.currentTime = 0;
        }
        audio.muted = false;
        await audio.play();
        pendingGestureRef.current = false;
        setAwaitingGesture(false);
        return true;
      } catch (err) {
        const isAutoplayBlocked =
          err instanceof Error && (err.name === 'NotAllowedError' || err.name === 'AbortError');
        if (isAutoplayBlocked) {
          pendingGestureRef.current = true;
          setAwaitingGesture(true);
        }
        return false;
      }
    },
    []
  );

  // Preload welcome voice audio immediately on mount so it is ready when splash finishes
  useEffect(() => {
    void fetchWelcomeAudio(false);
    return () => {
      if (hintTimerRef.current) {
        window.clearTimeout(hintTimerRef.current);
      }
      if (audioRef.current) {
        audioRef.current.pause();
        cleanupAudioListeners(audioRef.current);
        audioRef.current = null;
      }
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, [cleanupAudioListeners, fetchWelcomeAudio]);

  // Auto-play right after splash/loading screen reveals the main website
  useEffect(() => {
    if (!readyToPlay || hasPlayedOnceRef.current || soundMutedRef.current) return;

    let cancelled = false;
    const run = async () => {
      const audio = audioRef.current || (await fetchWelcomeAudio(false));
      if (cancelled || !audio || hasPlayedOnceRef.current || soundMutedRef.current) return;
      await attemptPlay(audio, true);
    };

    // Slight settle beat so the splash fade reveals smoothly as Bella greets the visitor
    const timer = window.setTimeout(() => {
      void run();
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [attemptPlay, fetchWelcomeAudio, readyToPlay]);

  // Graceful browser autoplay fallback: play on the user's very first tap/click/key press
  useEffect(() => {
    if (!awaitingGesture) return;

    const handleFirstGesture = (ev: Event) => {
      if (!pendingGestureRef.current || hasPlayedOnceRef.current || soundMutedRef.current) {
        pendingGestureRef.current = false;
        setAwaitingGesture(false);
        return;
      }
      // Do not trigger autoplay if the user's very first tap was inside our floating mute control
      const target = ev.target as Node | null;
      if (target && containerRef.current?.contains(target)) {
        return;
      }
      const audio = audioRef.current;
      if (!audio) return;
      void attemptPlay(audio, true);
    };

    window.addEventListener('pointerdown', handleFirstGesture, { capture: true, passive: true });
    window.addEventListener('touchstart', handleFirstGesture, { capture: true, passive: true });
    window.addEventListener('keydown', handleFirstGesture, { capture: true });

    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture, { capture: true });
      window.removeEventListener('touchstart', handleFirstGesture, { capture: true });
      window.removeEventListener('keydown', handleFirstGesture, { capture: true });
    };
  }, [attemptPlay, awaitingGesture]);

  // Sync pause when mute is toggled from elsewhere (e.g. Header or Settings)
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = soundMuted;
    if (soundMuted && !audio.paused) {
      audio.pause();
    }
  }, [soundMuted]);

  const handleToggleMute = async () => {
    const nextMuted = !soundMuted;
    onSetSoundMuted(nextMuted);
    soundMutedRef.current = nextMuted;

    if (nextMuted) {
      pendingGestureRef.current = false;
      setAwaitingGesture(false);
      if (audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
      }
      return;
    }

    // Unmuting: play or resume welcome voice immediately
    const audio = audioRef.current || (await fetchWelcomeAudio(true));
    if (!audio) return;
    const fromStart = !hasPlayedOnceRef.current || audio.ended;
    await attemptPlay(audio, fromStart);
  };

  const handleReplay = async () => {
    setSpinKey((k) => k + 1);
    if (soundMutedRef.current) {
      onSetSoundMuted(false);
      soundMutedRef.current = false;
    }
    const audio = audioRef.current || (await fetchWelcomeAudio(true));
    if (!audio) return;
    await attemptPlay(audio, true);
  };

  const isPlaying = status === 'playing' && !soundMuted;

  return (
    <AnimatePresence>
      {readyToPlay && !hidden && (
        <motion.div
          ref={containerRef}
          initial={{ opacity: 0, y: 14, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.9 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="fixed bottom-[94px] left-1/2 -translate-x-1/2 w-full max-w-[440px] z-[38] pointer-events-none px-3 flex flex-col items-end gap-1.5"
        >
          <AnimatePresence>
            {hintText && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.95 }}
                transition={{ duration: 0.18 }}
                className="pointer-events-auto max-w-[230px] rounded-xl bg-[#0C0918]/95 border border-[#F8D264]/45 px-2.5 py-1.5 text-[10px] font-semibold text-[#FEF08A] shadow-[0_6px_20px_rgba(0,0,0,0.7)] leading-snug text-right"
              >
                {hintText}
              </motion.div>
            )}
          </AnimatePresence>

          <div
            className={`pointer-events-auto inline-flex items-center h-9 rounded-full p-0.5 bg-[#090813]/92 border transition-all duration-200 ${
              isPlaying
                ? 'border-[#F8D264]/80 shadow-[0_6px_24px_rgba(0,0,0,0.7),0_0_16px_rgba(248,210,100,0.38)]'
                : awaitingGesture && !soundMuted
                ? 'border-[#F8D264]/65 shadow-[0_6px_20px_rgba(0,0,0,0.65),0_0_12px_rgba(168,85,247,0.35)]'
                : 'border-[#F8D264]/35 shadow-[0_6px_20px_rgba(0,0,0,0.65)]'
            }`}
          >
            {/* Primary Mute / Unmute Button */}
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={soundMuted ? 'Unmute welcome voice' : 'Mute welcome voice'}
              title={soundMuted ? 'Unmute voice' : isPlaying ? 'Mute voice' : 'Voice ready'}
              className="relative w-8 h-8 rounded-full flex items-center justify-center transition-transform active:scale-90 cursor-pointer"
            >
              {isPlaying ? (
                <span className="flex items-end gap-[2px] h-3.5" aria-hidden="true">
                  <motion.span
                    animate={{ height: ['35%', '100%', '45%'] }}
                    transition={{ duration: 0.65, repeat: Infinity, ease: 'easeInOut' }}
                    className="w-[2.5px] rounded-full bg-[#FFE066]"
                  />
                  <motion.span
                    animate={{ height: ['90%', '30%', '100%'] }}
                    transition={{ duration: 0.55, repeat: Infinity, ease: 'easeInOut', delay: 0.1 }}
                    className="w-[2.5px] rounded-full bg-[#F5C542]"
                  />
                  <motion.span
                    animate={{ height: ['45%', '85%', '35%'] }}
                    transition={{ duration: 0.7, repeat: Infinity, ease: 'easeInOut', delay: 0.2 }}
                    className="w-[2.5px] rounded-full bg-[#FEF08A]"
                  />
                </span>
              ) : soundMuted ? (
                <VolumeX className="w-4 h-4 text-slate-400" />
              ) : (
                <>
                  <Volume2 className="w-4 h-4 text-[#FFE066]" />
                  {awaitingGesture && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full border border-[#F8D264]/65 animate-ping pointer-events-none"
                    />
                  )}
                </>
              )}
            </button>

            <span aria-hidden="true" className="w-px h-4 bg-[#F8D264]/20 mx-0.5" />

            {/* Minimal Replay Button */}
            <button
              type="button"
              onClick={handleReplay}
              aria-label="Replay welcome voice"
              title="Replay welcome voice"
              className="w-8 h-8 rounded-full flex items-center justify-center text-[#F8D264]/85 hover:text-[#FFF1B8] transition-transform active:scale-90 cursor-pointer"
            >
              <motion.span
                key={spinKey}
                initial={{ rotate: spinKey > 0 ? -180 : 0 }}
                animate={{ rotate: 0 }}
                transition={{ duration: 0.35, ease: 'easeOut' }}
                className="flex items-center justify-center"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </motion.span>
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
