import React, { useState, useMemo } from 'react';
import { Search, Users, X } from 'lucide-react';
import { useTelegram } from '../../context/TelegramContext';
import { useAuth } from '../../context/AuthContext';
import { User } from '../../types/telegram';
import { useNow, isUserOnline } from '../../lib/time';

interface ContactsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenNewGroup?: () => void;
}

export const ContactsModal: React.FC<ContactsModalProps> = ({ isOpen, onClose, onOpenNewGroup }) => {
  const now = useNow(1000);
  const { theme, chats, setActiveChatId, globalUsers, startChatWithUser } = useTelegram();
  const { user: currentUser } = useAuth();
  const [search, setSearch] = useState('');

  const isLight = theme === 'light';
  const myIds = useMemo(() => [currentUser?.id, 'user_me'].filter(Boolean) as string[], [currentUser]);

  const contactItems = useMemo(() => {
    const items: {
      id: string;
      name: string;
      avatar?: string;
      username?: string;
      targetUser: User | null;
      chatId?: string;
    }[] = [];
    const seenUserIds = new Set<string>();

    chats
      .filter((chat) => chat.type === 'private' && chat.id !== 'chat_saved')
      .forEach((chat) => {
        const targetUser =
          (chat.participantIds
            ? (Object.values(globalUsers || {}) as User[]).find(
                (u) => chat.participantIds?.includes(u.id) && !myIds.includes(u.id)
              )
            : null) ||
          (chat.memberIds
            ? (Object.values(globalUsers || {}) as User[]).find(
                (u) => chat.memberIds?.includes(u.id) && !myIds.includes(u.id)
              )
            : null) ||
          (Object.values(globalUsers || {}) as User[]).find(
            (u) => !myIds.includes(u.id) && chat.id.includes(u.id)
          ) ||
          null;

        if (targetUser) {
          seenUserIds.add(targetUser.id);
        }

        items.push({
          id: chat.id,
          name: targetUser?.name || chat.name,
          avatar: targetUser?.avatar || chat.avatar,
          username: targetUser?.username || chat.username,
          targetUser,
          chatId: chat.id,
        });
      });

    (Object.values(globalUsers || {}) as User[]).forEach((u) => {
      if (!u || !u.id || myIds.includes(u.id) || seenUserIds.has(u.id)) return;
      items.push({
        id: `user_${u.id}`,
        name: u.name || u.username || 'User',
        avatar: u.avatar,
        username: u.username,
        targetUser: u,
      });
    });

    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        (item.username && item.username.toLowerCase().includes(q))
    );
  }, [chats, globalUsers, myIds, search]);

  if (!isOpen) return null;

  const handleClose = () => {
    setSearch('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-[2px] transition-opacity" onClick={handleClose} />

      <div
        className={`relative w-full max-w-[380px] rounded-2xl shadow-2xl z-10 border p-5 animate-in fade-in zoom-in-95 ${
          isLight
            ? 'bg-white text-slate-800 border-slate-200'
            : 'bg-[#191819] text-white border-white/[0.08]'
        }`}
      >
        {/* Header */}
        <div className="flex items-center gap-3.5 mb-4">
          <button
            type="button"
            onClick={handleClose}
            className={`p-1 rounded-full transition-colors cursor-pointer ${
              isLight ? 'text-slate-500 hover:bg-slate-100' : 'text-[#9c9b9d] hover:text-white hover:bg-white/[0.06]'
            }`}
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
          <h2 className="text-[16px] font-semibold leading-tight">New private chat</h2>
        </div>

        {/* Search */}
        <div
          className={`flex items-center gap-2.5 px-3.5 py-2 rounded-xl border mb-3.5 ${
            isLight
              ? 'bg-slate-50 border-blue-500'
              : 'bg-[#252425] border-[#c82348]'
          }`}
        >
          <Search className={`w-4 h-4 shrink-0 ${isLight ? 'text-slate-400' : 'text-[#8e8d8f]'}`} />
          <input
            autoFocus
            type="text"
            placeholder="Search anyone by name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`w-full bg-transparent focus:outline-none text-[13.5px] ${
              isLight ? 'text-slate-800 placeholder:text-slate-400' : 'text-white placeholder:text-[#7c7b7d]'
            }`}
          />
        </div>

        {/* New group quick action */}
        {!search.trim() && onOpenNewGroup && (
          <button
            type="button"
            onClick={() => {
              handleClose();
              onOpenNewGroup();
            }}
            className={`w-full flex items-center gap-3 px-2 py-2 rounded-xl transition-colors cursor-pointer mb-1 text-left ${
              isLight ? 'hover:bg-slate-100' : 'hover:bg-white/[0.04]'
            }`}
          >
            <div
              className={`w-9 h-9 rounded-full flex items-center justify-center text-white shrink-0 ${
                isLight ? 'bg-blue-500' : 'bg-[#c82348]'
              }`}
            >
              <Users className="w-[18px] h-[18px]" />
            </div>
            <div className="min-w-0">
              <div className={`text-[13.5px] font-semibold leading-tight ${isLight ? 'text-blue-600' : 'text-[#e84367]'}`}>
                New group
              </div>
              <div className={`text-[11.5px] leading-tight mt-0.5 ${isLight ? 'text-slate-500' : 'text-[#8e8d8f]'}`}>
                Pick people and invite them
              </div>
            </div>
          </button>
        )}

        {/* Contacts List */}
        <div className="max-h-[260px] overflow-y-auto no-scrollbar space-y-1">
          {contactItems.length === 0 ? (
            <p className={`text-center py-6 text-[13px] ${isLight ? 'text-slate-400' : 'text-[#7c7b7d]'}`}>
              No people found
            </p>
          ) : (
            contactItems.map((contact) => (
              <button
                key={contact.id}
                type="button"
                className={`w-full flex items-center gap-3 px-2 py-2 rounded-xl cursor-pointer transition-colors text-left ${
                  isLight ? 'hover:bg-slate-100' : 'hover:bg-white/[0.04]'
                }`}
                onClick={() => {
                  if (contact.chatId) {
                    setActiveChatId(contact.chatId);
                  } else if (contact.targetUser) {
                    startChatWithUser(contact.targetUser);
                  }
                  handleClose();
                }}
              >
                <div className="relative shrink-0">
                  {contact.avatar ? (
                    <img
                      src={contact.avatar}
                      alt={contact.name}
                      className="w-9 h-9 rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-[#c82348]/80 text-white flex items-center justify-center font-semibold text-[13px]">
                      {contact.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  {isUserOnline(contact.targetUser, currentUser?.id, now) && (
                    <span
                      title="online"
                      className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#4ade80] ring-2 ${
                        isLight ? 'ring-white' : 'ring-[#191819]'
                      }`}
                    />
                  )}
                </div>
                <span className={`font-medium text-[13.5px] truncate ${isLight ? 'text-slate-800' : 'text-white'}`}>
                  {contact.name}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
