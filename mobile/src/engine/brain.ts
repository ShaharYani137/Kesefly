/**
 * The chat's long-term memory, so it gets better the more it is used. Stored on the phone only
 * (AsyncStorage), never uploaded.
 *
 * It learns:
 *   - interests: which stocks and topics the user asks about most (personal suggestion chips,
 *     and "your usual" context in answers);
 *   - the user's name ("my name is Dana" / "קוראים לי דנה");
 *   - from feedback: a thumbs-down on an answer for a question makes the next answer to the
 *     same question come from the other source (built-in rules ↔ the web), and a thumbs-up
 *     pins the source that worked;
 *   - web answers it already found (answered again instantly, even offline).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { canSave, generation, onAccountSwitch } from '@/state/account-vault';
import { loadPersisted, replayEdits } from '@/state/persisted';

const KEY = 'investapp/brain/v1';

export type AnswerSource = 'rules' | 'live' | 'web';

export type Brain = {
  name?: string;
  /** Ask counts per stock symbol. */
  tickers: Record<string, number>;
  /** Ask counts per topic (market, fx, news, portfolio, ...). */
  topics: Record<string, number>;
  /** Preferred source per normalized question, learned from feedback. */
  prefer: Record<string, AnswerSource>;
  /** Saved web answers by normalized question. */
  web: Record<string, { title: string; text: string; url: string }>;
  questions: number;
  helpful: number;
};

export const EMPTY_BRAIN: Brain = { tickers: {}, topics: {}, prefer: {}, web: {}, questions: 0, helpful: 0 };

let brain: Brain = EMPTY_BRAIN;
let loaded = false;
let loadedAt = -1;
/** Changes made before a good load, replayed on the loaded brain (state/persisted.ts). */
let pending: ((b: Brain) => Brain)[] = [];
/** One load at a time; a new one after an account switch. */
let loading: Promise<Brain> | null = null;
let loadSeq = 0;
/** After a failed load, later tries read once without waiting (each question calls loadBrain). */
let failedOnce = false;

// Another account signed in: forget the cached brain and read that account's copy next time.
onAccountSwitch(() => {
  brain = EMPTY_BRAIN;
  loaded = false;
  pending = [];
  loading = null;
  loadSeq += 1;
  failedOnce = false;
});

/**
 * Loads the saved brain once. If it cannot be read, works on in memory without saving (so the
 * saved copy is not overwritten) and tries again on the next call.
 */
export function loadBrain(): Promise<Brain> {
  if (loaded) return Promise.resolve(brain);
  if (loading) return loading;
  const at = generation();
  const mine = ++loadSeq;
  loading = loadPersisted<Brain>(KEY, failedOnce ? { delays: [] } : {}).then((res) => {
    if (mine !== loadSeq) return brain; // an account switch started over
    loading = null;
    if (res.status === 'failed') {
      failedOnce = true;
      return brain;
    }
    const base = res.status === 'ok' && res.value ? { ...EMPTY_BRAIN, ...res.value } : EMPTY_BRAIN;
    const edited = pending.length > 0;
    brain = replayEdits(pending, base);
    pending = [];
    loaded = true;
    loadedAt = at;
    if (edited) save();
    return brain;
  });
  return loading;
}

/** Applies a change now and, before a good load, keeps it to replay on the loaded brain. */
function edit(fn: (b: Brain) => Brain) {
  brain = fn(brain);
  if (!loaded) pending.push(fn);
  save();
}

function save() {
  if (!loaded || !canSave(loadedAt)) return;
  AsyncStorage.setItem(KEY, JSON.stringify(brain)).catch(() => {});
}

export function normalize(q: string): string {
  return q
    .toLowerCase()
    .replace(/[^a-z0-9א-ת^.\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

export function getBrain(): Brain {
  return brain;
}

/** Records a question: interests and counters. */
export function learnQuestion(opts: { tickers: string[]; topic: string | null }) {
  edit((b) => {
    const next = { ...b, questions: b.questions + 1, tickers: { ...b.tickers }, topics: { ...b.topics } };
    for (const t of opts.tickers) next.tickers[t] = (next.tickers[t] ?? 0) + 1;
    if (opts.topic) next.topics[opts.topic] = (next.topics[opts.topic] ?? 0) + 1;
    return next;
  });
}

/** "my name is X" / "קוראים לי X" / "אני X". Returns the name when one was said. */
export function learnName(text: string): string | null {
  const m = text.match(/\bmy name is\s+([A-Za-z][\w-]{1,20})|\bcall me\s+([A-Za-z][\w-]{1,20})|קוראים לי\s+([א-ת][א-ת-]{1,20})|שמי\s+([א-ת][א-ת-]{1,20})/i);
  const name = m?.slice(1).find(Boolean);
  if (!name) return null;
  edit((b) => ({ ...b, name }));
  return name;
}

export function rememberWeb(q: string, a: { title: string; text: string; url: string }) {
  edit((b) => {
    const web = { ...b.web, [normalize(q)]: a };
    // Keep the store small.
    const keys = Object.keys(web);
    if (keys.length > 200) delete web[keys[0]];
    return { ...b, web };
  });
}

/** Thumbs up/down on an answer: pins or switches the source for that question. */
export function feedback(q: string, source: AnswerSource, good: boolean) {
  const k = normalize(q);
  const next: AnswerSource = good ? source : source === 'web' ? 'rules' : 'web';
  edit((b) => ({ ...b, prefer: { ...b.prefer, [k]: next }, helpful: b.helpful + (good ? 1 : 0) }));
}

/** Top symbols and topics the user asks about, most frequent first. */
export function favorites(n = 3): { tickers: string[]; topics: string[] } {
  const top = (r: Record<string, number>) =>
    Object.entries(r)
      .filter(([, c]) => c >= 2)
      .sort((a, b) => b[1] - a[1])
      .slice(0, n)
      .map(([k]) => k);
  return { tickers: top(brain.tickers), topics: top(brain.topics) };
}
