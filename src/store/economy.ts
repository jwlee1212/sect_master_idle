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
