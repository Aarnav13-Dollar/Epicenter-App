// In-memory cache for data that is the same for every signed-in person:
// universities, their profiles, alumni-free reference text, test definitions.
// Never put anything here that RLS varies by user, role or school. Entries are
// per process, short-lived, and an empty answer is never kept, so a request
// with an expired session cannot blank the page for everyone else.
const TTL_MS = 10 * 60_000;
const store = new Map<string, { at: number; value: unknown }>();

export async function reference<T extends unknown[]>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = store.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return structuredClone(hit.value) as T;
  const value = await load();
  if (value.length) store.set(key, { at: Date.now(), value: structuredClone(value) });
  return value;
}
export const clearReference = () => store.clear();
