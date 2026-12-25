import { BattleEngine, type BattleHooks } from '../src/engine/battleEngine';
import { createGameStore } from '../src/store/gameStore';
import { initialSave } from '../src/services/saveService';

export function memory() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    }
  };
}
export const hour = 3600000;
export const baseTime = 1700000000000;
export function fresh() {
  const disk = memory();
  let now = baseTime;
  const store = createGameStore(disk, () => now);
  store.getState().claimPatrol();
  return {
    store,
    get: store.getState,
    disk,
    advance: (ms: number) => {
      now += ms;
    }
  };
}
export function fight(stage = 1, custom: Partial<BattleHooks> = {}) {
  const save = initialSave(0);
  const result = { silver: 0, clears: 0, losses: 0, reason: '', combos: 0 };
  const engine = new BattleEngine({
    getTrain: () => save.train,
    getFormation: () => save.formation,
    getBooks: () => save.books,
    getQueue: () => save.queue,
    getAutoUlt: () => save.autoUlt,
    getRepeat: () => save.repeat,
    shiftQueue: (i) => {
      save.queue = save.queue.filter((_, j) => i !== j);
    },
    onCombo: () => {
      result.combos++;
    },
    onKillSilver: (n) => {
      result.silver += n;
    },
    onStageClear: () => {
      result.clears++;
    },
    onDefeat: (_, reason) => {
      result.losses++;
      result.reason = reason;
    },
    onBanner: () => {},
    onSfx: () => {},
    ...custom
  });
  engine.setBounds(541, 830);
  engine.startStage(stage);
  const tick = (seconds = 0.01) => engine.step(seconds, seconds);
  return { engine, save, result, tick };
}
