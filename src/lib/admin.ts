import { BanRecord, User } from '../types/telegram';

export const ADMIN_EMAIL = 'fayozchekyusubhonov@gmail.com';

export function isAdminUser(user?: User | null): boolean {
  if (!user?.email) return false;
  return user.email.trim().toLowerCase() === ADMIN_EMAIL;
}

export function getActiveBan(
  user: User | null | undefined,
  bannedUsers: Record<string, BanRecord>
): BanRecord | null {
  if (!user || isAdminUser(user)) return null;

  const directMatch = bannedUsers[user.id];
  if (directMatch) return directMatch;

  const normalizedEmail = user.email?.trim().toLowerCase();
  if (normalizedEmail) {
    const emailMatch = Object.values(bannedUsers).find(
      (record) => record?.email && record.email.trim().toLowerCase() === normalizedEmail
    );
    if (emailMatch) return emailMatch;
  }

  return null;
}

export function formatBanDate(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleString([], {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}
