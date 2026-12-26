import { describe, expect, it } from 'vitest';
import {
  calcBookStarPowerDelta,
  calcHeroPower,
  calcPartyPower,
  calcTrainingPowerDelta
} from '../src/engine/combatPower';
import {
  analyzeComboLinks,
  formatAmount,
  formatPower,
  getBookComboHint,
  getBookEffectSummary
} from '../src/ui/utils/format';
import { practice } from '../src/engine/practice';
import { createGameStore } from '../src/store/gameStore';
import booksData from '../src/data/books.json';
import type { SaveStorage } from '../src/services/saveService';

function memoryStorage(): SaveStorage {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    }
  };
}

describe('v0.3 UI Systems & Combat Power', () => {
  it('computes deterministic combat power that increases with training, stars, and realm', () => {
    const store = createGameStore(memoryStorage(), () => 1_700_000_000_000);
    const s = store.getState();

    const baseHero0 = calcHeroPower(0, { train: s.train, books: s.books, realm: s.realm });
    const baseParty = calcPartyPower({ train: s.train, books: s.books, realm: s.realm });
    expect(baseHero0).toBeGreaterThan(0);
    expect(baseParty).toBeGreaterThan(baseHero0);

    // Training delta matches exact before/after party power difference
    const swordDelta = calcTrainingPowerDelta({ train: s.train, books: s.books, realm: s.realm }, 'sword', 3);
    const afterSword = calcPartyPower({
      train: { ...s.train, sword: s.train.sword + 3 },
      books: s.books,
      realm: s.realm
    });
    expect(swordDelta).toBe(afterSword - baseParty);
    expect(swordDelta).toBeGreaterThan(0);

    // Realm breakthrough increases party power
    const afterRealm = calcPartyPower({ train: s.train, books: s.books, realm: 1 });
    expect(afterRealm).toBeGreaterThan(baseParty);
  });

  it('computes exact book star upgrade power delta for equipped books and 0 for unequipped', () => {
    const store = createGameStore(memoryStorage(), () => 1_700_000_000_000);
    const s = store.getState();
    const input = { train: s.train, books: s.books, realm: s.realm };

    // pagap is owned and held by Baekho (2) initially
    const before = calcPartyPower(input);
    const delta = calcBookStarPowerDelta(input, 'pagap');
    const after = calcPartyPower({
      ...input,
      books: { ...s.books, pagap: { ...s.books.pagap, star: s.books.pagap.star + 1 } }
    });
    expect(delta).toBe(after - before);
    expect(delta).toBeGreaterThan(0);

    // maehwa is unowned initially -> delta 0
    expect(calcBookStarPowerDelta(input, 'maehwa')).toBe(0);
  });

  it('formats currency and combat power cleanly across small and compact ranges', () => {
    expect(formatAmount(0)).toBe('0');
    expect(formatAmount(32)).toBe('32');
    expect(formatAmount(99999)).toBe('99,999');
    expect(formatAmount(125000)).toContain('만');
    expect(formatAmount(-50)).toBe('0');
    expect(formatPower(12345)).toBe('12,345');
  });

  it('detects queued combo readiness between pagap opener and chuhon exploiter', () => {
    const store = createGameStore(memoryStorage(), () => 1_700_000_000_000);
    const s = store.getState();

    // Initial queue is [2, 3] (Baekho pagap -> Soyeon chuhon)
    const initial = analyzeComboLinks(s.books, s.queue);
    expect(initial.openerHeroId).toBe(2);
    expect(initial.exploiterHeroIds).toContain(3);
    expect(initial.queuedComboReady).toBe(true);

    // Reversed queue [3, 2] should NOT mark queuedComboReady
    const reversed = analyzeComboLinks(s.books, [3, 2]);
    expect(reversed.queuedComboReady).toBe(false);
  });

  it('provides effect summaries for all 20 books and combo hints for combo-tagged books', () => {
    for (const b of booksData) {
      const s1 = getBookEffectSummary(b.id, 1);
      const s5 = getBookEffectSummary(b.id, 5);
      expect(s1.length).toBeGreaterThan(5);
      expect(s5.length).toBeGreaterThan(5);
      expect(s5).not.toBe(s1);
    }
    expect(getBookComboHint('pagap')).toBeTruthy();
    expect(getBookComboHint('chuhon')).toBeTruthy();
    expect(getBookComboHint('samjae')).toBeTruthy();
    expect(getBookComboHint('hoechun')).toContain('연화호신');
  });

  it('keeps gacha single-call ticket deduction deterministic and safe', () => {
    const store = createGameStore(memoryStorage(), () => 1_700_000_000_000);
    expect(store.getState().resources.tickets).toBe(2);
    const r1 = store.getState().doGacha();
    expect(r1.ok).toBe(true);
    expect(store.getState().resources.tickets).toBe(1);
    const r2 = store.getState().doGacha();
    expect(r2.ok).toBe(true);
    expect(store.getState().resources.tickets).toBe(0);
    const r3 = store.getState().doGacha();
    expect(r3.ok).toBe(false);
    expect(store.getState().resources.tickets).toBe(0);
  });

  it('ensures v0.3 visual animation & VFX metadata never alters deterministic battle simulation', () => {
    const store = createGameStore(memoryStorage(), () => 1_700_000_000_000);
    const s = store.getState();
    const runA = practice(
      { books: s.books, formation: s.formation, queue: s.queue, repeat: s.repeat, autoUlt: s.autoUlt, train: s.train },
      3
    );
    const runB = practice(
      { books: s.books, formation: s.formation, queue: s.queue, repeat: s.repeat, autoUlt: s.autoUlt, train: s.train },
      3
    );
    expect(runA).toEqual(runB);
    expect(runA.damage).toBeGreaterThan(0);
  });
});
