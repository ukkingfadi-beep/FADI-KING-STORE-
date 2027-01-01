import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Send,
  Pin,
  Trash2,
  ShieldCheck,
  VolumeX,
  Ban,
  Users,
  MessageSquare,
  MessageSquarePlus,
  LogIn,
  Smile,
  Paperclip,
  ImagePlus,
  Video,
  Mic,
  Square,
  Lock,
  Clock,
  Maximize2,
  Crown,
  KeyRound,
  Search,
  Check,
  CheckCheck,
  ArrowLeft,
  X,
  Mail,
  User as UserIcon,
} from 'lucide-react';
import type {
  ChatMessage,
  ChatProfile,
  ChatRole,
  PrivateChatMessage,
  PrivateChatThread,
  SiteSettings,
  UserProfile,
} from '../types';
import { formatTimeAgo, uploadMediaFile } from '../lib/api';
import {
  adminAdjustUserDoc,
  deleteChatMessageForEveryone,
  getPrivateThreadId,
  hideChatMessageForMe,
  isOwnerEmail,
  markPrivateChatRead,
  resolveChatRole,
  respondToPrivateChatRequest,
  sendAcceptedPrivateChatMessage,
  sendChatMessage,
  sendInitialPrivateChatRequest,
  subscribeChatProfiles,
  subscribePrivateChatMessages,
  subscribeUserPrivateChats,
  syncChatProfile,
  toggleBlockPrivateChat,
  togglePinChatMessage,
} from '../lib/firestoreStore';
import {
  FullscreenMediaViewer,
  ResolvedAudio,
  ResolvedImage,
  ResolvedVideo,
} from './ResolvedMedia';
import vipChatEmptyAlpha from '../assets/images/vip_chat_empty_alpha.png';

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

