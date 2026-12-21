import React, { useEffect, useState } from 'react';
import { Loader2, Minimize2, X } from 'lucide-react';
import { resolveMediaUrl } from '../lib/firebase';
import {
  extractGoogleDriveFileId,
  toGoogleDriveEmbedUrl,
  toGoogleDriveProxyUrl,
} from '../lib/driveVideo';

export function useResolvedMediaUrl(rawUrl?: string): {
  resolvedUrl: string;
  resolving: boolean;
} {
  const [resolvedUrl, setResolvedUrl] = useState<string>(() =>
    rawUrl && !rawUrl.startsWith('fkmd-media://') ? rawUrl : ''
  );
  const [resolving, setResolving] = useState<boolean>(() =>
    Boolean(rawUrl && rawUrl.startsWith('fkmd-media://'))
  );

  useEffect(() => {
    if (!rawUrl) {
      setResolvedUrl('');
      setResolving(false);
      return;
    }
    if (!rawUrl.startsWith('fkmd-media://')) {
      setResolvedUrl(rawUrl);
      setResolving(false);
      return;
    }

    let cancelled = false;
    setResolving(true);
    resolveMediaUrl(rawUrl)
      .then((out) => {
        if (!cancelled) {
          setResolvedUrl(out);
          setResolving(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setResolvedUrl('');
          setResolving(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [rawUrl]);

  return { resolvedUrl, resolving };
}

export const ResolvedVideo: React.FC<
  React.VideoHTMLAttributes<HTMLVideoElement> & { rawSrc?: string }
> = ({ rawSrc, src, className = '', onError, ...rest }) => {
  const target = rawSrc ?? src;
  const driveFileId = extractGoogleDriveFileId(target || '');
  const { resolvedUrl, resolving } = useResolvedMediaUrl(
    driveFileId ? undefined : target
  );
  const [useDriveEmbed, setUseDriveEmbed] = useState(false);

  useEffect(() => {
    setUseDriveEmbed(false);
  }, [target]);

  if (resolving && !driveFileId) {
    return (
      <div className={`flex items-center justify-center bg-slate-900 text-slate-300 ${className}`}>
        <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
      </div>
    );
  }

  if (driveFileId && useDriveEmbed) {
    return (
      <iframe
        src={toGoogleDriveEmbedUrl(driveFileId)}
        title="Video player"
        allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
        allowFullScreen
        referrerPolicy="no-referrer-when-downgrade"
        className={`${className} border-0 bg-black`}
      />
    );
  }

  const finalSrc = driveFileId ? toGoogleDriveProxyUrl(driveFileId) : resolvedUrl;
  if (!finalSrc) {
    return null;
  }

  return (
    <video
      src={finalSrc}
      className={className}
      onError={(e) => {
        if (driveFileId && rest.controls && !useDriveEmbed) {
          setUseDriveEmbed(true);
          return;
        }
        onError?.(e);
      }}
      {...rest}
    />
  );
};

export const ResolvedImage: React.FC<
  React.ImgHTMLAttributes<HTMLImageElement> & { rawSrc?: string }
> = ({ rawSrc, src, className = '', onError, ...rest }) => {
  const target = rawSrc ?? src;
  const { resolvedUrl, resolving } = useResolvedMediaUrl(target);

  useEffect(() => {
    if (!resolving && target && !resolvedUrl && onError) {
      onError({} as React.SyntheticEvent<HTMLImageElement>);
    }
  }, [resolving, target, resolvedUrl, onError]);

  if (resolving) {
    return (
      <div className={`flex items-center justify-center bg-slate-100 dark:bg-slate-900 ${className}`}>
        <Loader2 className="w-5 h-5 animate-spin text-blue-500" />
      </div>
    );
  }

  if (!resolvedUrl) {
    return null;
  }

  return (
    <img
      src={resolvedUrl}
      loading="lazy"
      decoding="async"
      className={className}
      onError={onError}
      {...rest}
    />
  );
};

export const ResolvedAudio: React.FC<
  React.AudioHTMLAttributes<HTMLAudioElement> & { rawSrc?: string }
> = ({ rawSrc, src, ...rest }) => {
  const target = rawSrc ?? src;
  const { resolvedUrl } = useResolvedMediaUrl(target);
  if (!resolvedUrl) return null;
  return <audio src={resolvedUrl} {...rest} />;
};

interface FullscreenMediaViewerProps {
  open: boolean;
  src: string;
  type: 'image' | 'video';
  title?: string;
  onClose: () => void;
}

export const FullscreenMediaViewer: React.FC<FullscreenMediaViewerProps> = ({
  open,
  src,
  type,
  title,
  onClose,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !src) return null;

  return (
    <div
      className="fixed inset-0 z-[95] w-screen h-[100dvh] bg-black flex flex-col select-none"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="shrink-0 px-4 py-3 flex items-center justify-between gap-3 bg-gradient-to-b from-black/90 to-black/40 border-b border-white/10">
        <div className="min-w-0">
          <div className="text-xs font-bold text-white truncate">
            {title || 'Full Screen View'}
          </div>
          <div className="text-[10px] text-blue-400 font-semibold uppercase tracking-wider">
            Full Screen · Full View
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold flex items-center gap-1.5 active:scale-95"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            Exit Full Screen
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close full screen"
            className="h-9 w-9 rounded-xl bg-white/10 hover:bg-rose-600 text-white flex items-center justify-center active:scale-95"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 w-full flex items-center justify-center p-1 sm:p-4 overflow-hidden bg-black">
        {type === 'video' ? (
          <ResolvedVideo
            src={src}
            controls
            autoPlay
            playsInline
            preload="metadata"
            className="w-full h-full max-w-full max-h-full object-contain"
          />
        ) : (
          <ResolvedImage
            src={src}
            alt={title || 'Full screen preview'}
            referrerPolicy="no-referrer"
            className="w-full h-full max-w-full max-h-full object-contain"
          />
        )}
      </div>
    </div>
  );
};
