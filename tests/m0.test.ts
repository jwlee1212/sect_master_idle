import { expect, it } from 'vitest';
import party, { resolveParty } from '../src/engine/party';
import { fight, fresh, baseTime } from './helpers';
import { createGameStore } from '../src/store/gameStore';
import { practice } from '../src/engine/practice';

it('장문인을 제외한 고유 제자 5인과 출전 칸을 구분한다', () => {
  expect(party.map((h) => h.name)).toEqual(['도윤', '유진', '백호', '소연', '아린']);
  expect(party.map((h) => h.discipleId)).toEqual([5, 1, 2, 3, 4]);
  expect(resolveParty([1, 2, 3, 4, 5])[4]).toMatchObject({ name: '도윤', id: 4, discipleId: 5 });
  expect(() => resolveParty([1, 2, 3, 4, 4])).toThrow();
  expect(() => resolveParty([0, 1, 2, 3, 4])).toThrow();
  expect(() => resolveParty([1, 2, 3, 4])).toThrow();
});

it('도윤은 매 무리 시작에 4초간 10% 보호막을 얻고 살아 있을 때만 갱신한다', () => {
  const { engine, tick } = fight();
  const escort = engine.heroes[0];
  expect(escort.shieldHp).toBe(60);
  expect(engine.heroes.slice(1).every((h) => h.shieldHp === 0)).toBe(true);
  for (const h of engine.heroes) h.skillCd = h.atkCd = 60;
  for (const e of engine.enemies) e.atkCd = 60;
  tick(3.99);
  expect(escort.shieldHp).toBe(60);
  tick();
  expect(escort.shieldHp).toBe(0);
  engine.enemies.forEach((e) => (e.dead = true));
  tick();
  expect(escort.shieldHp).toBe(60);
  expect(escort.shieldUntil).toBe(8);
  escort.dead = true;
  escort.shieldHp = 0;
  engine.enemies.forEach((e) => (e.dead = true));
  tick();
  expect(escort.shieldHp).toBe(0);
});

it('도윤에게 전수한 나한권은 보호막으로 금강나한을 발동한다', () => {
  const { engine, save, tick } = fight();
  save.books.samjae.holder = -1;
  save.books.nahan = { holder: 0, owned: true, star: 1 };
  const h = engine.heroes[0];
  h.skillCd = 0;
  Object.assign(engine.enemies[0], { entering: false, x: h.x + 5, y: h.y, hp: 10000 });
  tick();
  expect(engine.combos.iron).toBe(1);
});

it('기존 첫 칸의 성급, 예약과 편성 두 벌을 유지하고 연무장 결과를 재현한다', () => {
  const { get, disk, store } = fresh();
  store.setState({ books: { ...get().books, samjae: { owned: true, star: 4, holder: 0 } } });
  get().savePreset(0);
  get().transferBook('chuhon', 0);
  get().toggleQueue(0);
  get().savePreset(1);
  const state = createGameStore(disk, () => baseTime).getState;
  expect(state().presets).toEqual(get().presets);
  expect(state().loadPreset(0)).toBe(true);
  expect(state().books.samjae).toMatchObject({ star: 4, holder: 0 });
  expect(state().queue).toEqual([2, 3]);
  expect(state().loadPreset(1)).toBe(true);
  expect(state().queue).toEqual([2, 0]);
  expect(state().books.chuhon.holder).toBe(0);
  expect(practice(state(), 5)).toEqual(practice(get(), 5));
});
