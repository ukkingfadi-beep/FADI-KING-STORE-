import React, { useEffect, useRef, useState } from 'react';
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
  Mic,
  Square,
  Lock,
} from 'lucide-react';
import type { ChatMessage, UserProfile } from '../types';
import { apiFetch, formatTimeAgo, uploadMediaFile } from '../lib/api';

const QUICK_EMOJIS = ['😀', '😂', '🔥', '🛡️', '💻', '🔑', '✅', '🚀', '⚡', '❤️', '🎉', '🤝'];

interface ChatRoomProps {
  messages: ChatMessage[];
  onlineClients: number;
  user: UserProfile | null;
  userToken: string | null;
  adminToken: string | null;
  onOpenAuth: () => void;
  onLocalHideMessage: (id: string) => void;
}

export const ChatRoom: React.FC<ChatRoomProps> = ({
  messages,
  onlineClients,
  user,
  userToken,
  adminToken,
  onOpenAuth,
  onLocalHideMessage,
}) => {
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [replyAsAdmin, setReplyAsAdmin] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [deleteMenuId, setDeleteMenuId] = useState<string | null>(null);

  // Voice Note recording
  const [recording, setRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const bottomRef = useRef<HTMLDivElement>(null);

  const pinnedMessages = messages.filter((m) => m.is_pinned);
  const activeToken = adminToken && (replyAsAdmin || !userToken) ? adminToken : userToken;
  const isBlocked = Boolean(user?.is_chat_blocked) && !adminToken;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const sendChatPayload = async (payload: {
    msg_type: 'text' | 'image' | 'video' | 'audio';
    message: string;
    media_url?: string;
  }) => {
    if (!activeToken) {
      onOpenAuth();
      return;
    }
    setError('');
    setSending(true);
    try {
      await apiFetch('/api/chat/messages', {
        method: 'POST',
        token: activeToken,
        body: payload,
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

  const handleMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeToken) {
      if (!activeToken) onOpenAuth();
      return;
    }
    setError('');
    setUploading(true);
    try {
      const uploaded = await uploadMediaFile(file, activeToken);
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
    }
  };

  const toggleVoiceRecording = async () => {
    if (!activeToken) {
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
          const uploaded = await uploadMediaFile(blob, activeToken);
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
    if (!activeToken) return;
    setDeleteMenuId(null);
    await apiFetch(`/api/chat/messages/${id}/hide`, { method: 'POST', token: activeToken });
    onLocalHideMessage(id);
  };

  const handleDeleteForEveryone = async (id: string) => {
    const tok = adminToken || userToken;
    if (!tok) return;
    setDeleteMenuId(null);
    await apiFetch(`/api/chat/messages/${id}`, { method: 'DELETE', token: tok });
  };

  const handlePin = async (id: string) => {
    if (!adminToken) return;
    await apiFetch(`/api/admin/chat/${id}/pin`, { method: 'PATCH', token: adminToken });
  };

  const handleMuteUser = async (userId: string) => {
    if (!adminToken || userId === 'admin_root' || userId === 'system') return;
    await apiFetch(`/api/admin/users/${userId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { is_muted: true },
    });
  };

  const handleBlockUserEmail = async (userId: string) => {
    if (!adminToken || userId === 'admin_root' || userId === 'system') return;
    await apiFetch(`/api/admin/users/${userId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { is_chat_blocked: true },
    });
  };

  // Locked screen when user's email is blocked by Admin
  if (isBlocked) {
    return (
      <section className="bg-white rounded-3xl border border-rose-200 p-8 sm:p-12 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <Lock className="w-7 h-7" />
        </div>
        <h2 className="font-display font-bold text-xl text-slate-900">
          Chat Access Revoked
        </h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
          Your signup email (<span className="font-mono font-semibold">{user?.email}</span>) has been blocked from the community chat room by an administrator.
        </p>
      </section>
    );
  }

  return (
    <section className="bg-white/95 backdrop-blur-xs rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden flex flex-col h-[calc(100vh-14.5rem)] min-h-[480px] max-h-[740px]">
      {/* Chat Header */}
      <div className="px-4 sm:px-6 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3 bg-slate-50/70">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
            <MessageSquare className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-display font-bold text-sm sm:text-base text-slate-900">
              Live Community Chat
            </h2>
            <p className="text-xs text-slate-500">
              Text, photos, videos & voice notes
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {adminToken && (
            <button
              type="button"
              onClick={() => setReplyAsAdmin((v) => !v)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 border transition-colors ${
                replyAsAdmin || !userToken
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {replyAsAdmin || !userToken ? 'Replying as Admin' : 'Admin Mode'}
            </button>
          )}
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 px-2.5 py-1 rounded-full tabular-nums">
            <Users className="w-3.5 h-3.5 text-blue-600" />
            {onlineClients} online
          </span>
        </div>
      </div>

      {/* Pinned Banner */}
      {pinnedMessages.length > 0 && (
        <div className="px-4 py-2.5 bg-blue-50/80 border-b border-blue-100 flex items-start gap-2 text-xs text-blue-900">
          <Pin className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <span className="font-semibold">Pinned: </span>
            <span className="text-blue-800">{pinnedMessages[pinnedMessages.length - 1].message}</span>
          </div>
        </div>
      )}

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-white">
        {messages.map((msg) => {
          const isMine = user && msg.user_id === user.id;
          const canDeleteEveryone = Boolean(adminToken || isMine);

          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
            >
              <div className="flex items-center gap-1.5 mb-1 px-1 flex-wrap">
                <span className="text-xs font-semibold text-slate-800">
                  {msg.username}
                </span>
                {adminToken && msg.user_email && (
                  <span className="text-[10px] font-mono text-slate-400">
                    ({msg.user_email})
                  </span>
                )}
                {msg.is_admin && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-bold">
                    <ShieldCheck className="w-2.5 h-2.5" />
                    ADMIN
                  </span>
                )}
                <span className="text-[11px] text-slate-400">
                  {formatTimeAgo(msg.created_at)}
                </span>
              </div>

              <div className="flex items-end gap-1.5 max-w-[90%] sm:max-w-[75%] relative">
                <div
                  className={`px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed break-words space-y-2 ${
                    msg.is_admin
                      ? 'bg-[#0B1324] text-white border border-blue-500/40'
                      : isMine
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-900'
                  }`}
                >
                  {msg.msg_type === 'image' && msg.media_url && (
                    <img
                      src={msg.media_url}
                      alt="Chat attachment"
                      className="rounded-xl max-h-60 w-auto object-cover border border-black/10"
                    />
                  )}
                  {msg.msg_type === 'video' && msg.media_url && (
                    <video
                      src={msg.media_url}
                      controls
                      playsInline
                      className="rounded-xl max-h-60 w-full bg-black"
                    />
                  )}
                  {msg.msg_type === 'audio' && msg.media_url && (
                    <audio
                      src={msg.media_url}
                      controls
                      className="h-9 max-w-[240px]"
                    />
                  )}
                  {msg.message && <div>{msg.message}</div>}
                </div>

                {/* Message Actions: Delete For Me / Delete For Everyone + Admin Moderation */}
                {(activeToken || adminToken) && (
                  <div className="flex items-center gap-1 shrink-0 relative">
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteMenuId((prev) => (prev === msg.id ? null : msg.id))
                      }
                      title="Delete message options"
                      className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>

                    {deleteMenuId === msg.id && (
                      <div
                        className={`absolute bottom-8 ${
                          isMine ? 'right-0' : 'left-0'
                        } z-30 w-44 bg-white rounded-xl shadow-xl border border-slate-200 p-1.5 text-xs`}
                      >
                        {activeToken && (
                          <button
                            type="button"
                            onClick={() => handleDeleteForMe(msg.id)}
                            className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-slate-100 text-slate-700 font-medium"
                          >
                            Delete for me
                          </button>
                        )}
                        {canDeleteEveryone && (
                          <button
                            type="button"
                            onClick={() => handleDeleteForEveryone(msg.id)}
                            className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-rose-50 text-rose-600 font-semibold"
                          >
                            Delete for everyone
                          </button>
                        )}
                      </div>
                    )}

                    {adminToken && (
                      <>
                        <button
                          type="button"
                          onClick={() => handlePin(msg.id)}
                          title={msg.is_pinned ? 'Unpin' : 'Pin message'}
                          className={`p-1.5 rounded-lg border text-xs ${
                            msg.is_pinned
                              ? 'bg-blue-50 border-blue-200 text-blue-600'
                              : 'bg-white border-slate-200 text-slate-500 hover:text-slate-900'
                          }`}
                        >
                          <Pin className="w-3.5 h-3.5" />
                        </button>
                        {!msg.is_admin && msg.user_id !== 'system' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleMuteUser(msg.user_id)}
                              title="Mute user"
                              className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-amber-600"
                            >
                              <VolumeX className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleBlockUserEmail(msg.user_id)}
                              title="Block user email from chat"
                              className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-rose-700"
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

      {/* Composer */}
      <div className="p-3 sm:p-4 border-t border-slate-100 bg-slate-50/70 relative">
        {error && <p className="text-xs text-rose-600 mb-2">{error}</p>}

        {emojiOpen && (
          <div className="mb-2 p-2 rounded-2xl bg-white border border-slate-200 shadow-lg flex flex-wrap gap-1.5">
            {QUICK_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setInput((prev) => `${prev}${em}`)}
                className="w-8 h-8 rounded-lg hover:bg-slate-100 text-lg flex items-center justify-center"
              >
                {em}
              </button>
            ))}
          </div>
        )}

        {user?.is_muted && !adminToken ? (
          <div className="text-center text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl py-2.5">
            Your chat privileges are currently muted by an administrator.
          </div>
        ) : !activeToken ? (
          <button
            type="button"
            onClick={onOpenAuth}
            className="w-full min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center justify-center gap-2"
          >
            <LogIn className="w-4 h-4" />
            Sign In with Email to Join Chat
          </button>
        ) : (
          <form onSubmit={handleSendText} className="flex items-center gap-1.5 sm:gap-2">
            {/* Emoji Toggle */}
            <button
              type="button"
              onClick={() => setEmojiOpen((v) => !v)}
              aria-label="Emoji picker"
              className={`min-h-[44px] min-w-[42px] rounded-xl border flex items-center justify-center transition-colors shrink-0 ${
                emojiOpen
                  ? 'bg-blue-50 border-blue-300 text-blue-600'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Smile className="w-5 h-5" />
            </button>

            {/* Photo / Video Upload */}
            <label
              title="Send Photo or Video"
              className="min-h-[44px] min-w-[42px] rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer shrink-0"
            >
              <ImagePlus className="w-5 h-5" />
              <input
                type="file"
                accept="image/*,video/*"
                onChange={handleMediaUpload}
                className="hidden"
              />
            </label>

            {/* Voice Note Recorder */}
            <button
              type="button"
              onClick={toggleVoiceRecording}
              title={recording ? 'Stop & Send Voice Note' : 'Record Voice Note'}
              className={`min-h-[44px] min-w-[42px] rounded-xl border flex items-center justify-center transition-colors shrink-0 ${
                recording
                  ? 'bg-rose-600 border-rose-600 text-white animate-pulse'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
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
                  ? 'Recording voice note... tap stop to send'
                  : adminToken && (replyAsAdmin || !userToken)
                  ? 'Send official Admin reply...'
                  : 'Type a message...'
              }
              className="flex-1 min-w-0 h-11 px-3.5 rounded-xl bg-white border border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 outline-none text-sm"
            />
            <button
              type="submit"
              disabled={sending || uploading || !input.trim()}
              className="min-h-[44px] min-w-[44px] px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-1.5 shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        )}
      </div>
    </section>
  );
};
