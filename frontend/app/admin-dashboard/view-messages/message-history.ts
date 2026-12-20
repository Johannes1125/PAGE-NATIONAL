import type { ChatMessage } from '../../lib/messages-api';

export function mergeMessages(current: ChatMessage[], incoming: ChatMessage[]) {
  const messages = new Map(current.map((message) => [message.id, message]));
  for (const message of incoming) messages.set(message.id, message);

  return Array.from(messages.values()).sort((left, right) => {
    const byTime = (left.createdAt ?? '').localeCompare(right.createdAt ?? '');
    if (byTime) return byTime;
    if (left.id === right.id) return 0;
    return BigInt(left.id) < BigInt(right.id) ? -1 : 1;
  });
}

export function attachmentUrl(path: string) {
  try {
    if (path.startsWith('/')) {
      if (path.startsWith('//')) return null;
      const base = 'https://local.invalid';
      const local = new URL(path, base);
      return local.origin === base && /^\/(?!\/)/.test(local.pathname)
        ? local.pathname + local.search + local.hash
        : null;
    }
    const url = new URL(path);
    if (url.protocol === 'https:' || url.protocol === 'http:') return url.href;
  } catch {
    // Some legacy rows lack a usable URL.
  }
  return null;
}
