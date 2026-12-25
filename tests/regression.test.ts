import { expect, it } from 'vitest';
import { fresh } from './helpers';
import { BattleEngine } from '../src/engine/battleEngine';

function lastHit() {
  const { get: state } = fresh();
  const engine = new BattleEngine({
    getTrain: () => state().train,
    getFormation: () => state().formation,
    getBooks: () => state().books,
    getQueue: () => state().queue,
    shiftQueue: () => state().shiftQueue(),
    onKillSilver: () => {},
    onSfx: () => {},
    onCombo: () => {},
    onBanner: () => {},
    getAutoUlt: () => true,
    onStageClear: () => {},
    onDefeat: () => {}
  });
  engine.startStage(3);
  const [master, , tank] = engine.heroes;
  Object.assign(master, { atkCd: 0, x: tank.x, y: tank.y });
  tank.mp = 100;
  const foe = engine.enemies[0];
  engine.enemies = [foe];
  Object.assign(foe, { x: tank.x, y: tank.y, entering: false, hp: 1, atkCd: 0 });
  const before = tank.hp;
  const queue = state().queue.slice();
  engine.step(0.016, 0.016);
  expect(foe.dead).toBe(true);
  return { tank, before, queue, state };
}
it('처치한 적은 같은 틱에 반격하지 않는다', () => {
  const { tank, before } = lastHit();
  expect(tank.hp).toBe(before);
});
it('마지막 적 처치 후 미발동 절기는 내공과 순서를 보존한다', () => {
  const { tank, queue, state } = lastHit();
  expect(tank.mp).toBe(100);
  expect(state().queue).toEqual(queue);
});
it('미해금 관문은 진입과 보상을 모두 거부한다', () => {
  const { get: state } = fresh();
  const before = state().resources;
  state().setCurrentStage(7);
  state().markStageCleared(7);
  expect(state().resources).toEqual(before);
  expect(state().stage.current).toBeLessThan(7);
});
it('정산 함수는 테스트용 시간 주입으로 재화를 늘릴 수 없다', () => {
  const { get: state } = fresh();
  const t = Date.now();
  const claim: (time: number, hours: number) => { silver: number } = state().claimPatrol;
  claim(t, 1);
  expect(claim(t, 1).silver).toBe(0);
});
