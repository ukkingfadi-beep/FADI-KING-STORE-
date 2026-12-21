import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Send,
  Pin,
  Trash2,
  ShieldCheck,
  VolumeX,
  Ban,
  Users,
  MessageSquare,
  LogIn,
  Smile,
  ImagePlus,
  Video,
  Mic,
  Square,
  Lock,
  Maximize2,
  Crown,
  User as UserIcon,
} from 'lucide-react';
import type { ChatMessage, SiteSettings, UserProfile } from '../types';
import { formatTimeAgo, uploadMediaFile } from '../lib/api';
import {
  adminAdjustUserDoc,
  deleteChatMessageForEveryone,
  hideChatMessageForMe,
  isOwnerEmail,
  sendChatMessage,
  togglePinChatMessage,
} from '../lib/firestoreStore';
import {
  FullscreenMediaViewer,
  ResolvedAudio,
  ResolvedImage,
  ResolvedVideo,
} from './ResolvedMedia';
import vipChatEmptyAlpha from '../assets/images/vip_chat_empty_alpha.png';
import goldSilkBg from '../assets/images/gold_silk_obsidian_bg_1797844748918.jpg';

const QUICK_EMOJIS = ['😀', '😂', '🔥', '🛡️', '💻', '🔑', '✅', '🚀', '⚡', '❤️', '🎉', '🤝'];

interface ChatRoomProps {
  messages: ChatMessage[];
  user: UserProfile | null;
  settings: SiteSettings;
  isAdmin: boolean;
  onlineCount?: number;
  adminUsersMap: Record<string, UserProfile>;
  onOpenAuth: () => void;
  onLocalHideMessage: (id: string) => void;
}

