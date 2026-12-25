import books from '../data/books.json';
import heroes from '../data/heroes.json';
import type { GameSave, Loadout } from '../engine/types';

export function hasUlt(inventory: GameSave['books'], hero: number) {
  return (
    heroes.some((h) => h.id === hero) &&
    books.some((b) => b.category === 'ultimate' && inventory[b.id]?.owned && inventory[b.id].holder === hero)
  );
}

export function transfer(s: GameSave, id: string, to: number) {
  const def = books.find((b) => b.id === id),
    book = s.books[id];
  if (!def || !book?.owned || book.holder === to || !heroes.some((h) => h.id === to)) return null;
  const updated = { ...s.books, [id]: { ...book, holder: to } };
  const prev = books.find((b) => b.category === def.category && s.books[b.id].holder === to);
  if (prev) updated[prev.id] = { ...s.books[prev.id], holder: book.holder };
  const queue = def.category === 'ultimate' ? s.queue.filter((i) => i !== to && i !== book.holder) : s.queue;
  return { books: updated, queue };
}

export function capture(s: GameSave): Loadout {
  return {
    holders: Object.fromEntries(books.map((b) => [b.id, s.books[b.id].holder])),
    formation: s.formation,
    queue: [...s.queue],
    repeat: s.repeat,
    autoUlt: s.autoUlt
  };
}
export function applyLoadout(inventory: GameSave['books'], p: Loadout) {
  if (
    !['front', 'spread'].includes(p.formation) ||
    typeof p.repeat !== 'boolean' ||
    typeof p.autoUlt !== 'boolean' ||
    !Array.isArray(p.queue) ||
    !p.holders
  )
    return null;
  const next = { ...inventory },
    taken = new Set<string>();
  for (const def of books) {
    const holder = p.holders[def.id],
      key = def.category + ':' + holder;
    if (holder !== -1) {
      if (!inventory[def.id]?.owned || !heroes.some((h) => h.id === holder) || taken.has(key)) return null;
      taken.add(key);
    }
    next[def.id] = { ...inventory[def.id], holder };
  }
  if (new Set(p.queue).size !== p.queue.length || p.queue.some((i) => !hasUlt(next, i))) return null;
  return { books: next, formation: p.formation, queue: [...p.queue], repeat: p.repeat, autoUlt: p.autoUlt };
}
