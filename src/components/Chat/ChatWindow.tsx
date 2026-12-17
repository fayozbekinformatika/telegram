import { isUserOnline, formatLastSeen, useNow } from "../../lib/time";
import React, { useState, useEffect, useRef } from 'react';
import {
  Phone,
  Video,
  Search,
  MoreVertical,
  Pin,
  PinOff,
  Lock,
  Sparkles,
  Image as ImageIcon,
  Users,
  Bot,
  Check,
  ChevronDown,
  Info,
  X,
  ArrowLeft,
  UserPlus,
  LogOut,
  Bookmark,
  Cloud,
  PictureInPicture2,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { useTelegram } from '../../context/TelegramContext';
import { useAuth } from '../../context/AuthContext';
import { MessageItem } from './MessageItem';
import { MessageInput } from './MessageInput';
import { UserProfileModal } from '../Modals/UserProfileModal';
import { AddMembersModal } from '../Modals/AddMembersModal';
import { Message, User } from '../../types/telegram';

interface ChatWindowProps {
  onOpenCreatePoll: () => void;
  onOpenMiniApp?: () => void;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
}

export const ChatWindow: React.FC<ChatWindowProps> = ({
  onOpenCreatePoll,
  onOpenMiniApp,
  isExpanded = false,
  onToggleExpand,
}) => {
  const now = useNow(1000);
  const { user: currentUser } = useAuth();
  const { chats, activeChatId, setActiveChatId, messages, sendMessage, deleteMessage, startCall, theme, chatWallpaper, setSearchInChatMode, clearHistory, leaveChat, toggleMute, globalUsers, markChatAsRead, joinChat, pinMessage, getTypingUsers } = useTelegram();
  const [replyToMessage, setReplyToMessage] = useState<Message | null>(null);
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);
  const [forwardingMessage, setForwardingMessage] = useState<Message | null>(null);
  const [selectedMessageIds, setSelectedMessageIds] = useState<string[]>([]);
  const [isCompactView, setIsCompactView] = useState(false);
  const [currentPinnedIndex, setCurrentPinnedIndex] = useState(0);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const showToast = (msg: string) => { setToastMsg(msg); setTimeout(() => setToastMsg(''), 3000); };
  const [showProfile, setShowProfile] = useState(false);
  const [isAddMembersOpen, setIsAddMembersOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const isLight = theme === 'light';

  useEffect(() => {
    setSelectedMessageIds([]);
    setEditingMessage(null);
    setReplyToMessage(null);
  }, [activeChatId]);

  const activeChat = chats.find((c) => c.id === activeChatId);
  const myIds = [currentUser?.id, 'user_me'].filter(Boolean) as string[];
  const isJoined = activeChat && (
    activeChat.type !== 'group'
      ? true
      : Boolean(activeChat.memberIds && myIds.some(id => activeChat.memberIds?.includes(id)))
  );
  const chatMessages = activeChatId ? messages[activeChatId] || [] : [];
  const pinnedMessages = chatMessages.filter((m) => m.isPinned);

  useEffect(() => {
    if (activeChatId) {
      markChatAsRead(activeChatId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeChatId, chatMessages.length]);

  const getOtherUser = (chatId: string) => {
    const chat = chats.find(c => c.id === chatId);
    if (chat?.participantIds) {
      const otherId = chat.participantIds.find(id => !myIds.includes(id));
      if (otherId && globalUsers?.[otherId]) return globalUsers[otherId];
    }
    if (chat?.memberIds) {
      const otherId = chat.memberIds.find(id => !myIds.includes(id));
      if (otherId && globalUsers?.[otherId]) return globalUsers[otherId];
    }
    if (chatId.startsWith('private_')) {
      const otherUser = (Object.values(globalUsers) as User[]).find(
        u => !myIds.includes(u.id) && chatId.includes(u.id)
      );
      if (otherUser) return otherUser;
    }
    return null;
  };


  const displayAvatar = activeChat?.type === 'private' ? (getOtherUser(activeChat.id)?.avatar || activeChat?.avatar) : activeChat?.avatar;
  const displayName = activeChat?.type === 'private' ? (getOtherUser(activeChat.id)?.name || activeChat?.name) : activeChat?.name;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, highlightedMessageId]);

  const handleScrollToMessage = (messageId: string) => {
    const el = document.getElementById(`message-${messageId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightedMessageId(messageId);
      setTimeout(() => {
        setHighlightedMessageId(null);
      }, 2200);
    }
  };

  const handlePinnedClick = () => {
    if (pinnedMessages.length === 0) return;
    const targetIdx = currentPinnedIndex % pinnedMessages.length;
    const targetMsg = pinnedMessages[targetIdx];
    if (targetMsg) {
      handleScrollToMessage(targetMsg.id);
    }
    setCurrentPinnedIndex((prev) => (prev + 1) % pinnedMessages.length);
  };

  if (!activeChat) {
    return (
      <div
        className={`flex-1 hidden md:flex flex-col items-center justify-center p-8 text-center ${
          isLight ? 'tg-doodle-bg-light text-slate-500' : 'tg-doodle-bg-dark text-[#8e8e93]'
        }`}
      >
        <div
          className={`px-4 py-1.5 rounded-full text-[13px] font-medium ${
            isLight ? 'bg-white/85 text-slate-700 shadow-xs' : 'bg-[#212226]/90 text-[#d1d1d6] border border-white/[0.06]'
          }`}
        >
          Select a chat to start messaging
        </div>
      </div>
    );
  }

  const getChatAreaStyle = (): React.CSSProperties | undefined => {
    if (chatWallpaper?.startsWith('color:')) {
      return { backgroundColor: chatWallpaper.slice(6), backgroundImage: 'none' };
    }
    if (chatWallpaper?.startsWith('data:image/') || chatWallpaper?.startsWith('http')) {
      return {
        backgroundImage: `url(${chatWallpaper})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      };
    }
    if (chatWallpaper === 'forest') {
      return { background: 'linear-gradient(180deg, #162824 0%, #111c1a 100%)' };
    }
    if (chatWallpaper === 'astro') {
      return { backgroundColor: '#0c101b' };
    }
    if (chatWallpaper === 'pinky') {
      return { backgroundColor: '#17121c' };
    }
    return undefined;
  };

  return (
    <div className="flex-1 flex flex-row h-full w-full overflow-hidden relative">
      {/* Main Chat Area */}
      <div
        data-tour-id="tour-conversation"
        style={getChatAreaStyle()}
        className={`flex-1 flex flex-col relative h-full min-w-0 ${
          isLight ? 'tg-doodle-bg-light' : 'tg-doodle-bg-dark'
        } ${
          isCompactView
            ? 'max-w-[780px] mx-auto my-2 rounded-2xl border border-white/[0.06] shadow-2xl overflow-hidden'
            : ''
        }`}
      >
      
      {/* Header */}
      <div
        className={`relative z-30 flex items-center justify-between mx-2.5 sm:mx-3 mt-2 px-3 py-2 sm:px-3.5 sm:py-2 rounded-2xl border transition-colors ${
          isLight
            ? 'bg-white/95 backdrop-blur-md border-slate-200 shadow-xs'
            : 'bg-[#191819]/95 backdrop-blur-md border-white/[0.06] shadow-md'
        }`}
      >
        <div className="flex items-center gap-2.5 sm:gap-3 flex-1 min-w-0">
          <button
            onClick={() => setActiveChatId(null)}
            className={`md:hidden p-1.5 sm:p-2 mr-1 -ml-1.5 rounded-full transition-colors ${
              isLight
                ? 'hover:bg-slate-100 text-slate-700'
                : 'hover:bg-white/[0.06] text-[#8e8d8f] hover:text-white'
            }`}
            title="Back to chat list"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="relative shrink-0 cursor-pointer" onClick={() => setShowProfile(true)}>
            {activeChat.id === 'chat_saved' ? (
              <div className="w-9 h-9 rounded-full bg-[#248bf2] flex items-center justify-center text-white shadow-xs">
                <Bookmark className="w-4 h-4 fill-current" />
              </div>
            ) : (
              <img
                src={displayAvatar || 'https://telegram.org/img/t_logo.png'}
                alt={displayName}
                className={`w-9 h-9 rounded-full object-cover ${
                  isLight ? 'border border-slate-200' : ''
                }`}
              />
            )}
            {activeChat.type === 'private' && activeChat.id !== 'chat_saved' && isUserOnline(getOtherUser(activeChat.id), currentUser?.id, now) && (
              <span
                title="online"
                className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#4ade80] ring-2 ${
                  isLight ? 'ring-white' : 'ring-[#191819]'
                }`}
              />
            )}
            {activeChat.type === 'secret' && (
              <div className="absolute -bottom-0.5 -right-0.5 bg-emerald-600 p-0.5 rounded-full text-white">
                <Lock className="w-2.5 h-2.5" />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1 cursor-pointer" onClick={() => setShowProfile(true)}>
            <div className="flex items-center gap-1.5">
              <h2 className={`text-[14.5px] sm:text-[15px] font-semibold truncate ${isLight ? 'text-slate-800' : 'text-white'}`}>
                {displayName}
              </h2>
              {activeChat.isVerified && (
                <span className="bg-[#3898ff] text-white p-0.5 rounded-full text-[8px] shrink-0">
                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                </span>
              )}
            </div>
            {activeChat.id !== 'chat_saved' && (() => {
              const typingUsers = getTypingUsers(activeChat.id, now);
              if (typingUsers.length > 0) {
                const typingLabel =
                  activeChat.type === 'group'
                    ? typingUsers.length === 1
                      ? `${typingUsers[0].userName.split(' ')[0]} is typing`
                      : `${typingUsers.length} people are typing`
                    : 'typing';
                return (
                  <p className={`text-[12px] truncate ${isLight ? 'text-blue-500' : 'text-[#ff6b8b]'}`}>
                    <span className="inline-flex items-baseline gap-0.5 font-medium">
                      <span>{typingLabel}</span>
                      <span className="inline-flex items-center gap-[2px] ml-0.5">
                        <span className="w-[3px] h-[3px] rounded-full bg-current tg-typing-dot" style={{ animationDelay: '0ms' }} />
                        <span className="w-[3px] h-[3px] rounded-full bg-current tg-typing-dot" style={{ animationDelay: '180ms' }} />
                        <span className="w-[3px] h-[3px] rounded-full bg-current tg-typing-dot" style={{ animationDelay: '360ms' }} />
                      </span>
                    </span>
                  </p>
                );
              }
              return (
                <p className={`text-[12px] truncate ${isLight ? 'text-slate-500' : 'text-[#8e8d8f]'}`}>
                  {activeChat.type === 'group' ? (
                    `${(activeChat.membersCount || 1).toLocaleString()} members`
                  ) : (
                    <span className={isUserOnline(getOtherUser(activeChat.id), currentUser?.id, now) ? 'text-[#ff6b8b] font-medium' : ''}>
                      {formatLastSeen(getOtherUser(activeChat.id), currentUser?.id, now)}
                    </span>
                  )}
                </p>
              );
            })()}
          </div>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsCompactView((prev) => !prev)}
            title={isCompactView ? 'Restore full width' : 'Compact chat view'}
            className={`hidden sm:flex p-2 rounded-full transition-colors cursor-pointer ${
              isCompactView
                ? isLight
                  ? 'bg-blue-50 text-blue-600'
                  : 'bg-[#c82348]/20 text-[#ff6b8b]'
                : isLight
                ? 'hover:bg-slate-100 text-slate-500'
                : 'hover:bg-white/[0.06] text-[#9c9b9d] hover:text-white'
            }`}
          >
            <PictureInPicture2 className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => onToggleExpand?.()}
            title={isExpanded ? 'Show sidebar' : 'Expand chat'}
            className={`hidden md:flex p-2 rounded-full transition-colors cursor-pointer ${
              isExpanded
                ? isLight
                  ? 'bg-blue-50 text-blue-600'
                  : 'bg-[#c82348]/20 text-[#ff6b8b]'
                : isLight
                ? 'hover:bg-slate-100 text-slate-500'
                : 'hover:bg-white/[0.06] text-[#9c9b9d] hover:text-white'
            }`}
          >
            {isExpanded ? <Minimize2 className="w-[18px] h-[18px]" /> : <Maximize2 className="w-[18px] h-[18px]" />}
          </button>

          <button
            type="button"
            onClick={() => setSearchInChatMode(true)}
            title="Search in chat"
            className={`p-2 rounded-full transition-colors cursor-pointer ${
              isLight ? 'hover:bg-slate-100 text-slate-500' : 'hover:bg-white/[0.06] text-[#9c9b9d] hover:text-white'
            }`}
          >
            <Search className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => setShowProfile(true)}
            title="Chat info"
            className={`hidden sm:flex p-2 rounded-full transition-colors cursor-pointer ${
              isLight ? 'hover:bg-slate-100 text-slate-500' : 'hover:bg-white/[0.06] text-[#9c9b9d] hover:text-white'
            }`}
          >
            <Info className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => setShowMoreMenu(!showMoreMenu)}
            title="More"
            className={`p-2 rounded-full transition-colors cursor-pointer ${
              isLight ? 'hover:bg-slate-100 text-slate-500' : 'hover:bg-white/[0.06] text-[#9c9b9d] hover:text-white'
            }`}
          >
            <MoreVertical className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => setActiveChatId(null)}
            title="Close chat"
            className={`hidden md:flex p-2 rounded-full transition-colors cursor-pointer ${
              isLight ? 'hover:bg-slate-100 text-slate-500' : 'hover:bg-white/[0.06] text-[#9c9b9d] hover:text-white'
            }`}
          >
            <X className="w-[18px] h-[18px]" />
          </button>

          {showMoreMenu && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setShowMoreMenu(false)} />
              <div className={`absolute right-2 top-14 w-64 py-2 rounded-2xl shadow-2xl z-50 border animate-in fade-in zoom-in-95 ${
                isLight ? 'bg-white border-slate-200' : 'bg-[#252425] border-white/[0.08]'
              }`}>
                {activeChat.type !== 'group' && activeChat.id !== 'chat_saved' && (
                  <>
                    <button
                      onClick={() => { setShowMoreMenu(false); startCall(activeChat.name, activeChat.avatar, false); }}
                      className={`w-full flex items-center gap-4 px-4 py-2 text-[14px] transition-colors cursor-pointer ${isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-white/[0.06] text-[#f2f1f3]'}`}
                    >
                      <Phone className="w-5 h-5 opacity-70" /> Voice call
                    </button>
                    <button
                      onClick={() => { setShowMoreMenu(false); startCall(activeChat.name, activeChat.avatar, true); }}
                      className={`w-full flex items-center gap-4 px-4 py-2 text-[14px] transition-colors cursor-pointer ${isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-white/[0.06] text-[#f2f1f3]'}`}
                    >
                      <Video className="w-5 h-5 opacity-70" /> Video call
                    </button>
                    <div className={`my-1 border-b ${isLight ? 'border-slate-100' : 'border-white/[0.08]'}`} />
                  </>
                )}
                <button className={`w-full flex items-center gap-4 px-4 py-2 text-[14px] transition-colors ${isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-white/[0.06] text-[#f2f1f3]'}`}>
                  <svg className="w-5 h-5 opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"></path></svg> Select tone
                </button>
                <button onClick={() => { setShowMoreMenu(false); toggleMute(activeChat.id); }} className={`w-full flex items-center gap-4 px-4 py-2 text-[14px] transition-colors ${isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-white/[0.06] text-[#f2f1f3]'}`}>
                  <svg className="w-5 h-5 opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707 .707L5.586 15z"></path><line x1="17" y1="9" x2="23" y2="15"></line><line x1="23" y1="9" x2="17" y2="15"></line></svg> {activeChat.isMuted ? 'Enable sound' : 'Disable sound'}
                </button>
                <button onClick={() => { setShowMoreMenu(false); toggleMute(activeChat.id); }} className={`w-full flex items-center gap-4 px-4 py-2 text-[14px] transition-colors ${isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-white/[0.06] text-[#f2f1f3]'}`}>
                  <svg className="w-5 h-5 opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"></path></svg> Mute for...
                </button>
                <button onClick={() => { setShowMoreMenu(false); toggleMute(activeChat.id); }} className={`w-full flex items-center gap-4 px-4 py-2 text-[14px] text-red-500 transition-colors ${isLight ? 'hover:bg-slate-100' : 'hover:bg-white/[0.06]'}`}>
                  <svg className="w-5 h-5 opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M13.73 21a2 2 0 0 1-3.46 0"></path><path d="M18.63 13A17.89 17.89 0 0 1 18 8"></path><path d="M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14"></path><path d="M18 8a6 6 0 0 0-9.33-5"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg> {activeChat.isMuted ? 'Unmute' : 'Mute forever'}
                </button>
                <div className={`my-1 border-b ${isLight ? 'border-slate-100' : 'border-white/[0.08]'}`} />
                <button onClick={() => { setShowMoreMenu(false); setShowProfile(true); }} className={`w-full flex items-center gap-4 px-4 py-2 text-[14px] transition-colors ${isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-white/[0.06] text-[#f2f1f3]'}`}>
                  <Info className="w-5 h-5 opacity-70" /> View {activeChat.type === 'group' ? 'group' : 'chat'} info
                </button>
                {activeChat.type === 'group' && (
                  <button
                    onClick={() => {
                      setShowMoreMenu(false);
                      setIsAddMembersOpen(true);
                    }}
                    className={`w-full flex items-center gap-4 px-4 py-2 text-[14px] transition-colors ${isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-white/[0.06] text-[#f2f1f3]'}`}
                  >
                    <UserPlus className="w-5 h-5 opacity-70 text-[#ff6b8b]" /> Add members
                  </button>
                )}
                <button onClick={() => { setShowMoreMenu(false); showToast('Group boosted! 🚀'); }} className={`w-full flex items-center gap-4 px-4 py-2 text-[14px] transition-colors ${isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-[#202b36] text-gray-200'}`}>
                  <svg className="w-5 h-5 opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z"></path></svg> Boost Group
                </button>
                <button onClick={() => { setShowMoreMenu(false); onOpenCreatePoll(); }} className={`w-full flex items-center gap-4 px-4 py-2 text-[14px] transition-colors ${isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-[#202b36] text-gray-200'}`}>
                  <svg className="w-5 h-5 opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"></path></svg> Create poll
                </button>
                <button onClick={() => { setShowMoreMenu(false); showToast('Chat history exported successfully!'); }} className={`w-full flex items-center gap-4 px-4 py-2 text-[14px] transition-colors ${isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-[#202b36] text-gray-200'}`}>
                  <svg className="w-5 h-5 opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg> Export chat history
                </button>
                <button onClick={() => setShowMoreMenu(false)} className={`w-full flex items-center gap-4 px-4 py-2 text-[14px] transition-colors ${isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-[#202b36] text-gray-200'}`}>
                  <svg className="w-5 h-5 opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg> Report
                </button>
                <button onClick={() => { setShowMoreMenu(false); clearHistory(activeChat.id); }} className={`w-full flex items-center gap-4 px-4 py-2 text-[14px] transition-colors ${isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-[#202b36] text-gray-200'}`}>
                  <svg className="w-5 h-5 opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg> Clear history
                </button>
                {activeChat.type === 'group' && (
                  <>
                    <div className={`my-1 border-b ${isLight ? 'border-slate-100' : 'border-white/10'}`} />
                    {isJoined ? (
                      <button onClick={() => { setShowMoreMenu(false); leaveChat(activeChat.id); showToast(`Left ${activeChat.name}`); }} className={`w-full flex items-center gap-4 px-4 py-2 text-[14px] text-red-500 transition-colors ${isLight ? 'hover:bg-slate-100' : 'hover:bg-[#202b36]'}`}>
                        <LogOut className="w-5 h-5 opacity-70" /> Leave group
                      </button>
                    ) : (
                      <button onClick={() => { setShowMoreMenu(false); joinChat(activeChat.id); showToast(`Joined ${activeChat.name}`); }} className={`w-full flex items-center gap-4 px-4 py-2 text-[14px] text-sky-500 font-medium transition-colors ${isLight ? 'hover:bg-slate-100' : 'hover:bg-[#202b36]'}`}>
                        <UserPlus className="w-5 h-5 opacity-70" /> Join group
                      </button>
                    )}
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Pinned Messages Header Bar */}
      {pinnedMessages.length > 0 && (
        <div
          onClick={handlePinnedClick}
          className={`relative flex items-center justify-between px-4 py-2 border-b text-xs z-20 backdrop-blur-xs cursor-pointer select-none transition-colors ${
            isLight
              ? 'bg-white/95 border-slate-200 hover:bg-slate-50'
              : 'bg-[#18191d]/95 border-white/[0.06] hover:bg-[#212226]'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0 flex-1 mr-3">
            <div className="w-0.5 h-8 bg-[#3898ff] rounded-full shrink-0" />
            <div className="truncate min-w-0 flex-1">
              <span className="font-semibold text-[#3898ff] block text-[12.5px] leading-tight mb-0.5">
                Pinned message {pinnedMessages.length > 1 ? `(${((currentPinnedIndex % pinnedMessages.length) + 1)}/${pinnedMessages.length})` : ''}
              </span>
              <span className={`truncate block text-[13px] ${isLight ? 'text-slate-700' : 'text-[#d1d1d6]'}`}>
                {pinnedMessages[currentPinnedIndex % pinnedMessages.length]?.text || pinnedMessages[0].text}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              const target = pinnedMessages[currentPinnedIndex % pinnedMessages.length] || pinnedMessages[0];
              if (activeChatId && target) {
                pinMessage(activeChatId, target.id);
              }
            }}
            className={`p-1.5 px-2.5 rounded-lg transition-colors flex items-center gap-1.5 text-xs font-medium cursor-pointer shrink-0 ${
              isLight
                ? 'text-slate-600 hover:text-red-600 hover:bg-red-50 border border-slate-200 hover:border-red-200'
                : 'text-[#b5b7bd] hover:text-red-400 hover:bg-red-500/10 border border-white/[0.08] hover:border-red-500/30'
            }`}
            title="Unpin message"
          >
            <PinOff className="w-3.5 h-3.5" />
            <span>Unpin</span>
          </button>
        </div>
      )}

      {/* Messages List Area */}
      <div className="flex-1 overflow-y-auto px-4 py-4 md:px-6 md:py-5 space-y-2.5 relative z-10">
        {chatMessages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center p-6">
            {activeChat.id === 'chat_saved' ? (
              <div
                className={`rounded-2xl p-6 max-w-[290px] shadow-xl border text-left ${
                  isLight
                    ? 'bg-white/95 border-slate-200 text-slate-700'
                    : 'bg-[#1b1a1b]/95 border-white/[0.06] text-[#d4d3d5]'
                }`}
              >
                <div className="flex justify-center mb-3">
                  <Cloud className={`w-10 h-10 stroke-[1.6] ${isLight ? 'text-blue-500' : 'text-white'}`} />
                </div>
                <h3 className={`text-sm font-semibold text-center mb-3 ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  Your cloud storage
                </h3>
                <ul className="space-y-1.5 text-[12.5px] leading-snug opacity-90">
                  <li>Forward messages here to save them</li>
                  <li>Send media and files to store them</li>
                  <li>Access this chat from any device</li>
                  <li>Use search to quickly find things</li>
                </ul>
              </div>
            ) : (
              <div className={`px-4 py-2 rounded-2xl text-[13px] font-medium ${isLight ? 'bg-white/85 text-slate-700 shadow-xs' : 'bg-[#252425]/90 text-[#d4d3d5] border border-white/[0.06]'}`}>
                No messages here yet...
              </div>
            )}
          </div>
        ) : (
          chatMessages.map((msg) => (
            <MessageItem
              key={msg.id}
              message={msg}
              onReplyTo={(m) => { setEditingMessage(null); setReplyToMessage(m); }}
              onEditMessage={(m) => { setReplyToMessage(null); setEditingMessage(m); }}
              onForwardMessage={(m) => setForwardingMessage(m)}
              isSelected={selectedMessageIds.includes(msg.id)}
              selectionMode={selectedMessageIds.length > 0}
              onToggleSelect={(msgId) =>
                setSelectedMessageIds((prev) =>
                  prev.includes(msgId) ? prev.filter((id) => id !== msgId) : [...prev, msgId]
                )
              }
              seenUser={activeChat.type === 'private' && activeChat.id !== 'chat_saved' ? getOtherUser(activeChat.id) : null}
              isHighlighted={highlightedMessageId === msg.id}
              onScrollToMessage={handleScrollToMessage}
            />
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Message Input Bar or Join Group Button */}
      <div className="z-10">
        {!isJoined && activeChat.type === 'group' ? (
          <div className={`border-t ${isLight ? 'bg-white border-slate-200' : 'bg-[#191819] border-white/[0.06]'}`}>
            <button
              onClick={() => {
                joinChat(activeChat.id);
                showToast(`Joined ${activeChat.name}`);
              }}
              className={`w-full h-[52px] font-semibold transition-colors uppercase text-[13px] tracking-wider flex items-center justify-center gap-2 cursor-pointer ${
                isLight
                  ? 'text-[#3898ff] hover:bg-slate-50 active:bg-slate-100'
                  : 'text-[#ff5c7f] hover:bg-white/[0.04] active:bg-white/[0.08]'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              Join Group
            </button>
          </div>
        ) : selectedMessageIds.length > 0 ? (
          <div className="px-3 sm:px-4 pb-3 pt-1">
            <div
              className={`max-w-3xl mx-auto flex items-center justify-between px-4 py-2.5 rounded-full border shadow-lg ${
                isLight ? 'bg-white border-slate-200 text-slate-800' : 'bg-[#232223] border-white/[0.06] text-white'
              }`}
            >
              <span className="text-[13.5px] font-medium">
                {selectedMessageIds.length} selected
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const text = chatMessages
                      .filter((m) => selectedMessageIds.includes(m.id) && m.text)
                      .map((m) => m.text)
                      .join('\n');
                    if (text) navigator.clipboard.writeText(text);
                    setSelectedMessageIds([]);
                    showToast('Copied to clipboard');
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                    isLight ? 'hover:bg-slate-100 text-slate-700' : 'hover:bg-white/[0.08] text-gray-200'
                  }`}
                >
                  Copy
                </button>
                <button
                  type="button"
                  onClick={() => {
                    selectedMessageIds.forEach((id) => deleteMessage(activeChat.id, id));
                    setSelectedMessageIds([]);
                  }}
                  className="px-3 py-1.5 rounded-full text-xs font-medium text-[#e5484d] hover:bg-red-500/10 transition-colors cursor-pointer"
                >
                  Delete
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMessageIds([])}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                    isLight ? 'hover:bg-slate-100 text-slate-500' : 'hover:bg-white/[0.08] text-[#8e8d8f]'
                  }`}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        ) : (
          <MessageInput
            chatId={activeChat.id}
            replyToMessage={replyToMessage}
            onCancelReply={() => setReplyToMessage(null)}
            editingMessage={editingMessage}
            onCancelEdit={() => setEditingMessage(null)}
            onOpenCreatePoll={onOpenCreatePoll}
          />
        )}
      </div>

      {toastMsg && (
        <div className="absolute bottom-24 left-1/2 transform -translate-x-1/2 z-50 bg-black/80 backdrop-blur-md text-white text-sm px-4 py-2 rounded-full shadow-lg animate-in fade-in slide-in-from-bottom-2">
          {toastMsg}
        </div>
      )}

      {/* Forward Message Modal */}
      {forwardingMessage && (
        <div
          onClick={() => setForwardingMessage(null)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-[340px] rounded-2xl border shadow-2xl overflow-hidden ${
              isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#191819] border-white/[0.08] text-white'
            }`}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06]">
              <h3 className="text-[15px] font-semibold">Forward to...</h3>
              <button
                type="button"
                onClick={() => setForwardingMessage(null)}
                className="text-xs text-[#8e8d8f] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto py-1.5">
              {chats.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    sendMessage(
                      c.id,
                      forwardingMessage.text || '',
                      forwardingMessage.mediaType,
                      forwardingMessage.mediaUrl,
                      forwardingMessage.poll
                    );
                    setForwardingMessage(null);
                    setActiveChatId(c.id);
                    showToast(`Forwarded to ${c.name}`);
                  }}
                  className={`w-full flex items-center gap-3 px-4 py-2 text-left transition-colors cursor-pointer ${
                    isLight ? 'hover:bg-slate-100' : 'hover:bg-white/[0.06]'
                  }`}
                >
                  <img
                    src={c.avatar || 'https://telegram.org/img/t_logo.png'}
                    alt={c.name}
                    className="w-9 h-9 rounded-full object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13.5px] font-medium truncate">{c.name}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* User Profile Modal */}
      {showProfile && (
        <UserProfileModal
          isOpen={showProfile}
          onClose={() => setShowProfile(false)}
          user={(activeChat.type === 'private' ? getOtherUser(activeChat.id) : null) || { id: activeChat.id, name: activeChat.name, username: activeChat.username, avatar: activeChat.avatar, membersCount: activeChat.membersCount, memberIds: activeChat.memberIds, type: activeChat.type, bio: activeChat.description } as any}
        />
      )}
      {isAddMembersOpen && activeChat.type === 'group' && (
        <AddMembersModal
          isOpen={isAddMembersOpen}
          onClose={() => setIsAddMembersOpen(false)}
          chat={activeChat}
        />
      )}
    </div>
    </div>
  );
};
