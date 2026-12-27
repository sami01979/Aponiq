// Small in-memory cache with a time limit per entry.
// It lives in this server process only, so it is lost on restart and not shared between processes.
export function createTtlCache(ttlMs, maxEntries = 500) {
  const store = new Map(); // key -> { value, expiresAt }

  const get = (key) => {
    const hit = store.get(key);
    if (!hit) return undefined;
    if (hit.expiresAt <= Date.now()) {
      store.delete(key);
      return undefined;
    }
    return hit.value;
  };

  const set = (key, value, ttl = ttlMs) => {
    if (store.size >= maxEntries && !store.has(key)) {
      // Drop the oldest entry (Map keeps insertion order)
      store.delete(store.keys().next().value);
    }
    store.set(key, { value, expiresAt: Date.now() + ttl });
  };

  const del = (key) => store.delete(key);
  const clear = () => store.clear();

  return { get, set, del, clear };
}
