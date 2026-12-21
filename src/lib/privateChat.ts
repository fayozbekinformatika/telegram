import { Chat, Message, User } from '../types/telegram';

/**
 * Extracts the exact two participant IDs from a `private_<idA>_<idB>` chat ID.
 * Handles both standard Firebase UIDs (no underscores) and IDs with underscores
 * when present in `knownUserIds`.
 */
export function parsePrivateChatParticipants(
  chatId: string,
  knownUserIds: string[]
): [string, string] | null {
  if (!chatId || !chatId.startsWith('private_')) return null;
  const rest = chatId.slice('private_'.length);
  if (!rest) return null;

  const uniqueIds = Array.from(
    new Set(knownUserIds.filter((id) => Boolean(id) && id !== 'system'))
  );

  // Exact match: rest === `${idA}_${idB}`
  for (const idA of uniqueIds) {
    const prefix = `${idA}_`;
    if (rest.startsWith(prefix)) {
      const idB = rest.slice(prefix.length);
      if (idB && idB !== idA && (uniqueIds.includes(idB) || !idB.includes('_'))) {
        return [idA, idB];
      }
    }
  }

  // Fallback for standard Firebase UIDs (no underscores)
  const parts = rest.split('_');
  if (parts.length === 2 && parts[0] && parts[1] && parts[0] !== parts[1]) {
    return [parts[0], parts[1]];
  }

  return null;
}

/**
 * Returns the canonical known user ID list for private chat parsing.
 */
export function collectKnownUserIds(
  globalUsers?: Record<string, User> | null,
  currentUserId?: string | null,
  chatMessages?: Message[] | null,
  chat?: Chat | null
): string[] {
  const ids = new Set<string>();
  if (currentUserId) ids.add(currentUserId);
  if (globalUsers) {
    Object.keys(globalUsers).forEach((id) => {
      if (id) ids.add(id);
    });
  }
  chatMessages?.forEach((m) => {
    if (m.senderId && m.senderId !== 'system') ids.add(m.senderId);
  });
  chat?.participantIds?.forEach((id) => {
    if (id && !id.startsWith('private_')) ids.add(id);
  });
  chat?.memberIds?.forEach((id) => {
    if (id && !id.startsWith('private_')) ids.add(id);
  });
  return Array.from(ids);
}

/**
 * Checks whether the given user truly belongs to a private/secret chat.
 * Prevents other users' private chats from leaking into the current user's sidebar
 * or being accidentally contaminated with a third participant ID.
 */
export function isUserInPrivateChat(
  chat: Chat,
  currentUserId: string | undefined | null,
  globalUsers?: Record<string, User> | null,
  chatMessages?: Message[] | null
): boolean {
  if (chat.id === 'chat_saved') return true;
  if (!currentUserId) return false;

  const knownIds = collectKnownUserIds(globalUsers, currentUserId, chatMessages, chat);
  const parsedPair = parsePrivateChatParticipants(chat.id, knownIds);
  if (parsedPair) {
    return parsedPair[0] === currentUserId || parsedPair[1] === currentUserId;
  }

  // Fallback for non-`private_` chat IDs: require explicit participant/member match
  // without treating legacy 'user_me' as a wildcard for every signed-in account.
  if (chat.participantIds && chat.participantIds.length > 0) {
    return chat.participantIds.includes(currentUserId);
  }
  if (chat.memberIds && chat.memberIds.length > 0) {
    return chat.memberIds.includes(currentUserId);
  }
  if (chat.creatorId) {
    return chat.creatorId === currentUserId;
  }
  return false;
}

/**
 * Checks whether a private chat represents the exact conversation between
 * `currentUserId` and `targetUser`.
 */
export function isExactPrivateChatWithUser(
  chat: Chat,
  currentUserId: string,
  targetUser: User,
  globalUsers?: Record<string, User> | null
): boolean {
  if (chat.type !== 'private' || chat.id === 'chat_saved') return false;
  if (!targetUser?.id) return false;

  const directA = `private_${currentUserId}_${targetUser.id}`;
  const directB = `private_${targetUser.id}_${currentUserId}`;
  if (chat.id === directA || chat.id === directB) return true;

  const knownIds = collectKnownUserIds(globalUsers, currentUserId, undefined, chat);
  const parsedPair = parsePrivateChatParticipants(chat.id, knownIds);
  if (parsedPair) {
    return (
      (parsedPair[0] === currentUserId && parsedPair[1] === targetUser.id) ||
      (parsedPair[1] === currentUserId && parsedPair[0] === targetUser.id)
    );
  }

  if (chat.id === targetUser.id) return true;

  // Only match by participantIds when there are strictly 2 participants (no contaminated chats)
  if (
    chat.participantIds &&
    chat.participantIds.length === 2 &&
    chat.participantIds.includes(currentUserId) &&
    chat.participantIds.includes(targetUser.id)
  ) {
    return true;
  }

  return false;
}

/**
 * Resolves the peer (the other person) in a private chat for display in the sidebar,
 * header, online dot, and "Seen" indicator.
 * Falls back to the incoming message sender info if the stranger isn't in `globalUsers` yet,
 * preventing the chat from displaying the wrong person's name or the current user's own name.
 */
export function getPrivateChatPeer(
  chat: Chat | undefined | null,
  chatMessages: Message[] | undefined | null,
  currentUser: User | null | undefined,
  globalUsers?: Record<string, User> | null
): User | null {
  if (!chat || chat.type !== 'private' || chat.id === 'chat_saved') return null;

  const currentUserId = currentUser?.id;
  const knownIds = collectKnownUserIds(globalUsers, currentUserId, chatMessages, chat);
  const parsedPair = parsePrivateChatParticipants(chat.id, knownIds);

  let peerId: string | undefined;

  if (parsedPair && currentUserId) {
    if (parsedPair[0] === currentUserId) peerId = parsedPair[1];
    else if (parsedPair[1] === currentUserId) peerId = parsedPair[0];
  }

  // Prefer the actual other sender in message history if peerId couldn't be determined cleanly
  const incomingMsg = (chatMessages || []).find(
    (m) =>
      m.senderId &&
      m.senderId !== 'system' &&
      m.senderId !== currentUserId &&
      m.senderId !== 'user_me'
  );

  if (!peerId) {
    if (chat.participantIds && chat.participantIds.length === 2 && currentUserId) {
      peerId = chat.participantIds.find((id) => id !== currentUserId && !id.startsWith('private_'));
    } else if (incomingMsg?.senderId) {
      peerId = incomingMsg.senderId;
    } else if (chat.participantIds) {
      peerId = chat.participantIds.find(
        (id) => id !== currentUserId && id !== 'user_me' && !id.startsWith('private_')
      );
    } else if (chat.memberIds) {
      peerId = chat.memberIds.find(
        (id) => id !== currentUserId && id !== 'user_me' && !id.startsWith('private_')
      );
    }
  }

  if (peerId && globalUsers?.[peerId]) {
    return globalUsers[peerId];
  }

  // If peer isn't loaded in globalUsers yet, use the incoming message's sender details
  // so strangers always appear under their own real name and avatar.
  if (incomingMsg) {
    if (!peerId || incomingMsg.senderId === peerId) {
      return {
        id: incomingMsg.senderId,
        name: incomingMsg.senderName || 'User',
        avatar: incomingMsg.senderAvatar,
      };
    }
  }

  return null;
}
