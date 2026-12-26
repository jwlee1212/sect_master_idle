import { comboKeys, emptyCombos } from '../engine/combos';
import { growthEvents, growthQuests, initialGrowth, equipped } from '../store/quests';
import balance from '../data/balance.json';
import books from '../data/books.json';
import type { GameSave } from '../engine/types';
import { applyLoadout, capture, hasUlt } from '../store/inventory';
import { canEnter, lastStage } from '../store/progression';

export const PRIMARY = 'cheongunmun_save_v1';
export const BACKUP = PRIMARY + '_backup';
export type SaveStorage = Pick<Storage, 'getItem' | 'setItem'>;
export type SaveStatus = 'ready' | 'recovered' | 'failed' | 'protected';

export function initialSave(now: number): GameSave {
  const holders: Record<string, number> = balance.holders;
  return {
    version: 1,
    savedAt: now,
    resources: { ...balance.initial },
    realm: 0,
    train: { sword: 0, hp: 0, qi: 0 },
    stage: { current: 1, maxCleared: 0, cleared: [], autoChallenge: true, patrolMode: false },
    formation: 'front',
    queue: [...balance.queue],
    repeat: false,
    autoUlt: true,
    presets: [null, null],
    books: Object.fromEntries(
      books.map(({ id }) => [id, { owned: id in holders, star: 1, holder: holders[id] ?? -1 }])
    ),
    codex: emptyCombos(),
    growth: initialGrowth(),
    patrol: { lastSettledAt: now, silverFrac: 0, xpFrac: 0 }
  };
}

// Explicit allowlist keeps Zustand actions and transient screen state out of save files.
export function snapshot(s: GameSave): GameSave {
  const {
    version,
    savedAt,
    resources,
    realm,
    train,
    stage,
    formation,
    queue,
    repeat,
    autoUlt,
    presets,
    books,
    codex,
    growth,
    patrol
  } = s;
  return {
    version,
    savedAt,
    resources,
    realm,
    train,
    stage,
    formation,
    queue,
    repeat,
    autoUlt,
    presets,
    books,
    codex,
    growth,
    patrol
  };
}
const natural = (n: number) => Number.isSafeInteger(n) && n >= 0;
const fraction = (n: number) => Number.isFinite(n) && n >= 0 && n < 1;
export function decode(raw: string | null): GameSave | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as GameSave;
    if (s.version !== 1 || !natural(s.savedAt) || ![0, 1].includes(s.realm)) return null;
    const { resources: r, stage: t, patrol: p, train, codex } = s;
    if (
      ![r.silver, r.xp, r.debt, r.tickets, codex.needle, codex.pierce, p.lastSettledAt].every(natural) ||
      !fraction(p.silverFrac) ||
      !fraction(p.xpFrac) ||
      ![train.hp, train.qi, train.sword].every((n) => natural(n) && n <= balance.training.caps[s.realm])
    )
      return null;
    if (
      !natural(t.maxCleared) ||
      t.maxCleared > lastStage ||
      typeof t.autoChallenge !== 'boolean' ||
      !Array.isArray(s.queue)
    )
      return null;
    // v0.4 saves have exactly eight books, with matching keys in both loadouts.
    if (s.growth === undefined) {
      const original = ['samjae', 'maehwa', 'pagap', 'chuhon', 'hoechun', 'yuun', 'geumgang', 'jaha'];
      if (!original.every((id) => s.books[id]) || Object.keys(s.books).length !== original.length) return null;
      for (const { id } of books) {
        if (original.includes(id)) continue;
        s.books[id] = { owned: false, holder: -1, star: 1 };
        for (const preset of s.presets ?? []) if (preset) preset.holders[id] = -1;
      }
      s.codex = { ...emptyCombos(), ...codex };
      s.growth = initialGrowth();
      s.growth.equippedPeak = equipped(s.books);
      const issued = 2 + Number(t.maxCleared >= 5) + Number(t.maxCleared >= 10);
      s.growth.draws = Math.max(0, issued - r.tickets);
    }
    const g = s.growth;
    if (
      !natural(g.draws) ||
      !natural(g.equippedPeak) ||
      g.equippedPeak > books.length ||
      !Array.isArray(g.claimed) ||
      new Set(g.claimed).size !== g.claimed.length ||
      g.claimed.some((id) => !growthQuests.some((q) => q.id === id)) ||
      growthEvents.some((key) => typeof g[key] !== 'boolean') ||
      !comboKeys.every((key) => natural(s.codex[key]))
    )
      return null;
    for (const { id } of books) {
      const b = s.books[id];
      if (typeof b.owned !== 'boolean' || !natural(b.star) || b.star < 1 || b.star > balance.maxStar) return null;
    }
    // Legacy builds recorded only the highest clear and allowed selecting locked stages.
    if (t.cleared === undefined) {
      t.cleared = Array.from({ length: t.maxCleared }, (_, i) => i + 1);
      if (!canEnter(t, t.current)) t.current = Math.min(lastStage, t.maxCleared + 1);
      t.patrolMode = false;
      s.presets = [null, null];
      s.repeat = false;
      s.autoUlt = true;
      s.queue = [...new Set(s.queue.filter((i) => hasUlt(s.books, i)))];
    }
    if (
      !canEnter(t, t.current) ||
      typeof t.patrolMode !== 'boolean' ||
      !Array.isArray(t.cleared) ||
      t.cleared.length !== t.maxCleared ||
      t.cleared.some((id, i) => id !== i + 1)
    )
      return null;
    if (
      !applyLoadout(s.books, capture(s)) ||
      !Array.isArray(s.presets) ||
      s.presets.length !== 2 ||
      s.presets.some((v) => v !== null && !applyLoadout(s.books, v))
    )
      return null;
    return snapshot(s);
  } catch {
    return null;
  }
}
export function openSave(storage: SaveStorage, now: number) {
  let protectedMode = false;
  let lastRead: string | null = null;
  function read(): { save: GameSave; status: SaveStatus } {
    try {
      const raw = storage.getItem(PRIMARY);
      lastRead = raw;
      const save = decode(raw);
      if (save) return { save, status: 'ready' };
      if (raw !== null) {
        let version: unknown;
        try {
          version = JSON.parse(raw)?.version;
        } catch {
          /* try backup */
        }
        if (typeof version === 'number' && version > 1) throw new Error('newer version');
      }
      const old = storage.getItem(BACKUP);
      const recovered = decode(old);
      if (recovered) return { save: recovered, status: 'recovered' };
      if (raw === null && old === null) return { save: initialSave(now), status: 'ready' };
    } catch {
      /* never overwrite unreadable storage */
    }
    protectedMode = true;
    return { save: initialSave(now), status: 'protected' };
  }
  const initial = read();
  return {
    ...initial,
    write(s: GameSave): SaveStatus {
      if (protectedMode) return 'protected';
      try {
        const raw = JSON.stringify(snapshot(s));
        if (!decode(raw)) return 'failed';
        const prior = storage.getItem(PRIMARY);
        // A different tab or a newer app may have written a different save since launch.
        if (prior !== lastRead) {
          protectedMode = true;
          return 'protected';
        }
        if (prior && decode(prior)) storage.setItem(BACKUP, prior);
        storage.setItem(PRIMARY, raw);
        lastRead = raw;
        return 'ready';
      } catch {
        return 'failed';
      }
    }
  };
}
