/**
 * AsyncStorage key of the chat alert marks (state/chat-alerts.ts): conversation id -> time of
 * the newest message already notified. Per account, so state/account-vault.ts parks it too.
 * Kept in its own module so the vault can import it without pulling in chat-alerts.
 */
export const CHAT_NOTIFIED_KEY = 'investapp/chat/notified/v1';
