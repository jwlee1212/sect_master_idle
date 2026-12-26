import heroesData from '../data/heroes.json';
import booksData from '../data/books.json';
import balance from '../data/balance.json';
import type { BookState } from './types';

export interface PowerInput {
  train: { sword: number; hp: number; qi: number };
  books: Record<string, BookState>;
  realm?: number;
}

const RANK_BONUS: Record<string, number> = {
  N: 18,
  R: 36,
  SR: 64,
  SSR: 110,
  UR: 180
};

/**
 * Computes a single hero's deterministic combat power for HUD/UI display.
 * Pure function — never mutates state or affects combat math.
 */
export function calcHeroPower(heroId: number, input: PowerInput): number {
  const base = heroesData[heroId];
  if (!base) return 0;

  const maxHp = Math.round(base.hp * (1 + balance.training.hp * input.train.hp));
  let atk = base.atk * (1 + balance.training.sword * input.train.sword);
  if (base.trait === 'iron_body') {
    atk += maxHp * balance.combat.ironBody;
  }
  const mpRate = base.mpRate * (1 + balance.training.qi * input.train.qi);

  let def = base.def;
  let bookPower = 0;
  for (const defBook of booksData) {
    const st = input.books[defBook.id];
    if (!st?.owned || st.holder !== heroId) continue;
    const mult = defBook.baseMult + (st.star - 1) * defBook.perStar;
    if (defBook.id === 'geumgang') {
      def = Math.round(def * balance.combat.geumgangDef);
    }
    const rankScore = RANK_BONUS[defBook.rank] ?? 24;
    bookPower += Math.round(rankScore * (1 + (st.star - 1) * 0.28) + mult * 38);
  }

  const statScore = atk * 6.2 * base.aspd + maxHp * 0.42 + def * 3.4 + mpRate * 9.5;
  const realmBonus = (input.realm ?? 0) * 120;
  return Math.max(1, Math.round(statScore + bookPower + realmBonus));
}

/**
 * Computes total 5-hero party combat power.
 */
export function calcPartyPower(input: PowerInput): number {
  let sum = 0;
  for (let i = 0; i < heroesData.length; i++) {
    sum += calcHeroPower(i, input);
  }
  return sum;
}

/**
 * Computes exact combat power delta if a training stat increases by `steps`.
 */
export function calcTrainingPowerDelta(
  input: PowerInput,
  key: 'sword' | 'hp' | 'qi',
  steps: number
): number {
  if (steps <= 0) return 0;
  const before = calcPartyPower(input);
  const after = calcPartyPower({
    ...input,
    train: {
      ...input.train,
      [key]: input.train[key] + steps
    }
  });
  return Math.max(0, after - before);
}

/**
 * Computes combat power delta if a specific owned & equipped book gains +1 star.
 */
export function calcBookStarPowerDelta(input: PowerInput, bookId: string): number {
  const bk = input.books[bookId];
  if (!bk?.owned || bk.holder < 0 || bk.star >= balance.maxStar) return 0;
  const before = calcPartyPower(input);
  const after = calcPartyPower({
    ...input,
    books: {
      ...input.books,
      [bookId]: { ...bk, star: bk.star + 1 }
    }
  });
  return Math.max(0, after - before);
}
