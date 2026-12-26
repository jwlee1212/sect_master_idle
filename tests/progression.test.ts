import { it, expect, describe } from 'vitest';
import stages from '../src/data/stages.json';
import { fresh, baseTime } from './helpers';
import { createGameStore } from '../src/store/gameStore';
import { applyLoadout, capture } from '../src/store/inventory';
import { practice } from '../src/engine/practice';
import { quoteTraining } from '../src/store/economy';

describe('관문과 보상', () => {
  it.each([-1, 0, 1.5, 2, 11, NaN, Infinity])('첫 관문에서 %s 진입 차단', (id) => {
    const { get } = fresh();
    expect(get().setCurrentStage(id)).toBe(false);
    expect(get().stage.current).toBe(1);
  });
  it('현재 전투 외의 보상 요청은 무시', () => {
    const { get } = fresh();
    get().markStageCleared(1);
    const before = get().resources;
    expect(get().markStageCleared(2).firstClear).toBe(false);
    expect(get().resources).toEqual(before);
  });
  it('최초 보상은 관문마다 한 번, 같은 시각에 반복 돌파해도 추가 수입 없음', () => {
    const { get, disk } = fresh();
    for (const { id, firstReward } of stages) {
      const before = get().resources;
      expect(get().setCurrentStage(id)).toBe(true);
      expect(get().markStageCleared(id).firstClear).toBe(true);
      expect(get().resources.silver - before.silver).toBe(firstReward.silver);
      expect(get().resources.tickets - before.tickets).toBe(firstReward.tickets);
      expect(get().markStageCleared(id).firstClear).toBe(false);
      expect(get().resources.silver - before.silver).toBe(firstReward.silver);
      expect(get().resources.tickets - before.tickets).toBe(firstReward.tickets);
    }
    const saved = createGameStore(disk, () => baseTime).getState;
    expect(saved().stage.cleared).toEqual(stages.map((s) => s.id));
    expect(saved().resources.debt).toBe(27000);
    saved().setCurrentStage(5);
    expect(saved().markStageCleared(5).firstClear).toBe(false);
    expect(saved().resources.tickets).toBe(4);
  });
  it('관문 실패 뒤 순찰 상태를 복원', () => {
    const { get, disk } = fresh();
    get().setCurrentStage(1, true);
    expect(createGameStore(disk).getState().stage.patrolMode).toBe(true);
  });
});
describe('성장·뽑기', () => {
  it.each(['sword', 'hp', 'qi'] as const)('%s 수련 비용 일치와 잔액 부족', (key) => {
    const { get } = fresh();
    expect(get().upgradeTrain(key)).toEqual({ steps: 1, cost: 20 });
    expect(get().upgradeTrain(key).steps).toBe(0);
    expect(get().resources.silver).toBe(12);
  });
  it('묶음 구매 가능한 만큼만 표시하고 차감', () => {
    const { get } = fresh();
    get().addSilver(60);
    get().setTrainMult(10);
    const q = quoteTraining(get(), 'sword', 10);
    expect(q.steps).toBe(3);
    expect(q.cost).toBe(90);
    expect(get().upgradeTrain('sword').cost).toBe(90);
    expect(get().resources.silver).toBe(2);
  });
  it('돌파 전후 MAX 제한', () => {
    const { get } = fresh();
    get().addSilver(20000);
    get().setTrainMult(99);
    expect(get().breakthroughRealm()).toBe(false);
    expect(get().upgradeTrain('hp').steps).toBe(10);
    expect(get().upgradeTrain('hp').steps).toBe(0);
    expect(get().breakthroughRealm()).toBe(true);
    expect(get().breakthroughRealm()).toBe(false);
    expect(get().upgradeTrain('hp').steps).toBe(10);
    expect(get().train.hp).toBe(20);
  });
  it('뽑기권이 없으면 상태 유지', () => {
    const { get } = fresh();
    get().doGacha();
    get().doGacha();
    const before = get().resources;
    expect(get().doGacha().ok).toBe(false);
    expect(get().resources).toEqual(before);
  });
  it('첫 3회 신규 확정, 전종 보유 후 중복은 수련치 30', () => {
    const { store, get } = fresh();
    store.setState({ resources: { ...get().resources, tickets: 28 } });
    const ids = new Set(Array.from({ length: 3 }, () => get().doGacha().bookId));
    expect(ids.size).toBe(3);
    for (let i = 3; i < 27; i++) get().doGacha();
    expect(Object.values(get().books).every(b => b.owned)).toBe(true);
    const xp = get().resources.xp;
    expect(get().doGacha().isNew).toBe(false);
    expect(get().resources.xp).toBe(xp + 30);
  });
  it('미보유 비급 및 수련치 부족 시 강화 불가', () => {
    const { get } = fresh();
    expect(get().upgradeBook('jaha')).toBe(false);
    expect(get().upgradeBook('pagap')).toBe(false);
  });
  it('R등급 5성까지 수련치 3천 소모', () => {
    const { store, get } = fresh();
    store.setState({ resources: { ...get().resources, xp: 3200 } });
    for (let i = 0; i < 4; i++) expect(get().upgradeBook('pagap')).toBe(true);
    expect(get().upgradeBook('pagap')).toBe(false);
    expect(get().resources.xp).toBe(200);
  });
});
describe('전수와 편성', () => {
  it.each([
    ['pagap', 5],
    ['pagap', -1],
    ['pagap', 2],
    ['jaha', 1],
    ['missing', 0]
  ] as const)('%s → %s 잘못된 전수 무시', (id, h) => {
    const { get } = fresh();
    const before = get().books;
    expect(get().transferBook(id, h)).toBe(false);
    expect(get().books).toBe(before);
  });
  it('절기 교환 시 양쪽 예약 정리', () => {
    const { get } = fresh();
    get().transferBook('pagap', 3);
    expect(get().books.chuhon.holder).toBe(2);
    expect(get().books.pagap.holder).toBe(3);
    expect(get().queue).toEqual([]);
  });
  it('외공 전수 시 절기 유지', () => {
    const { get } = fresh();
    get().transferBook('samjae', 3);
    expect(get().queue).toEqual([2, 3]);
  });
  it('비급 없는 영웅을 예약할 수 없다', () => {
    const { get } = fresh();
    get().toggleQueue(0);
    expect(get().queue).toEqual([2, 3]);
  });
  it('빈 편성 거부', () => {
    expect(fresh().get().loadPreset(0)).toBe(false);
  });
  it('1↔2 전환 시 중복 장착 방지, 새 습득과 숙련 보존 및 예약 교체', () => {
    const { get, store, disk } = fresh();
    get().savePreset(0);
    get().toggleFormation();
    get().toggleRepeat();
    get().transferBook('pagap', 3);
    get().toggleQueue(3);
    get().savePreset(1);
    const id = get().doGacha().bookId!;
    store.setState({ resources: { ...get().resources, xp: 180 } });
    get().upgradeBook('pagap');
    const s = createGameStore(disk).getState;
    for (const i of [0, 1, 0, 1]) {
      expect(s().loadPreset(i)).toBe(true);
      expect(s().books[id].owned).toBe(true);
      expect(s().books.pagap.star).toBe(2);
      expect(s().books.pagap.holder).toBe(i ? 3 : 2);
      expect(s().books.chuhon.holder).toBe(i ? 2 : 3);
      expect(s().queue).toEqual(i ? [3] : [2, 3]);
      expect(s().formation).toBe(i ? 'spread' : 'front');
      expect(s().repeat).toBe(Boolean(i));
    }
  });
  it('중복 절기 장착 데이터 거부', () => {
    const { get } = fresh();
    const p = capture(get());
    p.holders.pagap = 3;
    expect(applyLoadout(get().books, p)).toBeNull();
  });
  it('연무장 비교가 실전 재화, 예약, 전적, 진행도에 영향 없음', () => {
    const { get, disk } = fresh();
    const before = JSON.stringify(get()),
      data = Array.from(disk.data);
    const a = practice(get(), 3),
      b = practice(get(), 3);
    expect(a).toEqual(b);
    expect(a.damage).toBeGreaterThan(0);
    expect(JSON.stringify(get())).toBe(before);
    expect(Array.from(disk.data)).toEqual(data);
  });
});
