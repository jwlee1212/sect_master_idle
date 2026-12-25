import { create } from 'zustand';
import balance from '../data/balance.json';
import books from '../data/books.json';
import type { GameSave } from '../engine/types';
import { openSave, type SaveStatus, type SaveStorage } from '../services/saveService';
import { settle } from '../services/offlineService';
import { canEnter, clearStage } from './progression';
import { capture, applyLoadout, transfer, hasUlt } from './inventory';
import { quoteTraining, totalTraining, type TrainingKey } from './economy';

type Reward = { silver: number; xp: number };
interface GameStore extends GameSave {
  speed: 1 | 2;
  trainMult: 1 | 10 | 99;
  paused: boolean;
  status: SaveStatus;
  lastReward: Reward;
  setTrainMult: (m: 1 | 10 | 99) => void;
  toggleSpeed: () => void;
  toggleAutoUlt: () => void;
  toggleAutoChallenge: () => void;
  setCurrentStage: (id: number, patrolMode?: boolean) => boolean;
  markStageCleared: (id: number) => { firstClear: boolean; msg: string };
  addSilver: (n: number) => void;
  recordCombo: (kind: 'needle' | 'pierce') => void;
  upgradeTrain: (key: TrainingKey) => { steps: number; cost: number };
  breakthroughRealm: () => boolean;
  transferBook: (id: string, hero: number) => boolean;
  upgradeBook: (id: string) => boolean;
  doGacha: () => { ok: boolean; msg: string; bookId?: string; isNew?: boolean };
  toggleQueue: (id: number) => void;
  shiftQueue: (index?: number) => void;
  toggleRepeat: () => void;
  toggleFormation: () => void;
  savePreset: (slot: number) => void;
  loadPreset: (slot: number) => boolean;
  claimPatrol: (now?: number) => Reward;
  pause: (now?: number) => void;
  checkpoint: (now?: number) => void;
}
const empty = { silver: 0, xp: 0 };
export function createGameStore(storage: SaveStorage, clock = Date.now) {
  const disk = openSave(storage, clock());
  return create<GameStore>((set, get) => {
    function commit(change: Partial<GameSave>, now = clock()) {
      const current = get();
      const savedAt = Math.max(current.savedAt, now);
      const next = { ...current, ...change, savedAt };
      const status = disk.write(next);
      set({ ...change, savedAt, status });
    }
    return {
      ...disk.save,
      paused: true,
      status: disk.status,
      lastReward: empty,
      speed: 1,
      trainMult: 1,
      setTrainMult: (trainMult) => set({ trainMult }),
      toggleSpeed: () => set({ speed: get().speed === 1 ? 2 : 1 }),
      toggleAutoUlt: () => commit({ autoUlt: !get().autoUlt }),
      toggleAutoChallenge: () => commit({ stage: { ...get().stage, autoChallenge: !get().stage.autoChallenge } }),
      setCurrentStage: (id, patrolMode = false) => {
        if (!canEnter(get().stage, id)) return false;
        commit({ stage: { ...get().stage, current: id, patrolMode } });
        return true;
      },
      markStageCleared: (id) => {
        const result = clearStage(get(), id);
        if (!result) return { firstClear: false, msg: '진입할 수 없는 관문입니다.' };
        const { stage, resources, firstClear, msg } = result;
        commit({ stage, resources });
        return { firstClear, msg };
      },
      addSilver: (n) => {
        const r = get().resources;
        if (Number.isSafeInteger(n) && n > 0) set({ resources: { ...r, silver: r.silver + n } });
      },
      recordCombo: (kind) => {
        const { codex } = get();
        commit({ codex: { ...codex, [kind]: codex[kind] + 1 } });
      },
      upgradeTrain: (key) => {
        const s = get(),
          { steps, cost } = quoteTraining(s, key, s.trainMult);
        if (steps)
          commit({
            resources: { ...s.resources, silver: s.resources.silver - cost },
            train: { ...s.train, [key]: s.train[key] + steps }
          });
        return { steps, cost };
      },
      breakthroughRealm: () => {
        if (get().realm !== 0 || totalTraining(get()) < balance.training.breakthrough) return false;
        commit({ realm: 1 });
        return true;
      },
      transferBook: (id, hero) => {
        const next = transfer(get(), id, hero);
        if (!next) return false;
        commit(next);
        return true;
      },
      upgradeBook: (id) => {
        const s = get(),
          b = s.books[id];
        if (!b?.owned || b.star >= balance.maxStar) return false;
        const cost = b.star * balance.starCost;
        if (s.resources.xp < cost) return false;
        commit({
          resources: { ...s.resources, xp: s.resources.xp - cost },
          books: { ...s.books, [id]: { ...b, star: b.star + 1 } }
        });
        return true;
      },
      doGacha: () => {
        const s = get(),
          r = s.resources;
        if (!r.tickets) return { ok: false, msg: '자유 뽑기권이 부족합니다.' };
        const missing = books.filter((b) => !s.books[b.id].owned);
        const pool = missing.length ? missing : books;
        const { id, name, rank } = pool[Math.floor(Math.random() * pool.length)];
        const isNew = !s.books[id].owned;
        const xp = r.xp + (isNew ? 0 : balance.duplicateXp);
        commit({
          resources: { ...r, tickets: r.tickets - 1, xp },
          books: { ...s.books, [id]: { ...s.books[id], owned: true } }
        });
        return {
          ok: true,
          isNew,
          bookId: id,
          msg: isNew
            ? '신규 비급 획득! ' + name + ' (' + rank + ')'
            : name + ' 중복 필사본 → 수련치 +' + balance.duplicateXp
        };
      },
      toggleQueue: (id) => {
        const { books, queue } = get();
        if (hasUlt(books, id)) commit({ queue: queue.includes(id) ? queue.filter((i) => i !== id) : [...queue, id] });
      },
      shiftQueue: (index = 0) => {
        const { queue } = get();
        if (queue.length) commit({ queue: queue.filter((_, i) => i !== index) });
      },
      toggleRepeat: () => commit({ repeat: !get().repeat }),
      toggleFormation: () => commit({ formation: get().formation === 'front' ? 'spread' : 'front' }),
      savePreset: (slot) => {
        if (slot !== 0 && slot !== 1) return;
        const presets = get().presets.slice();
        presets[slot] = capture(get());
        commit({ presets });
      },
      loadPreset: (slot) => {
        const s = get(),
          p = s.presets[slot];
        const next = p && applyLoadout(s.books, p);
        if (!next) return false;
        commit(next);
        return true;
      },
      checkpoint: (now = clock()) => {
        if (!get().paused) commit({}, now);
      },
      pause: (now = clock()) => {
        if (get().paused) return;
        commit({}, now);
        set({ paused: true });
      },
      claimPatrol: (now = clock()) => {
        if (!get().paused || !Number.isSafeInteger(now) || now < 0) return empty;
        const { resources, patrol, reward } = settle(get(), now);
        commit({ resources, patrol }, now);
        set({ paused: false, lastReward: reward });
        return reward;
      }
    };
  });
}
// Bind the platform adapter before mounting React.
export let useGameStore: ReturnType<typeof createGameStore>;
export function bindStorage(storage: SaveStorage) {
  useGameStore = createGameStore(storage);
}
