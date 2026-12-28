const TTL_MS = 6500;

type CacheEntry<T> = {
  expires: number;
  data: T;
};

const store = new Map<string, CacheEntry<unknown>>();
const inflight = new Map<string, Promise<unknown>>();

export async function cached<T>(key: string, loader: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const hit = store.get(key);
  if (hit && hit.expires > now) {
    return hit.data as T;
  }

  const pending = inflight.get(key);
  if (pending) {
    return pending as Promise<T>;
  }

  const task = loader()
    .then((data) => {
      store.set(key, { expires: Date.now() + TTL_MS, data });
      return data;
    })
    .catch((error) => {
      if (hit) {
        return hit.data as T;
      }
      throw error;
    })
    .finally(() => {
      inflight.delete(key);
    });

  inflight.set(key, task);
  return task as Promise<T>;
}

export function peekCache<T>(key: string): T | null {
  const hit = store.get(key);
  return hit ? (hit.data as T) : null;
}
