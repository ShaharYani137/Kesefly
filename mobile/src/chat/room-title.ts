/**
 * Name shown at the top of a chat room. It comes only from server data (the conversation and its
 * members), never from route params: a `kesefly://chats/<id>?title=…` link must not be able to
 * show a made-up name, such as a bank or "Kesefly Support", above a real chat.
 */
import type { Member } from './api';

export type RoomTitle = {
  title: string;
  /** Username of the other person in a 1:1 chat (for the verified badge), else null. */
  peerUsername: string | null;
};

export function roomTitle(
  conv: { is_group: boolean; title: string | null } | null,
  members: Member[],
  me: string,
  fallback: { group: string; chat: string },
): RoomTitle {
  if (conv?.is_group) return { title: conv.title?.trim() || fallback.group, peerUsername: null };
  const peer = members.find((m) => m.user_id !== me)?.profile;
  if (!peer) return { title: fallback.chat, peerUsername: null };
  return { title: peer.display_name || `@${peer.username}`, peerUsername: peer.username };
}
