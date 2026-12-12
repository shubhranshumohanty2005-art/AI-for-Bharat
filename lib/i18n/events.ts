let localeVersion = 0;
const listeners = new Set<() => void>();

export function getLocaleVersion(): number {
  return localeVersion;
}

export function notifyLocaleLoaded(): void {
  localeVersion += 1;
  for (const cb of listeners) {
    cb();
  }
}

export function subscribeLocaleLoaded(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
