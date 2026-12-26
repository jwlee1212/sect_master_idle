import books from '../data/books.json';
import balance from '../data/balance.json';
import type { GameSave } from '../engine/types';
import { getTrainingStepCost } from '../engine/formulas';
export type TrainingKey = keyof GameSave['train'];
export const totalTraining = (s: GameSave) => s.train.sword + s.train.hp + s.train.qi;
export function quoteTraining(s: GameSave, key: TrainingKey, mult: 1 | 10 | 99) {
  const level = s.train[key],
    cap = balance.training.caps[s.realm];
  let cost = 0,
    steps = 0;
  while (steps < mult && level + steps < cap) {
    const next = getTrainingStepCost(level + steps);
    if (cost + next > s.resources.silver) break;
    cost += next;
    steps++;
  }
  return { cost, steps, cap, nextCost: getTrainingStepCost(level) };
}

export function masteryCost(id: string, star: number) {
  const book = books.find((book) => book.id === id);
  const { base, rank } = balance.mastery;
  if (!book || !Number.isInteger(star) || star < 1 || star >= balance.maxStar) return Infinity;
  return base[star - 1] * rank[book.rank as keyof typeof rank];
}

// First three draws and every odd draw thereafter guarantee a missing title while available.
export const guaranteeNew = (draws: number) =>
  draws < balance.growth.guaranteedStart || draws % balance.growth.guaranteedInterval === 0;
