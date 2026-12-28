export function selectChapterCover<T>(images: T[], selected: T): T[] {
  const index = images.indexOf(selected);
  if (index <= 0) return images;

  return [selected, ...images.slice(0, index), ...images.slice(index + 1)];
}
