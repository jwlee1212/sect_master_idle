import { it, expect } from 'vitest';
import { BattleEngine } from '../src/engine/battleEngine';
import { createGameStore } from '../src/store/gameStore';
import { fresh, baseTime } from './helpers';

it('신규 계정 1-1부터 최초 돌파 보상만으로 수련 후 1장 완주 및 재접속', () => {
  const { get, disk } = fresh();
  get().toggleRepeat();
  const engine = new BattleEngine({
    getBooks: () => get().books,
    getQueue: () => get().queue,
    getRepeat: () => get().repeat,
    getTrain: () => get().train,
    getFormation: () => get().formation,
    getAutoUlt: () => get().autoUlt,
    shiftQueue: (i) => get().shiftQueue(i),
    onCombo: (kind) => get().recordCombo(kind),
    onKillSilver: get().addSilver,
    onStageClear: (id) => {
      expect(get().markStageCleared(id).firstClear).toBe(true);
    },
    onSfx: () => {},
    onBanner: () => {},
    onDefeat: (id, reason) => {
      throw new Error(id + ' ' + reason);
    }
  });
  engine.setBounds(541, 830);
  for (let i = 1; i <= 10; i++) {
    expect(get().setCurrentStage(i)).toBe(true);
    engine.startStage(i);
    engine.step(90, 90);
    expect(get().stage.maxCleared).toBe(i);
    for (const key of ['sword', 'hp', 'qi'] as const) {
      while (get().train[key] < 4 && get().upgradeTrain(key).steps > 0) {
        /* buy until capped by funds */
      }
    }
  }
  const restored = createGameStore(disk, () => baseTime).getState();
  expect(restored.train).toEqual({ sword: 4, hp: 4, qi: 4 });
  expect(restored.stage.cleared).toHaveLength(10);
  expect(restored.resources.tickets).toBe(4);
  expect(restored.resources.debt).toBe(27000);
  expect(restored.codex.needle).toBeGreaterThan(0);
  expect(restored.resources.silver).toBeGreaterThan(0);
});
