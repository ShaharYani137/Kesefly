/**
 * Runs an async task only when no other task holding the same gate is running.
 *
 * The gate is taken synchronously, before the first await, so two calls in the same tick (a quick
 * double tap) cannot both pass. React state such as `busy` is not enough for this: it only changes
 * on the next render. The gate is released when the task ends, however it ends (return, early
 * return or throw). Use a `useRef(false)` as the gate in a component.
 *
 * Returns the task's result, or `undefined` when the call was skipped because the gate was taken.
 */
export async function oneAtATime<T>(gate: { current: boolean }, task: () => Promise<T>): Promise<T | undefined> {
  if (gate.current) return undefined;
  gate.current = true;
  try {
    return await task();
  } finally {
    gate.current = false;
  }
}
