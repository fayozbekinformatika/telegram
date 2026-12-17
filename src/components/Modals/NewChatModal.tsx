import React, { useState, useMemo } from 'react';
import { Check, Search, X } from 'lucide-react';
import { useTelegram } from '../../context/TelegramContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Chat, ChatType, User } from '../../types/telegram';

interface NewChatModalProps {
  isOpen: boolean;
  type: 'group' | 'channel' | 'secret' | null;
  onClose: () => void;
  onCreatedChat?: (chat: Chat) => void;
}

export const NewChatModal: React.FC<NewChatModalProps> = ({ isOpen, type, onClose, onCreatedChat }) => {
  const { createNewChat, sendInviteToUsers, globalUsers, chats, theme } = useTelegram();
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [memberSearch, setMemberSearch] = useState('');
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);

  const isLight = theme === 'light';
  const myIds = useMemo(() => [currentUser?.id, 'user_me'].filter(Boolean) as string[], [currentUser]);

  const selectableUsers = useMemo(() => {
    const map = new Map<string, User>();

    (Object.values(globalUsers || {}) as User[]).forEach((u) => {
      if (!u || !u.id || myIds.includes(u.id)) return;
      map.set(u.id, u);
    });

    chats
      .filter((c) => c.type === 'private' && c.id !== 'chat_saved')
      .forEach((chat) => {
        const otherId =
          chat.participantIds?.find((id) => !myIds.includes(id)) ||
          chat.memberIds?.find((id) => !myIds.includes(id)) ||
          chat.id;
        if (!otherId || myIds.includes(otherId) || map.has(otherId)) return;
        map.set(otherId, {
          id: otherId,
          name: chat.name,
          avatar: chat.avatar,
          username: chat.username,
        });
      });

    const list = Array.from(map.values());
    const q = memberSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        (u.username && u.username.toLowerCase().includes(q))
    );
  }, [globalUsers, chats, myIds, memberSearch]);

  if (!isOpen || !type) return null;

  const toggleUser = (userId: string) => {
    setSelectedUserIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const resetAndClose = () => {
    setName('');
    setDescription('');
    setMemberSearch('');
    setSelectedUserIds([]);
    onClose();
  };

  const handleCreate = () => {
    if (!name.trim()) return;
    const created = createNewChat(name.trim(), type as ChatType, '', description.trim());

    if (type === 'group' && selectedUserIds.length > 0) {
      const selectedUsers = selectableUsers.filter((u) => selectedUserIds.includes(u.id));
      if (selectedUsers.length > 0) {
        const sentCount = sendInviteToUsers(created, selectedUsers);
        if (sentCount > 0) {
          showToast(`Group created and ${sentCount} invite${sentCount > 1 ? 's' : ''} sent`);
        }
      }
      resetAndClose();
      return;
    }

    resetAndClose();
    if (type === 'channel') {
      onCreatedChat?.(created);
    }
  };

  const title =
    type === 'group' ? 'New group' : type === 'channel' ? 'New channel' : 'New secret chat';
  const nameLabel =
    type === 'group' ? 'Group name' : type === 'channel' ? 'Channel name' : 'Contact name';
  const canCreate = Boolean(name.trim());

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-[2px] transition-opacity" onClick={resetAndClose} />

      <div
        className={`relative w-full max-w-[380px] rounded-2xl shadow-2xl z-10 border p-5 animate-in fade-in zoom-in-95 ${
          isLight
            ? 'bg-white text-slate-800 border-slate-200'
            : 'bg-[#191819] text-white border-white/[0.08]'
        }`}
      >
        {/* Header */}
        <div className="flex items-center gap-3.5 mb-5">
          <button
            type="button"
            onClick={resetAndClose}
            className={`p-1 rounded-full transition-colors cursor-pointer ${
              isLight ? 'text-slate-500 hover:bg-slate-100' : 'text-[#9c9b9d] hover:text-white hover:bg-white/[0.06]'
            }`}
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
          <h2 className="text-[16px] font-semibold leading-tight">{title}</h2>
        </div>

        {/* Name Field */}
        <div className="mb-3">
          <label className={`block text-[12px] mb-1.5 ${isLight ? 'text-slate-500' : 'text-[#9c9b9d]'}`}>
            {nameLabel}
          </label>
          <input
            autoFocus
            type="text"
            placeholder={nameLabel}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && canCreate) handleCreate();
            }}
            className={`w-full px-3.5 py-2 rounded-xl text-[14px] outline-none border transition-colors ${
              isLight
                ? 'bg-slate-50 text-slate-800 border-blue-500 placeholder:text-slate-400'
                : 'bg-[#252425] text-white border-[#c82348] placeholder:text-[#7c7b7d]'
            }`}
          />
        </div>

        {/* Optional Description for Channel */}
        {type === 'channel' && (
          <div className="mb-3">
            <label className={`block text-[12px] mb-1.5 ${isLight ? 'text-slate-500' : 'text-[#9c9b9d]'}`}>
              Description (optional)
            </label>
            <input
              type="text"
              placeholder="What is this channel about?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={`w-full px-3.5 py-2 rounded-xl text-[14px] outline-none border transition-colors ${
                isLight
                  ? 'bg-slate-50 text-slate-800 border-slate-200 focus:border-blue-500 placeholder:text-slate-400'
                  : 'bg-[#252425] text-white border-transparent focus:border-[#c82348] placeholder:text-[#7c7b7d]'
              }`}
            />
          </div>
        )}

        {/* Member Search + Picker for New Group */}
        {type === 'group' && (
          <>
            <div
              className={`flex items-center gap-2.5 px-3.5 py-2 rounded-xl mb-3 ${
                isLight ? 'bg-slate-100' : 'bg-[#252425]'
              }`}
            >
              <Search className={`w-4 h-4 shrink-0 ${isLight ? 'text-slate-400' : 'text-[#8e8d8f]'}`} />
              <input
                type="text"
                placeholder="Search anyone by name..."
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                className={`w-full bg-transparent text-[13.5px] outline-none ${
                  isLight ? 'text-slate-800 placeholder:text-slate-400' : 'text-white placeholder:text-[#7c7b7d]'
                }`}
              />
            </div>

            <div className="max-h-[210px] overflow-y-auto no-scrollbar space-y-1">
              {selectableUsers.length === 0 ? (
                <p className={`text-center py-6 text-[13px] ${isLight ? 'text-slate-400' : 'text-[#7c7b7d]'}`}>
                  No people found
                </p>
              ) : (
                selectableUsers.map((person) => {
                  const isSelected = selectedUserIds.includes(person.id);
                  return (
                    <button
                      key={person.id}
                      type="button"
                      onClick={() => toggleUser(person.id)}
                      className={`w-full flex items-center justify-between gap-3 px-2 py-2 rounded-xl transition-colors cursor-pointer ${
                        isLight ? 'hover:bg-slate-100' : 'hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {person.avatar ? (
                          <img
                            src={person.avatar}
                            alt={person.name}
                            className="w-9 h-9 rounded-full object-cover shrink-0"
                          />
                        ) : (
                          <div
                            className={`w-9 h-9 rounded-full text-white flex items-center justify-center text-[13px] font-semibold shrink-0 ${
                              ['bg-purple-600', 'bg-teal-600', 'bg-[#c82348]', 'bg-blue-600', 'bg-indigo-600'][
                                person.name.charCodeAt(0) % 5
                              ]
                            }`}
                          >
                            {person.name.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <span className={`text-[13.5px] font-medium truncate ${isLight ? 'text-slate-800' : 'text-white'}`}>
                          {person.name}
                        </span>
                      </div>

                      <div
                        className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                          isSelected
                            ? isLight
                              ? 'bg-blue-500 border-blue-500 text-white'
                              : 'bg-[#c82348] border-[#c82348] text-white'
                            : isLight
                            ? 'border-slate-300'
                            : 'border-[#6c6b6d]'
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </>
        )}

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-5 mt-5">
          <button
            type="button"
            onClick={resetAndClose}
            className={`text-[13.5px] font-medium transition-colors cursor-pointer ${
              isLight ? 'text-blue-600 hover:text-blue-700' : 'text-[#e84367] hover:text-[#ff6b8b]'
            }`}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canCreate}
            onClick={handleCreate}
            className={`text-[13.5px] font-semibold transition-colors ${
              canCreate
                ? isLight
                  ? 'text-blue-600 hover:text-blue-700 cursor-pointer'
                  : 'text-[#e84367] hover:text-[#ff6b8b] cursor-pointer'
                : isLight
                ? 'text-blue-400/50 cursor-not-allowed'
                : 'text-[#c82348]/40 cursor-not-allowed'
            }`}
          >
            Create
          </button>
        </div>
      </div>
    </div>
  );
};
