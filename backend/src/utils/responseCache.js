/**
 * Tiny in-memory cache for the contextual explanations.
 * The same sentence explained twice costs one Sarvam call, not two.
 * Values are promises, so two identical requests arriving together share one
 * in-flight call. Failures are never cached.
 */
const store = new Map();
const MAX_ENTRIES = 200;

export function cached(key, ttlMs, produce) {
  const now = Date.now();
  const hit = store.get(key);

  if (hit && hit.expiresAt > now) return hit.value;

  const value = Promise.resolve().then(produce);
  store.set(key, { value, expiresAt: now + ttlMs });

  value.catch(() => { store.delete(key); });

  if (store.size > MAX_ENTRIES) {
    const oldest = store.keys().next().value;
    store.delete(oldest);
  }

  return value;
}

export function clearCache() {
  store.clear();
}

export function cacheSize() {
  return store.size;
}
