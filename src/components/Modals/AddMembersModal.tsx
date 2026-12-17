import React, { useMemo, useState } from 'react';
import { Check, Copy, Link as LinkIcon, Search, Send, UserPlus, Users, X } from 'lucide-react';
import { Chat, User } from '../../types/telegram';
import { useTelegram } from '../../context/TelegramContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatLastSeen, isUserOnline, useNow } from '../../lib/time';

interface AddMembersModalProps {
  isOpen: boolean;
  onClose: () => void;
  chat: Chat;
}

export const AddMembersModal: React.FC<AddMembersModalProps> = ({ isOpen, onClose, chat }) => {
  const now = useNow(1000);
  const { theme, chats, globalUsers, sendInviteToUsers } = useTelegram();
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const isLight = theme === 'light';
  const myIds = useMemo(() => [currentUser?.id, 'user_me'].filter(Boolean) as string[], [currentUser]);
  const existingMemberIds = useMemo(() => new Set(chat.memberIds || []), [chat.memberIds]);

  const inviteUrl = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://app.com';
    return chat.inviteLink && chat.inviteLink.includes('?join=')
      ? chat.inviteLink
      : `${origin}/?join=${chat.id}`;
  }, [chat.id, chat.inviteLink]);

  const availableUsers = useMemo(() => {
    const byId = new Map<string, User>();

    (Object.values(globalUsers || {}) as User[]).forEach((u) => {
      if (!u || !u.id || myIds.includes(u.id)) return;
      byId.set(u.id, u);
    });

    chats
      .filter((c) => c.type === 'private' && c.id !== 'chat_saved')
      .forEach((c) => {
        const matchedGlobal =
          (c.participantIds
            ? (Object.values(globalUsers || {}) as User[]).find(
                (u) => c.participantIds?.includes(u.id) && !myIds.includes(u.id)
              )
            : null) ||
          (c.memberIds
            ? (Object.values(globalUsers || {}) as User[]).find(
                (u) => c.memberIds?.includes(u.id) && !myIds.includes(u.id)
              )
            : null) ||
          (Object.values(globalUsers || {}) as User[]).find(
            (u) => !myIds.includes(u.id) && c.id.includes(u.id)
          ) ||
          null;

        if (matchedGlobal) {
          byId.set(matchedGlobal.id, matchedGlobal);
          return;
        }

        const otherId =
          c.participantIds?.find((id) => !myIds.includes(id)) ||
          c.memberIds?.find((id) => !myIds.includes(id)) ||
          c.id;

        if (!otherId || myIds.includes(otherId) || byId.has(otherId)) return;

        byId.set(otherId, {
          id: otherId,
          name: c.name,
          username: c.username,
          avatar: c.avatar,
          bio: c.description,
        });
      });

    const list = Array.from(byId.values());
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (u) =>
        (u.name || '').toLowerCase().includes(q) ||
        (u.username || '').toLowerCase().includes(q)
    );
  }, [chats, globalUsers, myIds, search]);

  if (!isOpen) return null;

  const toggleUser = (userId: string) => {
    if (existingMemberIds.has(userId)) return;
    setSelectedIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleSendInvites = () => {
    const selectedUsers = availableUsers.filter((u) => selectedIds.includes(u.id));
    if (selectedUsers.length === 0) return;
    const count = sendInviteToUsers(chat.id, selectedUsers);
    if (count > 0) {
      showToast(
        `${chat.type === 'channel' ? 'Kanalga' : 'Guruhga'} qo'shilish havolasi ${count} ta odamga yuborildi`
      );
    }
    setSelectedIds([]);
    setSearch('');
    onClose();
  };

  const handleClose = () => {
    setSelectedIds([]);
    setSearch('');
    onClose();
  };

  const bgModal = isLight ? 'bg-white text-slate-800' : 'bg-[#17212b] text-white';
  const textSub = isLight ? 'text-slate-500' : 'text-gray-400';
  const borderCol = isLight ? 'border-slate-100' : 'border-white/10';
  const inputBg = isLight ? 'bg-slate-100' : 'bg-[#242f3d]';

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity" onClick={handleClose} />

      <div
        className={`relative w-full max-w-[360px] h-[540px] max-h-[88vh] flex flex-col rounded-2xl shadow-2xl z-10 overflow-hidden animate-in fade-in zoom-in-95 ${bgModal}`}
      >
        {/* Header */}
        <div className={`flex items-center justify-between px-4 py-3.5 border-b ${borderCol}`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-sky-500/15 text-sky-500 flex items-center justify-center shrink-0">
              <UserPlus className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-semibold text-[16px] leading-tight">Add Members</h2>
              <p className={`text-xs truncate ${textSub}`}>{chat.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className={`p-1.5 rounded-full transition-colors cursor-pointer ${
              isLight ? 'hover:bg-slate-100 text-slate-500' : 'hover:bg-white/10 text-gray-400 hover:text-white'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Invite Link Copy Bar */}
        <div className={`px-4 py-2.5 border-b ${borderCol} flex items-center justify-between gap-2`}>
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <LinkIcon className="w-4 h-4 text-sky-500 shrink-0" />
            <span className={`text-xs truncate ${textSub}`}>{inviteUrl}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(inviteUrl);
              showToast('Invite link copied');
            }}
            className="px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-500 text-xs font-medium flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
          >
            <Copy className="w-3.5 h-3.5" />
            Copy
          </button>
        </div>

        {/* Search */}
        <div className="px-3 pt-3 pb-2">
          <div className={`flex items-center px-3 py-1.5 rounded-xl ${inputBg}`}>
            <Search className={`w-4 h-4 mr-2 shrink-0 ${textSub}`} />
            <input
              type="text"
              placeholder="Search contacts..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-transparent focus:outline-none text-[14px]"
              autoFocus
            />
          </div>
        </div>

        {/* Users List */}
        <div className="flex-1 overflow-y-auto no-scrollbar px-2 py-1">
          {availableUsers.length === 0 ? (
            <div className={`flex flex-col items-center justify-center h-full text-center px-6 ${textSub}`}>
              <Users className="w-10 h-10 mb-2 opacity-40" />
              <p className="text-sm font-medium">No contacts found</p>
              <p className="text-xs opacity-75 mt-1">
                Copy the invite link above to share with anyone
              </p>
            </div>
          ) : (
            availableUsers.map((u) => {
              const isAlreadyMember = existingMemberIds.has(u.id);
              const isSelected = selectedIds.includes(u.id);
              const online = isUserOnline(u, currentUser?.id, now);
              const statusText = formatLastSeen(u, currentUser?.id, now);

              return (
                <button
                  key={u.id}
                  type="button"
                  disabled={isAlreadyMember}
                  onClick={() => toggleUser(u.id)}
                  className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-xl text-left transition-colors ${
                    isAlreadyMember
                      ? 'opacity-55 cursor-not-allowed'
                      : isSelected
                      ? isLight
                        ? 'bg-sky-50'
                        : 'bg-sky-500/15'
                      : isLight
                      ? 'hover:bg-slate-50 cursor-pointer'
                      : 'hover:bg-white/[0.05] cursor-pointer'
                  }`}
                >
                  <div className="relative shrink-0">
                    <div className="w-11 h-11 rounded-full bg-sky-500 overflow-hidden flex items-center justify-center font-bold text-white">
                      {u.avatar ? (
                        <img src={u.avatar} alt={u.name} className="w-full h-full object-cover" />
                      ) : (
                        (u.name || 'U').charAt(0).toUpperCase()
                      )}
                    </div>
                    {isSelected && (
                      <div className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-sky-500 border-2 border-[#17212b] flex items-center justify-center text-white">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <h3 className="font-medium text-[14px] truncate">{u.name}</h3>
                    <p className={`text-xs truncate ${online ? 'text-sky-500 font-medium' : textSub}`}>
                      {isAlreadyMember ? 'Already in chat' : u.username ? `@${u.username} • ${statusText}` : statusText}
                    </p>
                  </div>

                  {!isAlreadyMember && (
                    <div
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                        isSelected
                          ? 'bg-sky-500 border-sky-500 text-white'
                          : isLight
                          ? 'border-slate-300'
                          : 'border-gray-600'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className={`px-4 py-3 border-t ${borderCol} flex items-center justify-between gap-3`}>
          <button
            type="button"
            onClick={handleClose}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
              isLight ? 'text-slate-600 hover:bg-slate-100' : 'text-gray-300 hover:bg-white/10'
            }`}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={handleSendInvites}
            className={`flex-1 py-2 px-4 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-all ${
              selectedIds.length > 0
                ? 'bg-[#3898ff] hover:bg-[#2d87eb] text-white shadow-sm cursor-pointer active:scale-98'
                : isLight
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                : 'bg-white/5 text-gray-500 cursor-not-allowed'
            }`}
          >
            <Send className="w-4 h-4" />
            <span>
              Send Invite Link{selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
