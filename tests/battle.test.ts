import { it, expect, describe } from 'vitest';
import { fight } from './helpers';
import { behind } from '../src/engine/targeting';
import { calcDamage } from '../src/engine/formulas';
import { report } from '../src/engine/practice';
import stages from '../src/data/stages.json';
import { ENEMY_DEFS } from '../src/engine/waves';

function duel() {
  const setup = fight(3);
  const { engine: e, save } = setup;
  const target = e.enemies[0];
  e.enemies = [target];
  Object.assign(target, { entering: false, hp: 50000, maxHp: 50000, def: 150, x: 300, y: 360 });
  save.autoUlt = false;
  return { ...setup, target };
}
describe('전투 피해와 합공', () => {
  it.each([
    [0, 100, 100],
    [25, 80, 91],
    [150, 40, 63],
    [10000, 1, 2]
  ])('방어 %i 피해와 파갑 피해', (def, normal, broken) => {
    for (const armorBroken of [false, true])
      expect(calcDamage({ atk: 100, mult: 1, def, armorBroken })).toBe(armorBroken ? broken : normal);
  });
  it('순서가 뒤집히면 합공이 사라지고 피해량이 감소한다', () => {
    const forward = duel(),
      reverse = duel();
    reverse.save.queue = [3, 2];
    forward.tick(0.02);
    reverse.tick(0.02);
    expect(forward.result.combos).toBe(1);
    expect(reverse.result.combos).toBe(0);
    expect(forward.target.hp).toBeLessThan(reverse.target.hp);
  });
  it.each([
    [7.99, 1],
    [8, 0],
    [8.01, 0]
  ])('실제 엔진 파갑 경계 %f초', (time, combos) => {
    const { engine: e, tick, save, target, result } = duel();
    save.queue = [3];
    target.armorBreakAppliedAt = 3;
    e.battleTime = time - 0.01;
    tick();
    expect(result.combos).toBe(combos);
    expect(e.floats.filter((f) => /^\d/.test(f.text))).toHaveLength(3 + combos);
  });
  it('반복 예약은 실제 발동 뒤에만 다음 순서 진행', () => {
    const { engine: e, tick, save } = duel();
    save.repeat = true;
    e.heroes[2].mp = 50;
    tick();
    expect(e.heroes[3].mp).toBe(100);
    e.heroes[2].mp = 100;
    tick();
    expect(e.heroes[2].mp).toBe(0);
    tick();
    expect(e.heroes[3].mp).toBe(0);
    expect(save.queue).toEqual([2, 3]);
    e.heroes[2].mp = 100;
    tick();
    expect(e.heroes[2].mp).toBe(0);
  });
  it('예약자가 쓰러져도 뒤의 생존자가 발동한다', () => {
    const { engine: e, tick, save } = duel();
    e.heroes[2].dead = true;
    tick();
    expect(e.heroes[3].mp).toBe(0);
    expect(save.queue).toEqual([2]);
  });
  it('절기 수동 + 빈 예약에서는 자동 발동 없음', () => {
    const { engine: e, tick, save } = duel();
    save.queue = [];
    tick();
    expect(e.heroes[2].mp).toBe(100);
    expect(e.heroes[3].mp).toBe(100);
  });
  it('입장 중인 적만 있으면 주문과 내공 보존', () => {
    const { engine: e, tick, save, target } = duel();
    target.entering = true;
    tick();
    expect(save.queue).toEqual([2, 3]);
    expect(e.heroes[2].mp).toBe(100);
  });
  it('파갑이 적용된 직선상 뒤쪽 적만 관통', () => {
    const { engine: e, target } = duel();
    const hero = { ...e.heroes[0], x: 400, y: 360 };
    const valid = { ...target, x: 250 };
    expect(
      behind(hero, target, [{ ...target, x: 320 }, { ...valid, y: 500 }, { ...valid, dead: true }, valid], 2)
    ).toEqual([valid]);
  });
  it('5성 삼재검법과 파갑은 관통 최대 2명, 합공 기록 1회', () => {
    const { engine: e, save, target, tick } = duel();
    save.queue = [];
    save.books.samjae.star = 5;
    target.armorBreakAppliedAt = 0;
    Object.assign(e.heroes[0], { x: 260, y: 360, skillCd: 0 });
    const back = [340, 380, 420].map((x) => ({ ...target, x }));
    e.enemies.push(...back);
    tick();
    expect(back.filter((b) => b.hp < 50000)).toHaveLength(2);
    expect(e.combos.pierce).toBe(1);
  });
  it('초과 피해를 실제 피해로 집계하지 않는다', () => {
    const { engine: e, target, tick, result } = duel();
    target.hp = 1;
    tick();
    expect(report(e, '진행').damage).toBe(1);
    expect(result.silver).toBe(6);
  });
});
describe('전투 생명주기', () => {
  it('강타에 사망한 아군은 같은 틱에 평타와 절기를 모두 사용할 수 없다', () => {
    const { engine: e, target, tick, save } = duel();
    const tank = e.heroes[2];
    save.queue = [2];
    Object.assign(tank, { hp: 1, atkCd: 0, x: target.x, y: target.y });
    Object.assign(target, { boss: true, slamTelegraph: 0.01, slamX: tank.x, slamY: tank.y, slamRadius: 1 });
    tick();
    expect(tank.dead).toBe(true);
    expect(target.hp).toBe(50000);
    expect(save.queue).toEqual([2]);
  });
  it('접근 중인 아군은 앞선 타자가 처치한 적을 다시 고르지 않는다', () => {
    const { engine: e, target, tick, save } = duel();
    save.queue = [];
    const second = { ...target, x: 320 };
    target.hp = 1;
    e.enemies.push(second);
    for (const h of e.heroes.slice(0, 2)) Object.assign(h, { x: 290, y: 360, atkCd: 0 });
    tick();
    expect(target.dead).toBe(true);
    expect(second.hp).toBeLessThan(50000);
  });
  it('동시 전멸은 패배 한 번으로 끝난다', () => {
    const { engine: e, result, tick } = duel();
    e.heroes.forEach((h) => (h.dead = true));
    e.enemies = [];
    tick(1);
    tick(1);
    expect(result.losses).toBe(1);
    expect(result.clears).toBe(0);
  });
  it('마지막 웨이브 클리어는 한 번만 통지한다', () => {
    const { engine: e, result, tick } = duel();
    e.waveIdx = e.waveCount - 1;
    e.enemies = [];
    tick(1);
    tick(1);
    expect(result.clears).toBe(1);
  });
  it('제한 시간과 같은 틱에는 공격 불가', () => {
    const { engine: e, result, tick } = fight(5);
    e.battleTime = 29.99;
    e.enemies[0].boss = true;
    tick();
    expect(result.reason).toBe('제한 시간 초과');
    expect(e.firstHit).toBeNull();
  });
  it('집결 재사용 대기와 새 전투 초기화', () => {
    const { engine: e } = duel();
    expect(e.triggerRally(120, 200)).toBe(true);
    expect(e.triggerRally(120, 200)).toBe(false);
    e.startStage(1);
    expect(e.rallyCd).toBe(0);
    expect(e.rallyTarget).toBeNull();
  });
  it('같은 전투 시간에서 1배속과 2배속의 결과가 같다', () => {
    const a = fight(3),
      b = fight(3);
    for (let i = 0; i < 500; i++) a.engine.step(0.02, 0.02);
    for (let i = 0; i < 250; i++) b.engine.step(0.04, 0.02);
    expect(a.engine.heroes).toEqual(b.engine.heroes);
    expect(a.engine.enemies).toEqual(b.engine.enemies);
    expect(a.result).toEqual(b.result);
  });
  it('무수련 1-10 시간 초과 후 재시도 가능', () => {
    const { engine: e, save, tick, result } = fight(10);
    save.repeat = true;
    tick(50);
    expect(result.reason).toBe('제한 시간 초과');
    e.startStage(10);
    expect(e.finished).toBe(false);
    expect(e.battleTime).toBe(0);
    expect(e.firstHit).toBeNull();
  });
  it.each(stages.map((s) => s.id))('1-%i 실제 웨이브 전부 소환, 수련 4/4/4로 돌파', (id) => {
    const stage = stages[id - 1];
    expect(stage.id).toBe(id);
    for (const key of stage.waves.flat()) expect(ENEMY_DEFS).toHaveProperty(key);
    const { engine: e, save, tick, result } = fight(id);
    save.train = { sword: 4, hp: 4, qi: 4 };
    save.repeat = true;
    e.startStage(id);
    tick(90);
    expect(result.clears).toBe(1);
    expect(result.losses).toBe(0);
    expect(result.silver).toBe(stage.waves.flat().length * 6);
  });
});

it('60fps와 120fps에서 10초 누적 틱 수가 같다', () => {
  for (const fps of [60, 120]) {
    const { engine, tick } = duel();
    for (let i = 0; i < 10 * fps; i++) tick(1 / fps);
    expect(engine.battleTime).toBe(10);
  }
});
