import React, { useEffect, useMemo, useState } from 'react';
import { Ban, CheckCircle2, Search, Shield, ShieldAlert, Users, X } from 'lucide-react';
import { useTelegram } from '../../context/TelegramContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { BanRecord, User } from '../../types/telegram';
import { formatBanDate, getActiveBan, isAdminUser } from '../../lib/admin';
import { isUserOnline, useNow } from '../../lib/time';

interface AdminPanelModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const REASON_PRESETS = ['Spam', 'Haqorat', 'Qoidabuzarlik'];

const AVATAR_COLORS = [
  'bg-rose-500',
  'bg-sky-500',
  'bg-emerald-500',
  'bg-amber-500',
  'bg-violet-500',
  'bg-cyan-500',
];

function pickAvatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 10000;
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({ isOpen, onClose }) => {
  const { theme, globalUsers, chats, bannedUsers, isAdmin, banUser, unbanUser } = useTelegram();
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();
  const now = useNow(2000);

  const [tab, setTab] = useState<'all' | 'banned'>('all');
  const [query, setQuery] = useState('');
  const [pendingBanUserId, setPendingBanUserId] = useState<string | null>(null);
  const [banReason, setBanReason] = useState('');
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setPendingBanUserId(null);
      setBanReason('');
      setQuery('');
      setTab('all');
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const allUsers = useMemo(() => {
    const map = new Map<string, User>();

    (Object.values(globalUsers || {}) as User[]).forEach((u) => {
      if (u && u.id) {
        map.set(u.id, u);
      }
    });

    if (currentUser?.id && !map.has(currentUser.id)) {
      map.set(currentUser.id, currentUser);
    }

    // Include any private chat peers not yet present in globalUsers
    chats.forEach((chat) => {
      if (chat.type !== 'private' || chat.id === 'chat_saved') return;
      const otherId =
        chat.participantIds?.find((id) => id !== currentUser?.id && id !== 'user_me') ||
        chat.memberIds?.find((id) => id !== currentUser?.id && id !== 'user_me');
      if (otherId && !map.has(otherId)) {
        map.set(otherId, {
          id: otherId,
          name: chat.name || 'User',
          username: chat.username,
          avatar: chat.avatar,
        });
      }
    });

    // Ensure banned users remain visible for unbanning even if absent from globalUsers
    Object.values(bannedUsers || {}).forEach((record: BanRecord) => {
      if (record && record.userId && !map.has(record.userId)) {
        map.set(record.userId, {
          id: record.userId,
          name: record.name || 'User',
          email: record.email,
          username: record.username,
          avatar: record.avatar,
        });
      }
    });

    const list = Array.from(map.values());
    return list.sort((a, b) => {
      const aAdmin = isAdminUser(a) ? 1 : 0;
      const bAdmin = isAdminUser(b) ? 1 : 0;
      if (aAdmin !== bAdmin) return bAdmin - aAdmin;

      const aOnline = isUserOnline(a, currentUser?.id, now) ? 1 : 0;
      const bOnline = isUserOnline(b, currentUser?.id, now) ? 1 : 0;
      if (aOnline !== bOnline) return bOnline - aOnline;

      return (a.name || '').localeCompare(b.name || '');
    });
  }, [globalUsers, chats, bannedUsers, currentUser, now]);

  const stats = useMemo(() => {
    let onlineCount = 0;
    let bannedCount = 0;
    allUsers.forEach((u) => {
      if (isUserOnline(u, currentUser?.id, now)) onlineCount += 1;
      if (getActiveBan(u, bannedUsers)) bannedCount += 1;
    });
    return {
      total: allUsers.length,
      online: onlineCount,
      banned: bannedCount,
    };
  }, [allUsers, bannedUsers, currentUser?.id, now]);

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allUsers.filter((u) => {
      const activeBan = getActiveBan(u, bannedUsers);
      if (tab === 'banned' && !activeBan) return false;
      if (!q) return true;
      return (
        (u.name || '').toLowerCase().includes(q) ||
        (u.username || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q)
      );
    });
  }, [allUsers, bannedUsers, tab, query]);

  if (!isOpen || !isAdmin) return null;

  const isLight = theme === 'light';

  const handleConfirmBan = async (target: User) => {
    if (busyUserId) return;
    setBusyUserId(target.id);
    const result = await banUser(target, banReason);
    setBusyUserId(null);
    if (result.ok) {
      showToast(`${target.name || 'User'} ban qilindi`);
      setPendingBanUserId(null);
      setBanReason('');
    } else {
      showToast(result.error || 'Ban qilishda xatolik yuz berdi');
    }
  };

  const handleUnban = async (target: User, activeBan: BanRecord) => {
    if (busyUserId) return;
    setBusyUserId(target.id);
    const result = await unbanUser(target, activeBan);
    setBusyUserId(null);
    if (result.ok) {
      showToast(`${target.name || 'User'} bandan chiqarildi`);
    } else {
      showToast(result.error || 'Unban qilishda xatolik yuz berdi');
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Admin panel"
        className={`relative w-full max-w-[540px] max-h-[85vh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden z-10 ${
          isLight
            ? 'bg-white border-slate-200 text-slate-900'
            : 'bg-[#191819] border-white/[0.08] text-white'
        }`}
      >
        {/* Header */}
        <div
          className={`px-5 py-4 flex items-center justify-between border-b shrink-0 ${
            isLight ? 'border-slate-200' : 'border-white/[0.07]'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                isLight ? 'bg-rose-50 text-rose-600' : 'bg-[#c82348]/20 text-[#ff5c7f]'
              }`}
            >
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[16px] font-semibold leading-tight">Admin panel</h2>
              <p className={`text-[12px] truncate ${isLight ? 'text-slate-500' : 'text-[#8e8d8f]'}`}>
                Manage users & bans
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              isLight
                ? 'hover:bg-slate-100 text-slate-500'
                : 'hover:bg-white/[0.08] text-[#9c9b9d] hover:text-white'
            }`}
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Stats Row */}
        <div className="px-5 pt-3.5 pb-2 grid grid-cols-3 gap-2.5 shrink-0">
          <div
            className={`rounded-xl px-3 py-2.5 border ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#252425] border-white/[0.05]'
            }`}
          >
            <div className={`text-[11px] flex items-center gap-1.5 ${isLight ? 'text-slate-500' : 'text-[#8e8d8f]'}`}>
              <Users className="w-3.5 h-3.5" />
              Total
            </div>
            <div className="text-[18px] font-semibold mt-0.5 tabular-nums">{stats.total}</div>
          </div>
          <div
            className={`rounded-xl px-3 py-2.5 border ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#252425] border-white/[0.05]'
            }`}
          >
            <div className={`text-[11px] flex items-center gap-1.5 ${isLight ? 'text-slate-500' : 'text-[#8e8d8f]'}`}>
              <span className="w-2 h-2 rounded-full bg-[#4ade80]" />
              Online
            </div>
            <div className="text-[18px] font-semibold mt-0.5 tabular-nums">{stats.online}</div>
          </div>
          <div
            className={`rounded-xl px-3 py-2.5 border ${
              isLight ? 'bg-rose-50/70 border-rose-200/80' : 'bg-[#c82348]/10 border-[#c82348]/25'
            }`}
          >
            <div className={`text-[11px] flex items-center gap-1.5 ${isLight ? 'text-rose-600' : 'text-[#ff7a96]'}`}>
              <Ban className="w-3.5 h-3.5" />
              Banned
            </div>
            <div className={`text-[18px] font-semibold mt-0.5 tabular-nums ${isLight ? 'text-rose-700' : 'text-[#ff5c7f]'}`}>
              {stats.banned}
            </div>
          </div>
        </div>

        {/* Search + Tabs */}
        <div className="px-5 py-2.5 space-y-2.5 shrink-0">
          <div className="relative">
            <Search
              className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${
                isLight ? 'text-slate-400' : 'text-[#8e8d8f]'
              }`}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name, @username, or email..."
              className={`w-full pl-9 pr-8 py-2 text-[13px] rounded-xl outline-none transition-colors border ${
                isLight
                  ? 'bg-slate-100 border-transparent focus:bg-white focus:border-blue-400 text-slate-800 placeholder:text-slate-400'
                  : 'bg-[#252425] border-transparent focus:border-[#c82348]/60 text-white placeholder:text-[#8e8d8f]'
              }`}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8e8d8f] hover:text-white cursor-pointer"
                title="Clear"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div
            className={`inline-flex p-1 rounded-xl gap-1 ${
              isLight ? 'bg-slate-100' : 'bg-[#252425]'
            }`}
          >
            <button
              type="button"
              onClick={() => setTab('all')}
              className={`px-3 py-1 rounded-lg text-[12.5px] font-medium transition-colors cursor-pointer ${
                tab === 'all'
                  ? isLight
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'bg-[#c82348] text-white'
                  : isLight
                  ? 'text-slate-600 hover:text-slate-900'
                  : 'text-[#9c9b9d] hover:text-white'
              }`}
            >
              All users ({stats.total})
            </button>
            <button
              type="button"
              onClick={() => setTab('banned')}
              className={`px-3 py-1 rounded-lg text-[12.5px] font-medium transition-colors cursor-pointer ${
                tab === 'banned'
                  ? isLight
                    ? 'bg-white text-rose-600 shadow-xs'
                    : 'bg-[#c82348] text-white'
                  : isLight
                  ? 'text-slate-600 hover:text-slate-900'
                  : 'text-[#9c9b9d] hover:text-white'
              }`}
            >
              Banned ({stats.banned})
            </button>
          </div>
        </div>

        {/* Users List */}
        <div className="flex-1 overflow-y-auto px-5 pb-4 space-y-2">
          {filteredUsers.length === 0 ? (
            <div className="py-12 flex flex-col items-center justify-center text-center">
              <div
                className={`w-12 h-12 rounded-full flex items-center justify-center mb-3 ${
                  isLight ? 'bg-slate-100 text-slate-400' : 'bg-[#252425] text-[#7c7b7d]'
                }`}
              >
                {tab === 'banned' ? <CheckCircle2 className="w-6 h-6" /> : <Users className="w-6 h-6" />}
              </div>
              <p className={`text-[13.5px] font-medium ${isLight ? 'text-slate-700' : 'text-[#d4d3d5]'}`}>
                {tab === 'banned' ? 'No banned users' : 'No users found'}
              </p>
              <p className={`text-[12px] mt-1 ${isLight ? 'text-slate-500' : 'text-[#8e8d8f]'}`}>
                {query ? 'Try a different search query.' : tab === 'banned' ? 'Banned accounts will appear here.' : 'Signed-in users will appear here.'}
              </p>
            </div>
          ) : (
            filteredUsers.map((target) => {
              const targetIsAdmin = isAdminUser(target);
              const isSelf = Boolean(currentUser?.id && target.id === currentUser.id);
              const online = isUserOnline(target, currentUser?.id, now);
              const activeBan = getActiveBan(target, bannedUsers);
              const isPendingBan = pendingBanUserId === target.id;
              const initial = (target.name || target.username || 'U').charAt(0).toUpperCase();

              return (
                <div
                  key={target.id}
                  className={`rounded-xl border transition-colors ${
                    activeBan
                      ? isLight
                        ? 'bg-rose-50/50 border-rose-200'
                        : 'bg-[#c82348]/[0.07] border-[#c82348]/25'
                      : isLight
                      ? 'bg-slate-50/70 border-slate-200/80 hover:bg-slate-50'
                      : 'bg-[#252425]/80 border-white/[0.05] hover:bg-[#252425]'
                  }`}
                >
                  <div className="px-3.5 py-2.5 flex items-center gap-3">
                    {/* Avatar + Green Online Dot */}
                    <div className="relative w-10 h-10 shrink-0">
                      {target.avatar ? (
                        <img
                          src={target.avatar}
                          alt={target.name}
                          className="w-full h-full rounded-full object-cover"
                        />
                      ) : (
                        <div
                          className={`w-full h-full rounded-full flex items-center justify-center text-white text-[14px] font-semibold ${pickAvatarColor(
                            target.id
                          )}`}
                        >
                          {initial}
                        </div>
                      )}
                      {online && !activeBan && (
                        <span
                          className={`absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[#4ade80] ring-2 ${
                            isLight ? 'ring-white' : 'ring-[#252425]'
                          }`}
                        />
                      )}
                    </div>

                    {/* User Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[13.5px] font-medium truncate">
                          {target.name || 'User'}
                        </span>
                        {targetIsAdmin && (
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold shrink-0 ${
                              isLight
                                ? 'bg-blue-100 text-blue-700'
                                : 'bg-white/[0.1] text-[#f2f1f3]'
                            }`}
                          >
                            <Shield className="w-2.5 h-2.5" />
                            Admin
                          </span>
                        )}
                        {activeBan && (
                          <span
                            className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold shrink-0 ${
                              isLight
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-[#c82348]/30 text-[#ff8aa3]'
                            }`}
                          >
                            Banned
                          </span>
                        )}
                        {isSelf && !targetIsAdmin && (
                          <span className={`text-[10px] shrink-0 ${isLight ? 'text-slate-400' : 'text-[#8e8d8f]'}`}>
                            (you)
                          </span>
                        )}
                      </div>

                      <div className={`text-[11.5px] truncate mt-0.5 ${isLight ? 'text-slate-500' : 'text-[#8e8d8f]'}`}>
                        {target.email || (target.username ? `@${target.username}` : online ? 'online' : 'offline')}
                      </div>

                      {activeBan && (
                        <div className={`text-[11px] mt-1 ${isLight ? 'text-rose-700/90' : 'text-[#ff9cb2]'}`}>
                          <span className="font-medium">Reason:</span> {activeBan.reason}
                          <span className={`ml-1.5 ${isLight ? 'text-rose-500' : 'text-[#a58c92]'}`}>
                            • {formatBanDate(activeBan.bannedAt)}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="shrink-0">
                      {activeBan ? (
                        <button
                          type="button"
                          disabled={busyUserId === target.id}
                          onClick={() => handleUnban(target, activeBan)}
                          className={`px-3 py-1.5 rounded-lg text-[12px] font-medium transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                            isLight
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                              : 'bg-emerald-500/20 hover:bg-emerald-500/30 text-[#4ade80] border border-emerald-500/30'
                          }`}
                        >
                          {busyUserId === target.id ? '...' : 'Unban'}
                        </button>
                      ) : !targetIsAdmin && !isSelf ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (isPendingBan) {
                              setPendingBanUserId(null);
                              setBanReason('');
                            } else {
                              setPendingBanUserId(target.id);
                              setBanReason('');
                            }
                          }}
                          className={`px-3 py-1.5 rounded-lg text-[12px] font-medium transition-colors cursor-pointer ${
                            isPendingBan
                              ? isLight
                                ? 'bg-slate-200 text-slate-700'
                                : 'bg-white/[0.1] text-white'
                              : isLight
                              ? 'bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200'
                              : 'bg-[#c82348]/20 hover:bg-[#c82348]/35 text-[#ff6b8b] border border-[#c82348]/30'
                          }`}
                        >
                          {isPendingBan ? 'Cancel' : 'Ban'}
                        </button>
                      ) : null}
                    </div>
                  </div>

                  {/* Inline Ban Confirmation */}
                  {isPendingBan && !activeBan && (
                    <div
                      className={`px-3.5 pb-3 pt-2 border-t space-y-2 ${
                        isLight ? 'border-slate-200 bg-white/70 rounded-b-xl' : 'border-white/[0.06] bg-black/20 rounded-b-xl'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        {REASON_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setBanReason(preset)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer border ${
                              banReason === preset
                                ? isLight
                                  ? 'bg-rose-600 text-white border-rose-600'
                                  : 'bg-[#c82348] text-white border-[#c82348]'
                                : isLight
                                ? 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                                : 'bg-[#191819] text-[#b4b3b5] border-white/[0.08] hover:text-white'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          autoFocus
                          type="text"
                          value={banReason}
                          maxLength={200}
                          onChange={(e) => setBanReason(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleConfirmBan(target);
                            if (e.key === 'Escape') {
                              e.stopPropagation();
                              setPendingBanUserId(null);
                              setBanReason('');
                            }
                          }}
                          placeholder="Reason (optional)..."
                          className={`flex-1 px-3 py-1.5 text-[12.5px] rounded-lg outline-none border ${
                            isLight
                              ? 'bg-white border-slate-200 focus:border-rose-400 text-slate-800 placeholder:text-slate-400'
                              : 'bg-[#191819] border-white/[0.08] focus:border-[#c82348]/70 text-white placeholder:text-[#7c7b7d]'
                          }`}
                        />
                        <button
                          type="button"
                          disabled={busyUserId === target.id}
                          onClick={() => handleConfirmBan(target)}
                          className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold text-white shrink-0 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                            isLight
                              ? 'bg-rose-600 hover:bg-rose-700'
                              : 'bg-[#c82348] hover:bg-[#b31e40]'
                          }`}
                        >
                          {busyUserId === target.id ? '...' : 'Confirm ban'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
