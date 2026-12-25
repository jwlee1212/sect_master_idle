import { BattleEngine } from './battleEngine';
import balance from '../data/balance.json';
import type { GameSave } from './types';
export function report(engine: BattleEngine, outcome: string) {
  return {
    outcome,
    stage: engine.stageId,
    time: engine.battleTime,
    firstHit: engine.firstHit,
    damage: engine.stageDmg.reduce((a, b) => a + b, 0),
    rear: engine.rearDamage,
    alive: engine.heroes.filter((h) => !h.dead).length,
    ...engine.combos
  };
}
export type BattleReport = ReturnType<typeof report>;
type PracticePlan = Pick<GameSave, 'books' | 'queue' | 'formation' | 'repeat' | 'autoUlt' | 'train'>;
// No economy callbacks, live store or random map selection. Both trials start at the same boundary.
export function practice(plan: PracticePlan, stageId: number) {
  const queue = [...plan.queue];
  let outcome = balance.practiceSeconds + '초 종료';
  const noop = () => {};
  const engine = new BattleEngine({
    getTrain: () => plan.train,
    getBooks: () => plan.books,
    getFormation: () => plan.formation,
    getQueue: () => queue,
    shiftQueue: (i) => {
      queue.splice(i, 1);
    },
    getRepeat: () => plan.repeat,
    getAutoUlt: () => plan.autoUlt,
    onStageClear: () => {
      outcome = '승리';
    },
    onDefeat: (_, reason) => {
      outcome = reason;
    },
    onKillSilver: noop,
    onCombo: noop,
    onSfx: noop,
    onBanner: noop
  });
  engine.startStage(stageId);
  for (let t = 0; t < balance.practiceSeconds * 1000 && !engine.finished; t += balance.combat.tickMs) {
    engine.step(balance.combat.tickMs / 1000, balance.combat.tickMs / 1000);
  }
  return report(engine, outcome);
}
