import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { Chat, Message, Story, ChatFolder, ThemeMode, Reaction, Poll, User, ChatType, BanRecord } from '../types/telegram';
import { initialChats, initialMessages, initialStories, initialFolders } from '../data/initialData';
import { useAuth } from './AuthContext';
import confetti from 'canvas-confetti';
import { db, isFirebaseConfigured } from '../lib/firebase';
import { doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
import { handleFirestoreError, OperationType } from '../lib/firebase-errors';
import { getActiveBan, isAdminUser, sanitizeBanMap } from '../lib/admin';
import {
  collectKnownUserIds,
  isExactPrivateChatWithUser,
  isUserInPrivateChat,
  parsePrivateChatParticipants,
} from '../lib/privateChat';

interface TelegramContextType {
  chats: Chat[];
  activeChatId: string | null;
  setActiveChatId: (id: string | null) => void;
  messages: Record<string, Message[]>;
  sendMessage: (chatId: string, text: string, mediaType?: Message['mediaType'], mediaUrl?: string, poll?: Poll, replyToId?: string) => void;
  addReaction: (chatId: string, messageId: string, emoji: string) => void;
  votePoll: (chatId: string, messageId: string, optionId: string) => void;
  deleteMessage: (chatId: string, messageId: string, forEveryone?: boolean) => void;
  editMessage: (chatId: string, messageId: string, newText: string) => void;
  pinMessage: (chatId: string, messageId: string) => void;
  markChatAsRead: (chatId: string) => void;
  createNewChat: (name: string, type: ChatType, username?: string, description?: string, avatar?: string) => Chat;
  updateChat: (chatId: string, updates: Partial<Chat>) => void;
  clearHistory: (chatId: string) => void;
  leaveChat: (chatId: string) => void;
  joinChat: (chatId: string) => { id: string; name: string; } | void;
  toggleMute: (chatId: string) => void;
  folders: ChatFolder[];
  activeFolderId: string;
  setActiveFolderId: (id: string) => void;
  createFolder: (name: string, chatTypes: ChatType[], chatIds?: string[]) => void;
  deleteFolder: (id: string) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  searchInChatMode: boolean;
  setSearchInChatMode: (val: boolean) => void;
  stories: Story[];
  addStory: (mediaUrl: string, caption?: string, mediaType?: 'image' | 'video') => void;
  activeStoryIndex: number | null;
  setActiveStoryIndex: (index: number | null) => void;
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  themeColor: string;
  setThemeColor: (color: string) => void;
  autoNightMode: string;
  setAutoNightMode: (mode: string) => void;
  chatWallpaper: string;
  setChatWallpaper: (wallpaper: string) => void;
  fontSize: number;
  setFontSize: (size: number) => void;
  activeCall: { isVideo: boolean; chatName: string; avatar?: string } | null;
  startCall: (chatName: string, avatar?: string, isVideo?: boolean) => void;
  endCall: () => void;
  rewriteMessageWithAI: (text: string, style: string) => Promise<string>;
  globalUsers: Record<string, User>;
  startChatWithUser: (user: User) => void;
  sendInviteToUsers: (chatIdOrChat: string | Chat, targetUsers: User[]) => number;
  setChatTyping: (chatId: string, isTyping: boolean) => void;
  getTypingUsers: (chatId: string, now?: number) => { userId: string; userName: string }[];
  bannedUsers: Record<string, BanRecord>;
  isAdmin: boolean;
  currentUserBan: BanRecord | null;
  isCurrentUserBanned: boolean;
  banUser: (target: User, reason?: string) => Promise<{ ok: boolean; error?: string }>;
  unbanUser: (target: User | string, banRecord?: BanRecord | null) => Promise<{ ok: boolean; error?: string }>;
}

const REMOVED_CHAT_IDS = new Set([
  "chat_sleepwalkers",
  "chat_hitler",
  "chat_satashkent_prep",
  "chat_satashkent_bot",
  "chat_feruzam",
  "chat_izzatulloh",
  "chat_kallmeryan",
  "chat_telegram",
  "chat_tg_tips"
]);

const TelegramContext = createContext<TelegramContextType | undefined>(undefined);

export const TelegramProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  
  const [chats, setChats] = useState<Chat[]>(() => {
    const saved = localStorage.getItem('tg_chats');
    const rawChats: Chat[] = saved ? JSON.parse(saved) : initialChats;
    const filteredChats = rawChats.filter(c => !REMOVED_CHAT_IDS.has(c.id) && c.type !== 'channel');
    return filteredChats.map(c => {
      if (c.type === 'group' && !c.memberIds) {
        return { ...c, memberIds: [] };
      }
      return c;
    });
  });
  const [activeChatId, setActiveChatIdState] = useState<string | null>('chat_saved');
  
  const setActiveChatId = (id: string | null) => {
    setActiveChatIdState(id);
    if (id) {
      setChats(prev => prev.map(c => c.id === id ? { ...c, unreadCount: 0 } : c));
    }
  };
  const [messages, setMessages] = useState<Record<string, Message[]>>(() => {
    const saved = localStorage.getItem('tg_messages');
    const msgs: Record<string, Message[]> = saved ? JSON.parse(saved) : initialMessages;
    REMOVED_CHAT_IDS.forEach(id => delete msgs[id]);
    return msgs;
  });
  const [stories, setStories] = useState<Story[]>(initialStories);
  const [activeStoryIndex, setActiveStoryIndex] = useState<number | null>(null);
  const [customFolders, setCustomFolders] = useState<ChatFolder[]>(() => {
    try {
      const saved = localStorage.getItem('tg_custom_folders_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const folders = React.useMemo(() => [...initialFolders, ...customFolders], [customFolders]);
  const [activeFolderId, setActiveFolderId] = useState<string>('all');

  const createFolder = (name: string, chatTypes: ChatType[], chatIds?: string[]) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const newFolder: ChatFolder = {
      id: `folder_${Date.now()}`,
      name: trimmed,
      icon: '📁',
      ...(chatIds && chatIds.length > 0
        ? { chatIds }
        : { chatTypes: chatTypes.length > 0 ? chatTypes : ['private', 'group'] }),
    };
    setCustomFolders(prev => {
      const next = [...prev, newFolder];
      localStorage.setItem('tg_custom_folders_v1', JSON.stringify(next));
      return next;
    });
    setActiveFolderId(newFolder.id);
  };

  const deleteFolder = (id: string) => {
    setCustomFolders(prev => {
      const next = prev.filter(f => f.id !== id);
      localStorage.setItem('tg_custom_folders_v1', JSON.stringify(next));
      return next;
    });
    if (activeFolderId === id) {
      setActiveFolderId('all');
    }
  };
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchInChatMode, setSearchInChatMode] = useState<boolean>(false);
  const [theme, setTheme] = useState<ThemeMode>(() => (localStorage.getItem('tg_theme') as ThemeMode) || 'night');
  const [themeColor, setThemeColor] = useState<string>(() => localStorage.getItem('tg_theme_color') || '#c82348');
  const [autoNightMode, setAutoNightMode] = useState<string>(() => localStorage.getItem('tg_auto_night') || 'System');
  const [chatWallpaper, setChatWallpaper] = useState<string>(() => localStorage.getItem('tg_wallpaper') || 'classic');
  const [fontSize, setFontSize] = useState<number>(15);
  const [activeCall, setActiveCall] = useState<{ isVideo: boolean; chatName: string; avatar?: string } | null>(null);
  const [globalUsers, setGlobalUsers] = useState<Record<string, User>>({});
  const [typingByChat, setTypingByChat] = useState<Record<string, Record<string, { userId: string; userName: string; timestamp: number }>>>({});
  const [bannedUsers, setBannedUsers] = useState<Record<string, BanRecord>>(() => {
    try {
      const saved = localStorage.getItem('tg_banned_users');
      return saved ? sanitizeBanMap(JSON.parse(saved)) : {};
    } catch {
      return {};
    }
  });

  const isAdmin = React.useMemo(() => isAdminUser(user), [user]);
  const currentUserBan = React.useMemo(() => getActiveBan(user, bannedUsers), [user, bannedUsers]);
  const isCurrentUserBanned = Boolean(currentUserBan);

  useEffect(() => {
    try {
      localStorage.setItem('tg_banned_users', JSON.stringify(bannedUsers));
    } catch {
      // ignore storage quota errors
    }
  }, [bannedUsers]);

  // Keep ban state synced across tabs in the same browser as well
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key !== 'tg_banned_users') return;
      try {
        setBannedUsers(e.newValue ? sanitizeBanMap(JSON.parse(e.newValue)) : {});
      } catch {
        setBannedUsers({});
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const isInitiated = useRef(false);
  const lastMessagesStr = useRef("");
  const lastChatsStr = useRef("");
  const lastSavedMessagesStr = useRef("");

  useEffect(() => {
    let unsubMessages = () => {};
    let unsubChats = () => {};
    let unsubUsers = () => {};
    let unsubSavedMessages = () => {};
    let unsubTyping = () => {};
    let unsubBans = () => {};

    if (user && isFirebaseConfigured() && db) {
      unsubBans = onSnapshot(doc(db, 'telegram_clone', 'bans'), (docSnap) => {
        if (docSnap.exists()) {
          setBannedUsers(sanitizeBanMap(docSnap.data()));
        } else {
          setBannedUsers({});
        }
      }, (err) => {
        console.warn('Unable to subscribe to bans document:', err?.message || err);
      });

      // Save current user to global users collection
      setDoc(doc(db, 'telegram_clone', 'users'), { [user.id]: user }, { merge: true }).catch(() => {});

      unsubUsers = onSnapshot(doc(db, 'telegram_clone', 'users'), (docSnap) => {
        if (docSnap.exists()) {
          setGlobalUsers(docSnap.data() as Record<string, User>);
        }
      }, (error) => handleFirestoreError(error, OperationType.GET, "telegram_clone/users"));

      let messagesLoaded = false;
      unsubMessages = onSnapshot(doc(db, 'telegram_clone', 'messages'), (docSnap) => {
        if (docSnap.exists()) {
           const data = docSnap.data() as Record<string, Message[]>;
           REMOVED_CHAT_IDS.forEach(id => delete data[id]);
           delete data['chat_saved']; // Ensure global data doesn't override local saved messages
           const str = JSON.stringify(data);
           if (lastMessagesStr.current !== str) {
             lastMessagesStr.current = str;
             setMessages(prev => {
                const result = { ...data };
                if (prev['chat_saved']) {
                    result['chat_saved'] = prev['chat_saved'];
                }
                return result;
             });
           }
           messagesLoaded = true;
           isInitiated.current = true;
        }
      }, (error) => handleFirestoreError(error, OperationType.GET, "telegram_clone/messages"));

      unsubChats = onSnapshot(doc(db, 'telegram_clone', 'chats'), (docSnap) => {
        if (docSnap.exists()) {
           const data = docSnap.data().chats as Chat[];
           if (Array.isArray(data)) {
             const normalized = data.filter(c => !REMOVED_CHAT_IDS.has(c.id) && c.id !== 'chat_saved' && c.type !== 'channel').map(c => {
               if (c.type === 'group') {
                 if (!c.memberIds || !Array.isArray(c.memberIds)) {
                   return { ...c, memberIds: [] };
                 }
               }
               if (c.type === 'private' && c.id.startsWith('private_')) {
                 const knownIds = collectKnownUserIds(globalUsers, user.id, undefined, c);
                 const pair = parsePrivateChatParticipants(c.id, knownIds);
                 if (pair) {
                   return {
                     ...c,
                     participantIds: [pair[0], pair[1]],
                     memberIds: [pair[0], pair[1]],
                   };
                 }
               }
               return c;
             });
             const str = JSON.stringify(normalized);
             if (lastChatsStr.current !== str) {
               lastChatsStr.current = str;
               setChats(prev => {
                   const savedChat = prev.find(c => c.id === 'chat_saved');
                   const prevUnreadMap = new Map(prev.map(c => [c.id, c.unreadCount || 0]));
                   const remoteMap = new Map(normalized.map(c => [c.id, c]));
                   // Preserve any locally created or existing chats not in remote yet, and keep local unreadCount
                   const merged = normalized.map(c => ({
                     ...c,
                     unreadCount: prevUnreadMap.get(c.id) ?? 0,
                   }));
                   prev.forEach(localChat => {
                     if (localChat.id !== 'chat_saved' && !REMOVED_CHAT_IDS.has(localChat.id) && !remoteMap.has(localChat.id)) {
                       merged.push(localChat);
                     }
                   });
                   if (savedChat) merged.push(savedChat);
                   return merged;
               });
             }
           }
        }
      }, (error) => handleFirestoreError(error, OperationType.GET, "telegram_clone/chats"));

      unsubSavedMessages = onSnapshot(doc(db, 'telegram_clone', 'saved_messages_' + user.id), (docSnap) => {
        if (docSnap.exists()) {
           const savedMsgs = docSnap.data().messages || [];
           const str = JSON.stringify(savedMsgs);
           if (lastSavedMessagesStr.current !== str) {
             lastSavedMessagesStr.current = str;
             setMessages(prev => {
                const result = { ...prev };
                result['chat_saved'] = savedMsgs;
                return result;
             });
           }
        }
      }, (error) => handleFirestoreError(error, OperationType.GET, "telegram_clone/saved_messages"));

      unsubTyping = onSnapshot(doc(db, 'telegram_clone', 'typing'), (docSnap) => {
        if (docSnap.exists()) {
          setTypingByChat(docSnap.data() as Record<string, Record<string, { userId: string; userName: string; timestamp: number }>>);
        }
      }, () => {});

      setTimeout(() => {
        if (!messagesLoaded) isInitiated.current = true;
      }, 2000);
      return () => { unsubMessages(); unsubChats(); unsubUsers(); unsubSavedMessages(); unsubTyping(); unsubBans(); };
    } else {
      isInitiated.current = true;
      return () => {};
    }
  }, [user]);

  // Ensure any chat that belongs to the current user exists in `chats` and keeps its
  // exact two participants, lastMessage & unreadCount synced without leaking other users' DMs.
  useEffect(() => {
    const currentUserId = user?.id || 'user_me';
    const myIds = [currentUserId, 'user_me'];

    setChats(prevChats => {
      let changed = false;
      const existingById = new Map<string, Chat>(prevChats.map(c => [c.id, c]));
      const nextChats = prevChats.map((c) => {
        if (c.type === 'private' && c.id.startsWith('private_')) {
          const knownIds = collectKnownUserIds(globalUsers, currentUserId, messages[c.id], c);
          const pair = parsePrivateChatParticipants(c.id, knownIds);
          if (pair) {
            const pSame =
              c.participantIds?.length === 2 &&
              c.participantIds.includes(pair[0]) &&
              c.participantIds.includes(pair[1]);
            const mSame =
              c.memberIds?.length === 2 &&
              c.memberIds.includes(pair[0]) &&
              c.memberIds.includes(pair[1]);
            if (!pSame || !mSame) {
              changed = true;
              const healed: Chat = {
                ...c,
                participantIds: [pair[0], pair[1]],
                memberIds: [pair[0], pair[1]],
              };
              existingById.set(c.id, healed);
              return healed;
            }
          }
        }
        return c;
      });

      (Object.entries(messages) as [string, Message[]][]).forEach(([chatId, chatMsgs]) => {
        if (!chatMsgs || chatMsgs.length === 0 || REMOVED_CHAT_IDS.has(chatId)) return;
        const lastMsg = chatMsgs[chatMsgs.length - 1];
        const existingChat = existingById.get(chatId);
        const computedUnread =
          chatId === 'chat_saved' || chatId === activeChatId
            ? 0
            : chatMsgs.filter(
                m => !m.isRead && m.senderId && !myIds.includes(m.senderId) && m.senderId !== 'system'
              ).length;

        if (existingChat) {
          const lastMsgChanged =
            !existingChat.lastMessage ||
            existingChat.lastMessage.id !== lastMsg.id ||
            existingChat.lastMessage.text !== lastMsg.text;
          const unreadChanged = (existingChat.unreadCount || 0) !== computedUnread;

          if (lastMsgChanged || unreadChanged) {
            const idx = nextChats.findIndex(c => c.id === chatId);
            if (idx !== -1) {
              const updatedChat = {
                ...existingChat,
                lastMessage: lastMsg,
                unreadCount: computedUnread,
              };
              if (lastMsgChanged && !existingChat.isPinned && idx > 0) {
                nextChats.splice(idx, 1);
                nextChats.unshift(updatedChat);
              } else {
                nextChats[idx] = updatedChat;
              }
              changed = true;
            }
          }
          return;
        }

        // Only reconstruct missing private chats that strictly belong to the current user
        const knownIds = collectKnownUserIds(globalUsers, currentUserId, chatMsgs);
        const parsedPair = parsePrivateChatParticipants(chatId, knownIds);

        if (chatId.startsWith('private_') && parsedPair) {
          if (parsedPair[0] !== currentUserId && parsedPair[1] !== currentUserId) {
            return; // Belongs to two other users — never inject currentUserId!
          }
        } else if (chatId !== 'chat_saved') {
          const senderIds = chatMsgs
            .map(m => m.senderId)
            .filter(id => id && id !== 'system');
          if (senderIds.length > 0 && !senderIds.includes(currentUserId) && chatId !== currentUserId) {
            return;
          }
        }

        const otherId = parsedPair
          ? (parsedPair[0] === currentUserId ? parsedPair[1] : parsedPair[0])
          : (chatMsgs.find(m => m.senderId && !myIds.includes(m.senderId) && m.senderId !== 'system')?.senderId || chatId);

        const otherMsg = chatMsgs.find(m => m.senderId === otherId);
        const otherUser = globalUsers[otherId];
        const participantIds = parsedPair
          ? [parsedPair[0], parsedPair[1]]
          : Array.from(new Set([currentUserId, otherId])).filter(Boolean);

        const restoredName = otherUser?.name || otherMsg?.senderName || (chatId.startsWith('private_') ? 'User' : chatId);
        const restoredAvatar = otherUser?.avatar || otherMsg?.senderAvatar || `https://api.dicebear.com/7.x/identicon/svg?seed=${otherId}`;

        const restoredChat: Chat = {
          id: chatId,
          name: restoredName,
          type: 'private',
          avatar: restoredAvatar,
          username: otherUser?.username,
          unreadCount: computedUnread,
          participantIds,
          memberIds: participantIds,
          folderIds: ['all', 'personal'],
          lastMessage: lastMsg,
        };

        nextChats.unshift(restoredChat);
        existingById.set(chatId, restoredChat);
        changed = true;
      });

      return changed ? nextChats : prevChats;
    });
  }, [messages, globalUsers, user, activeChatId]);

  // If activeChatId points to another pair's private chat (e.g. from stale state), reset to Saved Messages
  useEffect(() => {
    if (!user?.id || !activeChatId || activeChatId === 'chat_saved') return;
    const active = chats.find((c) => c.id === activeChatId);
    if (active && active.type === 'private' && !isUserInPrivateChat(active, user.id, globalUsers, messages[active.id])) {
      setActiveChatIdState('chat_saved');
    }
  }, [activeChatId, chats, user?.id, globalUsers, messages]);

  // Heartbeat (every 10s while visible to conserve Firestore write quota)
  useEffect(() => {
    if (user && !isCurrentUserBanned && isFirebaseConfigured() && db) {
      const sendHeartbeat = () => {
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
        setDoc(doc(db, 'telegram_clone', 'users'), { 
          [user.id]: { lastSeen: Date.now(), status: 'online' } 
        }, { merge: true }).catch(() => {});
      };
      sendHeartbeat();
      const interval = setInterval(sendHeartbeat, 10000);
      return () => clearInterval(interval);
    }
  }, [user, isCurrentUserBanned]);

  useEffect(() => {
    localStorage.setItem('tg_chats', JSON.stringify(chats));
    localStorage.setItem('tg_messages', JSON.stringify(messages));
    localStorage.setItem('tg_theme', theme);
    localStorage.setItem('tg_theme_color', themeColor);
    localStorage.setItem('tg_auto_night', autoNightMode);
    localStorage.setItem('tg_wallpaper', chatWallpaper);
    
    // Apply primary color globally
    document.documentElement.style.setProperty('--tg-primary', themeColor);
    if (user && !isCurrentUserBanned && isFirebaseConfigured() && db && isInitiated.current) {
      const cleanChats = JSON.parse(JSON.stringify(chats));
      const cleanMessages = JSON.parse(JSON.stringify(messages));
      const cleanUser = JSON.parse(JSON.stringify(user));

      const globalChats = cleanChats
        .filter((c: Chat) => c.id !== 'chat_saved')
        .map((c: Chat) => ({ ...c, unreadCount: 0 }));
      const globalMessages = { ...cleanMessages };
      const savedMessagesLocal = globalMessages['chat_saved'] || [];
      delete globalMessages['chat_saved'];

      const currentChatsStr = JSON.stringify(globalChats);
      const currentMessagesStr = JSON.stringify(globalMessages);
      const currentSavedMessagesStr = JSON.stringify(savedMessagesLocal);

      if (lastChatsStr.current !== currentChatsStr) {
        lastChatsStr.current = currentChatsStr;
        setDoc(doc(db, 'telegram_clone', 'chats'), { chats: globalChats }).catch(err => console.error(err));
      }
      
      if (lastMessagesStr.current !== currentMessagesStr) {
        lastMessagesStr.current = currentMessagesStr;
        setDoc(doc(db, 'telegram_clone', 'messages'), globalMessages).catch(err => console.error(err));
      }

      if (lastSavedMessagesStr.current !== currentSavedMessagesStr) {
        lastSavedMessagesStr.current = currentSavedMessagesStr;
        setDoc(doc(db, 'telegram_clone', 'saved_messages_' + user.id), { messages: savedMessagesLocal }).catch(err => console.error(err));
      }

      setDoc(doc(db, 'telegram_clone', 'users'), { [user.id]: cleanUser }, { merge: true }).catch(() => {});
    }
  }, [chats, messages, theme, chatWallpaper, user, isCurrentUserBanned]);

  const startChatWithUser = (targetUser: User) => {
    const currentUserId = user?.id || 'user_me';
    const chatId = `private_${currentUserId}_${targetUser.id}`;

    const existing = chats.find((c) =>
      isExactPrivateChatWithUser(c, currentUserId, targetUser, globalUsers)
    );

    if (existing) {
      setActiveChatId(existing.id);
      setSearchQuery('');
      return;
    }

    const newChat: Chat = {
      id: chatId,
      name: targetUser.name,
      type: 'private',
      avatar: targetUser.avatar,
      username: targetUser.username,
      unreadCount: 0,
      description: targetUser.bio || 'Say hi!',
      participantIds: [currentUserId, targetUser.id],
      memberIds: [currentUserId, targetUser.id],
      folderIds: ['all', 'personal']
    };

    setChats(prev => [newChat, ...prev]);
    setMessages(prev => ({ ...prev, [chatId]: prev[chatId] || [] }));
    setActiveChatId(chatId);
    setSearchQuery('');
  };

  const sendMessage = (chatId: string, text: string, mediaType?: Message['mediaType'], mediaUrl?: string, poll?: Poll, replyToId?: string) => {
    if (isCurrentUserBanned) return;
    const currentUserId = user?.id || 'user_me';
    let targetChat = chats.find(c => c.id === chatId);

    if (targetChat && targetChat.type === 'private' && targetChat.id !== 'chat_saved') {
      if (!isUserInPrivateChat(targetChat, currentUserId, globalUsers, messages[chatId])) {
        return; // Prevent posting into another pair's private chat
      }
    }

    if (!targetChat) {
      const knownIds = collectKnownUserIds(globalUsers, currentUserId, messages[chatId]);
      const parsedPair = parsePrivateChatParticipants(chatId, knownIds);
      if (parsedPair && parsedPair[0] !== currentUserId && parsedPair[1] !== currentUserId) {
        return; // Prevent creating/posting into another pair's private chat
      }
      const peerId = parsedPair
        ? (parsedPair[0] === currentUserId ? parsedPair[1] : parsedPair[0])
        : chatId;
      const targetUser = globalUsers[peerId];
      const chatName = targetUser ? targetUser.name : 'User';
      const avatar = targetUser ? targetUser.avatar : `https://api.dicebear.com/7.x/identicon/svg?seed=${peerId}`;
      const username = targetUser ? targetUser.username : undefined;
      const participantIds = parsedPair ? [parsedPair[0], parsedPair[1]] : [currentUserId, peerId];

      targetChat = {
        id: chatId,
        name: chatName,
        type: 'private',
        avatar,
        username,
        unreadCount: 0,
        participantIds,
        memberIds: participantIds,
        folderIds: ['all', 'personal']
      };
    }

    if (targetChat && targetChat.type === 'channel') {
      const myIds = [currentUserId, 'user_me'];
      const isOwnerOrAdmin = Boolean(
        (targetChat.creatorId && myIds.includes(targetChat.creatorId)) ||
        (targetChat.adminIds && myIds.some(id => targetChat.adminIds?.includes(id)))
      );
      if (!isOwnerOrAdmin) {
        return; // Only channel creator can post
      }
    }

    let replyToText;
    let replyToSenderName;
    if (replyToId) {
      const prevMsgs = messages[chatId] || [];
      const replyMsg = prevMsgs.find(m => m.id === replyToId);
      if (replyMsg) {
        replyToText = replyMsg.text || (replyMsg.mediaType ? `[${replyMsg.mediaType.toUpperCase()}]` : 'Media');
        replyToSenderName = replyMsg.senderName;
      }
    }

    const newMsg: Message = {
      id: `m_${Date.now()}`,
      chatId,
      senderId: currentUserId,
      senderName: user?.name || 'You',
      senderAvatar: user?.avatar,
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      dateStr: 'Today',
      isOutgoing: true,
      isRead: false,
      isDelivered: true,
      mediaType,
      mediaUrl,
      poll,
      replyToMessageId: replyToId,
      replyToText,
      replyToSenderName
    };

    setMessages(prev => ({ ...prev, [chatId]: [...(prev[chatId] || []), newMsg] }));

    setChats(prev => {
      const exists = prev.some(c => c.id === chatId);
      if (!exists && targetChat) {
        return [{ ...targetChat, lastMessage: newMsg }, ...prev];
      }
      const updated = prev.map(c => c.id === chatId ? { ...c, lastMessage: newMsg } : c);
      const chatIndex = updated.findIndex(c => c.id === chatId);
      if (chatIndex > 0) {
        const [moved] = updated.splice(chatIndex, 1);
        return [moved, ...updated];
      }
      return updated;
    });
  };

  const addReaction = (chatId: string, messageId: string, emoji: string) => {
    if (['🔥', '🎉', '❤️', '🤩', '🚀'].includes(emoji)) {
      confetti({ particleCount: 40, spread: 60, origin: { y: 0.8 } });
    }
    setMessages(prev => {
      const chatMsgs = prev[chatId] || [];
      return {
        ...prev,
        [chatId]: chatMsgs.map(m => {
          if (m.id === messageId) {
            const userId = user?.id || 'me';
            let newReactions = [...(m.reactions || [])];
            
            const existingReactionIndex = newReactions.findIndex(r => r.emoji === emoji);

            if (existingReactionIndex !== -1 && newReactions[existingReactionIndex].users?.includes(userId)) {
              newReactions[existingReactionIndex] = {
                ...newReactions[existingReactionIndex],
                count: newReactions[existingReactionIndex].count - 1,
                users: newReactions[existingReactionIndex].users.filter(id => id !== userId)
              };
              if (newReactions[existingReactionIndex].count <= 0) {
                newReactions.splice(existingReactionIndex, 1);
              }
            } else {
              if (existingReactionIndex !== -1) {
                newReactions[existingReactionIndex] = {
                  ...newReactions[existingReactionIndex],
                  count: newReactions[existingReactionIndex].count + 1,
                  users: [...(newReactions[existingReactionIndex].users || []), userId]
                };
              } else {
                newReactions.push({ emoji, count: 1, users: [userId] });
              }
            }
            return { ...m, reactions: newReactions };
          }
          return m;
        })
      };
    });
  };

  const votePoll = (chatId: string, messageId: string, optionId: string) => {
    setMessages(prev => {
      const chatMsgs = prev[chatId] || [];
      return {
        ...prev,
        [chatId]: chatMsgs.map(m => {
          if (m.id === messageId && m.poll) {
            const alreadyVoted = m.poll.options.some(o => o.voters?.includes(user?.id || 'me'));
            if (alreadyVoted && !m.poll.multipleAnswers) return m;
            return {
              ...m,
              poll: {
                ...m.poll,
                totalVoters: (m.poll.totalVoters || 0) + 1,
                options: m.poll.options.map(o => o.id === optionId ? { ...o, votes: o.votes + 1, voters: [...(o.voters || []), user?.id || 'me'] } : o)
              }
            };
          }
          return m;
        })
      };
    });
  };

  const deleteMessage = (chatId: string, messageId: string, forEveryone?: boolean) => {
    const currentUserId = user?.id || 'user_me';
    const myIds = [currentUserId, 'user_me'];
    setMessages(prev => {
      const chatMsgs = prev[chatId] || [];
      const msgToDelete = chatMsgs.find(m => m.id === messageId);
      if (msgToDelete && !myIds.includes(msgToDelete.senderId)) {
        return prev; // Disallow deleting messages from other users
      }
      return { ...prev, [chatId]: chatMsgs.filter(m => m.id !== messageId) };
    });
  };

  const editMessage = (chatId: string, messageId: string, newText: string) => {
    const trimmed = newText.trim();
    if (!trimmed) return;
    const currentUserId = user?.id || 'user_me';
    const myIds = [currentUserId, 'user_me'];
    setMessages(prev => {
      const chatMsgs = prev[chatId] || [];
      let updatedLast: Message | undefined;
      const nextMsgs = chatMsgs.map((m, idx) => {
        if (m.id === messageId && myIds.includes(m.senderId)) {
          const updated = { ...m, text: trimmed, isEdited: true };
          if (idx === chatMsgs.length - 1) updatedLast = updated;
          return updated;
        }
        return m;
      });
      if (updatedLast) {
        setChats(prevChats =>
          prevChats.map(c => (c.id === chatId ? { ...c, lastMessage: updatedLast } : c))
        );
      }
      return { ...prev, [chatId]: nextMsgs };
    });
  };

  const pinMessage = (chatId: string, messageId: string) => {
    setMessages(prev => ({ ...prev, [chatId]: (prev[chatId] || []).map(m => m.id === messageId ? { ...m, isPinned: !m.isPinned } : m) }));
  };

  const markChatAsRead = (chatId: string) => {
    const myIds = [user?.id, 'user_me'].filter(Boolean) as string[];
    setMessages(prev => {
      const chatMsgs = prev[chatId];
      if (!chatMsgs) return prev;
      
      let hasChanges = false;
      const updatedMsgs = chatMsgs.map(m => {
        if (!m.isRead && !myIds.includes(m.senderId)) {
          hasChanges = true;
          return { ...m, isRead: true };
        }
        return m;
      });

      if (!hasChanges) return prev;
      return { ...prev, [chatId]: updatedMsgs };
    });
    setChats(prev => {
      const chat = prev.find(c => c.id === chatId);
      if (chat && chat.unreadCount === 0) return prev;
      return prev.map(c => c.id === chatId ? { ...c, unreadCount: 0 } : c);
    });
  };

  const clearHistory = (chatId: string) => {
    setMessages(prev => ({ ...prev, [chatId]: [] }));
  };

  const toggleMute = (chatId: string) => {
    setChats(prev => prev.map(c => c.id === chatId ? { ...c, isMuted: !c.isMuted } : c));
  };

  const joinChat = (chatId: string) => {
    const primaryUserId = user?.id || 'user_me';
    const myIds = [user?.id, 'user_me'].filter(Boolean) as string[];

    const existingTarget = chats.find(
      c => c.id === chatId || (c.username && c.username.toLowerCase() === chatId.toLowerCase())
    );
    const targetType: ChatType = existingTarget ? existingTarget.type : 'group';
    const matchedChatId = existingTarget
      ? existingTarget.id
      : (!chatId.startsWith('chat_') ? `chat_${Date.now()}` : chatId);
    const newChatName = existingTarget
      ? existingTarget.name
      : (!chatId.startsWith('chat_') ? `@${chatId}` : 'Joined Group');
    const alreadyMember = Boolean(
      existingTarget?.memberIds && myIds.some(id => existingTarget.memberIds?.includes(id))
    );

    setChats(prev => {
      let found = false;
      const newChats = prev.map(c => {
        const isMatch = c.id === chatId || c.id === matchedChatId || (c.username && c.username.toLowerCase() === chatId.toLowerCase());
        if (isMatch) {
          found = true;
          const currentMembers = c.memberIds || [];
          const wasMember = myIds.some(id => currentMembers.includes(id));
          const cleanMembers = currentMembers.filter(id => !myIds.includes(id));
          cleanMembers.push(primaryUserId);
          const newCount = wasMember ? (c.membersCount || cleanMembers.length) : ((c.membersCount || currentMembers.length) + 1);
          return {
            ...c,
            memberIds: cleanMembers,
            membersCount: newCount,
          };
        }
        return c;
      });

      if (!found) {
        const isUsername = !chatId.startsWith('chat_');
        const newChat: Chat = {
          id: matchedChatId,
          name: newChatName,
          type: 'group',
          username: isUsername ? chatId : undefined,
          unreadCount: 0,
          membersCount: 2,
          memberIds: [primaryUserId, 'admin_1'],
          creatorId: 'admin_1',
          adminIds: ['admin_1'],
          folderIds: ['all']
        };
        newChats.unshift(newChat);
      }
      return newChats;
    });

    if (!alreadyMember) {
      const now = new Date();
      const timestamp = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
      const joinSystemMsg: Message = {
        id: `m_join_${Date.now()}`,
        chatId: matchedChatId,
        senderId: 'system',
        senderName: '',
        text: (targetType as string) === 'channel' ? 'You subscribed to this channel' : 'You joined the group',
        timestamp,
        dateStr: 'Today',
        isOutgoing: false,
        isRead: true,
        isDelivered: true,
      };

      setMessages(prev => ({
        ...prev,
        [matchedChatId]: [...(prev[matchedChatId] || []), joinSystemMsg],
      }));
    }

    setActiveChatIdState(matchedChatId);
    return { id: matchedChatId, name: newChatName };
  };

  const leaveChat = (chatId: string) => {
    const currentUserId = user?.id;
    const myIds = [currentUserId, 'user_me'].filter(Boolean) as string[];

    let targetType: ChatType = 'group';

    setChats(prev => prev.map(c => {
      const isMatch = c.id === chatId || (c.username && c.username.toLowerCase() === chatId.toLowerCase());
      if (isMatch && (c.type === 'group' || c.type === 'channel')) {
        targetType = c.type;
        const currentMembers = c.memberIds || [];
        const newMembers = currentMembers.filter(id => !myIds.includes(id));
        return {
          ...c,
          memberIds: newMembers,
          membersCount: Math.max(0, (c.membersCount || 1) - 1),
        };
      }
      return c;
    }));

    const now = new Date();
    const timestamp = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    const leaveSystemMsg: Message = {
      id: `m_leave_${Date.now()}`,
      chatId,
      senderId: 'system',
      senderName: '',
      text: (targetType as string) === 'channel' ? 'You unsubscribed from this channel' : 'You left the group',
      timestamp,
      dateStr: 'Today',
      isOutgoing: false,
      isRead: true,
      isDelivered: true,
    };

    setMessages(prev => ({
      ...prev,
      [chatId]: [...(prev[chatId] || []), leaveSystemMsg],
    }));
  };

  const createNewChat = (name: string, type: ChatType, username?: string, description?: string, avatar?: string): Chat => {
    const creatorId = user?.id || 'user_me';
    const newChatId = `chat_${Date.now()}`;
    const baseOrigin = typeof window !== 'undefined' ? window.location.origin : '';
    const newChat: Chat = {
      id: newChatId, name, type,
      avatar: avatar || `https://api.dicebear.com/7.x/identicon/svg?seed=${name}`,
      username: username || name.toLowerCase().replace(/\s+/g, '_'),
      unreadCount: 0,
      membersCount: type === 'group' || type === 'channel' ? 1 : undefined,
      memberIds: type === 'group' || type === 'channel' ? [creatorId] : [creatorId, newChatId],
      participantIds: type === 'private' || type === 'secret' ? [creatorId, newChatId] : undefined,
      creatorId,
      adminIds: [creatorId],
      description,
      inviteLink: (type === 'group' || type === 'channel') && baseOrigin ? `${baseOrigin}/?join=${newChatId}` : undefined,
      folderIds: type === 'private' || type === 'secret' ? ['all', 'personal'] : ['all']
    };
    setChats(prev => [newChat, ...prev]);
    setMessages(prev => ({ ...prev, [newChat.id]: [] }));
    setActiveChatId(newChat.id);
    return newChat;
  };

  const sendInviteToUsers = (targetChatOrId: string | Chat, targetUsers: User[]): number => {
    const targetChat =
      typeof targetChatOrId === 'string'
        ? chats.find(c => c.id === targetChatOrId)
        : chats.find(c => c.id === targetChatOrId.id) || targetChatOrId;
    if (!targetChat || targetUsers.length === 0) return 0;

    const currentUserId = user?.id || 'user_me';
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://app.com';
    const inviteUrl = targetChat.inviteLink && targetChat.inviteLink.includes('?join=')
      ? targetChat.inviteLink
      : `${origin}/?join=${targetChat.id}`;
    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const inviteLabel = targetChat.type === 'channel' ? 'kanaliga' : 'guruhiga';

    const newMessagesByChat: Record<string, Message[]> = {};
    const chatsToCreate: Chat[] = [];
    const updatedLastMessageByChat: Record<string, Message> = {};

    targetUsers.forEach((targetUser, idx) => {
      if (!targetUser || !targetUser.id || targetUser.id === currentUserId) return;

      const defaultDmId = `private_${currentUserId}_${targetUser.id}`;
      const existing = chats.find((c) =>
        isExactPrivateChatWithUser(c, currentUserId, targetUser, globalUsers)
      );

      const dmChatId = existing ? existing.id : defaultDmId;
      const inviteMsg: Message = {
        id: `m_inv_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        chatId: dmChatId,
        senderId: currentUserId,
        senderName: user?.name || 'You',
        senderAvatar: user?.avatar,
        text: `${targetChat.name} ${inviteLabel} qo'shilish havolasi:\n${inviteUrl}`,
        timestamp,
        dateStr: 'Today',
        isOutgoing: true,
        isRead: false,
        isDelivered: true,
        inviteChatId: targetChat.id,
        inviteChatName: targetChat.name,
        inviteChatType: targetChat.type,
        inviteChatAvatar: targetChat.avatar,
        inviteChatMembersCount: targetChat.membersCount,
      };

      newMessagesByChat[dmChatId] = [...(newMessagesByChat[dmChatId] || []), inviteMsg];
      updatedLastMessageByChat[dmChatId] = inviteMsg;

      if (!existing && !chatsToCreate.some(c => c.id === dmChatId)) {
        chatsToCreate.push({
          id: dmChatId,
          name: targetUser.name || targetUser.username || 'User',
          type: 'private',
          avatar: targetUser.avatar,
          username: targetUser.username,
          unreadCount: 0,
          description: targetUser.bio || 'Say hi!',
          participantIds: [currentUserId, targetUser.id],
          memberIds: [currentUserId, targetUser.id],
          folderIds: ['all', 'personal'],
          lastMessage: inviteMsg,
        });
      }
    });

    const sentCount = Object.keys(updatedLastMessageByChat).length;
    if (sentCount === 0) return 0;

    setMessages(prev => {
      const next = { ...prev };
      Object.entries(newMessagesByChat).forEach(([cid, msgsToAdd]) => {
        next[cid] = [...(next[cid] || []), ...msgsToAdd];
      });
      return next;
    });

    setChats(prev => {
      const updated = prev.map(c =>
        updatedLastMessageByChat[c.id] ? { ...c, lastMessage: updatedLastMessageByChat[c.id] } : c
      );
      return [...chatsToCreate, ...updated];
    });

    return sentCount;
  };

  const updateChat = (chatId: string, updates: Partial<Chat>) => {
    setChats(prev => prev.map(c => c.id === chatId ? { ...c, ...updates } : c));
  };

  const addStory = (mediaUrl: string, caption?: string, mediaType: 'image' | 'video' = 'image') => {
    setStories(prev => [{
      id: `story_${Date.now()}`, userId: user?.id || 'user_me', userName: user?.name || 'You',
      userAvatar: user?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
      mediaUrl, mediaType, caption, timestamp: 'Just now', isUnread: false, likesCount: 0, viewsCount: 1
    }, ...prev]);
  };

  const startCall = (chatName: string, avatar?: string, isVideo?: boolean) => {
    setActiveCall({ chatName, avatar, isVideo: !!isVideo });
  };
  const endCall = () => setActiveCall(null);

  const rewriteMessageWithAI = async (text: string, style: string): Promise<string> => {
    try {
      const res = await fetch('/api/ai/rewrite', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, style })
      });
      const data = await res.json();
      return data.rewrittenText || text;
    } catch (err) {
      console.error(err);
      return text;
    }
  };

  const setChatTyping = (chatId: string, isTyping: boolean) => {
    if (isCurrentUserBanned || !chatId || chatId === 'chat_saved') return;
    const currentUserId = user?.id || 'user_me';
    const entry = {
      userId: currentUserId,
      userName: user?.name || 'User',
      timestamp: isTyping ? Date.now() : 0,
    };

    setTypingByChat((prev) => ({
      ...prev,
      [chatId]: {
        ...(prev[chatId] || {}),
        [currentUserId]: entry,
      },
    }));

    if (user && isFirebaseConfigured() && db) {
      setDoc(
        doc(db, 'telegram_clone', 'typing'),
        { [chatId]: { [currentUserId]: entry } },
        { merge: true }
      ).catch(() => {});
    }
  };

  const getTypingUsers = (chatId: string, now: number = Date.now()) => {
    const chatMap = typingByChat[chatId];
    if (!chatMap) return [];
    const myIds = [user?.id, 'user_me'].filter(Boolean) as string[];
    const entries = Object.values(chatMap) as { userId: string; userName: string; timestamp: number }[];
    return entries.filter(
      (entry) =>
        entry &&
        entry.timestamp > 0 &&
        now - entry.timestamp < 4500 &&
        !myIds.includes(entry.userId)
    );
  };

  const banUser = async (target: User, reason?: string): Promise<{ ok: boolean; error?: string }> => {
    if (!isAdmin || !user || !target?.id) {
      return { ok: false, error: 'Ruxsat yo‘q' };
    }
    if (target.id === user.id || isAdminUser(target)) {
      return { ok: false, error: 'Adminni ban qilib bo‘lmaydi' };
    }

    const cleanReason = (reason || '').trim().slice(0, 200) || 'Qoidalarni buzgani uchun';
    const record: BanRecord = {
      userId: target.id,
      name: target.name || target.username || 'User',
      ...(target.email ? { email: target.email } : {}),
      ...(target.username ? { username: target.username } : {}),
      ...(target.avatar ? { avatar: target.avatar } : {}),
      reason: cleanReason,
      bannedAt: Date.now(),
      bannedBy: user.email || user.name || user.id,
    };

    const previousSnapshot = { ...bannedUsers };
    const nextMap: Record<string, BanRecord> = {
      ...previousSnapshot,
      [target.id]: record,
    };
    setBannedUsers(nextMap);

    if (isFirebaseConfigured() && db) {
      try {
        const bansRef = doc(db, 'telegram_clone', 'bans');
        await setDoc(bansRef, nextMap);
      } catch (err: any) {
        console.error('Failed to persist ban:', err);
        setBannedUsers(previousSnapshot);
        return { ok: false, error: err?.code === 'permission-denied' ? 'Baza ruxsati berilmagan' : 'Ban saqlanmadi' };
      }
    }

    return { ok: true };
  };

  const unbanUser = async (
    target: User | string,
    banRecord?: BanRecord | null
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!isAdmin) {
      return { ok: false, error: 'Ruxsat yo‘q' };
    }

    const targetId = typeof target === 'string' ? target : target?.id;
    const targetEmailFromObj = typeof target === 'string' ? undefined : target?.email;
    const idsToRemove = new Set<string>(
      [targetId, banRecord?.userId].filter(Boolean) as string[]
    );
    const emailsToRemove = new Set<string>(
      [targetEmailFromObj, banRecord?.email]
        .filter((e): e is string => Boolean(e && e.trim()))
        .map((e) => e.trim().toLowerCase())
    );

    const shouldRemove = (key: string, rec: BanRecord): boolean => {
      if (idsToRemove.has(key) || (rec?.userId && idsToRemove.has(rec.userId))) {
        return true;
      }
      const recEmail = rec?.email?.trim().toLowerCase();
      if (recEmail && emailsToRemove.has(recEmail)) {
        return true;
      }
      return false;
    };

    const filterMap = (source: Record<string, BanRecord>): Record<string, BanRecord> => {
      // Collect any matching emails found under target keys before filtering
      Object.entries(source).forEach(([key, rec]) => {
        if (shouldRemove(key, rec) && rec?.email?.trim()) {
          emailsToRemove.add(rec.email.trim().toLowerCase());
        }
        if (shouldRemove(key, rec) && rec?.userId) {
          idsToRemove.add(rec.userId);
        }
      });

      const cleaned: Record<string, BanRecord> = {};
      Object.entries(source).forEach(([key, rec]) => {
        if (!shouldRemove(key, rec)) {
          cleaned[key] = rec;
        }
      });
      return cleaned;
    };

    const previousSnapshot = { ...bannedUsers };
    const optimisticNext = filterMap(previousSnapshot);
    setBannedUsers(optimisticNext);

    if (isFirebaseConfigured() && db) {
      try {
        const bansRef = doc(db, 'telegram_clone', 'bans');
        const freshSnap = await getDoc(bansRef);
        const remoteMap = freshSnap.exists() ? sanitizeBanMap(freshSnap.data()) : {};
        const mergedClean = filterMap(remoteMap);

        await setDoc(bansRef, mergedClean);
        setBannedUsers(mergedClean);
      } catch (err: any) {
        console.error('Failed to remove ban:', err);
        setBannedUsers(previousSnapshot);
        return {
          ok: false,
          error:
            err?.code === 'permission-denied'
              ? 'Baza ruxsati berilmagan (Firestore rules tekshiring)'
              : 'Unban saqlanmadi, qayta urinib ko‘ring',
        };
      }
    }

    return { ok: true };
  };

  return (
    <TelegramContext.Provider value={{
      chats, activeChatId, setActiveChatId, messages, sendMessage, addReaction, votePoll, deleteMessage, editMessage, pinMessage, markChatAsRead, createNewChat, updateChat, clearHistory, leaveChat, joinChat, toggleMute,
      folders, activeFolderId, setActiveFolderId, createFolder, deleteFolder, searchQuery, setSearchQuery, searchInChatMode, setSearchInChatMode,
      stories, addStory, activeStoryIndex, setActiveStoryIndex, theme, setTheme, themeColor, setThemeColor, autoNightMode, setAutoNightMode, chatWallpaper, setChatWallpaper, fontSize, setFontSize,
      activeCall, startCall, endCall, rewriteMessageWithAI, globalUsers, startChatWithUser, sendInviteToUsers,
      setChatTyping, getTypingUsers,
      bannedUsers, isAdmin, currentUserBan, isCurrentUserBanned, banUser, unbanUser
    }}>
      {children}
    </TelegramContext.Provider>
  );
};

export const useTelegram = () => {
  const ctx = useContext(TelegramContext);
  if (!ctx) throw new Error('Missing TelegramProvider');
  return ctx;
};
