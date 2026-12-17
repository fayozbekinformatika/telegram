import React, { useState, useMemo } from 'react';
import { Bookmark, Check, Search } from 'lucide-react';
import { useTelegram } from '../../context/TelegramContext';
import { useAuth } from '../../context/AuthContext';

interface NewFolderModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const NewFolderModal: React.FC<NewFolderModalProps> = ({ isOpen, onClose }) => {
  const { chats, globalUsers, createFolder, theme } = useTelegram();
  const { user: currentUser } = useAuth();
  const isLight = theme === 'light';

  const [folderName, setFolderName] = useState('');
  const [chatSearch, setChatSearch] = useState('');
  const [selectedChatIds, setSelectedChatIds] = useState<string[]>([]);

  const myIds = useMemo(() => [currentUser?.id, 'user_me'].filter(Boolean) as string[], [currentUser]);

  const availableChats = useMemo(() => {
    const q = chatSearch.trim().toLowerCase();
    return chats
      .filter((c) => !c.isArchived)
      .map((c) => {
        if (c.type === 'private' && c.id !== 'chat_saved') {
          const otherId =
            c.participantIds?.find((id) => !myIds.includes(id)) ||
            c.memberIds?.find((id) => !myIds.includes(id));
          const otherUser = otherId ? globalUsers?.[otherId] : null;
          return {
            ...c,
            displayName: otherUser?.name || c.name,
            displayAvatar: otherUser?.avatar || c.avatar,
          };
        }
        return {
          ...c,
          displayName: c.name,
          displayAvatar: c.avatar,
        };
      })
      .filter((c) => !q || c.displayName.toLowerCase().includes(q));
  }, [chats, globalUsers, myIds, chatSearch]);

  if (!isOpen) return null;

  const toggleChat = (chatId: string) => {
    setSelectedChatIds((prev) =>
      prev.includes(chatId) ? prev.filter((id) => id !== chatId) : [...prev, chatId]
    );
  };

  const resetAndClose = () => {
    setFolderName('');
    setChatSearch('');
    setSelectedChatIds([]);
    onClose();
  };

  const handleCreate = () => {
    if (!folderName.trim()) return;
    createFolder(folderName.trim(), [], selectedChatIds);
    resetAndClose();
  };

  const canCreate = Boolean(folderName.trim());

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[2px] transition-opacity"
        onClick={resetAndClose}
      />

      <div
        className={`relative w-full max-w-[380px] rounded-2xl shadow-2xl z-10 border p-5 animate-in fade-in zoom-in-95 ${
          isLight
            ? 'bg-white text-slate-800 border-slate-200'
            : 'bg-[#191819] text-white border-white/[0.08]'
        }`}
      >
        <h2 className="text-[16px] font-semibold leading-tight mb-4">New folder</h2>

        {/* Folder name */}
        <div className="mb-4">
          <label className={`block text-[12px] mb-1.5 ${isLight ? 'text-slate-500' : 'text-[#9c9b9d]'}`}>
            Folder name
          </label>
          <input
            autoFocus
            type="text"
            placeholder="Folder name"
            value={folderName}
            onChange={(e) => setFolderName(e.target.value)}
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

        {/* Included chats */}
        <div className={`text-[12px] mb-2 ${isLight ? 'text-slate-500' : 'text-[#9c9b9d]'}`}>
          Included chats
        </div>

        <div
          className={`flex items-center gap-2.5 px-3.5 py-2 rounded-xl mb-3 ${
            isLight ? 'bg-slate-100' : 'bg-[#252425]'
          }`}
        >
          <Search className={`w-4 h-4 shrink-0 ${isLight ? 'text-slate-400' : 'text-[#8e8d8f]'}`} />
          <input
            type="text"
            placeholder="Search chats..."
            value={chatSearch}
            onChange={(e) => setChatSearch(e.target.value)}
            className={`w-full bg-transparent text-[13.5px] outline-none ${
              isLight ? 'text-slate-800 placeholder:text-slate-400' : 'text-white placeholder:text-[#7c7b7d]'
            }`}
          />
        </div>

        <div className="max-h-[210px] overflow-y-auto no-scrollbar space-y-1">
          {availableChats.length === 0 ? (
            <p className={`text-center py-6 text-[13px] ${isLight ? 'text-slate-400' : 'text-[#7c7b7d]'}`}>
              No chats found
            </p>
          ) : (
            availableChats.map((chat) => {
              const isSelected = selectedChatIds.includes(chat.id);
              return (
                <button
                  key={chat.id}
                  type="button"
                  onClick={() => toggleChat(chat.id)}
                  className={`w-full flex items-center justify-between gap-3 px-2 py-2 rounded-xl transition-colors cursor-pointer ${
                    isLight ? 'hover:bg-slate-100' : 'hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {chat.id === 'chat_saved' ? (
                      <div className="w-8 h-8 rounded-full bg-[#c82348] text-white flex items-center justify-center shrink-0">
                        <Bookmark className="w-4 h-4 fill-current" />
                      </div>
                    ) : chat.displayAvatar ? (
                      <img
                        src={chat.displayAvatar}
                        alt={chat.displayName}
                        className="w-8 h-8 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-[#c82348]/80 text-white flex items-center justify-center text-[12px] font-semibold shrink-0">
                        {chat.displayName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <span className={`text-[13.5px] font-medium truncate ${isLight ? 'text-slate-800' : 'text-white'}`}>
                      {chat.displayName}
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

        {/* Footer */}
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
