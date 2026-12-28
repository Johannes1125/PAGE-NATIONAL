export function getChapterImageSource(value?: string | null): string | undefined {
  const src = value?.trim();
  if (!src) return undefined;

  try {
    const url = src.startsWith("/") ? new URL(src, "https://page.invalid") : new URL(src);
    if (url.protocol === "https:" || url.protocol === "http:") return src;
  } catch {
    return undefined;
  }
}

// Share failures across thumbnails and routes for the lifetime of this page load.
const emptyFailures: ReadonlySet<string> = new Set();
let failures = emptyFailures;
const listeners = new Set<() => void>();

export const failedChapterImages = {
  getSnapshot: () => failures,
  getServerSnapshot: () => emptyFailures,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
  record(src: string) {
    if (failures.has(src)) return;
    failures = new Set([...failures, src]);
    listeners.forEach((listener) => listener());
  },
};
