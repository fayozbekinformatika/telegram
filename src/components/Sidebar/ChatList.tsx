import React from 'react';
import { Search, Pin, PinOff, CheckCheck, Lock, Bot, Users, Check, Bell, BellOff, Bookmark, VolumeX } from 'lucide-react';
import { useTelegram } from '../../context/TelegramContext';
import { useAuth } from '../../context/AuthContext';
import { Chat, User } from '../../types/telegram';
import { useNow, isUserOnline } from '../../lib/time';

interface ChatListProps {
  scrollRef?: React.RefObject<HTMLDivElement | null>;
  onScrollTopChange?: (scrollTop: number) => void;
}

export const ChatList: React.FC<ChatListProps> = ({ scrollRef, onScrollTopChange }) => {
  const now = useNow(1000);
  const { user: currentUser } = useAuth();
  const { chats, messages, activeChatId, setActiveChatId, searchQuery, activeFolderId, folders, theme, globalUsers, startChatWithUser, joinChat, setSearchQuery, updateChat, markChatAsRead, toggleMute, getTypingUsers } =
    useTelegram();
  const isLight = theme === 'light';
  const [contextMenu, setContextMenu] = React.useState<{ x: number; y: number; chat: Chat } | null>(null);

  React.useEffect(() => {
    const handleClose = () => setContextMenu(null);
    window.addEventListener('click', handleClose);
    window.addEventListener('contextmenu', handleClose);
    return () => {
      window.removeEventListener('click', handleClose);
      window.removeEventListener('contextmenu', handleClose);
    };
  }, []);

  const myIds = React.useMemo(() => [currentUser?.id, 'user_me'].filter(Boolean) as string[], [currentUser]);

  const filteredChats = chats.filter((chat) => {
    if (chat.type === 'channel') return false;
    if (chat.type === 'private' || chat.type === 'secret') {
      if (chat.id === 'chat_saved') return !chat.isArchived && (activeFolderId === 'all' || activeFolderId === 'personal');
      const hasMyId =
        (chat.participantIds && chat.participantIds.length > 0 && myIds.some(id => chat.participantIds?.includes(id))) ||
        (chat.memberIds && chat.memberIds.length > 0 && myIds.some(id => chat.memberIds?.includes(id))) ||
        (chat.creatorId && myIds.includes(chat.creatorId)) ||
        myIds.some(id => chat.id.includes(id));

      // Keep chat if it belongs to current user OR has no strict participant restriction OR was created as a contact
      if (!hasMyId && chat.participantIds && chat.participantIds.length > 0) {
        // Check if none of the participants are real logged-in users other than 'user_me'
        const onlyDefaultUser = chat.participantIds.some(id => id === 'user_me');
        if (!onlyDefaultUser) {
          return false;
        }
      }
    } else if (chat.type === 'group') {
      if (chat.memberIds && chat.memberIds.length > 0 && !myIds.some(id => chat.memberIds?.includes(id))) {
        return false;
      }
    }

    // Search query filter
    const otherUserForSearch = (() => {
      if (chat.participantIds) {
        const otherId = chat.participantIds.find(id => !myIds.includes(id));
        if (otherId && globalUsers?.[otherId]) return globalUsers[otherId];
      }
      if (chat.memberIds) {
        const otherId = chat.memberIds.find(id => !myIds.includes(id));
        if (otherId && globalUsers?.[otherId]) return globalUsers[otherId];
      }
      return null;
    })();
    const effectiveName = chat.type === 'private' ? (otherUserForSearch?.name || chat.name) : chat.name;
    const effectiveUsername = chat.type === 'private' ? (otherUserForSearch?.username || chat.username) : chat.username;

    const matchesSearch =
      effectiveName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      effectiveUsername?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      chat.description?.toLowerCase().includes(searchQuery.toLowerCase());

    if (!matchesSearch) return false;

    // Folder filter
    if (activeFolderId === 'all') return !chat.isArchived;
    if (activeFolderId === 'unread') return chat.unreadCount > 0 && !chat.isArchived;

    const folder = folders.find((f) => f.id === activeFolderId);
    if (!folder) return true;

    if (folder.chatIds && folder.chatIds.length > 0) {
      return folder.chatIds.includes(chat.id) && !chat.isArchived;
    }
    if (folder.chatTypes) {
      return folder.chatTypes.includes(chat.type) && !chat.isArchived;
    }
    return chat.folderIds?.includes(activeFolderId) && !chat.isArchived;
  });

  const getChatIcon = (chat: Chat) => {
    if (chat.type === 'bot') return <Bot className="w-3.5 h-3.5 text-blue-500 inline ml-1" />;
    if (chat.type === 'group') return <Users className="w-3.5 h-3.5 text-emerald-500 inline ml-1" />;
    if (chat.type === 'secret') return <Lock className="w-3.5 h-3.5 text-emerald-500 inline ml-1" />;
    return null;
  };

  const searchGlobalUsers = React.useMemo(() => {
    if (!searchQuery.trim()) return [];
    return (Object.values(globalUsers) as User[]).filter(u => {
      if (myIds.includes(u.id)) return false;
      if (chats.some(c => c.type === 'private' && (
        c.participantIds?.includes(u.id) ||
        c.memberIds?.includes(u.id) ||
        c.id.includes(u.id) ||
        (c.username && u.username && c.username.toLowerCase() === u.username.toLowerCase())
      ))) return false;
      const term = searchQuery.toLowerCase();
      return u.name.toLowerCase().includes(term) || u.username?.toLowerCase().includes(term);
    });
  }, [searchQuery, globalUsers, chats, myIds]);

  const searchGlobalGroups = React.useMemo(() => {
    if (!searchQuery.trim()) return [];
    return chats.filter(chat => {
      if (chat.type !== 'group') return false;
      if (chat.memberIds && myIds.some(id => chat.memberIds?.includes(id))) return false;
      const term = searchQuery.toLowerCase();
      return chat.name.toLowerCase().includes(term) || chat.username?.toLowerCase().includes(term);
    });
  }, [searchQuery, chats, myIds]);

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
    const chatMsgs = messages?.[chatId] || [];
    const otherMsg = chatMsgs.find(m => m.senderId && !myIds.includes(m.senderId) && m.senderId !== 'system');
    if (otherMsg && globalUsers?.[otherMsg.senderId]) {
      return globalUsers[otherMsg.senderId];
    }
    return null;
  };

  const sortedChats = React.useMemo(() => {
    return [...filteredChats].sort((a, b) => {
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;
      return 0;
    });
  }, [filteredChats]);

  return (
    <div
      ref={scrollRef}
      data-tour-id="tour-chats"
      onScroll={(e) => onScrollTopChange?.(e.currentTarget.scrollTop)}
      className={`flex-1 overflow-y-auto no-scrollbar py-1 pb-20 ${
        isLight ? 'bg-white' : 'bg-[#191819]'
      }`}
    >
      {sortedChats.length === 0 && searchGlobalUsers.length === 0 ? (
        <div
          className={`flex flex-col items-center justify-center p-8 text-center ${
            isLight ? 'text-slate-400' : 'text-[#8e8d8f]'
          }`}
        >
          <Search className="w-10 h-10 mb-2 stroke-1 opacity-50" />
          <p className="text-sm font-medium">No chats found</p>
          <p className="text-xs opacity-75 mt-1">Try searching for contacts or groups</p>
        </div>
      ) : (
        <>
        {sortedChats.map((chat) => {
          const isSelected = activeChatId === chat.id;
          const otherUser = getOtherUser(chat.id);
          const displayAvatar = chat.type === 'private' ? (otherUser?.avatar || chat.avatar) : chat.avatar;
          const displayName = chat.type === 'private' ? (otherUser?.name || chat.name) : chat.name;
          const isGroup = chat.type === 'group';
          const showSenderPrefix = isGroup && chat.lastMessage && chat.lastMessage.senderId !== 'system' && chat.lastMessage.senderName;
          const isOnline = chat.type === 'private' && chat.id !== 'chat_saved' && isUserOnline(otherUser, currentUser?.id, now);
          const typingUsers = chat.id !== 'chat_saved' ? getTypingUsers(chat.id, now) : [];

          return (
            <div
              key={chat.id}
              id={`chat-item-${chat.id}`}
              onClick={() => setActiveChatId(chat.id)}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setContextMenu({ x: e.clientX, y: e.clientY, chat });
              }}
              className={`flex items-center gap-3 mx-2 my-0.5 px-3 py-2.5 rounded-xl cursor-pointer transition-colors relative ${
                isSelected
                  ? isLight
                    ? 'bg-blue-500 text-white shadow-xs'
                    : 'bg-[#c82348] text-white shadow-xs'
                  : isLight
                  ? 'hover:bg-slate-50 text-slate-700'
                  : 'hover:bg-white/[0.04] text-[#f2f1f3]'
              }`}
            >
              {/* Avatar */}
              <div className="relative shrink-0">
                {chat.id === 'chat_saved' ? (
                  <div className="w-11 h-11 rounded-full bg-[#248bf2] flex items-center justify-center text-white shadow-xs">
                    <Bookmark className="w-5 h-5 fill-current" />
                  </div>
                ) : (
                  <img
                    src={displayAvatar || 'https://telegram.org/img/t_logo.png'}
                    alt={displayName}
                    className={`w-11 h-11 rounded-full object-cover ${
                      isLight ? 'border border-slate-200' : ''
                    }`}
                  />
                )}
                {isOnline && (
                  <span
                    title="online"
                    className={`absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[#4ade80] ring-2 ${
                      isSelected
                        ? isLight
                          ? 'ring-blue-500'
                          : 'ring-[#c82348]'
                        : isLight
                        ? 'ring-white'
                        : 'ring-[#191819]'
                    }`}
                  />
                )}
                {chat.type === 'secret' && (
                  <div className="absolute -bottom-0.5 -right-0.5 bg-emerald-600 p-0.5 rounded-full text-white">
                    <Lock className="w-2.5 h-2.5" />
                  </div>
                )}
              </div>

              {/* Chat Content Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1.5 mb-0.5">
                  <div className="flex items-center gap-1 min-w-0">
                    {chat.type === 'secret' && (
                      <Lock className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    )}
                    <h3
                      className={`text-[14px] font-semibold truncate ${
                        isSelected
                          ? 'text-white'
                          : isLight
                          ? 'text-slate-800'
                          : chat.type === 'secret'
                          ? 'text-emerald-400'
                          : 'text-[#f2f1f3]'
                      }`}
                    >
                      {displayName}
                    </h3>
                    {chat.isVerified && (
                      <span className={`p-0.5 rounded-full text-[8px] shrink-0 ${isSelected ? 'bg-white/25 text-white' : 'bg-[#3898ff] text-white'}`}>
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                    {chat.isMuted && (
                      <VolumeX className={`w-3.5 h-3.5 shrink-0 ml-0.5 ${isSelected ? 'text-white/75' : 'text-[#7c7b7d]'}`} />
                    )}
                    {chat.type !== 'secret' && getChatIcon(chat)}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {chat.lastMessage && (chat.lastMessage.senderId === currentUser?.id || (chat.lastMessage.isOutgoing && chat.lastMessage.senderId === 'user_me')) && (
                      <span className={isSelected ? 'text-white/90' : isLight ? 'text-blue-500' : 'text-[#e84367]'}>
                        {chat.lastMessage.isRead ? (
                          <CheckCheck className="w-3.5 h-3.5" />
                        ) : (
                          <Check className="w-3.5 h-3.5" />
                        )}
                      </span>
                    )}
                    <span
                      className={`text-[11px] tabular-nums ${
                        isSelected
                          ? 'text-white/80'
                          : isLight
                          ? 'text-slate-400'
                          : 'text-[#7c7b7d]'
                      }`}
                    >
                      {chat.lastMessage?.timestamp || ''}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  {typingUsers.length > 0 ? (
                    <p
                      className={`text-[13px] truncate leading-snug font-medium ${
                        isSelected
                          ? 'text-white/95'
                          : isLight
                          ? 'text-blue-500'
                          : 'text-[#ff6b8b]'
                      }`}
                    >
                      <span className="inline-flex items-baseline gap-0.5">
                        <span>
                          {isGroup
                            ? `${typingUsers[0].userName.split(' ')[0]} is typing`
                            : 'typing'}
                        </span>
                        <span className="inline-flex items-center gap-[2px] ml-0.5">
                          <span className="w-[3px] h-[3px] rounded-full bg-current tg-typing-dot" style={{ animationDelay: '0ms' }} />
                          <span className="w-[3px] h-[3px] rounded-full bg-current tg-typing-dot" style={{ animationDelay: '180ms' }} />
                          <span className="w-[3px] h-[3px] rounded-full bg-current tg-typing-dot" style={{ animationDelay: '360ms' }} />
                        </span>
                      </span>
                    </p>
                  ) : (
                    <p
                      className={`text-[13px] truncate leading-snug ${
                        isSelected
                          ? 'text-white/85'
                          : isLight
                          ? 'text-slate-500'
                          : 'text-[#8e8d8f]'
                      }`}
                    >
                      {chat.lastMessage ? (
                        <>
                          {showSenderPrefix && (
                            <span className={isSelected ? 'text-white font-medium mr-1' : isLight ? 'text-blue-600 font-medium mr-1' : 'text-[#ff7a98] font-medium mr-1'}>
                              {chat.lastMessage.senderName}:
                            </span>
                          )}
                          {chat.lastMessage.text || (chat.lastMessage.mediaType ? `[${chat.lastMessage.mediaType}]` : '')}
                        </>
                      ) : (
                        chat.description || ''
                      )}
                    </p>
                  )}

                  <div className="flex items-center gap-1.5 shrink-0">
                    {chat.isPinned && (
                      <Pin
                        className={`w-3.5 h-3.5 rotate-45 ${
                          isSelected ? 'text-white/80' : isLight ? 'text-slate-400' : 'text-[#7c7b7d]'
                        }`}
                      />
                    )}
                    {chat.unreadCount > 0 && (
                      <span
                        className={`min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold tabular-nums flex items-center justify-center ${
                          isSelected
                            ? 'bg-white text-[#c82348]'
                            : chat.isMuted
                            ? isLight
                              ? 'bg-slate-200 text-slate-600'
                              : 'bg-[#363537] text-[#d4d3d5]'
                            : isLight
                            ? 'bg-blue-500 text-white'
                            : 'bg-[#c82348] text-white'
                        }`}
                      >
                        {chat.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        {sortedChats.length > 0 && !searchQuery.trim() && (
          <div className={`text-center text-[11px] py-3 tabular-nums ${isLight ? 'text-slate-400' : 'text-[#7c7b7d]'}`}>
            {sortedChats.length} {sortedChats.length === 1 ? 'chat' : 'chats'}
          </div>
        )}
        {(searchGlobalUsers.length > 0 || searchGlobalGroups.length > 0) && (
          <div className="pt-2">
            <div className={`px-4 py-1 text-xs font-semibold ${isLight ? 'text-slate-500 bg-slate-50' : 'text-gray-400 bg-[#121a22]'}`}>
              Global Search
            </div>
            {searchGlobalGroups.map(chat => (
              <div
                key={chat.id}
                onClick={() => {
                  setActiveChatId(chat.id);
                  setSearchQuery('');
                }}
                className={`flex items-center justify-between gap-3 px-3.5 py-3 cursor-pointer transition-all relative ${
                  isLight ? 'hover:bg-slate-50 border-r-4 border-transparent text-slate-700' : 'hover:bg-[#202b36] text-gray-200'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="relative shrink-0">
                    <img src={chat.avatar || 'https://telegram.org/img/t_logo.png'} alt={chat.name} className={`w-12 h-12 rounded-full object-cover border ${isLight ? 'border-slate-200' : 'border-gray-700/50'}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <h3 className={`text-sm font-semibold truncate ${isLight ? 'text-slate-800' : 'text-gray-100'}`}>
                        {chat.name}
                        {getChatIcon(chat)}
                      </h3>
                    </div>
                    <p className={`text-xs truncate ${isLight ? 'text-slate-500' : 'text-gray-400'}`}>
                      {chat.membersCount || 1} members
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    joinChat(chat.id);
                    setActiveChatId(chat.id);
                    setSearchQuery('');
                  }}
                  className="px-3 py-1.5 bg-sky-500 hover:bg-sky-600 text-white font-medium text-xs rounded-full transition-all shrink-0 active:scale-95 shadow-xs cursor-pointer"
                >
                  Join
                </button>
              </div>
            ))}
            {searchGlobalUsers.map(user => (
              <div
                key={user.id}
                onClick={() => startChatWithUser(user)}
                className={`flex items-center gap-3 px-3.5 py-3 cursor-pointer transition-all relative ${
                  isLight ? 'hover:bg-slate-50 border-r-4 border-transparent text-slate-700' : 'hover:bg-[#202b36] text-gray-200'
                }`}
              >
                <div className="relative shrink-0">
                  <img src={user.avatar || 'https://telegram.org/img/t_logo.png'} alt={user.name} className={`w-12 h-12 rounded-full object-cover border ${isLight ? 'border-slate-200' : 'border-gray-700/50'}`} />
                  {isUserOnline(user, currentUser?.id, now) && (
                    <span
                      title="online"
                      className={`absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[#4ade80] ring-2 ${
                        isLight ? 'ring-white' : 'ring-[#191819]'
                      }`}
                    />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <h3 className={`text-sm font-semibold truncate ${isLight ? 'text-slate-800' : 'text-gray-100'}`}>
                      {user.name}
                    </h3>
                  </div>
                  <p className={`text-xs truncate ${isLight ? 'text-slate-500' : 'text-gray-400'}`}>
                    @{user.username || 'user'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
        </>
      )}

      {contextMenu && (
        <div
          style={{
            top: Math.min(contextMenu.y, typeof window !== 'undefined' ? window.innerHeight - 180 : 300),
            left: Math.min(contextMenu.x, typeof window !== 'undefined' ? window.innerWidth - 220 : 200),
          }}
          className={`fixed z-50 min-w-[200px] py-1.5 rounded-xl shadow-2xl border backdrop-blur-md animate-in fade-in zoom-in-95 ${
            isLight ? 'bg-white/95 border-slate-200' : 'bg-[#1c242f]/95 border-gray-700/60'
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          {contextMenu.chat.isPinned ? (
            <button
              type="button"
              onClick={() => {
                updateChat(contextMenu.chat.id, { isPinned: false });
                setContextMenu(null);
              }}
              className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left transition-colors cursor-pointer ${
                isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-gray-800 text-gray-200'
              }`}
            >
              <PinOff className="w-4 h-4 text-amber-500" />
              <span>Unpin from top</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                updateChat(contextMenu.chat.id, { isPinned: true });
                setContextMenu(null);
              }}
              className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left transition-colors cursor-pointer ${
                isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-gray-800 text-gray-200'
              }`}
            >
              <Pin className="w-4 h-4 text-sky-500" />
              <span>Pin to top</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              toggleMute(contextMenu.chat.id);
              setContextMenu(null);
            }}
            className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left transition-colors cursor-pointer ${
              isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-gray-800 text-gray-200'
            }`}
          >
            {contextMenu.chat.isMuted ? (
              <>
                <Bell className="w-4 h-4 text-sky-500" />
                <span>Unmute</span>
              </>
            ) : (
              <>
                <BellOff className="w-4 h-4 text-slate-400" />
                <span>Mute</span>
              </>
            )}
          </button>

          {contextMenu.chat.unreadCount > 0 && (
            <button
              type="button"
              onClick={() => {
                markChatAsRead(contextMenu.chat.id);
                setContextMenu(null);
              }}
              className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left transition-colors cursor-pointer ${
                isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-gray-800 text-gray-200'
              }`}
            >
              <CheckCheck className="w-4 h-4 text-emerald-500" />
              <span>Mark as read</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
