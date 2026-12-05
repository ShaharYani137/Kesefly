/** Chat row display helpers (chat/labels.ts): avatar letter and screen-reader label. */
import { describe, expect, it } from 'vitest';

import { avatarInitial, chatRowLabel, unreadText } from '@/chat/labels';
import { CHAT } from '@/i18n/chat';

const en = CHAT.en.chat.unreadA11y;
const he = CHAT.he.chat.unreadA11y;

describe('avatarInitial', () => {
  it('uses the first letter, upper-cased', () => {
    expect(avatarInitial('dana')).toBe('D');
    expect(avatarInitial('  Noa ')).toBe('N');
  });
  it('skips a leading @', () => {
    expect(avatarInitial('@shasha')).toBe('S');
    expect(avatarInitial(' @@x')).toBe('X');
  });
  it('falls back to ? for empty names', () => {
    expect(avatarInitial('')).toBe('?');
    expect(avatarInitial('@')).toBe('?');
  });
  it('keeps Hebrew and emoji whole', () => {
    expect(avatarInitial('דנה')).toBe('ד');
    expect(avatarInitial('😀 fun')).toBe('😀');
  });
});

describe('unreadText', () => {
  it('uses the singular for 1, the plural otherwise (EN and HE)', () => {
    expect(unreadText(1, en)).toBe('1 unread message');
    expect(unreadText(3, en)).toBe('3 unread messages');
    expect(unreadText(1, he)).toBe('הודעה אחת שלא נקראה');
    expect(unreadText(3, he)).toBe('3 הודעות שלא נקראו');
  });
});

describe('chatRowLabel', () => {
  it('reads title, unread, last message and time', () => {
    expect(chatRowLabel({ title: 'Dana', unread: 3, preview: 'See you', time: '14:05' }, en)).toBe('Dana, 3 unread messages, See you, 14:05');
  });
  it('leaves out unread and empty preview', () => {
    expect(chatRowLabel({ title: '@shasha', unread: 0, preview: '', time: 'Yesterday' }, en)).toBe('@shasha, Yesterday');
  });
});
