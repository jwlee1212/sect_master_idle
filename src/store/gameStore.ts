import { create } from 'zustand';
import stagesData from '../data/stages.json';
import booksData from '../data/books.json';
import { getTrainingStepCost, settleOfflinePatrol } from '../engine/formulas';
import type { BookState, FormationType, SaveDataV1 } from '../engine/types';

const SAVE_KEY = 'cheongunmun_save_v1';

function createInitialSave(now = Date.now()): SaveDataV1 {
  const books: Record<string, BookState> = {
    samjae: { owned: true, star: 1, holder: 0 },
    pagap: { owned: true, star: 1, holder: 2 },
    chuhon: { owned: true, star: 1, holder: 3 },
    yuun: { owned: true, star: 1, holder: 1 },
    hoechun: { owned: true, star: 1, holder: 4 },
    maehwa: { owned: false, star: 1, holder: -1 },
    geumgang: { owned: false, star: 1, holder: -1 },
    jaha: { owned: false, star: 1, holder: -1 }
  };
  return {
    version: 1,
    savedAt: now,
    resources: { silver: 180, xp: 90, tickets: 2, debt: 30000 },
    realm: 0,
    train: { sword: 2, hp: 1, qi: 1 },
    stage: { current: 3, maxCleared: 2, autoChallenge: true },
    formation: 'front',
    queue: [2, 3],
    books,
    codex: { needle: 0, pierce: 0 },
    patrol: { lastSettledAt: now, silverFrac: 0, xpFrac: 0 }
  };
}

function loadSave(): SaveDataV1 {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return createInitialSave();
    const parsed = JSON.parse(raw) as SaveDataV1;
    if (parsed && parsed.version === 1) return parsed;
  } catch {
    // ignore
  }
  return createInitialSave();
}

function persistSave(save: SaveDataV1): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...save, savedAt: Date.now() }));
  } catch {
    // ignore
  }
}

interface GameStore extends SaveDataV1 {
  speed: 1 | 2;
  autoUlt: boolean;
  trainMult: 1 | 10 | 99;
  setTrainMult: (m: 1 | 10 | 99) => void;
  toggleSpeed: () => void;
  toggleAutoUlt: () => void;
  toggleAutoChallenge: () => void;
  setCurrentStage: (stageId: number) => void;
  markStageCleared: (stageId: number) => { firstClear: boolean; msg: string };
  addSilver: (amount: number) => void;
  recordCombo: (kind: 'needle' | 'pierce') => void;
  upgradeTrain: (key: 'sword' | 'hp' | 'qi') => { steps: number; cost: number };
  breakthroughRealm: () => boolean;
  transferBook: (bookId: string, targetHeroId: number) => void;
  upgradeBook: (bookId: string) => boolean;
  doGacha: () => { ok: boolean; msg: string; bookId?: string };
  toggleQueue: (heroId: number) => void;
  shiftQueue: () => void;
  toggleFormation: () => void;
  claimPatrol: (nowMs?: number, simulateHours?: number) => { silver: number; xp: number };
  resetSave: () => void;
}

