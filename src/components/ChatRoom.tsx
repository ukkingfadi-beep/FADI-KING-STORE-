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
import { formatPriceDisplay, formatTimeAgo, uploadMediaFile } from '../lib/api';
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

const QUICK_EMOJIS = ['😀', '😂', '🔥', '🛡️', '💻', '🔑', '✅', '🚀', '⚡', '❤️', '🎉', '🤝'];

interface ChatRoomProps {
  messages: ChatMessage[];
  user: UserProfile | null;
  settings: SiteSettings;
  isAdmin: boolean;
  adminUsersMap: Record<string, UserProfile>;
  onOpenAuth: () => void;
  onLocalHideMessage: (id: string) => void;
}

export const ChatRoom: React.FC<ChatRoomProps> = ({
  messages,
  user,
  settings,
  isAdmin,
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
        className="relative bg-white/95 dark:bg-gradient-to-b dark:from-[#16142A] dark:via-[#110F22] dark:to-[#0C0B18] backdrop-blur-xs rounded-3xl border border-slate-200/80 dark:border-amber-300/35 shadow-[0_0_32px_rgba(245,196,94,0.1)] overflow-hidden flex flex-col h-[calc(100vh-14.5rem)] min-h-[480px] max-h-[740px]"
      >
        {/* Cosmic Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-100 dark:border-amber-300/25 flex items-center justify-between gap-3 bg-slate-50/80 dark:bg-gradient-to-r dark:from-[#1A1630] dark:via-[#141226] dark:to-[#19152E]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-blue-600 border border-white/25 text-white flex items-center justify-center shrink-0 shadow-[0_0_16px_rgba(139,92,246,0.45)]">
              <MessageSquare className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-white truncate">
                Live Community Chat
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-300/80 truncate">
                Real-time Firestore sync · Text, photos, videos &amp; voice
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/50 px-3 py-1 rounded-full tabular-nums shadow-[0_0_12px_rgba(16,185,129,0.2)]">
              <Users className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-300" />
              Live
            </span>
          </div>
        </div>

        {/* Pinned Banner */}
        {pinnedMessages.length > 0 && (
          <div className="px-4 py-2.5 bg-purple-50/80 dark:bg-purple-950/40 border-b border-purple-100 dark:border-amber-300/20 flex items-start gap-2 text-xs text-purple-900 dark:text-amber-200">
            <Pin className="w-3.5 h-3.5 text-amber-500 dark:text-amber-300 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <span className="font-semibold">Pinned: </span>
              <span className="text-purple-800 dark:text-slate-200">
                {pinnedMessages[pinnedMessages.length - 1].message}
              </span>
            </div>
          </div>
        )}

        {/* Messages Feed with Subtle Cosmic Circuit Watermark */}
        <div className="relative flex-1 overflow-y-auto p-4 space-y-3 bg-white dark:bg-[#0D0C1B]">
          <svg
            aria-hidden="true"
            viewBox="0 0 240 160"
            className="pointer-events-none hidden dark:block absolute bottom-2 left-2 w-52 h-36 opacity-[0.07] text-amber-200"
          >
            <path
              d="M0 140 H60 L85 115 H150 M30 155 H95 L120 130 H190 M0 110 H45 L70 85 H110"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <circle cx="150" cy="115" r="3" fill="currentColor" />
            <circle cx="190" cy="130" r="3" fill="currentColor" />
            <circle cx="110" cy="85" r="3" fill="currentColor" />
          </svg>

          {messages.length === 0 && (
            <div className="relative z-10 py-14 text-center space-y-2.5">
              <div className="w-11 h-11 rounded-2xl bg-amber-500/10 border border-amber-300/30 text-amber-500 dark:text-amber-300 flex items-center justify-center mx-auto">
                <MessageSquare className="w-5 h-5" />
              </div>
              <div className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-300/80">
                No messages yet. Say hello to the community!
              </div>
            </div>
          )}

          {messages.map((msg) => {
            const isMine = user && msg.user_id === user.id;
            const canDeleteEveryone = Boolean(isAdmin || isMine);
            const knownUser = adminUsersMap[msg.user_id];
            const senderEmail = isAdmin ? knownUser?.email : undefined;
            const senderBalance =
              isAdmin && knownUser
                ? formatPriceDisplay(knownUser.wallet_balance, settings).primary
                : null;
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
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-gradient-to-r from-[#FFE08A] to-[#C89B42] text-slate-950 text-[10px] font-extrabold tracking-wide shadow-2xs">
                      <Crown className="w-2.5 h-2.5" />
                      OWNER
                    </span>
                  ) : resolvedRole === 'admin' ? (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-purple-600 text-white text-[10px] font-bold">
                      <ShieldCheck className="w-2.5 h-2.5" />
                      ADMIN
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-slate-200 dark:bg-[#1B1932] text-slate-700 dark:text-slate-300 text-[10px] font-semibold">
                      <UserIcon className="w-2.5 h-2.5" />
                      USER
                    </span>
                  )}
                  {senderEmail && (
                    <span className="text-[10px] font-mono text-slate-400">
                      ({senderEmail})
                    </span>
                  )}
                  {senderBalance && (
                    <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800">
                      Bal: {senderBalance}
                    </span>
                  )}
                  <span className="text-[11px] text-slate-400">
                    {formatTimeAgo(msg.created_at)}
                  </span>
                </div>

                <div className="flex items-end gap-1.5 max-w-[90%] sm:max-w-[75%] relative">
                  <div
                    className={`px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed break-words space-y-2 ${
                      resolvedRole === 'owner'
                        ? 'bg-[#1D162B] text-white border border-amber-300/50 shadow-[0_4px_16px_rgba(245,196,94,0.12)]'
                        : resolvedRole === 'admin'
                        ? 'bg-[#19152E] text-white border border-purple-400/45'
                        : isMine
                        ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white border border-amber-300/25'
                        : 'bg-slate-100 dark:bg-[#18162C] text-slate-900 dark:text-slate-100 border border-transparent dark:border-white/10'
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

        {/* Cosmic Composer Dock */}
        <div className="p-3 sm:p-4 border-t border-slate-100 dark:border-amber-300/25 bg-slate-50/80 dark:bg-[#141227] relative">
          {uploadProgress && (
            <p className="text-xs font-medium text-amber-600 dark:text-amber-300 mb-2">
              {uploadProgress}
            </p>
          )}
          {error && <p className="text-xs text-rose-600 dark:text-rose-400 mb-2">{error}</p>}

          {emojiOpen && (
            <div className="mb-2 p-2 rounded-2xl bg-white dark:bg-[#18162E] border border-slate-200 dark:border-amber-300/25 shadow-lg flex flex-wrap gap-1.5">
              {QUICK_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setInput((prev) => `${prev}${em}`)}
                  className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-lg flex items-center justify-center"
                >
                  {em}
                </button>
              ))}
            </div>
          )}

          {user?.is_muted && !isAdmin ? (
            <div className="text-center text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-500/40 rounded-xl py-2.5">
              Your chat privileges are currently muted by an administrator.
            </div>
          ) : !user ? (
            <button
              type="button"
              onClick={onOpenAuth}
              className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-[#FFE08A] via-[#E5B84B] to-[#C28E2B] hover:brightness-105 text-slate-950 text-sm font-extrabold flex items-center justify-center gap-2 active:scale-[0.98]"
            >
              <LogIn className="w-4 h-4" />
              Sign In with Email to Join Chat
            </button>
          ) : (
            <form onSubmit={handleSendText} className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setEmojiOpen((v) => !v)}
                aria-label="Emoji picker"
                className={`min-h-[42px] min-w-[40px] rounded-xl border flex items-center justify-center transition-colors shrink-0 ${
                  emojiOpen
                    ? 'bg-amber-50 dark:bg-amber-400/15 border-amber-300 dark:border-amber-300/50 text-amber-600 dark:text-amber-300'
                    : 'bg-white dark:bg-[#1C1A33] border-slate-200 dark:border-white/15 text-amber-600 dark:text-[#F4CE74] hover:border-amber-300/45'
                }`}
              >
                <Smile className="w-5 h-5" />
              </button>

              <label
                title="Send Photo from Gallery"
                className="min-h-[42px] min-w-[38px] sm:min-w-[40px] rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#1C1A33] hover:border-amber-300/45 text-amber-600 dark:text-[#F4CE74] flex items-center justify-center cursor-pointer shrink-0"
              >
                <ImagePlus className="w-5 h-5" />
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleMediaUpload(e, 'image')}
                  className="hidden"
                />
              </label>

              <label
                title="Send Video from Gallery"
                className="min-h-[42px] min-w-[38px] sm:min-w-[40px] rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#1C1A33] hover:border-sky-400/50 text-sky-600 dark:text-sky-400 flex items-center justify-center cursor-pointer shrink-0"
              >
                <Video className="w-5 h-5" />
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
                className={`min-h-[42px] min-w-[40px] rounded-xl border flex items-center justify-center transition-colors shrink-0 ${
                  recording
                    ? 'bg-rose-600 border-rose-500 text-white animate-pulse'
                    : 'bg-white dark:bg-[#1C1A33] border-slate-200 dark:border-white/15 text-sky-600 dark:text-sky-400 hover:border-sky-400/50'
                }`}
              >
                {recording ? <Square className="w-4 h-4 fill-white" /> : <Mic className="w-5 h-5" />}
              </button>

              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  uploading
                    ? 'Uploading media...'
                    : recording
                    ? 'Recording voice note...'
                    : 'Type a message...'
                }
                className="flex-1 min-w-0 h-10.5 px-3.5 rounded-xl bg-white dark:bg-[#1C1A33] border border-slate-200 dark:border-white/15 text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 outline-none text-sm"
              />

              <button
                type="submit"
                disabled={sending || uploading || !input.trim()}
                className="min-h-[42px] min-w-[42px] px-3 rounded-xl bg-gradient-to-br from-purple-500 to-blue-600 hover:brightness-110 disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-1.5 shrink-0 active:scale-95 shadow-[0_0_16px_rgba(139,92,246,0.45)] border border-white/20"
              >
                <Send className="w-4 h-4" />
              </button>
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