export const ChatRoom: React.FC<ChatRoomProps> = ({
  messages,
  user,
  isAdmin,
  onlineCount = 1,
  adminUsersMap,
  onOpenAuth,
  onLocalHideMessage,
}) => {
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const [error, setError] = useState('');
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [deleteMenuId, setDeleteMenuId] = useState<string | null>(null);
  const [lightboxMedia, setLightboxMedia] = useState<{
    src: string;
    type: 'image' | 'video';
    title: string;
  } | null>(null);

  const [recording, setRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);

  const pinnedMessages = messages.filter((m) => m.is_pinned);
  const isBlocked = Boolean(user?.is_chat_blocked) && !isAdmin;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const sendChatPayload = async (payload: {
    msg_type: 'text' | 'image' | 'video' | 'audio';
    message: string;
    media_url?: string;
  }) => {
    if (!user) {
      onOpenAuth();
      return;
    }
    setError('');
    setSending(true);
    try {
      await sendChatMessage({
        user,
        isAdmin,
        msgType: payload.msg_type,
        message: payload.message,
        mediaUrl: payload.media_url,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    const text = input.trim();
    setInput('');
    setEmojiOpen(false);
    await sendChatPayload({ msg_type: 'text', message: text });
  };

  const handleMediaUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    preferredKind?: 'image' | 'video'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !user) {
      if (!user) onOpenAuth();
      return;
    }
    setError('');
    setUploading(true);
    setUploadProgress(`Preparing ${preferredKind || 'media'}...`);
    try {
      const uploaded = await uploadMediaFile(file, 'chat', {
        preferredKind,
        onProgress: (msg) => setUploadProgress(msg),
      });
      const msgType = uploaded.kind === 'video' ? 'video' : uploaded.kind === 'audio' ? 'audio' : 'image';
      await sendChatPayload({
        msg_type: msgType,
        message: input.trim() || (msgType === 'video' ? 'Shared a video' : 'Shared a photo'),
        media_url: uploaded.url,
      });
      setInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload media.');
    } finally {
      setUploading(false);
      setUploadProgress('');
    }
  };

  const toggleVoiceRecording = async () => {
    if (!user) {
      onOpenAuth();
      return;
    }
    if (recording) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
      return;
    }

    try {
      setError('');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const mime = recorder.mimeType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: mime });
        if (blob.size < 200) return;
        setUploading(true);
        try {
          const uploaded = await uploadMediaFile(blob, 'voice_notes');
          await sendChatPayload({
            msg_type: 'audio',
            message: 'Voice Note',
            media_url: uploaded.url,
          });
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Could not send voice note.');
        } finally {
          setUploading(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setError('Microphone access is required to record voice notes.');
    }
  };

  const handleDeleteForMe = async (id: string) => {
    if (!user) return;
    setDeleteMenuId(null);
    await hideChatMessageForMe(user.id, id);
    onLocalHideMessage(id);
  };

  const handleDeleteForEveryone = async (id: string) => {
    setDeleteMenuId(null);
    await deleteChatMessageForEveryone(id);
  };

  const handlePin = async (msg: ChatMessage) => {
    if (!isAdmin) return;
    await togglePinChatMessage(msg.id, !msg.is_pinned);
  };

  const handleMuteUser = async (userId: string) => {
    const target = adminUsersMap[userId];
    if (!isAdmin || !target) return;
    await adminAdjustUserDoc({ targetUser: target, isMuted: !target.is_muted });
  };

  const handleBlockUserEmail = async (userId: string) => {
    const target = adminUsersMap[userId];
    if (!isAdmin || !target) return;
    await adminAdjustUserDoc({ targetUser: target, isChatBlocked: !target.is_chat_blocked });
  };

  if (isBlocked) {
    return (
      <section className="bg-white dark:bg-[#131224] rounded-3xl border border-rose-200 dark:border-rose-500/40 p-8 sm:p-12 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
          <Lock className="w-7 h-7" />
        </div>
        <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white">
          Chat Access Revoked
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto leading-relaxed">
          Your signup email (<span className="font-mono font-semibold">{user?.email}</span>) has been blocked from the community chat room by an administrator.
        </p>
      </section>
    );
  }

  return (
    <>
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="relative fk-chat-shell-gold rounded-[20px] overflow-hidden flex flex-col h-[calc(100dvh-14.5rem)] min-h-[430px] max-h-[690px]"
      >
        {/* 4K Molten-Gold Live Chat Header */}
        <div className="px-3.5 py-2.5 border-b border-[#F8D264]/60 flex items-center justify-between gap-2.5 bg-gradient-to-r from-[#171207] via-[#090B14] to-[#081226] shrink-0 relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-4 -top-6 w-28 h-20 rounded-full bg-[radial-gradient(circle,rgba(245,197,66,0.22)_0%,transparent_70%)]"
          />
          <div className="relative z-10 flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-full p-[1.5px] bg-gradient-to-br from-[#FFF6C8] via-[#F5C542] to-[#9A640A] shadow-[0_0_16px_rgba(245,197,66,0.55)] shrink-0">
              <div className="w-full h-full rounded-full bg-gradient-to-b from-[#FFEFA2] via-[#F4BE3B] to-[#C58A16] flex items-center justify-center">
                <MessageSquare className="w-5 h-5 text-[#140E02] fill-[#140E02]" />
              </div>
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-black text-[15px] tracking-[0.03em] text-white uppercase truncate leading-tight">
                LIVE{' '}
                <span className="bg-gradient-to-b from-[#FFF3A8] to-[#D49A24] bg-clip-text text-transparent">
                  CHAT
                </span>
              </h2>
              <p className="text-[9.5px] font-semibold text-white/80 truncate mt-0.5">
                Text • Photos • Videos • Voice
              </p>
            </div>
          </div>

          <span className="relative z-10 inline-flex items-center gap-1.5 text-[10px] font-black text-[#140E02] bg-gradient-to-b from-[#FFEFA2] via-[#F4BE3B] to-[#C58A16] border border-[#FFF5C8] px-3 py-1.5 rounded-full tabular-nums shrink-0 shadow-[0_0_16px_rgba(244,190,59,0.5)]">
            <Users className="w-3.5 h-3.5" />
            {Math.max(1, onlineCount)} LIVE
          </span>
        </div>

        {/* Pinned Banner */}
        {pinnedMessages.length > 0 && (
          <div className="px-4 py-2 bg-[#161108] border-b border-[#F5C542]/35 flex items-start gap-2 text-xs text-[#F8E2A3] shrink-0">
            <Pin className="w-3.5 h-3.5 text-[#F4CE74] shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <span className="font-extrabold">Pinned: </span>
              <span className="text-[#F5EFE0]">
                {pinnedMessages[pinnedMessages.length - 1].message}
              </span>
            </div>
          </div>
        )}

        {/* Obsidian & Gold Silk Messages Well */}
        <div className="relative flex-1 overflow-y-auto overscroll-contain p-3 space-y-2.5 bg-[#05060A]">
          <img
            src={goldSilkBg}
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-42"
          />

          {messages.length === 0 && (
            <div className="relative z-10 h-full min-h-[260px] flex flex-col items-center justify-center text-center px-4 py-6">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute w-48 h-48 rounded-full bg-[radial-gradient(circle,rgba(245,197,66,0.22)_0%,transparent_68%)]"
              />
              <motion.img
                src={vipChatEmptyAlpha}
                alt="VIP Live Chat"
                decoding="async"
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                className="relative z-10 w-44 h-40 xs:w-52 xs:h-44 object-contain animate-hero-float transform-gpu"
              />
              <p className="font-display font-black text-sm sm:text-base text-white mt-1 drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
                No messages yet.
              </p>
              <p className="text-xs sm:text-sm font-medium text-white/80 mt-0.5">
                Say hello to the community!
              </p>
              <span
                aria-hidden="true"
                className="mt-2.5 w-28 h-[2px] rounded-full bg-gradient-to-r from-transparent via-[#F8D264] to-transparent opacity-80"
              />
            </div>
          )}

          {messages.map((msg) => {
            const isMine = user && msg.user_id === user.id;
            const canDeleteEveryone = Boolean(isAdmin || isMine);
            const knownUser = adminUsersMap[msg.user_id];
            const resolvedRole: 'owner' | 'admin' | 'user' =
              msg.sender_role === 'owner' || isOwnerEmail(knownUser?.email) || (isMine && user?.is_owner)
                ? 'owner'
                : msg.sender_role === 'admin' || msg.is_admin || knownUser?.role === 'admin'
                ? 'admin'
                : 'user';
            const avatarSrc =
              msg.sender_avatar ||
              (isMine ? user?.avatar_url : undefined) ||
              knownUser?.avatar_url ||
              '';

            return (
              <div
                key={msg.id}
                className={`relative z-10 flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <div className="flex items-center gap-1.5 mb-1 px-1 flex-wrap">
                  {avatarSrc ? (
                    <img
                      src={avatarSrc}
                      alt={msg.username}
                      className="w-5 h-5 rounded-full object-cover border border-amber-300/40 shrink-0"
                    />
                  ) : (
                    <span className="w-5 h-5 rounded-full bg-slate-200 dark:bg-[#1D1B36] text-slate-600 dark:text-amber-200 text-[10px] font-bold flex items-center justify-center shrink-0">
                      {msg.username.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    {msg.username}
                  </span>
                  {resolvedRole === 'owner' ? (
                    <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full fk-pill-gold-badge text-[9px] font-extrabold tracking-wide">
                      <Crown className="w-2.5 h-2.5" />
                      OWNER
                    </span>
                  ) : resolvedRole === 'admin' ? (
                    <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full fk-pill-violet-active text-[9px] font-extrabold">
                      <ShieldCheck className="w-2.5 h-2.5" />
                      ADMIN
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full fk-pill-dark-3d text-slate-700 dark:text-slate-200 text-[9px] font-bold">
                      <UserIcon className="w-2.5 h-2.5" />
                      USER
                    </span>
                  )}
                  <span className="text-[11px] text-slate-400">
                    {formatTimeAgo(msg.created_at)}
                  </span>
                </div>

                <div className="flex items-end gap-1.5 max-w-[90%] sm:max-w-[75%] relative">
                  <div
                    className={`px-3 py-2 rounded-2xl text-xs leading-relaxed break-words space-y-1.5 ${
                      resolvedRole === 'owner'
                        ? 'fk-rep-card-gold-blue text-[#FFF5D2]'
                        : resolvedRole === 'admin'
                        ? 'fk-rep-card-violet text-white'
                        : isMine
                        ? 'bg-gradient-to-br from-[#2B2007] via-[#171207] to-[#0B1730] text-white border border-[#F5C542]/70 shadow-[0_0_14px_-4px_rgba(245,197,66,0.4)]'
                        : 'fk-rep-card-cyan text-white/95'
                    }`}
                  >
                    {msg.msg_type === 'image' && msg.media_url && (
                      <div className="relative group">
                        <ResolvedImage
                          src={msg.media_url}
                          alt="Chat attachment"
                          onClick={() =>
                            setLightboxMedia({
                              src: msg.media_url!,
                              type: 'image',
                              title: `${msg.username} · Photo`,
                            })
                          }
                          className="rounded-xl max-h-64 w-auto object-contain bg-black/20 border border-black/10 cursor-zoom-in"
                        />
                      </div>
                    )}
                    {msg.msg_type === 'video' && msg.media_url && (
                      <div className="space-y-1.5">
                        <ResolvedVideo
                          src={msg.media_url}
                          controls
                          playsInline
                          preload="metadata"
                          className="rounded-xl max-h-72 w-full bg-black object-contain"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxMedia({
                              src: msg.media_url!,
                              type: 'video',
                              title: `${msg.username} · Video`,
                            })
                          }
                          className="px-2.5 py-1 rounded-lg bg-black/30 hover:bg-black/50 text-white text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <Maximize2 className="w-3 h-3" />
                          Full Screen
                        </button>
                      </div>
                    )}
                    {msg.msg_type === 'audio' && msg.media_url && (
                      <ResolvedAudio
                        src={msg.media_url}
                        controls
                        className="h-9 max-w-[240px]"
                      />
                    )}
                    {msg.message && <div>{msg.message}</div>}
                  </div>

                  {(user || isAdmin) && (
                    <div className="flex items-center gap-1 shrink-0 relative">
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteMenuId((prev) => (prev === msg.id ? null : msg.id))
                        }
                        title="Delete message options"
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#191630] text-slate-500 dark:text-slate-300 hover:text-rose-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>

                      {deleteMenuId === msg.id && (
                        <div
                          className={`absolute bottom-8 ${
                            isMine ? 'right-0' : 'left-0'
                          } z-30 w-44 bg-white dark:bg-[#16142A] rounded-xl shadow-xl border border-slate-200 dark:border-amber-300/25 p-1.5 text-xs`}
                        >
                          {user && (
                            <button
                              type="button"
                              onClick={() => handleDeleteForMe(msg.id)}
                              className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 font-medium"
                            >
                              Delete for me
                            </button>
                          )}
                          {canDeleteEveryone && (
                            <button
                              type="button"
                              onClick={() => handleDeleteForEveryone(msg.id)}
                              className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/60 text-rose-600 dark:text-rose-400 font-semibold"
                            >
                              Delete for everyone
                            </button>
                          )}
                        </div>
                      )}

                      {isAdmin && (
                        <>
                          <button
                            type="button"
                            onClick={() => handlePin(msg)}
                            title={msg.is_pinned ? 'Unpin' : 'Pin message'}
                            className={`p-1.5 rounded-lg border text-xs ${
                              msg.is_pinned
                                ? 'bg-purple-50 dark:bg-purple-500/20 border-purple-200 dark:border-amber-300/40 text-purple-600 dark:text-amber-300'
                                : 'bg-white dark:bg-[#191630] border-slate-200 dark:border-white/15 text-slate-500 dark:text-slate-300 hover:text-white'
                            }`}
                          >
                            <Pin className="w-3.5 h-3.5" />
                          </button>
                          {!msg.is_admin && adminUsersMap[msg.user_id] && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleMuteUser(msg.user_id)}
                                title="Mute / Unmute user"
                                className="p-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#191630] text-slate-500 dark:text-slate-300 hover:text-amber-400"
                              >
                                <VolumeX className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleBlockUserEmail(msg.user_id)}
                                title="Block user email from chat"
                                className="p-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#191630] text-slate-500 dark:text-slate-300 hover:text-rose-500"
                              >
                                <Ban className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>

        {/* 4K Molten-Gold Circular-Icon Composer Bar */}
        <div className="p-2 border-t border-[#F8D264]/55 bg-[#060609]/98 relative shrink-0">
          {uploadProgress && (
            <p className="text-xs font-medium text-[#F4CE74] mb-1.5 px-1">
              {uploadProgress}
            </p>
          )}
          {error && <p className="text-xs text-rose-400 mb-1.5 px-1">{error}</p>}

          {emojiOpen && (
            <div className="mb-2 p-2 rounded-2xl fk-card-gold-3d flex flex-wrap gap-1.5">
              {QUICK_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setInput((prev) => `${prev}${em}`)}
                  className="w-8 h-8 rounded-lg hover:bg-white/10 text-lg flex items-center justify-center cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </div>
          )}

          {user?.is_muted && !isAdmin ? (
            <div className="text-center text-xs text-amber-300 bg-amber-950/50 border border-amber-500/40 rounded-xl py-2.5">
              Your chat privileges are currently muted by an administrator.
            </div>
          ) : !user ? (
            <button
              type="button"
              onClick={onOpenAuth}
              className="w-full min-h-[44px] rounded-full fk-btn-gold-3d text-xs sm:text-sm font-extrabold uppercase tracking-wide flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              Sign In with Email to Join Chat
            </button>
          ) : (
            <form
              onSubmit={handleSendText}
              className="fk-chat-composer-gold rounded-full p-1 flex items-center gap-1"
            >
              <button
                type="button"
                onClick={() => setEmojiOpen((v) => !v)}
                aria-label="Emoji picker"
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-all shrink-0 cursor-pointer border ${
                  emojiOpen
                    ? 'fk-btn-gold-3d border-[#FFF5C8]'
                    : 'bg-[#120F08] border-[#F8D264]/75 text-[#F8D264] shadow-[0_0_10px_rgba(248,210,100,0.3)] hover:bg-[#1E170A]'
                }`}
              >
                <Smile className="w-4.5 h-4.5" />
              </button>

              <label
                title="Send Photo from Gallery"
                className="w-9 h-9 rounded-full bg-[#120F08] border border-[#F8D264]/75 text-[#F8D264] flex items-center justify-center cursor-pointer shrink-0 shadow-[0_0_10px_rgba(248,210,100,0.28)] hover:bg-[#1E170A]"
              >
                <ImagePlus className="w-4.5 h-4.5" />
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleMediaUpload(e, 'image')}
                  className="hidden"
                />
              </label>

              <label
                title="Send Video from Gallery"
                className="w-9 h-9 rounded-full bg-[#130C22] border border-[#A855F7]/75 text-[#C084FC] flex items-center justify-center cursor-pointer shrink-0 shadow-[0_0_10px_rgba(168,85,247,0.3)] hover:bg-[#1D1234]"
              >
                <Video className="w-4.5 h-4.5" />
                <input
                  type="file"
                  accept="video/*"
                  onChange={(e) => handleMediaUpload(e, 'video')}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={toggleVoiceRecording}
                title={recording ? 'Stop & Send Voice Note' : 'Record Voice Note'}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors shrink-0 cursor-pointer border ${
                  recording
                    ? 'bg-rose-600 border-rose-300 text-white animate-pulse'
                    : 'bg-[#130C22] border-[#A855F7]/75 text-[#C084FC] shadow-[0_0_10px_rgba(168,85,247,0.3)] hover:bg-[#1D1234]'
                }`}
              >
                {recording ? <Square className="w-3.5 h-3.5 fill-white" /> : <Mic className="w-4.5 h-4.5" />}
              </button>

              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  uploading
                    ? 'Uploading...'
                    : recording
                    ? 'Recording...'
                    : 'Type a message'
                }
                className="flex-1 min-w-0 h-9 px-3 rounded-full bg-[#0A0B10] border border-white/15 text-[#F5EFE0] placeholder:text-white/45 focus:border-[#F8D264]/75 outline-none text-xs sm:text-sm"
              />

              <motion.button
                type="submit"
                whileTap={{ scale: 0.9 }}
                disabled={sending || uploading || !input.trim()}
                aria-label="Send message"
                className="w-9 h-9 rounded-full bg-gradient-to-b from-[#FFF3A8] via-[#F4BE3B] to-[#C58A16] border border-[#FFF5C8] text-[#140E02] disabled:opacity-55 flex items-center justify-center shrink-0 cursor-pointer shadow-[0_0_16px_rgba(244,190,59,0.55)]"
              >
                <Send className="w-4 h-4 stroke-[2.5]" />
              </motion.button>
            </form>
          )}
        </div>
      </motion.section>

      <FullscreenMediaViewer
        open={Boolean(lightboxMedia)}
        src={lightboxMedia?.src || ''}
        type={lightboxMedia?.type || 'image'}
        title={lightboxMedia?.title}
        onClose={() => setLightboxMedia(null)}
      />
    </>
  );
};