export const useGameStore = create<GameStore>((set, get) => ({
  ...loadSave(),
  speed: 1,
  autoUlt: true,
  trainMult: 1,

  setTrainMult: (m) => set({ trainMult: m }),
  toggleSpeed: () => set((s) => ({ speed: s.speed === 1 ? 2 : 1 })),
  toggleAutoUlt: () => set((s) => ({ autoUlt: !s.autoUlt })),
  toggleAutoChallenge: () => {
    const s = get();
    const next: SaveDataV1 = { ...s, stage: { ...s.stage, autoChallenge: !s.stage.autoChallenge } };
    persistSave(next);
    set(next);
  },

  setCurrentStage: (stageId) => {
    const s = get();
    const next: SaveDataV1 = { ...s, stage: { ...s.stage, current: stageId } };
    persistSave(next);
    set(next);
  },

  markStageCleared: (stageId) => {
    const s = get();
    const firstClear = stageId > s.stage.maxCleared;
    let silverAdd = firstClear ? 40 : 25;
    let xpAdd = firstClear ? 15 : 8;
    let ticketAdd = 0;
    let debtSub = 0;
    let msg = `${stagesData[stageId - 1]?.code ?? ''} 돌파! 은자 +${silverAdd}냥`;

    if (firstClear && stageId === 5) {
      silverAdd = 100;
      ticketAdd = 1;
      msg = '1-5 돌파! 은자 +100냥 · 자유 뽑기권 +1';
    } else if (firstClear && stageId === 7) {
      silverAdd = 200;
      xpAdd = 30;
      msg = '1-7 돌파! 은자 +200냥 · 수련치 +30';
    } else if (firstClear && stageId === 10) {
      silverAdd = 250;
      ticketAdd = 1;
      debtSub = 3000;
      msg = '1-10 산채주 격파! 빚 3,000냥 상환 · 뽑기권 +1';
    }

    const next: SaveDataV1 = {
      ...s,
      stage: { ...s.stage, maxCleared: Math.max(s.stage.maxCleared, stageId) },
      resources: {
        silver: s.resources.silver + silverAdd,
        xp: s.resources.xp + xpAdd,
        tickets: s.resources.tickets + ticketAdd,
        debt: Math.max(0, s.resources.debt - debtSub)
      }
    };
    persistSave(next);
    set(next);
    return { firstClear, msg };
  },

  addSilver: (amount) =>
    set((s) => ({
      resources: { ...s.resources, silver: s.resources.silver + amount }
    })),

  recordCombo: (kind) => {
    const s = get();
    const next: SaveDataV1 = {
      ...s,
      codex: { ...s.codex, [kind]: s.codex[kind] + 1 }
    };
    persistSave(next);
    set(next);
  },

  upgradeTrain: (key) => {
    const s = get();
    const cap = s.realm === 0 ? 10 : 20;
    const cur = s.train[key];
    const maxSteps = s.trainMult === 99 ? cap - cur : Math.min(s.trainMult, cap - cur);
    let steps = 0;
    let cost = 0;
    let tmp = cur;
    while (steps < maxSteps && cost + getTrainingStepCost(tmp) <= s.resources.silver) {
      cost += getTrainingStepCost(tmp);
      tmp++;
      steps++;
    }
    if (steps === 0) return { steps: 0, cost: 0 };

    const next: SaveDataV1 = {
      ...s,
      resources: { ...s.resources, silver: s.resources.silver - cost },
      train: { ...s.train, [key]: cur + steps }
    };
    persistSave(next);
    set(next);
    return { steps, cost };
  },

  breakthroughRealm: () => {
    const s = get();
    const total = s.train.sword + s.train.hp + s.train.qi;
    if (s.realm !== 0 || total < 10) return false;
    const next: SaveDataV1 = { ...s, realm: 1 };
    persistSave(next);
    set(next);
    return true;
  },

  transferBook: (bookId, targetHeroId) => {
    const s = get();
    const targetDef = booksData.find((b) => b.id === bookId);
    const curBook = s.books[bookId];
    if (!targetDef || !curBook || !curBook.owned) return;

    const prevHolder = curBook.holder;
    const nextBooks: Record<string, BookState> = { ...s.books };
    for (const def of booksData) {
      if (def.category === targetDef.category && def.id !== bookId && nextBooks[def.id]?.holder === targetHeroId) {
        nextBooks[def.id] = { ...nextBooks[def.id], holder: prevHolder };
      }
    }
    nextBooks[bookId] = { ...curBook, holder: targetHeroId };
    const nextQueue =
      targetDef.category === 'ultimate' && prevHolder >= 0 ? s.queue.filter((hid) => hid !== prevHolder) : s.queue;

    const next: SaveDataV1 = { ...s, books: nextBooks, queue: nextQueue };
    persistSave(next);
    set(next);
  },

  upgradeBook: (bookId) => {
    const s = get();
    const bk = s.books[bookId];
    if (!bk || !bk.owned || bk.star >= 5) return false;
    const cost = bk.star * 30;
    if (s.resources.xp < cost) return false;
    const next: SaveDataV1 = {
      ...s,
      resources: { ...s.resources, xp: s.resources.xp - cost },
      books: { ...s.books, [bookId]: { ...bk, star: bk.star + 1 } }
    };
    persistSave(next);
    set(next);
    return true;
  },

  doGacha: () => {
    const s = get();
    if (s.resources.tickets <= 0) return { ok: false, msg: '자유 뽑기권이 부족합니다.' };
    const unowned = booksData.filter((b) => !s.books[b.id]?.owned);
    const picked = unowned.length
      ? unowned[Math.floor(Math.random() * unowned.length)]
      : booksData[Math.floor(Math.random() * booksData.length)];
    const cur = s.books[picked.id];

    if (!cur.owned) {
      const next: SaveDataV1 = {
        ...s,
        resources: { ...s.resources, tickets: s.resources.tickets - 1 },
        books: { ...s.books, [picked.id]: { ...cur, owned: true } }
      };
      persistSave(next);
      set(next);
      return { ok: true, msg: `신규 비급 획득! ${picked.name} (${picked.rank})`, bookId: picked.id };
    } else {
      const next: SaveDataV1 = {
        ...s,
        resources: { ...s.resources, tickets: s.resources.tickets - 1, xp: s.resources.xp + 30 }
      };
      persistSave(next);
      set(next);
      return { ok: true, msg: `${picked.name} 중복 필사본 → 수련치 +30`, bookId: picked.id };
    }
  },

  toggleQueue: (heroId) => {
    const s = get();
    const exists = s.queue.includes(heroId);
    const queue = exists ? s.queue.filter((id) => id !== heroId) : [...s.queue, heroId];
    const next: SaveDataV1 = { ...s, queue };
    persistSave(next);
    set(next);
  },

  shiftQueue: () => {
    const s = get();
    if (!s.queue.length) return;
    const next: SaveDataV1 = { ...s, queue: s.queue.slice(1) };
    persistSave(next);
    set(next);
  },

  toggleFormation: () => {
    const s = get();
    const formation: FormationType = s.formation === 'front' ? 'spread' : 'front';
    const next: SaveDataV1 = { ...s, formation };
    persistSave(next);
    set(next);
  },

  claimPatrol: (nowMs = Date.now(), simulateHours = 0) => {
    const s = get();
    const stg = stagesData.find((st) => st.id === Math.max(1, s.stage.maxCleared)) ?? stagesData[0];
    const effLast = simulateHours > 0 ? nowMs - simulateHours * 3600 * 1000 : s.patrol.lastSettledAt;
    const res = settleOfflinePatrol({
      lastSettledAtMs: effLast,
      nowMs,
      silverPerHour: stg.silverPerHour,
      xpPerHour: stg.xpPerHour,
      silverFrac: s.patrol.silverFrac,
      xpFrac: s.patrol.xpFrac
    });
    const next: SaveDataV1 = {
      ...s,
      resources: {
        ...s.resources,
        silver: s.resources.silver + res.silverGained,
        xp: s.resources.xp + res.xpGained
      },
      patrol: {
        lastSettledAt: nowMs,
        silverFrac: res.nextSilverFrac,
        xpFrac: res.nextXpFrac
      }
    };
    persistSave(next);
    set(next);
    return { silver: res.silverGained, xp: res.xpGained };
  },

  resetSave: () => {
    const fresh = createInitialSave();
    persistSave(fresh);
    set(fresh);
  }
}));