const RoleBadge: React.FC<{ role: ChatRole }> = ({ role }) => {
  if (role === 'owner') {
    return (
      <span className="inline-flex items-center gap-0.5 px-2 py-[2px] rounded-full fk-pill-gold-badge text-[9px] font-extrabold tracking-wide uppercase shrink-0">
        <Crown className="w-2.5 h-2.5" />
        OWNER
      </span>
    );
  }
  if (role === 'admin') {
    return (
      <span className="inline-flex items-center gap-0.5 px-2 py-[2px] rounded-full bg-purple-600/90 text-white border border-purple-300/60 text-[9px] font-extrabold tracking-wide uppercase shrink-0">
        <ShieldCheck className="w-2.5 h-2.5" />
        ADMIN
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-0.5 px-2 py-[2px] rounded-full bg-slate-200 dark:bg-[#232333] text-slate-700 dark:text-slate-200 border border-slate-300/70 dark:border-white/12 text-[9px] font-bold tracking-wide uppercase shrink-0">
      <UserIcon className="w-2.5 h-2.5" />
      USER
    </span>
  );
};

const AvatarDot: React.FC<{
  src?: string;
  name: string;
  size?: 'sm' | 'md' | 'lg';
  online?: boolean;
}> = ({ src, name, size = 'md', online }) => {
  const sizeCls =
    size === 'sm'
      ? 'w-7 h-7 text-[11px]'
      : size === 'lg'
      ? 'w-11 h-11 text-sm'
      : 'w-9 h-9 text-xs';
  const dotCls =
    size === 'lg' ? 'w-3 h-3 right-0 bottom-0' : 'w-2.5 h-2.5 -right-0.5 -bottom-0.5';

  return (
    <div className={`relative shrink-0 ${size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-11 h-11' : 'w-9 h-9'}`}>
      {src ? (
        <img
          src={src}
          alt={name}
          className={`${sizeCls} rounded-full object-cover border border-slate-200 dark:border-white/15 bg-slate-100 dark:bg-[#1e1e2c]`}
        />
      ) : (
        <span
          className={`${sizeCls} rounded-full bg-slate-200 dark:bg-[#222234] text-slate-700 dark:text-amber-200 font-extrabold flex items-center justify-center border border-slate-300/70 dark:border-white/12`}
        >
          {(name || 'U').slice(0, 1).toUpperCase()}
        </span>
      )}
      {online && (
        <span
          className={`absolute ${dotCls} rounded-full bg-emerald-500 border-2 border-white dark:border-[#12121a]`}
        />
      )}
    </div>
  );
};

export const ChatRoom: React.FC<ChatRoomProps> = ({
  messages,
  user,
  isAdmin,
  onlineCount = 1,
  adminUsersMap,
  onOpenAuth,
  onLocalHideMessage,
}) => {
  const [chatTab, setChatTab] = useState<'open' | 'private'>('open');
  const [ibSubTab, setIbSubTab] = useState<'chats' | 'requests'>('chats');
  const [searchQuery, setSearchQuery] = useState('');
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [showAdminEmails, setShowAdminEmails] = useState(false);
  const [dismissedBannerIds, setDismissedBannerIds] = useState<Set<string>>(new Set());

  // Open chat state
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const [error, setError] = useState('');
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [deleteMenuId, setDeleteMenuId] = useState<string | null>(null);
  const [lightboxMedia, setLightboxMedia] = useState<{
    src: string;
    type: 'image' | 'video';
    title: string;
  } | null>(null);

  // Voice recording state (shared cleanly)
  const [recording, setRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);
  const pmBottomRef = useRef<HTMLDivElement>(null);

  // Private IB state (Real-time Firestore)
  const [chatProfiles, setChatProfiles] = useState<ChatProfile[]>([]);
  const [privateThreads, setPrivateThreads] = useState<PrivateChatThread[]>([]);
  const [activePeer, setActivePeer] = useState<ChatProfile | null>(null);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [pmMessages, setPmMessages] = useState<PrivateChatMessage[]>([]);
  const [pmInput, setPmInput] = useState('');
  const [pmSending, setPmSending] = useState(false);
  const [pmUploading, setPmUploading] = useState(false);
  const [pmError, setPmError] = useState('');
  const [pmEmojiOpen, setPmEmojiOpen] = useState(false);
  const [pmAttachOpen, setPmAttachOpen] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  const pinnedMessages = messages.filter((m) => m.is_pinned);
  const isBlocked = Boolean(user?.is_chat_blocked) && !isAdmin;

  // Sync current user's non-PII directory entry when entering chat
  useEffect(() => {
    if (!user || user.is_banned) return;
    void syncChatProfile(user, isAdmin);
  }, [user?.id, user?.username, user?.avatar_url, isAdmin, user?.is_banned]);

  // Real-time public non-PII chat profiles directory
  useEffect(() => {
    if (!user) {
      setChatProfiles([]);
      return;
    }
    const unsub = subscribeChatProfiles(
      (list) => setChatProfiles(list),
      () => {}
    );
    return unsub;
  }, [user?.id]);

  // Real-time user private chat threads
  useEffect(() => {
    if (!user) {
      setPrivateThreads([]);
      return;
    }
    const unsub = subscribeUserPrivateChats(
      user.id,
      (list) => setPrivateThreads(list),
      () => {}
    );
    return unsub;
  }, [user?.id]);

  const activeThread = useMemo(() => {
    if (!activeThreadId) return null;
    return privateThreads.find((t) => t.id === activeThreadId) || null;
  }, [privateThreads, activeThreadId]);

  // Real-time messages for currently opened private thread
  useEffect(() => {
    if (!activeThread) {
      setPmMessages([]);
      return;
    }
    const unsub = subscribePrivateChatMessages(
      activeThread.id,
      (msgs) => setPmMessages(msgs),
      () => {}
    );
    return unsub;
  }, [activeThread?.id]);

  // Clear unread counter when opening a thread
  useEffect(() => {
    if (!user || !activeThread) return;
    if ((activeThread.unread_by?.[user.id] ?? 0) > 0) {
      void markPrivateChatRead(activeThread, user.id);
    }
  }, [user?.id, activeThread?.id, activeThread?.unread_by]);

  useEffect(() => {
    if (chatTab === 'open') {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, chatTab]);

  useEffect(() => {
    if (chatTab === 'private' && activePeer) {
      pmBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [pmMessages.length, chatTab, activePeer?.uid]);

  // Real counts (NEVER hardcoded fakes)
  const pendingIncomingRequests = useMemo(() => {
    if (!user) return [];
    return privateThreads.filter((t) => t.status === 'pending' && t.recipient_id === user.id);
  }, [privateThreads, user?.id]);

  const acceptedOrSentThreads = useMemo(() => {
    if (!user) return [];
    return privateThreads.filter(
      (t) =>
        t.status === 'accepted' ||
        t.status === 'blocked' ||
        (t.status === 'pending' && t.initiator_id === user.id) ||
        t.status === 'declined'
    );
  }, [privateThreads, user?.id]);

  const totalUnreadPrivate = useMemo(() => {
    if (!user) return 0;
    return privateThreads.reduce((sum, t) => {
      if (t.status === 'declined') return sum;
      return sum + Math.max(0, Number(t.unread_by?.[user.id] ?? 0));
    }, 0);
  }, [privateThreads, user?.id]);

  const totalIbBadge = Math.max(pendingIncomingRequests.length, totalUnreadPrivate);

  const visibleInlineRequest = useMemo(() => {
    return pendingIncomingRequests.find((t) => !dismissedBannerIds.has(t.id)) || null;
  }, [pendingIncomingRequests, dismissedBannerIds]);

  const getPeerProfileFromThread = (thread: PrivateChatThread): ChatProfile => {
    const peerId = thread.participants.find((id) => id !== user?.id) || '';
    const dir = chatProfiles.find((p) => p.uid === peerId);
    const meta = thread.participant_meta?.[peerId];
    return {
      uid: peerId,
      username: dir?.username || meta?.username || 'Member',
      avatar_url: dir?.avatar_url || meta?.avatarUrl || '',
      role: dir?.role || meta?.role || 'user',
      is_online: dir?.is_online ?? false,
      last_seen_at: dir?.last_seen_at || '',
      updated_at: dir?.updated_at || '',
    };
  };

  const openPrivateWithProfile = (profile: ChatProfile) => {
    if (!user) {
      onOpenAuth();
      return;
    }
    if (profile.uid === user.id) return;
    setChatTab('private');
    setActivePeer(profile);
    setActiveThreadId(getPrivateThreadId(user.id, profile.uid));
    setDirectoryOpen(false);
    setPmError('');
    setPmEmojiOpen(false);
    setPmAttachOpen(false);
  };

  const openPrivateFromThread = (thread: PrivateChatThread) => {
    const peer = getPeerProfileFromThread(thread);
    setActivePeer(peer);
    setActiveThreadId(thread.id);
    setPmError('');
    setPmEmojiOpen(false);
    setPmAttachOpen(false);
  };

  // Search directory (no emails exposed to normal users; admins see emails in Admin Directory mode)
  const directoryResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const others = chatProfiles.filter((p) => p.uid !== user?.id);
    if (!q) return others;
    return others.filter((p) => {
      const adminEmail = isAdmin ? adminUsersMap[p.uid]?.email || '' : '';
      return `${p.username} ${p.role} ${adminEmail}`.toLowerCase().includes(q);
    });
  }, [chatProfiles, user?.id, searchQuery, isAdmin, adminUsersMap]);

  const filteredChats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const base = ibSubTab === 'requests' ? pendingIncomingRequests : acceptedOrSentThreads;
    if (!q) return base;
    return base.filter((t) => {
      const peer = getPeerProfileFromThread(t);
      const adminEmail = isAdmin ? adminUsersMap[peer.uid]?.email || '' : '';
      return `${peer.username} ${t.last_message} ${peer.role} ${adminEmail}`.toLowerCase().includes(q);
    });
  }, [ibSubTab, pendingIncomingRequests, acceptedOrSentThreads, searchQuery, isAdmin, adminUsersMap, chatProfiles, user?.id]);

  // Admin-only full email directory list
  const adminDirectoryList = useMemo(() => {
    if (!isAdmin) return [];
    const q = searchQuery.trim().toLowerCase();
    return Object.values(adminUsersMap)
      .filter((u) => {
        if (!q) return true;
        return `${u.username} ${u.email} ${u.id}`.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        const ra = resolveChatRole(a, a.role === 'admin');
        const rb = resolveChatRole(b, b.role === 'admin');
        const rank = (r: ChatRole) => (r === 'owner' ? 0 : r === 'admin' ? 1 : 2);
        return rank(ra) - rank(rb) || a.username.localeCompare(b.username);
      });
  }, [isAdmin, adminUsersMap, searchQuery]);

  // ---------------------------------------------------------------------------
  // Open Chat Handlers
  // ---------------------------------------------------------------------------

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
    setAttachMenuOpen(false);
    await sendChatPayload({ msg_type: 'text', message: text });
  };

  const handleMediaUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    preferredKind: 'image' | 'video',
    target: 'open' | 'private'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !user) {
      if (!user) onOpenAuth();
      return;
    }
    if (target === 'private') {
      setPmError('');
      setPmUploading(true);
      setPmAttachOpen(false);
    } else {
      setError('');
      setUploading(true);
      setAttachMenuOpen(false);
      setUploadProgress(`Preparing ${preferredKind}...`);
    }
    try {
      const uploaded = await uploadMediaFile(file, 'chat', {
        preferredKind,
        onProgress: (msg) => {
          if (target === 'open') setUploadProgress(msg);
        },
      });
      const msgType = uploaded.kind === 'video' ? 'video' : uploaded.kind === 'audio' ? 'audio' : 'image';
      if (target === 'private') {
        await handleSendPrivatePayload({
          msg_type: msgType,
          message: pmInput.trim() || (msgType === 'video' ? 'Shared a video' : 'Shared a photo'),
          media_url: uploaded.url,
        });
        setPmInput('');
      } else {
        await sendChatPayload({
          msg_type: msgType,
          message: input.trim() || (msgType === 'video' ? 'Shared a video' : 'Shared a photo'),
          media_url: uploaded.url,
        });
        setInput('');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to upload media.';
      if (target === 'private') setPmError(msg);
      else setError(msg);
    } finally {
      if (target === 'private') {
        setPmUploading(false);
      } else {
        setUploading(false);
        setUploadProgress('');
      }
    }
  };

  const toggleVoiceRecording = async (target: 'open' | 'private') => {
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
      if (target === 'private') setPmError('');
      else setError('');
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
        if (target === 'private') setPmUploading(true);
        else setUploading(true);
        try {
          const uploaded = await uploadMediaFile(blob, 'voice_notes');
          if (target === 'private') {
            await handleSendPrivatePayload({
              msg_type: 'audio',
              message: 'Voice Note',
              media_url: uploaded.url,
            });
          } else {
            await sendChatPayload({
              msg_type: 'audio',
              message: 'Voice Note',
              media_url: uploaded.url,
            });
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Could not send voice note.';
          if (target === 'private') setPmError(msg);
          else setError(msg);
        } finally {
          if (target === 'private') setPmUploading(false);
          else setUploading(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      const msg = 'Microphone access is required to record voice notes.';
      if (target === 'private') setPmError(msg);
      else setError(msg);
    }
  };

  // ---------------------------------------------------------------------------
  // Private Chat (IB) Handlers — Strict 1-Message Gate Enforced Here + Rules
  // ---------------------------------------------------------------------------

  const handleSendPrivatePayload = async (payload: {
    msg_type: 'text' | 'image' | 'video' | 'audio';
    message: string;
    media_url?: string;
  }) => {
    if (!user || !activePeer) return;
    setPmError('');
    setPmSending(true);
    try {
      if (!activeThread) {
        // First & ONLY message before recipient approval
        const createdId = await sendInitialPrivateChatRequest({
          sender: user,
          isSenderAdmin: isAdmin,
          recipient: activePeer,
          msgType: payload.msg_type,
          message: payload.message,
          mediaUrl: payload.media_url,
        });
        setActiveThreadId(createdId);
      } else if (activeThread.status === 'accepted') {
        await sendAcceptedPrivateChatMessage({
          thread: activeThread,
          sender: user,
          isSenderAdmin: isAdmin,
          msgType: payload.msg_type,
          message: payload.message,
          mediaUrl: payload.media_url,
        });
      } else {
        setPmError(
          activeThread.status === 'pending'
            ? 'Request sent — waiting for approval.'
            : 'This private chat is locked.'
        );
      }
    } catch (err) {
      setPmError(err instanceof Error ? err.message : 'Failed to send private message.');
    } finally {
      setPmSending(false);
    }
  };

  const handleSendPrivateText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pmInput.trim()) return;
    const text = pmInput.trim();
    setPmInput('');
    setPmEmojiOpen(false);
    setPmAttachOpen(false);
    await handleSendPrivatePayload({ msg_type: 'text', message: text });
  };

  const handleRespondRequest = async (
    thread: PrivateChatThread,
    action: 'accepted' | 'declined' | 'blocked'
  ) => {
    if (!user) return;
    setActionBusy(true);
    setPmError('');
    try {
      await respondToPrivateChatRequest({ thread, userId: user.id, action });
      if (action === 'accepted') {
        openPrivateFromThread(thread);
      } else if (action === 'declined' || action === 'blocked') {
        setDismissedBannerIds((prev) => new Set([...prev, thread.id]));
      }
    } catch (err) {
      setPmError(err instanceof Error ? err.message : 'Could not update request.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleToggleBlock = async () => {
    if (!user || !activeThread) return;
    setActionBusy(true);
    setPmError('');
    try {
      const currentlyBlockedByMe =
        activeThread.status === 'blocked' && activeThread.blocked_by === user.id;
      await toggleBlockPrivateChat(activeThread, user.id, !currentlyBlockedByMe);
    } catch (err) {
      setPmError(err instanceof Error ? err.message : 'Could not update block status.');
    } finally {
      setActionBusy(false);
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
      <section className="fk-soft-card rounded-3xl border-rose-200 dark:border-rose-500/40 p-8 sm:p-12 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
          <Lock className="w-7 h-7" />
        </div>
        <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white">
          Chat Access Revoked
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto leading-relaxed">
          Your chat access has been blocked by an administrator.
        </p>
      </section>
    );
  }

  return (
    <>
      <div className="space-y-2.5">
        {/* TOP PILL SWITCHER: OPEN CHAT | PRIVATE CHATS (IB) */}
        <div className="p-1 rounded-full bg-white dark:bg-[#14141d] border border-slate-200/90 dark:border-white/12 shadow-[0_6px_18px_-8px_rgba(15,23,42,0.12)] dark:shadow-[0_10px_24px_-8px_rgba(0,0,0,0.85)] grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => {
              setChatTab('open');
              setDirectoryOpen(false);
            }}
            className={`min-h-[44px] rounded-full px-2.5 py-1.5 flex items-center justify-center gap-2 text-[11px] font-black uppercase tracking-[0.03em] transition-all cursor-pointer ${
              chatTab === 'open'
                ? 'fk-crimson-btn text-white'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5'
            }`}
          >
            <Users className="w-4 h-4 shrink-0" />
            <span className="flex flex-col items-start leading-none gap-0.5">
              <span>OPEN CHAT</span>
              <span
                className={`px-1.5 py-[2px] rounded-full text-[8px] font-extrabold tabular-nums ${
                  chatTab === 'open'
                    ? 'bg-white/22 text-white'
                    : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                }`}
              >
                {Math.max(1, onlineCount)} ONLINE
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!user) {
                onOpenAuth();
                return;
              }
              setChatTab('private');
            }}
            className={`min-h-[44px] rounded-full px-2.5 py-1.5 flex items-center justify-center gap-1.5 text-[11px] font-black uppercase tracking-[0.03em] transition-all cursor-pointer ${
              chatTab === 'private'
                ? 'fk-crimson-btn text-white'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5'
            }`}
          >
            <KeyRound className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">PRIVATE CHATS (IB)</span>
            {totalIbBadge > 0 && (
              <span
                className={`min-w-[20px] h-[20px] px-1 rounded-full text-[10px] font-black flex items-center justify-center tabular-nums shrink-0 ${
                  chatTab === 'private'
                    ? 'bg-white text-[#E11D2E]'
                    : 'bg-[#E11D2E] text-white'
                }`}
              >
                {totalIbBadge}
              </span>
            )}
          </button>
        </div>

        {/* =================================================================
            TAB 1: OPEN CHAT (PUBLIC COMMUNITY FEED — NO RAW EMAILS SHOWN)
            ================================================================= */}
        {chatTab === 'open' && (
          <motion.section
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
            className="relative fk-chat-shell-gold rounded-[22px] overflow-hidden flex flex-col h-[calc(100dvh-18rem)] min-h-[430px] max-h-[680px]"
          >
            {/* Header */}
            <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2 bg-white dark:bg-[#14141d] shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-full fk-crimson-btn flex items-center justify-center shrink-0">
                  <MessageSquare className="w-5 h-5 text-white" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display font-black text-[14px] sm:text-[15px] tracking-[0.02em] text-[#111115] dark:text-white uppercase truncate leading-tight">
                    LIVE <span className="text-[#E11D2E] dark:text-[#EF4444]">COMMUNITY CHAT</span>
                  </h2>
                  <p className="text-[9.5px] font-semibold text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    Text • Photos • Videos • Voice
                  </p>
                </div>
              </div>

              <span className="inline-flex items-center gap-1.5 text-[10px] font-black bg-slate-100 dark:bg-[#1f1f2c] border border-slate-200 dark:border-white/15 text-[#111115] dark:text-white px-2.5 py-1.5 rounded-full tabular-nums shrink-0">
                <span className="w-2 h-2 rounded-full bg-[#E11D2E] dark:bg-[#EF4444] animate-pulse" />
                {Math.max(1, onlineCount)} LIVE
              </span>
            </div>

            {/* Pinned Banner */}
            {pinnedMessages.length > 0 && (
              <div className="px-3.5 py-2 bg-red-50 dark:bg-[#1e1216] border-b border-red-200/80 dark:border-red-500/25 flex items-start gap-2 text-xs text-[#991B1B] dark:text-red-200 shrink-0">
                <Pin className="w-3.5 h-3.5 text-[#E11D2E] dark:text-[#EF4444] shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <span className="font-extrabold">Pinned: </span>
                  <span className="text-[#111115] dark:text-slate-100">
                    {pinnedMessages[pinnedMessages.length - 1].message}
                  </span>
                </div>
              </div>
            )}

            {/* Feed */}
            <div className="relative flex-1 overflow-y-auto overscroll-contain p-3 space-y-3 bg-[#f7f5f4] dark:bg-[#0b0b11]">
              {messages.length === 0 && (
                <div className="relative z-10 h-full min-h-[240px] flex flex-col items-center justify-center text-center px-4 py-6">
                  <motion.img
                    src={vipChatEmptyAlpha}
                    alt="VIP Live Chat"
                    decoding="async"
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="w-40 h-36 object-contain animate-hero-float"
                  />
                  <p className="font-display font-black text-sm text-[#111115] dark:text-white mt-1">
                    No messages yet.
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Say hello to the community!
                  </p>
                </div>
              )}

              {messages.map((msg) => {
                const isMine = Boolean(user && msg.user_id === user.id);
                const canDeleteEveryone = Boolean(isAdmin || isMine);
                const knownUser = adminUsersMap[msg.user_id];
                const dirProfile = chatProfiles.find((p) => p.uid === msg.user_id);
                const resolvedRole: ChatRole =
                  msg.sender_role === 'owner' ||
                  isOwnerEmail(knownUser?.email) ||
                  dirProfile?.role === 'owner' ||
                  (isMine && user?.is_owner)
                    ? 'owner'
                    : msg.sender_role === 'admin' ||
                      msg.is_admin ||
                      knownUser?.role === 'admin' ||
                      dirProfile?.role === 'admin'
                    ? 'admin'
                    : 'user';
                const avatarSrc =
                  msg.sender_avatar ||
                  (isMine ? user?.avatar_url : undefined) ||
                  dirProfile?.avatar_url ||
                  knownUser?.avatar_url ||
                  '';

                const targetProfile: ChatProfile = {
                  uid: msg.user_id,
                  username: msg.username,
                  avatar_url: avatarSrc,
                  role: resolvedRole,
                  is_online: dirProfile?.is_online,
                  last_seen_at: dirProfile?.last_seen_at || '',
                  updated_at: dirProfile?.updated_at || '',
                };

                return (
                  <div key={msg.id} className="flex flex-col items-start gap-1">
                    <div className="flex items-center gap-1.5 flex-wrap w-full">
                      <button
                        type="button"
                        onClick={() => {
                          if (!isMine) openPrivateWithProfile(targetProfile);
                        }}
                        disabled={isMine}
                        className={`inline-flex items-center gap-1.5 min-w-0 ${
                          isMine ? 'cursor-default' : 'cursor-pointer hover:opacity-85'
                        }`}
                      >
                        <AvatarDot src={avatarSrc} name={msg.username} size="sm" />
                        <span className="text-xs font-extrabold text-[#111115] dark:text-white truncate max-w-[130px]">
                          {msg.username}
                        </span>
                      </button>
                      <RoleBadge role={resolvedRole} />
                      <span className="text-[10.5px] text-slate-400">
                        {formatTimeAgo(msg.created_at)}
                      </span>
                    </div>

                    <div className="pl-8 w-full flex items-end gap-1.5 flex-wrap">
                      <div
                        className={`px-3.5 py-2 rounded-2xl text-[12.5px] leading-relaxed break-words space-y-1.5 max-w-[85%] ${
                          resolvedRole === 'owner'
                            ? 'bg-amber-50 dark:bg-[#241c0d] text-[#111115] dark:text-[#FFF4CF] border border-amber-300 dark:border-[#E5B84B]/55 shadow-sm'
                            : resolvedRole === 'admin'
                            ? 'bg-purple-50 dark:bg-[#1e1530] text-[#111115] dark:text-purple-100 border border-purple-200 dark:border-purple-400/45 shadow-sm'
                            : isMine
                            ? 'fk-crimson-btn text-white'
                            : 'bg-white dark:bg-[#171722] text-[#111115] dark:text-slate-100 border border-slate-200/80 dark:border-white/12 shadow-sm'
                        }`}
                      >
                        {msg.msg_type === 'image' && msg.media_url && (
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
                            className="rounded-xl max-h-60 w-auto object-contain bg-black/15 cursor-zoom-in"
                          />
                        )}
                        {msg.msg_type === 'video' && msg.media_url && (
                          <div className="space-y-1.5">
                            <ResolvedVideo
                              src={msg.media_url}
                              controls
                              playsInline
                              preload="metadata"
                              className="rounded-xl max-h-64 w-full bg-black object-contain"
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
                              className="px-2.5 py-1 rounded-lg bg-black/35 text-white text-[10px] font-semibold inline-flex items-center gap-1"
                            >
                              <Maximize2 className="w-3 h-3" />
                              Full Screen
                            </button>
                          </div>
                        )}
                        {msg.msg_type === 'audio' && msg.media_url && (
                          <ResolvedAudio src={msg.media_url} controls className="h-9 max-w-[230px]" />
                        )}
                        {msg.message && <div>{msg.message}</div>}
                      </div>

                      {/* Quick Private IB pill for other users */}
                      {!isMine && user && (
                        <button
                          type="button"
                          onClick={() => openPrivateWithProfile(targetProfile)}
                          className="h-7 px-2.5 rounded-full bg-white dark:bg-[#191926] border border-slate-200 dark:border-white/15 hover:border-[#E11D2E] text-[10px] font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 shadow-sm cursor-pointer active:scale-95 transition-all"
                        >
                          <MessageSquare className="w-3 h-3 text-[#E11D2E] dark:text-[#EF4444]" />
                          Chat Private (IB)
                        </button>
                      )}

                      {/* Moderation / delete actions */}
                      {(user || isAdmin) && (
                        <div className="flex items-center gap-1 relative">
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteMenuId((prev) => (prev === msg.id ? null : msg.id))
                            }
                            title="Delete options"
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-white/12 bg-white dark:bg-[#181824] text-slate-500 dark:text-slate-300 hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>

                          {deleteMenuId === msg.id && (
                            <div className="absolute bottom-8 left-0 z-30 w-40 bg-white dark:bg-[#161622] rounded-xl shadow-xl border border-slate-200 dark:border-white/15 p-1 text-xs">
                              {user && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteForMe(msg.id)}
                                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 font-medium cursor-pointer"
                                >
                                  Delete for me
                                </button>
                              )}
                              {canDeleteEveryone && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteForEveryone(msg.id)}
                                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/60 text-rose-600 dark:text-rose-400 font-semibold cursor-pointer"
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
                                title={msg.is_pinned ? 'Unpin' : 'Pin'}
                                className={`p-1.5 rounded-lg border cursor-pointer ${
                                  msg.is_pinned
                                    ? 'bg-red-50 dark:bg-red-500/20 border-red-300 dark:border-red-400/50 text-[#E11D2E] dark:text-red-300'
                                    : 'bg-white dark:bg-[#181824] border-slate-200 dark:border-white/12 text-slate-500 dark:text-slate-300'
                                }`}
                              >
                                <Pin className="w-3 h-3" />
                              </button>
                              {!msg.is_admin && adminUsersMap[msg.user_id] && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleMuteUser(msg.user_id)}
                                    title="Mute / Unmute"
                                    className="p-1.5 rounded-lg border border-slate-200 dark:border-white/12 bg-white dark:bg-[#181824] text-slate-500 dark:text-slate-300 hover:text-amber-400 cursor-pointer"
                                  >
                                    <VolumeX className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleBlockUserEmail(msg.user_id)}
                                    title="Block from chat"
                                    className="p-1.5 rounded-lg border border-slate-200 dark:border-white/12 bg-white dark:bg-[#181824] text-slate-500 dark:text-slate-300 hover:text-rose-500 cursor-pointer"
                                  >
                                    <Ban className="w-3 h-3" />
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

              {/* Info banner matching screenshot */}
              <div className="rounded-2xl bg-white dark:bg-[#151520] border border-slate-200 dark:border-white/12 px-3 py-2.5 flex items-center gap-2.5 text-[10.5px] text-slate-600 dark:text-slate-300">
                <MessageSquare className="w-4 h-4 text-[#E11D2E] dark:text-[#EF4444] shrink-0" />
                <p className="leading-snug">
                  <strong className="text-[#111115] dark:text-white">Want to chat privately?</strong> Switch to{' '}
                  <button
                    type="button"
                    onClick={() => (user ? setChatTab('private') : onOpenAuth())}
                    className="font-extrabold text-[#E11D2E] dark:text-[#F87171] hover:underline cursor-pointer"
                  >
                    PRIVATE CHATS (IB)
                  </button>{' '}
                  above or tap any user&apos;s profile to send a private request.
                </p>
              </div>
              <div ref={bottomRef} />
            </div>

            {/* Dual-Theme Open Chat Composer */}
            <div className="p-2.5 border-t border-slate-200 dark:border-white/10 bg-white dark:bg-[#12121a] relative shrink-0">
              {uploadProgress && (
                <p className="text-[11px] font-semibold text-[#E11D2E] dark:text-[#F87171] mb-1 px-1">
                  {uploadProgress}
                </p>
              )}
              {error && <p className="text-[11px] text-rose-500 mb-1 px-1">{error}</p>}

              {emojiOpen && (
                <div className="mb-2 p-2 rounded-2xl fk-soft-card flex flex-wrap gap-1">
                  {QUICK_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setInput((prev) => `${prev}${em}`)}
                      className="w-8 h-8 rounded-lg hover:bg-slate-200/70 dark:hover:bg-white/10 text-lg flex items-center justify-center cursor-pointer"
                    >
                      {em}
                    </button>
                  ))}
                </div>
              )}

              {attachMenuOpen && (
                <div className="mb-2 p-2 rounded-2xl fk-soft-card flex items-center gap-2">
                  <label className="flex-1 h-9 rounded-xl bg-slate-100 dark:bg-[#1e1e2c] hover:bg-slate-200/70 dark:hover:bg-white/10 text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center justify-center gap-1.5 cursor-pointer">
                    <ImagePlus className="w-4 h-4 text-[#E11D2E]" />
                    Photo
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleMediaUpload(e, 'image', 'open')}
                      className="hidden"
                    />
                  </label>
                  <label className="flex-1 h-9 rounded-xl bg-slate-100 dark:bg-[#1e1e2c] hover:bg-slate-200/70 dark:hover:bg-white/10 text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center justify-center gap-1.5 cursor-pointer">
                    <Video className="w-4 h-4 text-[#E11D2E]" />
                    Video
                    <input
                      type="file"
                      accept="video/*"
                      onChange={(e) => handleMediaUpload(e, 'video', 'open')}
                      className="hidden"
                    />
                  </label>
                </div>
              )}

              {user?.is_muted && !isAdmin ? (
                <div className="text-center text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-500/40 rounded-full py-2.5">
                  Your chat privileges are currently muted by an administrator.
                </div>
              ) : !user ? (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="w-full min-h-[44px] rounded-full fk-crimson-btn text-xs sm:text-sm font-black uppercase tracking-wide flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  Continue with Google to Join Chat
                </button>
              ) : (
                <form
                  onSubmit={handleSendText}
                  className="fk-chat-composer-gold rounded-full p-1 pl-1.5 flex items-center gap-1.5"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setEmojiOpen((v) => !v);
                      setAttachMenuOpen(false);
                    }}
                    aria-label="Emoji picker"
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                      emojiOpen
                        ? 'fk-crimson-btn text-white'
                        : 'text-slate-500 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10'
                    }`}
                  >
                    <Smile className="w-4.5 h-4.5" />
                  </button>

                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={
                      uploading ? 'Uploading...' : recording ? 'Recording...' : 'Type your message here...'
                    }
                    className="flex-1 min-w-0 h-9 bg-transparent text-[#111115] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none text-xs sm:text-sm"
                  />

                  <button
                    type="button"
                    onClick={() => {
                      setAttachMenuOpen((v) => !v);
                      setEmojiOpen(false);
                    }}
                    aria-label="Attach photo or video"
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                      attachMenuOpen
                        ? 'fk-crimson-btn text-white'
                        : 'text-slate-500 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10'
                    }`}
                  >
                    <Paperclip className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleVoiceRecording('open')}
                    title={recording ? 'Stop & Send Voice Note' : 'Record Voice Note'}
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                      recording
                        ? 'bg-rose-600 text-white animate-pulse'
                        : 'text-slate-500 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10'
                    }`}
                  >
                    {recording ? <Square className="w-3.5 h-3.5 fill-white" /> : <Mic className="w-4 h-4" />}
                  </button>

                  <motion.button
                    type="submit"
                    whileTap={{ scale: 0.9 }}
                    disabled={sending || uploading || !input.trim()}
                    aria-label="Send message"
                    className="w-9 h-9 rounded-full fk-crimson-btn disabled:opacity-50 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                  </motion.button>
                </form>
              )}
            </div>
          </motion.section>
        )}

        {/* =================================================================
            TAB 2: PRIVATE CHATS (IB) — LIST + REQUESTS + ACTIVE THREAD
            ================================================================= */}
        {chatTab === 'private' && (
          <motion.section
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
            className="relative fk-chat-shell-gold rounded-[22px] overflow-hidden flex flex-col h-[calc(100dvh-18rem)] min-h-[430px] max-h-[680px]"
          >
            {/* SUB-VIEW A: ACTIVE PRIVATE THREAD (STRICT 1-MESSAGE APPROVAL GATE) */}
            {activePeer ? (
              <>
                <div className="px-3 py-2.5 border-b border-slate-200 dark:border-white/10 bg-white dark:bg-[#14141d] flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => {
                        setActivePeer(null);
                        setActiveThreadId(null);
                        setPmError('');
                      }}
                      className="w-8 h-8 rounded-full fk-neo-icon-btn flex items-center justify-center shrink-0 cursor-pointer"
                      aria-label="Back to Private Chats"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <AvatarDot
                      src={activePeer.avatar_url}
                      name={activePeer.username}
                      size="sm"
                      online={activePeer.is_online}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs sm:text-sm font-extrabold text-[#111115] dark:text-white truncate">
                          {activePeer.username}
                        </span>
                        <RoleBadge role={activePeer.role} />
                      </div>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                        {activeThread?.status === 'pending'
                          ? activeThread.initiator_id === user?.id
                            ? 'Request sent — waiting for approval'
                            : 'Pending message request'
                          : activeThread?.status === 'accepted'
                          ? 'Private IB · Approved'
                          : activeThread?.status === 'blocked'
                          ? 'Blocked conversation'
                          : activeThread?.status === 'declined'
                          ? 'Request declined'
                          : 'Start private request (1 message)'}
                      </p>
                    </div>
                  </div>

                  {activeThread && (activeThread.status === 'accepted' || activeThread.status === 'blocked') && (
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={handleToggleBlock}
                      className="h-8 px-2.5 rounded-full border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#1e1e2b] text-[10px] font-bold text-slate-700 dark:text-slate-200 hover:border-rose-400 hover:text-rose-500 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <Ban className="w-3 h-3" />
                      {activeThread.status === 'blocked' && activeThread.blocked_by === user?.id
                        ? 'Unblock'
                        : 'Block'}
                    </button>
                  )}
                </div>

                {/* Private Thread Messages */}
                <div className="flex-1 overflow-y-auto overscroll-contain p-3 space-y-2.5 bg-[#f7f5f4] dark:bg-[#0b0b11]">
                  {pmMessages.length === 0 && (
                    <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center px-4 space-y-2">
                      <div className="w-12 h-12 rounded-2xl bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/30 flex items-center justify-center text-[#E11D2E] dark:text-[#EF4444]">
                        <KeyRound className="w-6 h-6" />
                      </div>
                      <p className="font-display font-bold text-sm text-[#111115] dark:text-white">
                        Send 1 Request Message to {activePeer.username}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-xs leading-relaxed">
                        For privacy and anti-spam protection, your input locks immediately after 1 message until they approve your chat request.
                      </p>
                    </div>
                  )}

                  {pmMessages.map((m) => {
                    const isMine = m.sender_id === user?.id;
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`px-3.5 py-2 rounded-2xl text-[12.5px] leading-relaxed max-w-[82%] break-words space-y-1.5 ${
                            isMine
                              ? 'fk-crimson-btn text-white rounded-br-sm'
                              : 'bg-white dark:bg-[#171722] text-[#111115] dark:text-slate-100 border border-slate-200 dark:border-white/12 rounded-bl-sm shadow-sm'
                          }`}
                        >
                          {m.msg_type === 'image' && m.media_url && (
                            <ResolvedImage
                              src={m.media_url}
                              alt="Private attachment"
                              onClick={() =>
                                setLightboxMedia({
                                  src: m.media_url,
                                  type: 'image',
                                  title: `${activePeer.username} · Photo`,
                                })
                              }
                              className="rounded-xl max-h-60 w-auto object-contain bg-black/20 cursor-zoom-in"
                            />
                          )}
                          {m.msg_type === 'video' && m.media_url && (
                            <ResolvedVideo
                              src={m.media_url}
                              controls
                              playsInline
                              preload="metadata"
                              className="rounded-xl max-h-64 w-full bg-black object-contain"
                            />
                          )}
                          {m.msg_type === 'audio' && m.media_url && (
                            <ResolvedAudio src={m.media_url} controls className="h-9 max-w-[230px]" />
                          )}
                          {m.message && <div>{m.message}</div>}
                          <div
                            className={`text-[9.5px] flex items-center justify-end gap-1 ${
                              isMine ? 'text-white/80' : 'text-slate-400'
                            }`}
                          >
                            <span>{formatTimeAgo(m.created_at)}</span>
                            {isMine &&
                              (activeThread?.status === 'accepted' ? (
                                <CheckCheck className="w-3 h-3" />
                              ) : (
                                <Check className="w-3 h-3" />
                              ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={pmBottomRef} />
                </div>

                {/* STRICT 1-MESSAGE APPROVAL GATE BOTTOM BAR */}
                <div className="p-2.5 border-t border-slate-200 dark:border-white/10 bg-white dark:bg-[#12121a] shrink-0 space-y-1.5">
                  {pmError && <p className="text-[11px] text-rose-500 px-1">{pmError}</p>}

                  {/* CASE 1: Pending & I am User A (Initiator) -> LOCKED */}
                  {activeThread?.status === 'pending' && activeThread.initiator_id === user?.id && (
                    <div className="rounded-2xl bg-amber-50 dark:bg-[#1f1910] border border-amber-300/80 dark:border-amber-500/40 px-3.5 py-3 flex items-center justify-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-300">
                      <Clock className="w-4 h-4 shrink-0" />
                      <span>Request sent — waiting for approval</span>
                    </div>
                  )}

                  {/* CASE 2: Pending & I am User B (Recipient) -> INLINE APPROVE / DECLINE / BLOCK */}
                  {activeThread?.status === 'pending' && activeThread.recipient_id === user?.id && (
                    <div className="rounded-2xl bg-slate-50 dark:bg-[#181824] border border-slate-200 dark:border-white/12 p-2.5 space-y-2">
                      <p className="text-[10.5px] font-semibold text-slate-600 dark:text-slate-300 text-center">
                        Approve this request to unlock private messaging, voice notes &amp; media.
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => handleRespondRequest(activeThread, 'accepted')}
                          className="h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer transition-colors disabled:opacity-60"
                        >
                          Accept Chat
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => handleRespondRequest(activeThread, 'declined')}
                          className="h-10 rounded-xl bg-slate-200 dark:bg-[#252536] hover:bg-slate-300 dark:hover:bg-[#313146] text-slate-800 dark:text-white text-xs font-bold cursor-pointer transition-colors disabled:opacity-60"
                        >
                          Decline
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => handleRespondRequest(activeThread, 'blocked')}
                          className="h-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-600 border border-rose-200 dark:border-rose-500/40 text-rose-600 dark:text-rose-300 hover:text-white text-xs font-bold cursor-pointer transition-colors disabled:opacity-60"
                        >
                          Block
                        </button>
                      </div>
                    </div>
                  )}

                  {/* CASE 3: Declined or Blocked */}
                  {activeThread &&
                    (activeThread.status === 'declined' || activeThread.status === 'blocked') && (
                      <div className="rounded-2xl bg-slate-100 dark:bg-[#191926] border border-slate-200 dark:border-white/12 px-3.5 py-3 flex items-center justify-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                        <Lock className="w-4 h-4 shrink-0 text-rose-500" />
                        <span>
                          {activeThread.status === 'declined'
                            ? 'This chat request was declined.'
                            : 'This conversation is blocked.'}
                        </span>
                      </div>
                    )}

                  {/* CASE 4: New 1-message request OR Accepted thread -> COMPOSER */}
                  {(!activeThread || activeThread.status === 'accepted') && (
                    <>
                      {!activeThread && (
                        <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 px-1 text-center">
                          Only 1 message allowed until {activePeer.username} approves your request.
                        </p>
                      )}

                      {pmEmojiOpen && (
                        <div className="p-2 rounded-2xl fk-soft-card flex flex-wrap gap-1">
                          {QUICK_EMOJIS.map((em) => (
                            <button
                              key={em}
                              type="button"
                              onClick={() => setPmInput((prev) => `${prev}${em}`)}
                              className="w-8 h-8 rounded-lg hover:bg-slate-200/70 dark:hover:bg-white/10 text-lg flex items-center justify-center cursor-pointer"
                            >
                              {em}
                            </button>
                          ))}
                        </div>
                      )}

                      {pmAttachOpen && (
                        <div className="p-2 rounded-2xl fk-soft-card flex items-center gap-2">
                          <label className="flex-1 h-9 rounded-xl bg-slate-100 dark:bg-[#1e1e2c] text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center justify-center gap-1.5 cursor-pointer">
                            <ImagePlus className="w-4 h-4 text-[#E11D2E]" />
                            Photo
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => handleMediaUpload(e, 'image', 'private')}
                              className="hidden"
                            />
                          </label>
                          <label className="flex-1 h-9 rounded-xl bg-slate-100 dark:bg-[#1e1e2c] text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center justify-center gap-1.5 cursor-pointer">
                            <Video className="w-4 h-4 text-[#E11D2E]" />
                            Video
                            <input
                              type="file"
                              accept="video/*"
                              onChange={(e) => handleMediaUpload(e, 'video', 'private')}
                              className="hidden"
                            />
                          </label>
                        </div>
                      )}

                      <form
                        onSubmit={handleSendPrivateText}
                        className="fk-chat-composer-gold rounded-full p-1 pl-1.5 flex items-center gap-1.5"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setPmEmojiOpen((v) => !v);
                            setPmAttachOpen(false);
                          }}
                          className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 dark:text-slate-300 shrink-0 cursor-pointer"
                        >
                          <Smile className="w-4.5 h-4.5" />
                        </button>
                        <input
                          type="text"
                          value={pmInput}
                          onChange={(e) => setPmInput(e.target.value)}
                          placeholder={
                            pmUploading
                              ? 'Uploading...'
                              : recording
                              ? 'Recording...'
                              : !activeThread
                              ? 'Send your 1st request message...'
                              : 'Type a message...'
                          }
                          className="flex-1 min-w-0 h-9 bg-transparent text-[#111115] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none text-xs sm:text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setPmAttachOpen((v) => !v);
                            setPmEmojiOpen(false);
                          }}
                          className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 dark:text-slate-300 shrink-0 cursor-pointer"
                        >
                          <Paperclip className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleVoiceRecording('private')}
                          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer ${
                            recording
                              ? 'bg-rose-600 text-white animate-pulse'
                              : 'text-slate-500 dark:text-slate-300'
                          }`}
                        >
                          {recording ? <Square className="w-3.5 h-3.5 fill-white" /> : <Mic className="w-4 h-4" />}
                        </button>
                        <motion.button
                          type="submit"
                          whileTap={{ scale: 0.9 }}
                          disabled={pmSending || pmUploading || !pmInput.trim()}
                          className="w-9 h-9 rounded-full fk-crimson-btn disabled:opacity-50 flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Send className="w-4 h-4" />
                        </motion.button>
                      </form>
                    </>
                  )}
                </div>
              </>
            ) : (
              /* SUB-VIEW B: PRIVATE CHATS (IB) INBOX LIST MATCHING SCREENSHOT */
              <>
                <div className="p-3 pb-2 space-y-2.5 bg-white dark:bg-[#12121a] border-b border-slate-200 dark:border-white/10 shrink-0">
                  {/* CHATS | REQUESTS (n) Sub-Tabs */}
                  <div className="p-1 rounded-xl bg-slate-100 dark:bg-[#1a1a25] border border-slate-200/80 dark:border-white/10 grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setIbSubTab('chats');
                        setShowAdminEmails(false);
                      }}
                      className={`h-9 rounded-lg text-[11px] font-black uppercase tracking-[0.03em] flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        ibSubTab === 'chats' && !showAdminEmails
                          ? 'bg-white dark:bg-[#2a2a3b] text-[#111115] dark:text-white shadow-sm'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      CHATS
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIbSubTab('requests');
                        setShowAdminEmails(false);
                      }}
                      className={`h-9 rounded-lg text-[11px] font-black uppercase tracking-[0.03em] flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        ibSubTab === 'requests' && !showAdminEmails
                          ? 'bg-white dark:bg-[#2a2a3b] text-[#111115] dark:text-white shadow-sm'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <Users className="w-3.5 h-3.5" />
                      REQUESTS ({pendingIncomingRequests.length})
                    </button>
                  </div>

                  {/* Search users, chats... + Admin-only Email Directory button */}
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-10 rounded-full fk-search-pill px-3.5 flex items-center gap-2 min-w-0">
                      <Search className="w-4 h-4 text-slate-400 shrink-0" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={showAdminEmails ? 'Search user emails, UID...' : 'Search users, chats...'}
                        className="flex-1 min-w-0 bg-transparent text-xs text-[#111115] dark:text-white placeholder:text-slate-400 outline-none"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          className="text-slate-400 hover:text-[#E11D2E] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => setShowAdminEmails((v) => !v)}
                        title="Admin Email Directory"
                        className={`h-10 px-3 rounded-full text-[10.5px] font-black inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-all ${
                          showAdminEmails
                            ? 'fk-crimson-btn text-white'
                            : 'bg-slate-100 dark:bg-[#1d1d2b] border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <Mail className="w-3.5 h-3.5" />
                        Emails
                      </button>
                    )}
                  </div>
                </div>

                {/* Conversation / Requests / Admin Emails List */}
                <div className="flex-1 overflow-y-auto overscroll-contain p-3 space-y-2 bg-[#f7f5f4] dark:bg-[#0b0b11]">
                  {/* ADMIN-ONLY EMAIL DIRECTORY (NEVER VISIBLE TO NORMAL USERS) */}
                  {isAdmin && showAdminEmails ? (
                    <div className="space-y-2">
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
                        Admin Directory · Signed-Up Google Emails ({adminDirectoryList.length})
                      </p>
                      {adminDirectoryList.length === 0 ? (
                        <p className="text-center text-xs text-slate-500 py-8">
                          No matching signed-up users.
                        </p>
                      ) : (
                        adminDirectoryList.map((u) => {
                          const role = resolveChatRole(u, u.role === 'admin');
                          return (
                            <div
                              key={u.id}
                              className="rounded-2xl bg-white dark:bg-[#151520] border border-slate-200 dark:border-white/12 p-2.5 flex items-center justify-between gap-2.5"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <AvatarDot src={u.avatar_url} name={u.username} size="md" />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-xs font-extrabold text-[#111115] dark:text-white truncate">
                                      {u.username}
                                    </span>
                                    <RoleBadge role={role} />
                                  </div>
                                  <p className="text-[11px] font-mono text-[#E11D2E] dark:text-[#F87171] truncate">
                                    {u.email}
                                  </p>
                                  <p className="text-[9.5px] font-mono text-slate-400 truncate">
                                    UID: {u.id}
                                  </p>
                                </div>
                              </div>
                              {u.id !== user?.id && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openPrivateWithProfile({
                                      uid: u.id,
                                      username: u.username,
                                      avatar_url: u.avatar_url || '',
                                      role,
                                      last_seen_at: '',
                                      updated_at: '',
                                    })
                                  }
                                  className="h-8 px-2.5 rounded-full fk-crimson-btn text-[10px] font-black shrink-0 cursor-pointer"
                                >
                                  IB
                                </button>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  ) : (
                    <>
                      {/* Inline Pending Request Card matching screenshot */}
                      {visibleInlineRequest && ibSubTab === 'chats' && (() => {
                        const peer = getPeerProfileFromThread(visibleInlineRequest);
                        return (
                          <div className="rounded-2xl bg-white dark:bg-[#161621] border border-slate-200 dark:border-white/14 p-3 space-y-2.5 shadow-sm">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-start gap-2.5 min-w-0">
                                <span className="w-7 h-7 rounded-lg bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                                  <MessageSquare className="w-4 h-4" />
                                </span>
                                <div className="min-w-0">
                                  <p className="text-xs font-extrabold text-[#111115] dark:text-white leading-tight">
                                    Pending Request from {peer.username}:
                                  </p>
                                  <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">
                                    &ldquo;{visibleInlineRequest.last_message}&rdquo;
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setDismissedBannerIds(
                                    (prev) => new Set([...prev, visibleInlineRequest.id])
                                  )
                                }
                                className="text-slate-400 hover:text-slate-600 dark:hover:text-white shrink-0 cursor-pointer"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() =>
                                  handleRespondRequest(visibleInlineRequest, 'accepted')
                                }
                                className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm cursor-pointer disabled:opacity-60"
                              >
                                Accept Chat
                              </button>
                              <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() =>
                                  handleRespondRequest(visibleInlineRequest, 'declined')
                                }
                                className="h-9 px-4 rounded-xl bg-slate-100 dark:bg-[#232333] hover:bg-slate-200 dark:hover:bg-[#2f2f43] border border-slate-200 dark:border-white/12 text-slate-800 dark:text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                              >
                                Decline
                              </button>
                              <button
                                type="button"
                                onClick={() => openPrivateFromThread(visibleInlineRequest)}
                                className="ml-auto text-[10.5px] font-bold text-[#E11D2E] dark:text-[#F87171] hover:underline cursor-pointer"
                              >
                                Open
                              </button>
                            </div>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400">
                              Users cannot chat with you unless you approve their request.
                            </p>
                          </div>
                        );
                      })()}

                      {/* Thread Rows */}
                      {filteredChats.length === 0 ? (
                        <div className="py-10 text-center space-y-2.5">
                          <div className="w-12 h-12 rounded-2xl bg-white dark:bg-[#191926] border border-slate-200 dark:border-white/12 flex items-center justify-center mx-auto text-[#E11D2E] dark:text-[#EF4444]">
                            <KeyRound className="w-6 h-6" />
                          </div>
                          <p className="text-sm font-bold text-[#111115] dark:text-white">
                            {ibSubTab === 'requests'
                              ? 'No pending chat requests'
                              : 'No private chats yet'}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                            Tap the + button below to search registered Google users and start a Private IB.
                          </p>
                        </div>
                      ) : (
                        filteredChats.map((thread) => {
                          const peer = getPeerProfileFromThread(thread);
                          const unread = Math.max(0, Number(thread.unread_by?.[user?.id || ''] ?? 0));
                          const isIncomingReq =
                            thread.status === 'pending' && thread.recipient_id === user?.id;
                          return (
                            <button
                              key={thread.id}
                              type="button"
                              onClick={() => openPrivateFromThread(thread)}
                              className="w-full text-left rounded-2xl bg-white dark:bg-[#151520] hover:bg-slate-50 dark:hover:bg-[#1c1c2a] border border-slate-200/80 dark:border-white/10 p-2.5 flex items-center gap-2.5 transition-colors cursor-pointer"
                            >
                              <AvatarDot
                                src={peer.avatar_url}
                                name={peer.username}
                                size="lg"
                                online={peer.is_online}
                              />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="text-xs sm:text-[13px] font-extrabold text-[#111115] dark:text-white truncate">
                                      {peer.username}
                                    </span>
                                    <RoleBadge role={peer.role} />
                                  </div>
                                  <span className="text-[10px] text-slate-400 shrink-0">
                                    {formatTimeAgo(thread.last_message_at || thread.updated_at)}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-2 mt-0.5">
                                  <p className="text-[11.5px] text-slate-500 dark:text-slate-400 truncate">
                                    {thread.status === 'pending' &&
                                    thread.initiator_id === user?.id
                                      ? `Pending approval · ${thread.last_message}`
                                      : isIncomingReq
                                      ? `Request: "${thread.last_message}"`
                                      : thread.status === 'declined'
                                      ? 'Request declined'
                                      : thread.status === 'blocked'
                                      ? 'Conversation blocked'
                                      : thread.last_message}
                                  </p>
                                  {unread > 0 ? (
                                    <span className="min-w-[19px] h-[19px] px-1 rounded-full fk-crimson-btn text-[10px] font-black flex items-center justify-center tabular-nums shrink-0">
                                      {unread}
                                    </span>
                                  ) : thread.last_sender_id === user?.id ? (
                                    thread.status === 'accepted' ? (
                                      <CheckCheck className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                                    ) : (
                                      <Check className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                    )
                                  ) : null}
                                </div>
                              </div>
                            </button>
                          );
                        })
                      )}

                      {/* Inline user search suggestions when typing */}
                      {searchQuery.trim() && directoryResults.length > 0 && (
                        <div className="pt-2 space-y-1.5">
                          <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
                            Start New Private IB
                          </p>
                          {directoryResults.slice(0, 6).map((p) => (
                            <button
                              key={p.uid}
                              type="button"
                              onClick={() => openPrivateWithProfile(p)}
                              className="w-full text-left rounded-2xl bg-white dark:bg-[#151520] border border-slate-200 dark:border-white/10 px-2.5 py-2 flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <AvatarDot src={p.avatar_url} name={p.username} size="sm" />
                                <span className="text-xs font-bold text-[#111115] dark:text-white truncate">
                                  {p.username}
                                </span>
                                <RoleBadge role={p.role} />
                              </div>
                              <span className="text-[10px] font-black text-[#E11D2E] dark:text-[#F87171]">
                                Message →
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Footer matching screenshot */}
                <div className="px-3 py-2 border-t border-slate-200 dark:border-white/10 bg-white dark:bg-[#12121a] text-center shrink-0">
                  <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    Only verified Google users can send private message requests.
                  </p>
                </div>

                {/* Floating Compose Button */}
                <button
                  type="button"
                  onClick={() => setDirectoryOpen(true)}
                  aria-label="New Private Chat"
                  className="absolute right-3.5 bottom-12 w-12 h-12 rounded-full fk-crimson-btn flex items-center justify-center shadow-xl cursor-pointer active:scale-95 transition-transform"
                >
                  <MessageSquarePlus className="w-5 h-5" />
                </button>
              </>
            )}
          </motion.section>
        )}
      </div>

      {/* NEW PRIVATE CHAT USER DIRECTORY SHEET */}
      <AnimatePresence>
        {directoryOpen && (
          <div className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div
              className="fixed inset-0 bg-black/65 backdrop-blur-sm"
              onClick={() => setDirectoryOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              className="relative z-10 w-full sm:max-w-md max-h-[78dvh] rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#14141f] border border-slate-200 dark:border-white/15 shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display font-black text-sm text-[#111115] dark:text-white uppercase">
                    Start Private Chat (IB)
                  </h3>
                  <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                    Select a registered user to send 1 request message.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDirectoryOpen(false)}
                  className="w-8 h-8 rounded-full fk-neo-icon-btn flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-3 border-b border-slate-200 dark:border-white/10">
                <div className="h-10 rounded-full fk-search-pill px-3.5 flex items-center gap-2">
                  <Search className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search registered users..."
                    className="flex-1 bg-transparent text-xs text-[#111115] dark:text-white outline-none"
                  />
                </div>
              </div>
              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {directoryResults.length === 0 ? (
                  <p className="text-center text-xs text-slate-500 py-8">
                    No other registered users found yet.
                  </p>
                ) : (
                  directoryResults.map((p) => (
                    <button
                      key={p.uid}
                      type="button"
                      onClick={() => openPrivateWithProfile(p)}
                      className="w-full text-left rounded-2xl bg-slate-50 dark:bg-[#1a1a27] hover:bg-slate-100 dark:hover:bg-[#232334] border border-slate-200 dark:border-white/10 p-2.5 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <AvatarDot
                          src={p.avatar_url}
                          name={p.username}
                          size="md"
                          online={p.is_online}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-extrabold text-[#111115] dark:text-white truncate">
                              {p.username}
                            </span>
                            <RoleBadge role={p.role} />
                          </div>
                          {isAdmin && adminUsersMap[p.uid]?.email && (
                            <p className="text-[10px] font-mono text-[#E11D2E] dark:text-[#F87171] truncate">
                              {adminUsersMap[p.uid].email}
                            </p>
                          )}
                        </div>
                      </div>
                      <span className="px-3 py-1 rounded-full fk-crimson-btn text-[10px] font-black shrink-0">
                        Chat IB
                      </span>
                    </button>
                  ))
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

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
