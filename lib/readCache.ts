// Short-lived, bounded, in-memory reads. Private keys include the verified
// session token; neither keys nor results are persisted to device storage.
const entries = new Map<string, { expires: number; value: unknown }>();
const pending = new Map<string, Promise<unknown>>();
let generation = 0;
export function invalidateReads() {
  generation += 1;
  entries.clear();
  pending.clear();
}
export async function cachedRead<T>(
  key: string,
  ttl: number,
  load: () => Promise<T>,
): Promise<T> {
  const hit = entries.get(key);
  if (hit && hit.expires > Date.now()) return hit.value as T;
  const flight = pending.get(key);
  if (flight) return flight as Promise<T>;
  const current = generation;
  const promise = Promise.resolve()
    .then(load)
    .then(value => {
      if (current === generation) {
        for (const [id, entry] of entries)
          if (entry.expires <= Date.now()) entries.delete(id);
        if (entries.size >= 100) entries.delete(entries.keys().next().value!);
        entries.set(key, { value, expires: Date.now() + ttl });
      }
      return value;
    })
    .finally(() => {
      if (pending.get(key) === promise) pending.delete(key);
    });
  pending.set(key, promise);
  return promise;
}
