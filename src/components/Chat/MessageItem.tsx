import React, { useState, useEffect } from 'react';
import {
  Check,
  CheckCheck,
  Play,
  Pause,
  Copy,
  Pin,
  PinOff,
  Trash2,
  Reply,
  Eye,
  MoreVertical,
  Volume2,
  Maximize2,
  X,
  Forward,
  ChevronDown,
  ChevronRight,
  Pencil,
} from 'lucide-react';
import { Message, User } from '../../types/telegram';
import { useTelegram } from '../../context/TelegramContext';
import { useAuth } from '../../context/AuthContext';

interface MessageItemProps {
  message: Message;
  onReplyTo: (msg: Message) => void;
  onEditMessage?: (msg: Message) => void;
  onForwardMessage?: (msg: Message) => void;
  isSelected?: boolean;
  selectionMode?: boolean;
  onToggleSelect?: (messageId: string) => void;
  seenUser?: User | null;
  isHighlighted?: boolean;
  onScrollToMessage?: (messageId: string) => void;
}

export const MessageItem: React.FC<MessageItemProps> = ({
  message,
  onReplyTo,
  onEditMessage,
  onForwardMessage,
  isSelected = false,
  selectionMode = false,
  onToggleSelect,
  seenUser,
  isHighlighted,
  onScrollToMessage,
}) => {
  const { addReaction, votePoll, deleteMessage, pinMessage, activeChatId, theme, globalUsers, chats, joinChat, setActiveChatId } = useTelegram();
  const { user } = useAuth();
  const [isPlayingVoice, setIsPlayingVoice] = useState(false);
  const [voicePlaybackSpeed, setVoicePlaybackSpeed] = useState<number>(1);
  const [showSpoiler, setShowSpoiler] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [showVideoModal, setShowVideoModal] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [showImageLightbox, setShowImageLightbox] = useState(false);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const [showMoreReactions, setShowMoreReactions] = useState(false);
  const [showSeenDetails, setShowSeenDetails] = useState(false);

  useEffect(() => {
    const closeMenu = () => {
      setContextMenu(null);
      setShowMoreReactions(false);
      setShowSeenDetails(false);
    };
    window.addEventListener('click', closeMenu);
    window.addEventListener('contextmenu', closeMenu);
    window.addEventListener('tg-close-msg-menus', closeMenu);
    return () => {
      window.removeEventListener('click', closeMenu);
      window.removeEventListener('contextmenu', closeMenu);
      window.removeEventListener('tg-close-msg-menus', closeMenu);
    };
  }, []);

  const openMessageMenu = (clientX: number, clientY: number) => {
    window.dispatchEvent(new CustomEvent('tg-close-msg-menus'));
    const pillWidth = 338;
    const estHeight = 365;
    const x = Math.min(Math.max(12, clientX - 180), Math.max(12, window.innerWidth - pillWidth - 12));
    const y = Math.min(Math.max(12, clientY - 40), Math.max(12, window.innerHeight - estHeight - 12));
    setShowMoreReactions(false);
    setShowSeenDetails(false);
    setContextMenu({ x, y });
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    openMessageMenu(e.clientX, e.clientY);
  };

  const isOutgoing = message.senderId === user?.id || (message.senderId === 'user_me');
  const isLight = theme === 'light';

  const handleCopyCode = (codeText: string) => {
    navigator.clipboard.writeText(codeText);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const toggleVoiceSpeed = () => {
    if (voicePlaybackSpeed === 1) setVoicePlaybackSpeed(1.5);
    else if (voicePlaybackSpeed === 1.5) setVoicePlaybackSpeed(2);
    else setVoicePlaybackSpeed(1);
  };

  // Process markdown formatting like **bold**, `code`, ```code```, ||spoiler||
  const renderFormattedText = (text: string) => {
    if (!text) return null;

    const linkify = (str: string) => {
      const urlRegex = /(https?:\/\/[^\s]+|www\.[^\s]+)/g;
      const splitStr = str.split(urlRegex);
      return splitStr.map((part, i) => {
        if (i % 2 === 1) {
          const href = part.startsWith('www.') ? `http://${part}` : part;
          const joinMatch = href.match(/[?&]join=([^&\s]+)/);
          return (
            <a
              key={i}
              href={href}
              target={joinMatch ? undefined : '_blank'}
              rel={joinMatch ? undefined : 'noopener noreferrer'}
              className={isOutgoing && !isLight ? 'text-white underline hover:text-white/90 transition-colors cursor-pointer' : 'text-[#3898ff] hover:underline hover:text-[#5ea8ff] transition-colors cursor-pointer'}
              onClick={(e) => {
                e.stopPropagation();
                if (joinMatch && joinMatch[1]) {
                  e.preventDefault();
                  joinChat(decodeURIComponent(joinMatch[1]));
                }
              }}
            >
              {part}
            </a>
          );
        }
        return part;
      });
    };

    // Check code blocks ```code```
    if (text.startsWith('```') && text.endsWith('```')) {
      const codeContent = text.slice(3, -3).trim();
      return (
        <div className="my-1 rounded-xl bg-slate-900 p-3 border border-slate-800 font-mono text-xs text-sky-300 relative group">
          <button
            onClick={() => handleCopyCode(codeContent)}
            className="absolute top-2 right-2 bg-slate-800 hover:bg-slate-700 text-slate-300 px-2 py-1 rounded-lg text-[10px] font-sans flex items-center gap-1 opacity-80 group-hover:opacity-100"
          >
            <Copy className="w-3 h-3" />
            {copiedCode ? 'Copied!' : 'Copy Code'}
          </button>
          <pre className="overflow-x-auto whitespace-pre-wrap">{codeContent}</pre>
        </div>
      );
    }

    // Spoiler text ||text||
    if (text.includes('||')) {
      const parts = text.split('||');
      return (
        <span>
          {parts.map((part, index) => {
            if (index % 2 === 1) {
              return (
                <span
                  key={index}
                  onClick={() => setShowSpoiler(!showSpoiler)}
                  className={`cursor-pointer px-1 py-0.5 rounded transition-all ${
                    showSpoiler
                      ? 'bg-blue-100 text-slate-800'
                      : 'bg-slate-400 text-transparent select-none blur-[3px] hover:blur-xs'
                  }`}
                >
                  {part}
                </span>
              );
            }
            return linkify(part);
          })}
        </span>
      );
    }

    return <span className="whitespace-pre-wrap leading-[1.35]">{linkify(text)}</span>;
  };

  const hasReactions = Boolean(message.reactions && message.reactions.length > 0);
  const hasInviteLink = Boolean(message.inviteChatId || message.text?.match(/[?&]join=([^&\s]+)/));
  const inlineMeta =
    Boolean(message.text) &&
    !hasReactions &&
    !message.mediaType &&
    !message.poll &&
    !hasInviteLink;

  return (
    <div
      id={`message-${message.id}`}
      onClick={
        selectionMode
          ? (e) => {
              e.stopPropagation();
              onToggleSelect?.(message.id);
            }
          : undefined
      }
      className={`flex flex-col my-0.5 px-1 sm:px-2 group relative transition-all duration-300 rounded-2xl ${
        isOutgoing ? 'items-end' : 'items-start'
      } ${
        isSelected
          ? isLight
            ? 'bg-blue-500/15'
            : 'bg-[#c82348]/20'
          : isHighlighted
          ? isLight
            ? 'bg-blue-100/80 shadow-md scale-[1.01]'
            : 'bg-blue-900/40 shadow-md scale-[1.01]'
          : ''
      }`}
    >

      {/* Message Bubble Wrapper */}
      <div className="flex items-end gap-1.5 sm:gap-2 max-w-full">
        {/* Message Bubble Container */}
        <div className="flex items-end gap-1.5 sm:gap-2 max-w-[85vw] sm:max-w-[75vw] md:max-w-[65vw]">
          {!isOutgoing && (
            <img
              src={globalUsers?.[message.senderId]?.avatar || message.senderAvatar || 'https://telegram.org/img/t_logo.png'}
              alt={message.senderName}
              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full object-cover shrink-0 mb-1 border ${
                isLight ? 'border-slate-200' : 'border-white/10'
              }`}
            />
          )}

          <div
            onContextMenu={handleContextMenu}
            onClick={(e) => {
              if (selectionMode) return;
              const target = e.target as HTMLElement;
              if (target.closest('a, button')) return;
              e.stopPropagation();
              openMessageMenu(e.clientX, e.clientY);
            }}
            className={`group/bubble relative text-[13.5px] break-words cursor-pointer ${
              message.mediaType === 'video_note' || message.mediaType === 'image' || message.mediaType === 'sticker'
                ? 'p-0 bg-transparent border-0 shadow-none'
                : `px-3 py-1.5 rounded-[18px] ${
                    isOutgoing
                      ? (isLight
                          ? 'bg-[#eeffde] text-slate-900 rounded-br-[4px] shadow-xs'
                          : 'bg-[#c82348] text-white rounded-br-[4px] shadow-xs')
                      : isLight
                      ? 'bg-white text-slate-800 rounded-bl-[4px] shadow-xs border border-slate-200'
                      : 'bg-[#252425] text-[#f2f1f3] rounded-bl-[4px] border border-white/[0.05] shadow-xs'
                  }`
            }`}
        >
          {/* Reply To Parent Header */}
          {message.replyToText && (
            <div
              onClick={(e) => {
                e.stopPropagation();
                if (message.replyToMessageId) {
                  if (onScrollToMessage) {
                    onScrollToMessage(message.replyToMessageId);
                  } else {
                    const el = document.getElementById(`message-${message.replyToMessageId}`);
                    if (el) {
                      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }
                  }
                }
              }}
              className={`mb-2 px-2.5 py-1.5 rounded-lg text-xs border-l-2 cursor-pointer transition-all hover:opacity-90 active:scale-[0.98] select-none ${
                isOutgoing
                  ? isLight
                    ? 'bg-emerald-500/10 border-emerald-600 text-slate-700 hover:bg-emerald-500/15'
                    : 'bg-black/20 border-white/80 text-white hover:bg-black/30'
                  : isLight
                  ? 'bg-slate-100 border-blue-600 text-slate-700 hover:bg-slate-200/80'
                  : 'bg-white/[0.05] border-[#c82348] text-gray-200 hover:bg-white/[0.08]'
              }`}
              title="Biriktirilgan xabarga o'tish"
            >
              <span className="font-semibold block">{message.replyToSenderName}</span>
              <span className="truncate block opacity-90">{message.replyToText}</span>
            </div>
          )}

          {/* Sender Name in Groups */}
          {!isOutgoing && message.mediaType !== 'video_note' && (
            <span
              className={`text-xs font-semibold block mb-1 ${
                isLight ? 'text-blue-600' : 'text-[#ff7a98]'
              }`}
            >
              {message.senderName}
            </span>
          )}

          {/* Sticker Attachment */}
          {message.mediaType === 'sticker' && message.mediaUrl && (
            <div className="my-1 flex justify-center">
              <img
                src={message.mediaUrl}
                alt="Sticker"
                className="w-32 h-32 object-contain hover:scale-105 transition-transform"
              />
            </div>
          )}

          {/* GIF Attachment */}
          {message.mediaType === 'gif' && message.mediaUrl && (
            <div className="my-1 rounded-xl overflow-hidden max-h-80 relative group shadow-sm">
              <img
                src={message.mediaUrl}
                alt="GIF"
                className="w-full h-full object-cover rounded-xl"
              />
              <span className="absolute bottom-2 left-2 bg-black/60 backdrop-blur-md text-white text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider">
                GIF
              </span>
            </div>
          )}

          {/* Media Image Attachment */}
          {message.mediaType === 'image' && message.mediaUrl && (
            <div className="my-1 flex flex-col items-end">
              <div
                onClick={(e) => { e.stopPropagation(); setShowImageLightbox(true); }}
                className="relative rounded-2xl overflow-hidden max-h-80 cursor-pointer group shadow-md border border-white/10"
              >
                <img
                  src={message.mediaUrl}
                  alt="Attached"
                  className="w-full h-full object-cover rounded-2xl transition-transform duration-200 group-hover:scale-[1.01]"
                />
                {/* Timestamp Floating Badge over image */}
                <div className="absolute bottom-2 right-2 bg-black/60 text-white text-[10px] px-2 py-0.5 rounded-full backdrop-blur-md border border-white/10 flex items-center gap-1 shadow-md tabular-nums">
                  <span>{message.timestamp}</span>
                  {isOutgoing && (
                    message.isRead ? (
                      <CheckCheck className="w-3.5 h-3.5 text-sky-300 stroke-[2.5]" />
                    ) : (
                      <Check className="w-3.5 h-3.5 opacity-80" />
                    )
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Circular Video Note ("Кружочек") - No background box, standalone circle */}
          {message.mediaType === 'video_note' && (
            <div className="my-1 flex flex-col items-center group">
              <div
                onClick={(e) => { e.stopPropagation(); setShowVideoModal(true); }}
                className="relative w-52 h-52 sm:w-60 sm:h-60 rounded-full overflow-hidden border-2 border-white/90 shadow-2xl cursor-pointer bg-black transition-transform hover:scale-[1.02] active:scale-98 ring-4 ring-black/10"
              >
                <video
                  src={message.mediaUrl || 'https://assets.mixkit.co/videos/preview/mixkit-womans-feet-splashing-in-the-water-41221-large.mp4'}
                  autoPlay
                  loop
                  muted={true}
                  playsInline
                  className="w-full h-full object-cover rounded-full"
                  onTimeUpdate={(e) => {
                    const target = e.target as HTMLVideoElement;
                    if (target.duration) {
                      setVideoProgress(target.currentTime / target.duration);
                    }
                  }}
                />
                

                {/* Duration Badge */}
                <div className="absolute bottom-3 right-5 bg-black/70 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full backdrop-blur-md border border-white/20 shadow-md">
                  {message.text.includes('(') ? message.text.split('(')[1].replace(')', '') : '0:08'}
                </div>
              </div>

              {/* Timestamp Floating Badge for standalone video note */}
              <div className="mt-1 flex items-center gap-1.5 bg-black/60 text-white text-[10px] px-2.5 py-0.5 rounded-full backdrop-blur-md border border-white/10 shadow-xs">
                <span>{message.timestamp}</span>
                {isOutgoing && (
                  message.isRead ? (
                    <CheckCheck className="w-3.5 h-3.5 text-sky-400 stroke-[2.5]" />
                  ) : (
                    <Check className="w-3.5 h-3.5 opacity-80" />
                  )
                )}
              </div>
            </div>
          )}

          {/* Voice Note Player */}
          {message.mediaType === 'voice' && (
            <div className="flex items-center gap-3 py-1 px-1">
              <button
                onClick={() => {
                  const newPlaying = !isPlayingVoice;
                  setIsPlayingVoice(newPlaying);
                  if (message.mediaUrl) {
                    let audioEl = document.getElementById(`audio_${message.id}`) as HTMLAudioElement;
                    if (!audioEl) {
                      audioEl = new Audio(message.mediaUrl);
                      audioEl.id = `audio_${message.id}`;
                    }
                    if (newPlaying) {
                      audioEl.playbackRate = voicePlaybackSpeed;
                      audioEl.play().catch(() => {});
                    } else {
                      audioEl.pause();
                    }
                  }
                }}
                className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 shadow-xs transition-transform active:scale-95 ${
                  isOutgoing
                    ? isLight
                      ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                      : 'bg-white text-[#c82348] hover:bg-slate-100'
                    : isLight
                    ? 'bg-blue-500 text-white hover:bg-blue-600'
                    : 'bg-[#c82348] text-white hover:bg-[#b31e40]'
                }`}
              >
                {isPlayingVoice ? (
                  <Pause className="w-5 h-5 fill-current" />
                ) : (
                  <Play className="w-5 h-5 fill-current ml-0.5" />
                )}
              </button>

              <div className="flex-1 min-w-[140px]">
                <div className="flex items-center gap-1 h-6">
                  {/* Waveform Bars */}
                  {[40, 70, 30, 90, 60, 100, 45, 80, 50, 75, 35, 95, 60, 40].map((h, i) => (
                    <div
                      key={i}
                      className={`flex-1 rounded-full transition-all ${
                        isPlayingVoice && i % 3 === 0
                          ? isOutgoing
                            ? isLight
                              ? 'bg-emerald-600 animate-pulse'
                              : 'bg-white animate-pulse'
                            : 'bg-[#ff6b8b] animate-pulse'
                          : isOutgoing
                          ? isLight
                            ? 'bg-emerald-500/40'
                            : 'bg-white/60'
                          : isLight
                          ? 'bg-slate-300'
                          : 'bg-white/25'
                      }`}
                      style={{ height: `${h}%` }}
                    />
                  ))}
                </div>
                <div
                  className={`flex justify-between items-center text-[10px] mt-1 tabular-nums ${
                    isOutgoing
                      ? isLight
                        ? 'text-slate-500'
                        : 'text-white/75'
                      : isLight
                      ? 'text-slate-500'
                      : 'text-[#8e8e93]'
                  }`}
                >
                  <span>{message.text.includes('(') ? message.text.split('(')[1].replace(')', '') : '0:05'}</span>
                  <button
                    onClick={toggleVoiceSpeed}
                    className="font-bold bg-black/15 px-1.5 py-0.2 rounded hover:bg-black/25"
                  >
                    {voicePlaybackSpeed}x
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Poll Display */}
          {message.poll && (
            <div
              className={`my-2 p-3 rounded-xl border space-y-2 ${
                isOutgoing
                  ? 'bg-black/20 border-white/20'
                  : isLight
                  ? 'bg-slate-50 border-slate-200'
                  : 'bg-white/[0.03] border-white/[0.06]'
              }`}
            >
              <h4 className="font-semibold text-sm">{message.poll.question}</h4>
              <p className="text-[11px] opacity-75">
                {message.poll.isAnonymous ? 'Anonymous Poll' : 'Public Poll'}
              </p>

              <div className="space-y-2 mt-2">
                {message.poll.options.map((opt) => {
                  const totalVotes = message.poll!.options.reduce((acc, o) => acc + o.votes, 0);
                  const percentage = totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0;
                  const userId = 'user_me';
                  const isVoted = opt.voters.includes(userId);

                  return (
                    <button
                      key={opt.id}
                      onClick={() => {
                        if (activeChatId) votePoll(activeChatId, message.id, opt.id);
                      }}
                      className={`w-full text-left p-2 rounded-lg border text-xs transition-all relative overflow-hidden ${
                        isVoted
                          ? isOutgoing
                            ? 'border-white bg-white/20 font-medium'
                            : isLight
                            ? 'border-blue-600 bg-blue-50 font-medium'
                            : 'border-[#3898ff] bg-[#3898ff]/15 text-white font-medium'
                          : isLight
                          ? 'border-slate-200 hover:border-blue-300 bg-white/50'
                          : 'border-white/[0.08] hover:border-[#3898ff]/50 bg-white/[0.03] text-gray-100'
                      }`}
                    >
                      <div
                        className="absolute left-0 top-0 bottom-0 bg-[#3898ff]/30 transition-all"
                        style={{ width: `${percentage}%` }}
                      />
                      <div className="relative flex justify-between items-center z-10 tabular-nums">
                        <span>{opt.text}</span>
                        <span className="font-bold">{percentage}%</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Message Text (with compact inline meta when plain text) */}
          {inlineMeta ? (
            <div className="flex flex-wrap items-end gap-x-2 gap-y-0.5">
              {message.text && renderFormattedText(message.text)}
              <span
                className={`inline-flex items-center gap-1 shrink-0 ml-auto tabular-nums text-[10.5px] leading-none pb-[1px] ${
                  isOutgoing
                    ? isLight
                      ? 'text-slate-500'
                      : 'text-white/75'
                    : isLight
                    ? 'text-slate-400'
                    : 'text-[#8e8e93]'
                }`}
              >
                {message.viewsCount && (
                  <span className="inline-flex items-center gap-0.5 opacity-80">
                    <Eye className="w-2.5 h-2.5" />
                    {message.viewsCount}
                  </span>
                )}
                {message.isPinned && (
                  <span className="inline-flex items-center opacity-80" title="Pinned message">
                    <Pin className="w-2.5 h-2.5 rotate-45 text-[#5ea8ff]" />
                  </span>
                )}
                {message.isEdited && <span className="opacity-75">edited</span>}
                <span>{message.timestamp}</span>
                {isOutgoing && (
                  <span className="inline-flex items-center" title={message.isRead ? 'Read (Oqildi)' : 'Delivered'}>
                    {message.isRead ? (
                      <CheckCheck className={`w-3.5 h-3.5 stroke-[2.2] ${isLight ? 'text-emerald-600' : 'text-white/90'}`} />
                    ) : (
                      <Check className="w-3 h-3 opacity-80" />
                    )}
                  </span>
                )}
              </span>
            </div>
          ) : (
            message.text && renderFormattedText(message.text)
          )}

          {/* Channel / Group Invite Card */}
          {(() => {
            const textJoinMatch = message.text?.match(/[?&]join=([^&\s]+)/);
            const targetJoinId = message.inviteChatId || (textJoinMatch ? decodeURIComponent(textJoinMatch[1]) : undefined);
            if (!targetJoinId) return null;

            const liveTargetChat = chats.find(
              (c) => c.id === targetJoinId || (c.username && c.username.toLowerCase() === targetJoinId.toLowerCase())
            );
            const inviteName = liveTargetChat?.name || message.inviteChatName || 'Channel';
            const inviteType = liveTargetChat?.type || message.inviteChatType || 'channel';
            const inviteAvatar = liveTargetChat?.avatar || message.inviteChatAvatar;
            const inviteMembers = liveTargetChat?.membersCount ?? message.inviteChatMembersCount;
            const myIds = [user?.id, 'user_me'].filter(Boolean) as string[];
            const alreadyJoined = Boolean(
              liveTargetChat?.memberIds && myIds.some((id) => liveTargetChat.memberIds?.includes(id))
            );

            return (
              <div
                onClick={(e) => e.stopPropagation()}
                className={`mt-2.5 p-2.5 rounded-xl border flex flex-col gap-2.5 ${
                  isOutgoing && !isLight
                    ? 'bg-black/20 border-white/20'
                    : isLight
                    ? 'bg-slate-50 border-slate-200'
                    : 'bg-white/[0.05] border-white/10'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-full bg-[#3898ff] overflow-hidden flex items-center justify-center text-white font-semibold shrink-0">
                    {inviteAvatar ? (
                      <img src={inviteAvatar} alt={inviteName} className="w-full h-full object-cover" />
                    ) : (
                      inviteName.charAt(0).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-[13px] truncate">{inviteName}</div>
                    <div
                      className={`text-[11px] truncate ${
                        isOutgoing && !isLight ? 'text-white/75' : isLight ? 'text-slate-500' : 'text-[#8e8e93]'
                      }`}
                    >
                      {inviteType === 'channel' ? 'Channel' : 'Group'}
                      {inviteMembers ? ` • ${inviteMembers.toLocaleString()} members` : ''}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (alreadyJoined && liveTargetChat) {
                      setActiveChatId(liveTargetChat.id);
                    } else {
                      joinChat(targetJoinId);
                    }
                  }}
                  className={`w-full py-1.5 px-3 rounded-lg text-xs font-semibold uppercase tracking-wide transition-colors cursor-pointer ${
                    alreadyJoined
                      ? isOutgoing && !isLight
                        ? 'bg-white/20 hover:bg-white/30 text-white'
                        : isLight
                        ? 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                        : 'bg-white/10 hover:bg-white/15 text-white'
                      : isOutgoing && !isLight
                      ? 'bg-white text-[#c82348] hover:bg-white/90'
                      : isLight
                      ? 'bg-blue-500 hover:bg-blue-600 text-white'
                      : 'bg-[#c82348] hover:bg-[#b31e40] text-white'
                  }`}
                >
                  {alreadyJoined
                    ? `Open ${inviteType === 'channel' ? 'Channel' : 'Group'}`
                    : `Join ${inviteType === 'channel' ? 'Channel' : 'Group'}`}
                </button>
              </div>
            );
          })()}

          {/* Bottom Reactions & Meta Info (shown when not inline) */}
          {!inlineMeta && (
            <div className="flex items-center justify-between gap-2 mt-1 text-[10.5px]">
              {/* Reactions */}
              <div className="flex items-center gap-1 flex-wrap">
                {message.reactions?.map((r) => {
                  const hasReacted = r.users?.includes(user?.id || 'me');
                  return (
                  <button
                    key={r.emoji}
                    onClick={() => {
                      if (activeChatId) addReaction(activeChatId, message.id, r.emoji);
                    }}
                    className={`px-2 py-0.5 rounded-full text-xs font-semibold flex items-center gap-1 border transition-colors tabular-nums ${
                      hasReacted 
                        ? isLight
                          ? 'bg-blue-100 border-blue-300 text-blue-700'
                          : isOutgoing
                          ? 'bg-white/25 border-white/40 text-white'
                          : 'bg-[#3898ff]/25 border-[#3898ff]/50 text-[#66b2ff]'
                        : isOutgoing
                          ? isLight
                            ? 'bg-black/5 border-black/10 text-slate-700 hover:bg-black/10'
                            : 'bg-white/20 border-white/10 text-white hover:bg-white/30'
                          : isLight
                          ? 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                          : 'bg-white/[0.08] border-white/[0.06] text-gray-200 hover:bg-white/[0.14]'
                    }`}
                  >
                    <span>{r.emoji}</span>
                    <span>{r.count}</span>
                  </button>
                )})}
              </div>

              {/* Time & Read Status */}
              <div
                className={`flex items-center gap-1 shrink-0 ml-auto tabular-nums ${
                  isOutgoing
                    ? isLight
                      ? 'text-slate-500'
                      : 'text-white/75'
                    : isLight
                    ? 'text-slate-400'
                    : 'text-[#8e8e93]'
                }`}
              >
                {message.viewsCount && (
                  <span className="flex items-center gap-0.5 opacity-80">
                    <Eye className="w-3 h-3" />
                    {message.viewsCount}
                  </span>
                )}

                {message.isPinned && (
                  <span className="inline-flex items-center opacity-80" title="Pinned message">
                    <Pin className="w-3 h-3 rotate-45 text-[#5ea8ff]" />
                  </span>
                )}

                {message.isEdited && <span className="opacity-75">edited</span>}
                <span>{message.timestamp}</span>

                {isOutgoing && (
                  <span className="inline-flex items-center ml-0.5" title={message.isRead ? 'Read (Oqildi)' : 'Delivered'}>
                    {message.isRead ? (
                      <CheckCheck className={`w-3.5 h-3.5 stroke-[2.2] ${isLight ? 'text-emerald-600' : 'text-white/90'}`} />
                    ) : (
                      <Check className="w-3 h-3 opacity-80" />
                    )}
                  </span>
                )}
              </div>
            </div>
          )}
          
          {/* Telegram-style single quick-reaction hover button */}
          <div
            className={`absolute top-1/2 -translate-y-1/2 ${
              isOutgoing ? 'right-full pr-1.5' : 'left-full pl-1.5'
            } opacity-0 group-hover/bubble:opacity-100 pointer-events-none group-hover/bubble:pointer-events-auto transition-all duration-150 z-10`}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (activeChatId) addReaction(activeChatId, message.id, '👍');
              }}
              title="React with 👍"
              className={`w-7 h-7 rounded-full flex items-center justify-center text-[15px] leading-none shadow-md border transition-transform duration-150 hover:scale-110 active:scale-95 cursor-pointer ${
                isLight
                  ? 'bg-white/95 hover:bg-slate-50 border-slate-200/90'
                  : 'bg-[#1f1e20]/95 hover:bg-[#2b2a2d] border-white/[0.06]'
              }`}
            >
              👍
            </button>
          </div>
        </div>
      </div>
      </div>

      {/* Telegram-style Click / Context Menu */}
      {contextMenu && (
        <div
          className="fixed z-50 flex flex-col items-center animate-in fade-in zoom-in-95 duration-100"
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Floating Quick Reactions Pill */}
          <div
            className={`flex items-center gap-0.5 px-2 py-1 mb-1.5 rounded-full shadow-2xl border ${
              isLight ? 'bg-white border-slate-200' : 'bg-[#1a191b] border-white/[0.06]'
            }`}
          >
            {['👍', '👎', '❤️', '🔥', '🎉', '😁', '😢', '🙏'].map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  if (activeChatId) addReaction(activeChatId, message.id, emoji);
                  setContextMenu(null);
                }}
                className={`text-[19px] leading-none hover:scale-120 transition-transform w-8 h-8 flex items-center justify-center rounded-full cursor-pointer ${
                  isLight ? 'hover:bg-slate-100' : 'hover:bg-white/[0.08]'
                }`}
              >
                {emoji}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setShowMoreReactions((prev) => !prev)}
              className={`w-7 h-7 flex items-center justify-center rounded-full transition-colors cursor-pointer ${
                isLight ? 'text-slate-500 hover:bg-slate-100' : 'text-[#9e9d9f] hover:text-white hover:bg-white/[0.08]'
              }`}
              title="More reactions"
            >
              <ChevronDown className={`w-4 h-4 transition-transform ${showMoreReactions ? 'rotate-180' : ''}`} />
            </button>
          </div>

          {showMoreReactions && (
            <div
              className={`flex flex-wrap items-center gap-0.5 px-2 py-1.5 mb-1.5 max-w-[320px] rounded-2xl shadow-2xl border ${
                isLight ? 'bg-white border-slate-200' : 'bg-[#1a191b] border-white/[0.06]'
              }`}
            >
              {['🥰', '👏', '🤔', '🤯', '😱', '🤬', '🥳', '🤩', '👌', '💯', '🤣', '💔'].map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    if (activeChatId) addReaction(activeChatId, message.id, emoji);
                    setContextMenu(null);
                  }}
                  className={`text-[18px] leading-none hover:scale-120 transition-transform w-7 h-7 flex items-center justify-center rounded-full cursor-pointer ${
                    isLight ? 'hover:bg-slate-100' : 'hover:bg-white/[0.08]'
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}

          {/* Main Context Menu Card */}
          <div
            className={`w-[216px] shadow-2xl rounded-2xl border overflow-hidden flex flex-col py-1.5 ${
              isLight ? 'bg-white border-slate-200' : 'bg-[#1a191b] border-white/[0.06]'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                onReplyTo(message);
                setContextMenu(null);
              }}
              className={`mx-1.5 px-2.5 py-1.5 rounded-lg flex items-center gap-3.5 text-[13.5px] font-normal transition-colors text-left cursor-pointer ${
                isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-white/[0.07] text-[#ecebed]'
              }`}
            >
              <Reply className="w-4 h-4 opacity-80 shrink-0" />
              <span>Reply</span>
            </button>

            {isOutgoing && Boolean(message.text) && !message.mediaType && (
              <button
                type="button"
                onClick={() => {
                  onEditMessage?.(message);
                  setContextMenu(null);
                }}
                className={`mx-1.5 px-2.5 py-1.5 rounded-lg flex items-center gap-3.5 text-[13.5px] font-normal transition-colors text-left cursor-pointer ${
                  isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-white/[0.07] text-[#ecebed]'
                }`}
              >
                <Pencil className="w-4 h-4 opacity-80 shrink-0" />
                <span>Edit</span>
              </button>
            )}

            {Boolean(message.text) && (
              <button
                type="button"
                onClick={() => {
                  if (message.text) handleCopyCode(message.text);
                  setContextMenu(null);
                }}
                className={`mx-1.5 px-2.5 py-1.5 rounded-lg flex items-center gap-3.5 text-[13.5px] font-normal transition-colors text-left cursor-pointer ${
                  isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-white/[0.07] text-[#ecebed]'
                }`}
              >
                <Copy className="w-4 h-4 opacity-80 shrink-0" />
                <span>Copy text</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (activeChatId) pinMessage(activeChatId, message.id);
                setContextMenu(null);
              }}
              className={`mx-1.5 px-2.5 py-1.5 rounded-lg flex items-center gap-3.5 text-[13.5px] font-normal transition-colors text-left cursor-pointer ${
                isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-white/[0.07] text-[#ecebed]'
              }`}
            >
              {message.isPinned ? (
                <>
                  <PinOff className="w-4 h-4 opacity-80 text-amber-500 shrink-0" />
                  <span>Unpin</span>
                </>
              ) : (
                <>
                  <Pin className="w-4 h-4 opacity-80 shrink-0" />
                  <span>Pin</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                onForwardMessage?.(message);
                setContextMenu(null);
              }}
              className={`mx-1.5 px-2.5 py-1.5 rounded-lg flex items-center gap-3.5 text-[13.5px] font-normal transition-colors text-left cursor-pointer ${
                isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-white/[0.07] text-[#ecebed]'
              }`}
            >
              <Forward className="w-4 h-4 opacity-80 shrink-0" />
              <span>Forward</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onToggleSelect?.(message.id);
                setContextMenu(null);
              }}
              className={`mx-1.5 px-2.5 py-1.5 rounded-lg flex items-center gap-3.5 text-[13.5px] font-normal transition-colors text-left cursor-pointer ${
                isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-white/[0.07] text-[#ecebed]'
              }`}
            >
              <CheckCheck className="w-4 h-4 opacity-80 shrink-0" />
              <span>Select</span>
            </button>

            {isOutgoing && message.isRead && seenUser && (
              <>
                <div className={`my-1 border-t ${isLight ? 'border-slate-100' : 'border-white/[0.06]'}`} />
                <button
                  type="button"
                  onClick={() => setShowSeenDetails((prev) => !prev)}
                  className={`mx-1.5 px-2.5 py-1.5 rounded-lg flex items-center justify-between text-[13.5px] font-normal transition-colors text-left cursor-pointer ${
                    isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-white/[0.07] text-[#ecebed]'
                  }`}
                >
                  <span className="flex items-center gap-3.5">
                    <CheckCheck className="w-4 h-4 opacity-80 shrink-0" />
                    <span>1 Seen</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <img
                      src={seenUser.avatar || 'https://telegram.org/img/t_logo.png'}
                      alt={seenUser.name}
                      className="w-5 h-5 rounded-full object-cover"
                    />
                    <ChevronRight className={`w-3.5 h-3.5 opacity-60 transition-transform ${showSeenDetails ? 'rotate-90' : ''}`} />
                  </span>
                </button>
                {showSeenDetails && (
                  <div
                    className={`mx-2 px-2.5 py-1.5 mb-1 rounded-lg flex items-center gap-2 text-xs ${
                      isLight ? 'bg-slate-50 text-slate-700' : 'bg-white/[0.04] text-[#c7c6c8]'
                    }`}
                  >
                    <img
                      src={seenUser.avatar || 'https://telegram.org/img/t_logo.png'}
                      alt={seenUser.name}
                      className="w-5 h-5 rounded-full object-cover shrink-0"
                    />
                    <span className="truncate flex-1">{seenUser.name}</span>
                  </div>
                )}
              </>
            )}

            {isOutgoing && (
              <button
                type="button"
                onClick={() => {
                  if (activeChatId) deleteMessage(activeChatId, message.id);
                  setContextMenu(null);
                }}
                className="mx-1.5 px-2.5 py-1.5 rounded-lg flex items-center gap-3.5 text-[13.5px] font-normal transition-colors text-left text-[#e5484d] hover:bg-red-500/10 cursor-pointer"
              >
                <Trash2 className="w-4 h-4 shrink-0" />
                <span>Delete</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Centered Large Circular Video Note Modal Overlay (Telegram Style) */}
      {showVideoModal && message.mediaType === 'video_note' && (
        <div
          onClick={() => setShowVideoModal(false)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex flex-col items-center justify-center p-4 animate-in fade-in zoom-in-95 cursor-pointer"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex flex-col items-center"
          >
            {/* Close Button */}
            <button
              onClick={() => setShowVideoModal(false)}
              className="absolute -top-12 right-0 text-white/80 hover:text-white p-2 rounded-full bg-white/10 hover:bg-white/20 transition-all shadow-lg"
            >
              <X className="w-6 h-6" />
            </button>

            {/* Large Circle Player */}
            <div className="relative w-80 h-80 sm:w-96 sm:h-96 rounded-full overflow-hidden border-4 border-white shadow-2xl bg-black flex items-center justify-center group ring-4 ring-white/20">
              <video
                src={message.mediaUrl || 'https://assets.mixkit.co/videos/preview/mixkit-womans-feet-splashing-in-the-water-41221-large.mp4'}
                autoPlay
                loop
                muted={false}
                playsInline
                className="w-full h-full object-cover rounded-full"
                onTimeUpdate={(e) => {
                  const target = e.target as HTMLVideoElement;
                  if (target.duration) {
                    setVideoProgress(target.currentTime / target.duration);
                  }
                }}
              />

              {/* Progress Ring */}
              <svg className="absolute inset-0 w-full h-full transform -rotate-90 pointer-events-none" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="48" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="1.5" />
                <circle
                  cx="50"
                  cy="50"
                  r="48"
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="2.5"
                  strokeDasharray="301.59"
                  strokeDashoffset={301.59 - (301.59 * videoProgress)}
                  strokeLinecap="round"
                />
              </svg>

              

              <div className="absolute bottom-4 bg-black/80 text-white text-xs font-bold px-3 py-1 rounded-full backdrop-blur-md border border-white/20 shadow-md">
                {message.text.includes('(') ? message.text.split('(')[1].replace(')', '') : '0:08'}
              </div>
            </div>

            <div className="mt-4 text-center text-white">
              <span className="font-semibold text-sm block">{message.senderName}</span>
              <span className="text-xs text-slate-300 block">Video Note • {message.timestamp}</span>
            </div>
          </div>
        </div>
      )}

      {/* Image Lightbox Modal */}
      {showImageLightbox && message.mediaType === 'image' && message.mediaUrl && (
        <div
          onClick={() => setShowImageLightbox(false)}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-4 animate-in fade-in"
        >
          <div className="relative max-w-4xl max-h-[90vh] flex flex-col items-center" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setShowImageLightbox(false)}
              className="absolute -top-12 right-0 text-white/80 hover:text-white p-2 rounded-full bg-white/10 hover:bg-white/20 transition-all shadow-lg"
            >
              <X className="w-6 h-6" />
            </button>
            <img
              src={message.mediaUrl}
              alt="Full size"
              className="max-w-full max-h-[80vh] object-contain rounded-2xl shadow-2xl border border-white/10"
            />
            <div className="mt-3 text-white/90 text-xs font-medium bg-black/60 px-4 py-1.5 rounded-full backdrop-blur-md border border-white/10">
              {message.text || 'Image'} • {message.timestamp}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
