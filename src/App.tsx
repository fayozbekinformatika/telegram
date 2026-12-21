import React, { useState, useEffect, useRef } from 'react';
import { Bell, HelpCircle, LogOut, Menu, Pencil, Search, ShieldAlert, User, Users, X } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider, useToast } from './context/ToastContext';
import { TelegramProvider, useTelegram } from './context/TelegramContext';
import { ChatFolderBar } from './components/Sidebar/ChatFolderBar';
import { ChatList } from './components/Sidebar/ChatList';
import { StoriesBar } from './components/Sidebar/StoriesBar';
import { SideMenuDrawer } from './components/Sidebar/SideMenuDrawer';
import { ChatWindow } from './components/Chat/ChatWindow';
import { StoryViewerModal } from './components/Stories/StoryViewerModal';
import { StoryCreatorModal } from './components/Stories/StoryCreatorModal';
import { CallWindowModal } from './components/Calls/CallWindowModal';
import { SettingsModal } from './components/Settings/SettingsModal';
import { NotificationsSettingsModal } from './components/Settings/NotificationsSettingsModal';
import { PrivacySecuritySettingsModal } from './components/Settings/PrivacySecuritySettingsModal';
import { ChatSettingsModal } from './components/Settings/ChatSettingsModal';
import { PasscodeModal } from './components/Modals/PasscodeModal';
import { UserProfileModal } from './components/Modals/UserProfileModal';
import { NewChatModal } from './components/Modals/NewChatModal';
import { PollCreateModal } from './components/Modals/PollCreateModal';
import { MiniAppModal } from './components/Modals/MiniAppModal';
import { ContactsModal } from './components/Modals/ContactsModal';
import { CallsModal } from './components/Modals/CallsModal';
import { AddMembersModal } from './components/Modals/AddMembersModal';
import { ChatTourOverlay } from './components/Modals/ChatTourOverlay';
import { MessageRequestsModal } from './components/Modals/MessageRequestsModal';
import { StoryArchiveModal } from './components/Modals/StoryArchiveModal';
import { NewFolderModal } from './components/Modals/NewFolderModal';
import { AdminPanelModal } from './components/Modals/AdminPanelModal';
import { AppearancePanel } from './components/Sidebar/AppearancePanel';
import { LoginScreen } from './components/Auth/LoginScreen';
import { Chat } from './types/telegram';
import { formatBanDate } from './lib/admin';

