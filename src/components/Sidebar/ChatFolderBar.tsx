import React from 'react';
import { FolderPlus } from 'lucide-react';
import { useTelegram } from '../../context/TelegramContext';

interface ChatFolderBarProps {
  onOpenNewFolder?: () => void;
}

export const ChatFolderBar: React.FC<ChatFolderBarProps> = ({ onOpenNewFolder }) => {
  const { folders, activeFolderId, setActiveFolderId, deleteFolder, chats, theme } = useTelegram();
  const isLight = theme === 'light';

  const getFolderUnreadCount = (folderId: string) => {
    const visibleChats = chats.filter((c) => !c.isArchived && c.id !== 'chat_saved');
    if (folderId === 'all') {
      return visibleChats.reduce((acc, c) => acc + (c.unreadCount || 0), 0);
    }
    const folder = folders.find((f) => f.id === folderId);
    if (!folder) return 0;
    return visibleChats
      .filter((c) => {
        if (folder.chatIds && folder.chatIds.length > 0) return folder.chatIds.includes(c.id);
        if (folder.chatTypes) return folder.chatTypes.includes(c.type);
        return c.folderIds?.includes(folderId);
      })
      .reduce((acc, c) => acc + (c.unreadCount || 0), 0);
  };

  return (
    <div className="px-2.5 py-1">
      <div
        className={`flex items-center gap-1 px-1.5 py-1 rounded-full overflow-x-auto no-scrollbar ${
          isLight ? 'bg-slate-100' : 'bg-[#252425]'
        }`}
      >
        {folders.map((folder) => {
          const isActive = activeFolderId === folder.id;
          const unread = getFolderUnreadCount(folder.id);
          const isCustom = folder.id.startsWith('folder_');

          return (
            <button
              key={folder.id}
              id={`folder-tab-${folder.id}`}
              type="button"
              onClick={() => setActiveFolderId(folder.id)}
              onContextMenu={(e) => {
                if (!isCustom) return;
                e.preventDefault();
                deleteFolder(folder.id);
              }}
              title={isCustom ? 'Right-click to remove folder' : folder.name}
              className={`relative flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActive
                  ? isLight
                    ? 'bg-blue-500 text-white shadow-xs font-semibold'
                    : 'bg-[#c82348] text-white shadow-xs font-semibold'
                  : isLight
                  ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                  : 'text-[#a8a7a9] hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <span>{folder.name}</span>
              {unread > 0 && (
                <span
                  className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10.5px] font-bold tabular-nums leading-none flex items-center justify-center ${
                    isActive
                      ? isLight
                        ? 'bg-white text-blue-600'
                        : 'bg-white text-[#c82348]'
                      : isLight
                      ? 'bg-slate-200 text-slate-700'
                      : 'bg-[#363537] text-[#d4d3d5]'
                  }`}
                >
                  {unread}
                </span>
              )}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onOpenNewFolder?.()}
          title="New folder"
          className={`p-1.5 rounded-full transition-colors shrink-0 cursor-pointer ${
            isLight
              ? 'text-slate-500 hover:text-slate-800 hover:bg-slate-200/60'
              : 'text-[#8e8d8f] hover:text-white hover:bg-white/[0.06]'
          }`}
        >
          <FolderPlus className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
