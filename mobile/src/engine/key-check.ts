/**
 * Maps the outcome of an AI key check to what the settings screen shows. Pure (no SDK import),
 * so it is tested without the network.
 *
 * - 401 / 403: the key was refused ("bad").
 * - 404: the key was accepted; only the model id is unknown to this account ("ok").
 * - 429 (rate limit) / 529 (overloaded): the key was accepted, the service is busy ("busy").
 * - Anything else, including a timeout or no network (no HTTP status): "network".
 */
export type KeyCheck = 'ok' | 'busy' | 'bad' | 'network';

export function keyCheckFromError(e: unknown): KeyCheck {
  const status = typeof e === 'object' && e !== null && 'status' in e ? (e as { status?: unknown }).status : undefined;
  if (status === 401 || status === 403) return 'bad';
  if (status === 404) return 'ok';
  if (status === 429 || status === 529) return 'busy';
  return 'network';
}
