// A copy of `set` with `item` removed if it was there, or added if not.
export const toggleIn = <T>(set: ReadonlySet<T>, item: T) => {
  const next = new Set(set);
  if (!next.delete(item)) next.add(item);
  return next;
};

// A copy of `set` with every one of `items` added, or with all of them
// removed when `present` is false.
export const withAll = <T>(
  set: ReadonlySet<T>,
  items: Iterable<T>,
  present: boolean
) => {
  const next = new Set(set);
  for (const item of items) {
    if (present) next.add(item);
    else next.delete(item);
  }
  return next;
};

// `current` with the new keys added at the end, each once.
export const mergeKeys = (current: string[], keys: string[]) => [
  ...new Set([...current, ...keys])
];
