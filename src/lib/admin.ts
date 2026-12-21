import { BanRecord, User } from '../types/telegram';

export const ADMIN_EMAIL = 'fayozchekyusubhonov@gmail.com';

export function isAdminUser(user?: User | null): boolean {
  if (!user?.email) return false;
  return user.email.trim().toLowerCase() === ADMIN_EMAIL;
}

export function isValidBanRecord(value: unknown): value is BanRecord {
  if (!value || typeof value !== 'object') return false;
  const rec = value as Partial<BanRecord>;
  return typeof rec.bannedAt === 'number' && rec.bannedAt > 0;
}

export function sanitizeBanMap(raw: unknown): Record<string, BanRecord> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<string, BanRecord> = {};
  Object.entries(raw as Record<string, unknown>).forEach(([key, val]) => {
    if (isValidBanRecord(val)) {
      result[key] = { ...val, userId: val.userId || key };
    }
  });
  return result;
}

export function getActiveBan(
  user: User | null | undefined,
  bannedUsers: Record<string, BanRecord>
): BanRecord | null {
  if (!user || isAdminUser(user)) return null;

  const directMatch = bannedUsers[user.id];
  if (isValidBanRecord(directMatch)) return directMatch;

  const byUserId = Object.values(bannedUsers).find(
    (record) => isValidBanRecord(record) && record.userId === user.id
  );
  if (byUserId) return byUserId;

  const normalizedEmail = user.email?.trim().toLowerCase();
  if (normalizedEmail) {
    const emailMatch = Object.values(bannedUsers).find(
      (record) =>
        isValidBanRecord(record) &&
        record.email &&
        record.email.trim().toLowerCase() === normalizedEmail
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