const TelegramMainApp: React.FC = () => {
  const { searchQuery, setSearchQuery, theme, activeChatId, searchInChatMode, setSearchInChatMode, joinChat, chats, stories, setActiveStoryIndex, currentUserBan } = useTelegram();
  const { isAuthenticated, isPasscodeLocked, user, logout } = useAuth();
  const { showToast } = useToast();

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isComposeMenuOpen, setIsComposeMenuOpen] = useState(false);
  const [isChatExpanded, setIsChatExpanded] = useState(false);
  const [isTourOpen, setIsTourOpen] = useState(false);
  const chatListRef = useRef<HTMLDivElement | null>(null);
  const composeMenuRef = useRef<HTMLDivElement | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isMyProfileOpen, setIsMyProfileOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isPrivacySecurityOpen, setIsPrivacySecurityOpen] = useState(false);
  const [isChatSettingsOpen, setIsChatSettingsOpen] = useState(false);
  const [isPasscodeModalOpen, setIsPasscodeModalOpen] = useState(false);
  const [isContactsModalOpen, setIsContactsModalOpen] = useState(false);
  const [isMessageRequestsOpen, setIsMessageRequestsOpen] = useState(false);
  const [isStoryArchiveOpen, setIsStoryArchiveOpen] = useState(false);
  const [isNewFolderOpen, setIsNewFolderOpen] = useState(false);
  const [isAppearanceOpen, setIsAppearanceOpen] = useState(false);
  const [isCallsModalOpen, setIsCallsModalOpen] = useState(false);
  const [isCreateStoryOpen, setIsCreateStoryOpen] = useState(false);
  const [isCreatePollOpen, setIsCreatePollOpen] = useState(false);
  const [isMiniAppOpen, setIsMiniAppOpen] = useState(false);
  const [isAdminPanelOpen, setIsAdminPanelOpen] = useState(false);
  const [newChatType, setNewChatType] = useState<'group' | 'secret' | null>(null);
  const [addMembersTargetChat, setAddMembersTargetChat] = useState<Chat | null>(null);
  const [notifBannerDismissed, setNotifBannerDismissed] = useState<boolean>(() => {
    return localStorage.getItem('tg_notif_banner_dismissed') === '1';
  });

  useEffect(() => {
    if (!isComposeMenuOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (composeMenuRef.current && !composeMenuRef.current.contains(e.target as Node)) {
        setIsComposeMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsComposeMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isComposeMenuOpen]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const searchParams = new URLSearchParams(window.location.search);
    const joinParam = searchParams.get('join');
    if (!joinParam) return;

    const matchExists = chats.some(
      (c) => c.id === joinParam || (c.username && c.username.toLowerCase() === joinParam.toLowerCase())
    );

    const executeJoin = () => {
      const result = joinChat(joinParam);
      if (result) {
        showToast(`Joined ${result.name}`);
      }
      window.history.replaceState({}, document.title, window.location.pathname);
    };

    if (matchExists) {
      executeJoin();
      return;
    }

    const fallbackTimer = setTimeout(executeJoin, 1500);
    return () => clearTimeout(fallbackTimer);
  }, [isAuthenticated, chats]);

  if (!isAuthenticated) {
    return <LoginScreen />;
  }

  if (currentUserBan) {
    return (
      <div className="h-[100dvh] w-full flex items-center justify-center bg-[#141314] text-white p-4">
        <div className="w-full max-w-[400px] rounded-2xl bg-[#191819] border border-white/[0.08] shadow-2xl p-6 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#c82348]/20 text-[#ff5c7f] flex items-center justify-center mb-4">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h1 className="text-[19px] font-semibold">Akkaunt bloklangan</h1>
          <p className="text-[13px] text-[#9c9b9d] mt-1.5">
            Sizning akkauntingiz administrator tomonidan vaqtincha bloklangan.
          </p>

          <div className="mt-5 rounded-xl bg-[#252425] border border-white/[0.06] px-4 py-3 text-left space-y-1.5">
            <div className="text-[11.5px] text-[#8e8d8f]">Sabab</div>
            <div className="text-[13.5px] text-white font-medium break-words">
              {currentUserBan.reason}
            </div>
            <div className="text-[11px] text-[#7c7b7d] pt-1">
              {formatBanDate(currentUserBan.bannedAt)}
            </div>
          </div>

          <button
            type="button"
            onClick={() => logout()}
            className="mt-5 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#c82348] hover:bg-[#b31e40] text-white text-[13.5px] font-semibold transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Log out
          </button>
        </div>
      </div>
    );
  }

  // Theme styling mapping
  const isLight = theme === 'light';

  const getThemeBg = () => {
    if (theme === 'light') return 'bg-[#e4e9f0] text-slate-800';
    if (theme === 'green') return 'bg-emerald-950 text-white';
    return 'bg-[#1e1d1e] text-white';
  };

  const totalUnreadCount = chats
    .filter((c) => !c.isArchived && c.id !== 'chat_saved')
    .reduce((sum, c) => sum + (c.unreadCount || 0), 0);

  return (
    <div className={`h-[100dvh] w-full min-h-[100dvh] flex flex-col overflow-hidden font-sans ${getThemeBg()}`}>
      {/* Passcode Lock Overlay if App is Locked */}
      {isPasscodeLocked && (
        <PasscodeModal isOpen={true} onClose={() => {}} />
      )}

      {/* Main Telegram Application Window */}
      <div className="flex-1 flex h-full overflow-hidden relative">
        <div
          onWheel={(e) => {
            if (searchInChatMode) return;
            if (e.deltaY > 4) {
              setIsSidebarCollapsed(true);
            } else if (e.deltaY < -4) {
              const scrollTop = chatListRef.current?.scrollTop ?? 0;
              if (scrollTop <= 2) {
                setIsSidebarCollapsed(false);
              }
            }
          }}
          className={`relative w-full md:w-[340px] lg:w-[360px] flex-col h-full shrink-0 ${
            activeChatId
              ? isChatExpanded
                ? 'hidden'
                : 'hidden md:flex'
              : 'flex'
          } ${
            isLight
              ? 'bg-white border-r border-slate-200'
              : 'bg-[#191819] border-r border-white/[0.06]'
          }`}
        >
          {isAppearanceOpen ? (
            <AppearancePanel onBack={() => setIsAppearanceOpen(false)} />
          ) : searchInChatMode ? (
            <div className={`flex flex-col h-full ${isLight ? 'bg-white' : 'bg-[#191819]'}`}>
              {/* Top Search & Menu Header */}
              <div
                className={`px-3 pt-2.5 pb-2 flex items-center gap-2 ${
                  isLight ? 'bg-white' : 'bg-[#18191d]'
                }`}
              >
                <button
                  onClick={() => setIsDrawerOpen(true)}
                  className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center transition-colors ${
                    isLight
                      ? 'hover:bg-slate-100 text-slate-500'
                      : 'hover:bg-white/[0.06] text-[#8e8e93] hover:text-white'
                  }`}
                  title="Open menu"
                >
                  <Menu className="w-5 h-5" />
                </button>
                <div className="relative flex-1">
                  <Search
                    className={`w-4 h-4 absolute left-3 top-2.5 ${
                      isLight ? 'text-slate-400' : 'text-[#8e8e93]'
                    }`}
                  />
                  <input
                    autoFocus
                    type="text"
                    placeholder="Search"
                    className={`w-full py-1.5 px-3 pl-9 text-[13.5px] rounded-xl outline-none transition-all ${
                      isLight
                        ? 'bg-slate-100 text-slate-800 border-none focus:ring-2 focus:ring-blue-400 focus:bg-white placeholder:text-slate-400'
                        : 'bg-[#25262b] text-white border border-transparent focus:border-[#3898ff]/50 placeholder:text-[#7c7e85]'
                    }`}
                  />
                </div>
              </div>

              {/* Filter active chip */}
              <div className={`px-4 pb-2.5 border-b ${isLight ? 'border-slate-200 bg-white' : 'border-white/[0.06] bg-[#18191d]'}`}>
                <div className={`text-[12px] mb-1.5 ${isLight ? 'text-slate-500' : 'text-[#8e8e93]'}`}>Search messages in</div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 cursor-pointer group">
                    <div className="w-6 h-6 rounded-full bg-[#3898ff] text-white flex items-center justify-center text-[10px] font-semibold">TG</div>
                    <span className={`text-[13.5px] font-medium ${isLight ? 'text-slate-800' : 'text-white'}`}>This Chat</span>
                  </div>
                  <button onClick={() => setSearchInChatMode(false)} className="p-1 rounded-lg hover:bg-white/[0.06] transition-colors">
                    <X className="w-4 h-4 text-[#8e8e93] hover:text-white" />
                  </button>
                </div>
              </div>
              
              <div className="flex-1 flex flex-col items-center justify-center px-8 text-center">
                <div className={`w-20 h-20 rounded-full flex items-center justify-center mb-4 ${isLight ? 'bg-slate-100' : 'bg-[#25262b]'}`}>
                  <Search className={`w-9 h-9 ${isLight ? 'text-slate-400' : 'text-[#7c7e85]'}`} />
                </div>
                <p className={`text-[14px] ${isLight ? 'text-slate-500' : 'text-[#8e8e93]'}`}>
                  Search for messages
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Collapsible Chat Header & Stories Strip */}
              <div
                className={`transition-all duration-200 ease-out overflow-hidden shrink-0 ${
                  isSidebarCollapsed
                    ? 'max-h-0 opacity-0 pointer-events-none'
                    : 'max-h-[160px] opacity-100'
                }`}
              >
                <div className="px-4 pt-3 pb-1 flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h1 className={`text-[15px] font-semibold leading-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
                        Chat
                      </h1>
                      <button
                        type="button"
                        onClick={() => setIsTourOpen(true)}
                        className={`p-0.5 rounded-full transition-colors cursor-pointer ${
                          isLight ? 'text-slate-400 hover:text-slate-600' : 'text-[#8e8d8f] hover:text-white'
                        }`}
                        title="Chat tour"
                      >
                        <HelpCircle className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className={`text-[11px] tabular-nums ${isLight ? 'text-slate-500' : 'text-[#8e8d8f]'}`}>
                      {totalUnreadCount > 0 ? `${totalUnreadCount} unread` : 'All caught up'}
                    </p>
                  </div>
                </div>

                <StoriesBar onOpenCreateStory={() => setIsCreateStoryOpen(true)} />
              </div>

              {/* Menu + Pill Search Header */}
              <div
                className={`px-3 pb-1 flex items-center gap-2 transition-all duration-200 ${
                  isSidebarCollapsed ? 'pt-2.5' : 'pt-1.5'
                } ${isLight ? 'bg-white' : 'bg-[#191819]'}`}
              >
                <button
                  data-tour-id="tour-menu"
                  onClick={() => setIsDrawerOpen(true)}
                  className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    isLight
                      ? 'hover:bg-slate-100 text-slate-500'
                      : 'hover:bg-white/[0.06] text-[#9c9b9d] hover:text-white'
                  }`}
                  title="Open menu"
                >
                  <Menu className="w-5 h-5" />
                </button>
                <div className="relative flex-1 flex items-center">
                  <Search
                    className={`w-4 h-4 absolute left-3.5 pointer-events-none ${
                      isLight ? 'text-slate-400' : 'text-[#8e8d8f]'
                    }`}
                  />
                  <input
                    type="text"
                    placeholder="Search..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className={`w-full py-1.5 pl-9 ${
                      isSidebarCollapsed && !searchQuery && stories.length > 0
                        ? stories.length > 1
                          ? 'pr-14'
                          : 'pr-10'
                        : 'pr-8'
                    } text-[13.5px] rounded-full outline-none transition-all ${
                      isLight
                        ? 'bg-slate-100 text-slate-800 border-none focus:ring-2 focus:ring-blue-400 focus:bg-white placeholder:text-slate-400'
                        : 'bg-[#252425] text-white border border-transparent focus:border-[#c82348]/60 placeholder:text-[#8e8d8f]'
                    }`}
                  />
                  {searchQuery ? (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-3 text-[#8e8d8f] hover:text-white transition-colors"
                      title="Clear search"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    isSidebarCollapsed &&
                    stories.length > 0 && (
                      <div className="absolute right-1 flex items-center -space-x-2">
                        {stories.slice(0, 2).map((story, idx) => (
                          <button
                            key={story.id}
                            type="button"
                            onClick={() => setActiveStoryIndex(idx)}
                            title={`${story.userName}'s story`}
                            className={`w-7 h-7 rounded-full p-[1.5px] cursor-pointer transition-transform hover:scale-105 shrink-0 ${
                              story.isUnread
                                ? isLight
                                  ? 'bg-gradient-to-tr from-blue-500 to-sky-400'
                                  : 'bg-[#c82348]'
                                : isLight
                                ? 'bg-slate-300'
                                : 'bg-white/25'
                            }`}
                          >
                            <img
                              src={story.userAvatar}
                              alt={story.userName}
                              className={`w-full h-full object-cover rounded-full border ${
                                isLight ? 'border-white' : 'border-[#252425]'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    )
                  )}
                </div>
              </div>

              {/* Folder Tabs */}
              <ChatFolderBar onOpenNewFolder={() => setIsNewFolderOpen(true)} />

              {/* Turn on Notifications Banner */}
              {!notifBannerDismissed && (
                <div
                  className={`mx-2.5 my-1 px-3 py-2.5 rounded-xl flex items-center gap-2.5 ${
                    isLight ? 'bg-slate-100' : 'bg-[#252425]'
                  }`}
                >
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                    isLight ? 'bg-blue-500/15 text-blue-600' : 'bg-[#c82348]/25 text-[#ff5c7f]'
                  }`}>
                    <Bell className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className={`text-[12px] font-semibold leading-tight ${isLight ? 'text-slate-800' : 'text-white'}`}>
                      Turn on notifications
                    </div>
                    <div className={`text-[11px] leading-tight mt-0.5 truncate ${isLight ? 'text-slate-500' : 'text-[#8e8d8f]'}`}>
                      Know about new messages even in another tab.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof Notification !== 'undefined' && Notification.requestPermission) {
                        Notification.requestPermission().catch(() => {});
                      }
                      localStorage.setItem('tg_notif_banner_dismissed', '1');
                      setNotifBannerDismissed(true);
                      showToast('Notifications enabled');
                    }}
                    className={`px-3 py-1 rounded-full text-[11.5px] font-semibold shrink-0 cursor-pointer transition-colors ${
                      isLight
                        ? 'bg-blue-500 hover:bg-blue-600 text-white'
                        : 'bg-[#c82348] hover:bg-[#b31e40] text-white'
                    }`}
                  >
                    Enable
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      localStorage.setItem('tg_notif_banner_dismissed', '1');
                      setNotifBannerDismissed(true);
                    }}
                    className={`p-1 rounded-full transition-colors cursor-pointer ${
                      isLight ? 'text-slate-400 hover:text-slate-700' : 'text-[#8e8d8f] hover:text-white'
                    }`}
                    title="Dismiss"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Chat List */}
              <ChatList
                scrollRef={chatListRef}
                onScrollTopChange={(scrollTop) => {
                  if (scrollTop > 16) {
                    setIsSidebarCollapsed(true);
                  } else if (scrollTop <= 0) {
                    setIsSidebarCollapsed(false);
                  }
                }}
              />

              {/* Floating Compose Popover & FAB */}
              <div ref={composeMenuRef} className="absolute bottom-4 right-4 z-20 flex flex-col items-end">
                {isComposeMenuOpen && (
                  <div
                    className={`mb-2.5 min-w-[205px] p-1.5 rounded-2xl shadow-2xl border transition-all ${
                      isLight
                        ? 'bg-white border-slate-200 text-slate-800'
                        : 'bg-[#252425] border-white/[0.08] text-white'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setIsComposeMenuOpen(false);
                        setNewChatType('group');
                      }}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] font-medium text-left transition-colors cursor-pointer ${
                        isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-white/[0.06] text-[#f2f1f3]'
                      }`}
                    >
                      <Users className={`w-[18px] h-[18px] shrink-0 ${isLight ? 'text-slate-500' : 'text-[#9c9b9d]'}`} />
                      <span>New group</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsComposeMenuOpen(false);
                        setIsContactsModalOpen(true);
                      }}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] font-medium text-left transition-colors cursor-pointer ${
                        isLight ? 'hover:bg-slate-100 text-slate-800' : 'hover:bg-white/[0.06] text-[#f2f1f3]'
                      }`}
                    >
                      <User className={`w-[18px] h-[18px] shrink-0 ${isLight ? 'text-slate-500' : 'text-[#9c9b9d]'}`} />
                      <span>New private chat</span>
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  data-tour-id="tour-compose"
                  onClick={() => setIsComposeMenuOpen((prev) => !prev)}
                  className={`w-12 h-12 rounded-full text-white shadow-xl flex items-center justify-center transition-transform hover:scale-105 active:scale-95 cursor-pointer ${
                    isLight ? 'bg-blue-500 hover:bg-blue-600' : 'bg-[#c82348] hover:bg-[#b31e40]'
                  }`}
                  title={isComposeMenuOpen ? 'Close menu' : 'New chat'}
                >
                  {isComposeMenuOpen ? <X className="w-5 h-5" /> : <Pencil className="w-5 h-5" />}
                </button>
              </div>
            </>
          )}
        </div>

        {/* Right Panel (Active Chat Window) */}
        <ChatWindow
          onOpenCreatePoll={() => setIsCreatePollOpen(true)}
          onOpenMiniApp={() => setIsMiniAppOpen(true)}
          isExpanded={isChatExpanded}
          onToggleExpand={() => setIsChatExpanded((prev) => !prev)}
        />
      </div>

      {/* Side Menu Drawer */}
      <SideMenuDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        onOpenNewChat={(type) => setNewChatType(type)}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenPasscode={() => setIsPasscodeModalOpen(true)}
        onOpenContacts={() => setIsContactsModalOpen(true)}
        onOpenMessageRequests={() => setIsMessageRequestsOpen(true)}
        onOpenStoryArchive={() => setIsStoryArchiveOpen(true)}
        onOpenNewFolder={() => setIsNewFolderOpen(true)}
        onOpenAppearance={() => setIsAppearanceOpen(true)}
        onOpenCalls={() => setIsCallsModalOpen(true)}
        onOpenAdminPanel={() => setIsAdminPanelOpen(true)}
      />

      {/* Story Viewer Modal */}
      <StoryViewerModal />

      {/* Story Creator Modal */}
      <StoryCreatorModal
        isOpen={isCreateStoryOpen}
        onClose={() => setIsCreateStoryOpen(false)}
      />

      {/* Encrypted Calls Modal */}
      <CallWindowModal />

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onOpenPasscodeModal={() => setIsPasscodeModalOpen(true)}
        onOpenMyProfile={() => setIsMyProfileOpen(true)}
        onOpenNotifications={() => setIsNotificationsOpen(true)}
        onOpenPrivacySecurity={() => setIsPrivacySecurityOpen(true)}
        onOpenChatSettings={() => setIsChatSettingsOpen(true)}
      />

      <NotificationsSettingsModal
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        onBack={() => { setIsNotificationsOpen(false); setIsSettingsOpen(true); }}
      />

      <PrivacySecuritySettingsModal
        isOpen={isPrivacySecurityOpen}
        onClose={() => setIsPrivacySecurityOpen(false)}
        onBack={() => { setIsPrivacySecurityOpen(false); setIsSettingsOpen(true); }}
      />

      <ChatSettingsModal
        isOpen={isChatSettingsOpen}
        onClose={() => setIsChatSettingsOpen(false)}
        onBack={() => { setIsChatSettingsOpen(false); setIsSettingsOpen(true); }}
      />

      <UserProfileModal
        isOpen={isMyProfileOpen}
        onClose={() => setIsMyProfileOpen(false)}
        user={user}
      />

      {/* Passcode Configuration Modal */}
      <PasscodeModal
        isOpen={isPasscodeModalOpen}
        onClose={() => setIsPasscodeModalOpen(false)}
      />

      <ContactsModal
        isOpen={isContactsModalOpen}
        onClose={() => setIsContactsModalOpen(false)}
        onOpenNewGroup={() => setNewChatType('group')}
      />
      <MessageRequestsModal
        isOpen={isMessageRequestsOpen}
        onClose={() => setIsMessageRequestsOpen(false)}
      />
      <StoryArchiveModal
        isOpen={isStoryArchiveOpen}
        onClose={() => setIsStoryArchiveOpen(false)}
      />
      <NewFolderModal
        isOpen={isNewFolderOpen}
        onClose={() => setIsNewFolderOpen(false)}
      />
      <AdminPanelModal
        isOpen={isAdminPanelOpen}
        onClose={() => setIsAdminPanelOpen(false)}
      />
      <CallsModal isOpen={isCallsModalOpen} onClose={() => setIsCallsModalOpen(false)} />

      {/* New Group / Secret Chat Modal */}
      <NewChatModal
        isOpen={!!newChatType}
        type={newChatType}
        onClose={() => setNewChatType(null)}
        onCreatedChat={(createdChat) => setAddMembersTargetChat(createdChat)}
      />

      {addMembersTargetChat && (
        <AddMembersModal
          isOpen={!!addMembersTargetChat}
          onClose={() => setAddMembersTargetChat(null)}
          chat={addMembersTargetChat}
        />
      )}

      {/* Poll Creation Modal */}
      <PollCreateModal
        isOpen={isCreatePollOpen}
        onClose={() => setIsCreatePollOpen(false)}
      />

      {/* Durger King Mini App Modal */}
      <MiniAppModal
        isOpen={isMiniAppOpen}
        onClose={() => setIsMiniAppOpen(false)}
      />

      {/* Interactive Chat Walkthrough Tour */}
      <ChatTourOverlay
        isOpen={isTourOpen}
        onClose={() => setIsTourOpen(false)}
      />
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider><TelegramProvider>
        <TelegramMainApp />
      </TelegramProvider></ToastProvider>
    </AuthProvider>
  );
}
