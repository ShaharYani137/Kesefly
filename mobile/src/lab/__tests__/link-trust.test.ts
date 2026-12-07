/** P-216: route params from links are untrusted (engine/link-params.ts, chat/room-title.ts). */
import { describe, expect, it } from 'vitest';

import type { Member } from '@/chat/api';
import { roomTitle } from '@/chat/room-title';
import { linkedQuestion, MAX_LINKED_QUESTION } from '@/engine/link-params';

describe('linkedQuestion', () => {
  it('keeps a normal question, trimmed', () => {
    expect(linkedQuestion('  How is AAPL doing?  ')).toBe('How is AAPL doing?');
    expect(linkedQuestion('מה קורה עם תיק ההשקעות?')).toBe('מה קורה עם תיק ההשקעות?');
  });

  it('returns empty for missing or non-text values', () => {
    expect(linkedQuestion(undefined)).toBe('');
    expect(linkedQuestion('')).toBe('');
    expect(linkedQuestion('   \n\t ')).toBe('');
    expect(linkedQuestion(42)).toBe('');
    expect(linkedQuestion({})).toBe('');
  });

  it('takes the first value of a repeated param', () => {
    expect(linkedQuestion(['first', 'second'])).toBe('first');
  });

  it('turns control characters and line breaks into single spaces', () => {
    expect(linkedQuestion('a\nb\r\nc\u0000d\u2028e')).toBe('a b c d e');
  });

  it('caps the length without splitting an emoji', () => {
    expect(linkedQuestion('x'.repeat(5000))).toHaveLength(MAX_LINKED_QUESTION);
    const emoji = '😀'.repeat(MAX_LINKED_QUESTION + 10);
    const out = linkedQuestion(emoji);
    expect(Array.from(out)).toHaveLength(MAX_LINKED_QUESTION);
    expect(out).toBe('😀'.repeat(MAX_LINKED_QUESTION));
  });

  it('keeps Hebrew marks that RTL text needs (RLM, LRM)', () => {
    expect(linkedQuestion('מה עם \u200fAAPL\u200f?')).toBe('מה עם \u200fAAPL\u200f?');
    expect(linkedQuestion('a\u200eb')).toBe('a\u200eb');
  });

  it('removes hidden bidi and zero-width characters', () => {
    expect(linkedQuestion('a\u061cb')).toBe('ab');
    expect(linkedQuestion('a\u200bb')).toBe('ab');
    for (const c of ['\u202a', '\u202b', '\u202c', '\u202d', '\u202e']) expect(linkedQuestion(`pay${c}evil`)).toBe('payevil');
    for (const c of ['\u2060', '\u2061', '\u2062', '\u2063', '\u2064']) expect(linkedQuestion(`a${c}b`)).toBe('ab');
    for (const c of ['\u2066', '\u2067', '\u2068', '\u2069']) expect(linkedQuestion(`a${c}b`)).toBe('ab');
    // A question made only of hidden characters is nothing.
    expect(linkedQuestion('\u202e\u2066\u200b')).toBe('');
  });

  it('keeps ZWNJ and ZWJ (joined emoji)', () => {
    expect(linkedQuestion('a\u200cb')).toBe('a\u200cb');
    const family = '\u{1F468}\u200d\u{1F469}\u200d\u{1F467}';
    expect(linkedQuestion(family)).toBe(family);
  });

  it('turns tabs, NBSP and other Unicode spaces into one space', () => {
    expect(linkedQuestion('a\t\tb\u00a0c\ufeffd\u3000e')).toBe('a b c d e');
    expect(linkedQuestion('a\u0085b\u009fc')).toBe('a b c');
  });

  it('counts the cap in characters for Hebrew and trims a space left at the cut', () => {
    const he = 'א'.repeat(MAX_LINKED_QUESTION - 1) + ' ' + 'ב'.repeat(20);
    const out = linkedQuestion(he);
    expect(out).toBe('א'.repeat(MAX_LINKED_QUESTION - 1));
  });

  it('ignores an empty repeated param', () => {
    expect(linkedQuestion([])).toBe('');
    expect(linkedQuestion([' \n ', 'second'])).toBe('');
  });
});

describe('roomTitle', () => {
  const fallback = { group: 'Group', chat: 'Chat' };
  const member = (user_id: string, username: string, display_name = ''): Member => ({
    user_id,
    role: 'member',
    profile: { id: user_id, username, display_name },
  });

  it('uses the group name from the server', () => {
    expect(roomTitle({ is_group: true, title: 'Savers' }, [], 'me', fallback)).toEqual({ title: 'Savers', peerUsername: null });
  });

  it('falls back to a neutral label for an unnamed group', () => {
    expect(roomTitle({ is_group: true, title: null }, [], 'me', fallback).title).toBe('Group');
    expect(roomTitle({ is_group: true, title: '   ' }, [], 'me', fallback).title).toBe('Group');
  });

  it('names a 1:1 chat after the other member', () => {
    const mem = [member('me', 'myself', 'Me'), member('u2', 'dana', 'Dana')];
    expect(roomTitle({ is_group: false, title: 'Kesefly Support' }, mem, 'me', fallback)).toEqual({ title: 'Dana', peerUsername: 'dana' });
  });

  it('uses @username when the other member has no display name', () => {
    const mem = [member('me', 'myself'), member('u2', 'dana')];
    expect(roomTitle({ is_group: false, title: null }, mem, 'me', fallback).title).toBe('@dana');
  });

  it('shows the neutral label when the server gives no name', () => {
    expect(roomTitle(null, [], 'me', fallback)).toEqual({ title: 'Chat', peerUsername: null });
    expect(roomTitle({ is_group: false, title: null }, [member('me', 'myself')], 'me', fallback).title).toBe('Chat');
  });

  it('shows the neutral label when the other member has no readable profile', () => {
    const mem: Member[] = [member('me', 'myself'), { user_id: 'u2', role: 'member', profile: null }];
    expect(roomTitle({ is_group: false, title: null }, mem, 'me', fallback)).toEqual({ title: 'Chat', peerUsername: null });
  });

  it('never reports a peer for the verified badge in a group', () => {
    const mem = [member('me', 'myself'), member('u2', 'kesefly', 'Kesefly')];
    expect(roomTitle({ is_group: true, title: ' Savers ' }, mem, 'me', fallback)).toEqual({ title: 'Savers', peerUsername: null });
  });

  it('names a 1:1 chat from members even when the conversation row is not readable', () => {
    const mem = [member('me', 'myself'), member('u2', 'dana', 'Dana')];
    expect(roomTitle(null, mem, 'me', fallback)).toEqual({ title: 'Dana', peerUsername: 'dana' });
  });
});
