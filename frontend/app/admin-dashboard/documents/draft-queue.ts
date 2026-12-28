type QueueEntry = { id: string; status: string; dirty?: boolean };

// Keep local files that need a retry and unsaved edits to existing drafts.
// Uploaded IDs absent from the latest list were removed or published elsewhere.
export function reconcileDrafts<T extends QueueEntry>(current: T[], remote: T[]): T[] {
  const incoming = new Map(remote.map(entry => [entry.id, entry]));
  const next: T[] = [];
  for (const local of current) {
    const saved = incoming.get(local.id);
    incoming.delete(local.id);
    if (local.status !== "uploaded") next.push(local);
    else if (saved) next.push(local.dirty ? local : saved);
  }
  return next.concat([...incoming.values()]);
}
