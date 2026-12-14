/**
 * Marks a ref as mounted and returns the effect cleanup that unmarks it.
 *
 * Used as `useEffect(() => trackMounted(ref), [])`. Setting `true` on every mount
 * matters: React strict mode runs mount → cleanup → mount in development, and a
 * ref that is only ever cleared would stay `false` after the simulated remount,
 * stopping the chat's polling immediately.
 */
export function trackMounted(ref: { current: boolean }): () => void {
  ref.current = true
  return () => {
    ref.current = false
  }
}
