import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  BookUser,
  Inbox,
  History,
  Users,
  FolderPlus,
  Palette,
  FolderDown,
  Bell,
  PictureInPicture2,
  Maximize2,
  ShieldAlert,
} from 'lucide-react';
import { useTelegram } from '../../context/TelegramContext';
import { useToast } from '../../context/ToastContext';

interface SideMenuDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenNewChat: (type: 'group' | 'secret') => void;
  onOpenSettings: () => void;
  onOpenPasscode: () => void;
  onOpenContacts: () => void;
  onOpenMessageRequests?: () => void;
  onOpenStoryArchive?: () => void;
  onOpenNewFolder?: () => void;
  onOpenAppearance?: () => void;
  onOpenCalls: () => void;
  onOpenAdminPanel?: () => void;
}

export const SideMenuDrawer: React.FC<SideMenuDrawerProps> = ({
  isOpen,
  onClose,
  onOpenNewChat,
  onOpenSettings,
  onOpenContacts,
  onOpenMessageRequests,
  onOpenStoryArchive,
  onOpenNewFolder,
  onOpenAppearance,
  onOpenAdminPanel,
}) => {
  const { theme, setActiveChatId, isAdmin } = useTelegram();
  const { showToast } = useToast();
  const isLight = theme === 'light';

  const [desktopNotifs, setDesktopNotifs] = useState<boolean>(() => {
    return localStorage.getItem('tg_desktop_notifs') === '1';
  });
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => {
    return typeof document !== 'undefined' && Boolean(document.fullscreenElement);
  });
  const [anchorPos, setAnchorPos] = useState<{ top: number; left: number }>({ top: 132, left: 12 });

  useEffect(() => {
    if (!isOpen) return;
    const menuBtn = document.querySelector('[data-tour-id="tour-menu"]') as HTMLElement | null;
    if (menuBtn) {
      const rect = menuBtn.getBoundingClientRect();
      setAnchorPos({
        top: rect.bottom + 8,
        left: Math.max(8, rect.left),
      });
    }
    setIsFullscreen(Boolean(document.fullscreenElement));

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const toggleDesktopNotifs = () => {
    const next = !desktopNotifs;
    setDesktopNotifs(next);
    localStorage.setItem('tg_desktop_notifs', next ? '1' : '0');
    if (next && typeof Notification !== 'undefined' && Notification.requestPermission) {
      Notification.requestPermission().catch(() => {});
    }
  };

  const toggleFullScreen = () => {
    if (typeof document === 'undefined') return;
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  const itemClass = `w-full flex items-center gap-3 px-3.5 py-2 text-[13px] rounded-lg transition-colors cursor-pointer ${
    isLight ? 'hover:bg-slate-100 text-slate-700' : 'hover:bg-white/[0.06] text-[#e5e4e6]'
  }`;
  const iconClass = `w-4 h-4 shrink-0 ${isLight ? 'text-slate-500' : 'text-[#9c9b9d]'}`;
  const dividerClass = `my-1.5 border-t ${isLight ? 'border-slate-100' : 'border-white/[0.07]'}`;

  return (
    <div className="fixed inset-0 z-50">
      {/* Click-away backdrop */}
      <div className="fixed inset-0" onClick={onClose} />

      {/* Floating Menu Popover */}
      <div
        style={{ top: anchorPos.top, left: anchorPos.left }}
        className={`fixed w-[252px] rounded-2xl shadow-2xl border p-1.5 z-10 animate-in fade-in zoom-in-95 ${
          isLight
            ? 'bg-white text-slate-800 border-slate-200'
            : 'bg-[#191819] text-white border-white/[0.08]'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            setActiveChatId('chat_saved');
            onClose();
          }}
          className={itemClass}
        >
          <Bookmark className={iconClass} />
          <span className="flex-1 text-left font-medium">Saved Messages</span>
          <span className={`text-[11px] ${isLight ? 'text-slate-400' : 'text-[#7c7b7d]'}`}>Ctrl+0</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenContacts();
            onClose();
          }}
          className={itemClass}
        >
          <BookUser className={iconClass} />
          <span className="flex-1 text-left font-medium">Contacts</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenMessageRequests?.();
            onClose();
          }}
          className={itemClass}
        >
          <Inbox className={iconClass} />
          <span className="flex-1 text-left font-medium">Message requests</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onClose();
            if (onOpenStoryArchive) onOpenStoryArchive();
            else showToast('Story archive is empty');
          }}
          className={itemClass}
        >
          <History className={iconClass} />
          <span className="flex-1 text-left font-medium">Story archive</span>
        </button>

        <div className={dividerClass} />

        <button
          type="button"
          onClick={() => {
            onOpenNewChat('group');
            onClose();
          }}
          className={itemClass}
        >
          <Users className={iconClass} />
          <span className="flex-1 text-left font-medium">New group</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onClose();
            if (onOpenNewFolder) onOpenNewFolder();
            else showToast('Use the + folder icon in tabs to create a folder');
          }}
          className={itemClass}
        >
          <FolderPlus className={iconClass} />
          <span className="flex-1 text-left font-medium">New folder</span>
        </button>

        <div className={dividerClass} />

        {isAdmin && onOpenAdminPanel && (
          <>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAdminPanel();
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2 text-[13px] rounded-lg transition-colors cursor-pointer ${
                isLight
                  ? 'hover:bg-rose-50 text-rose-600'
                  : 'hover:bg-[#c82348]/15 text-[#ff6b8b]'
              }`}
            >
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span className="flex-1 text-left font-medium">Admin panel</span>
            </button>
            <div className={dividerClass} />
          </>
        )}

        <button
          type="button"
          onClick={() => {
            onClose();
            if (onOpenAppearance) onOpenAppearance();
            else onOpenSettings();
          }}
          className={itemClass}
        >
          <Palette className={iconClass} />
          <span className="flex-1 text-left font-medium">Appearance</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onClose();
            showToast('Downloads saved to browser default folder');
          }}
          className={itemClass}
        >
          <FolderDown className={iconClass} />
          <span className="flex-1 text-left font-medium">Downloads folder...</span>
        </button>

        <button
          type="button"
          onClick={toggleDesktopNotifs}
          className={itemClass}
        >
          <Bell className={iconClass} />
          <span className="flex-1 text-left font-medium">Desktop notifications</span>
          <div
            className={`w-8 h-[18px] rounded-full relative transition-colors shrink-0 ${
              desktopNotifs
                ? isLight
                  ? 'bg-blue-500'
                  : 'bg-[#c82348]'
                : isLight
                ? 'bg-slate-300'
                : 'bg-[#3c3b3d]'
            }`}
          >
            <div
              className={`absolute top-[2px] w-[14px] h-[14px] rounded-full bg-white transition-transform ${
                desktopNotifs ? 'translate-x-[16px]' : 'translate-x-[2px]'
              }`}
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            onClose();
          }}
          className={itemClass}
        >
          <PictureInPicture2 className={iconClass} />
          <span className="flex-1 text-left font-medium">Floating window</span>
        </button>

        <button
          type="button"
          onClick={toggleFullScreen}
          className={itemClass}
        >
          <Maximize2 className={iconClass} />
          <span className="flex-1 text-left font-medium">Full screen</span>
          <span className={`text-[11px] mr-1 ${isLight ? 'text-slate-400' : 'text-[#7c7b7d]'}`}>Alt+G</span>
          <div
            className={`w-8 h-[18px] rounded-full relative transition-colors shrink-0 ${
              isFullscreen
                ? isLight
                  ? 'bg-blue-500'
                  : 'bg-[#c82348]'
                : isLight
                ? 'bg-slate-300'
                : 'bg-[#3c3b3d]'
            }`}
          >
            <div
              className={`absolute top-[2px] w-[14px] h-[14px] rounded-full bg-white transition-transform ${
                isFullscreen ? 'translate-x-[16px]' : 'translate-x-[2px]'
              }`}
            />
          </div>
        </button>
      </div>
    </div>
  );
};
