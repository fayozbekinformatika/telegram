import { useState, useEffect } from 'react';
import { User } from '../types/telegram';

export const useNow = (intervalMs: number = 1000): number => {
  const [now, setNow] = useState<number>(Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);

  return now;
};

export const isUserOnline = (user?: User | null, currentUserId?: string, now: number = Date.now()): boolean => {
  if (!user) return false;
  if ((user.status as string) === 'service notification') return false;

  // Current logged in user is always online in their active session
  if (currentUserId && (user.id === currentUserId || user.id === 'user_me')) {
    return true;
  }
  if (!currentUserId && user.id === 'user_me') {
    return true;
  }

  if (user.lastSeen !== undefined && user.lastSeen !== null) {
    let lastSeenTime = 0;
    if (typeof user.lastSeen === 'number') {
      lastSeenTime = user.lastSeen;
    } else if (typeof user.lastSeen === 'string') {
      lastSeenTime = Number(user.lastSeen);
    } else if (typeof user.lastSeen === 'object' && user.lastSeen !== null && 'seconds' in user.lastSeen) {
      lastSeenTime = (user.lastSeen as { seconds: number }).seconds * 1000;
    }

    if (!isNaN(lastSeenTime) && lastSeenTime > 0) {
      // User is considered online ONLY if seen within last 15 seconds
      return (now - lastSeenTime) < 15 * 1000;
    }
  }

  return (user as any).isOnline === true;
};

export const formatLastSeen = (user?: User | null, currentUserId?: string, now: number = Date.now()): string => {
  if (!user) return 'last seen recently';
  if ((user.status as string) === 'service notification') return 'service notification';

  if (isUserOnline(user, currentUserId, now)) {
    return 'online';
  }

  if (user.lastSeen !== undefined && user.lastSeen !== null) {
    let lastSeenTime = 0;
    if (typeof user.lastSeen === 'number') {
      lastSeenTime = user.lastSeen;
    } else if (typeof user.lastSeen === 'string') {
      lastSeenTime = Number(user.lastSeen);
    } else if (typeof user.lastSeen === 'object' && user.lastSeen !== null && 'seconds' in user.lastSeen) {
      lastSeenTime = (user.lastSeen as { seconds: number }).seconds * 1000;
    }

    if (!isNaN(lastSeenTime) && lastSeenTime > 0) {
      const diffSec = Math.max(0, Math.floor((now - lastSeenTime) / 1000));
      if (diffSec < 5) return 'last seen just now';
      if (diffSec < 60) return `last seen ${diffSec}s ago`;
      const diffMin = Math.floor(diffSec / 60);
      if (diffMin < 60) return `last seen ${diffMin}m ago`;
      const diffHours = Math.floor(diffMin / 60);
      if (diffHours < 24) return `last seen ${diffHours}h ago`;
      const diffDays = Math.floor(diffHours / 24);
      return `last seen ${diffDays}d ago`;
    }
  }

  return (user.status && user.status !== 'online') ? user.status : 'last seen recently';
};

