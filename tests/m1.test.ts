import { describe, expect, it } from 'vitest';
import balance from '../src/data/balance.json';
import stages from '../src/data/stages.json';
import { report } from '../src/engine/practice';
import { createGameStore } from '../src/store/gameStore';
import { baseTime, fight, fresh, hour } from './helpers';

function runStage(stageId: number, opts: { travelSeconds: number; speed?: 1 | 2 }) {
  const speed = opts.speed ?? 1;
  const setup = fight(stageId, {
    getTravelSeconds: () => opts.travelSeconds
  });
  setup.save.repeat = true;
  let realElapsed = 0;
  const rawFrame = 0.01;
  while (!setup.engine.finished && realElapsed < 120) {
    setup.engine.step(rawFrame * speed, rawFrame);
    realElapsed = Math.round((realElapsed + rawFrame) * 1000) / 1000;
  }
  return {
    ...setup,
    realElapsed,
    summary: report(setup.engine, setup.engine.finished ? '승리' : '미완료')
  };
}

describe('v0.6 M1 이동형 강호 유람과 전투 판정 분리', () => {
  it('1-1과 1-2에 대숲 이동 경로와 세 구간 이정표 데이터가 정의되어 있다', () => {
    for (const id of [1, 2]) {
      const stg = stages[id - 1];
      expect(stg).toMatchObject({ id, route: 'bamboo' });
      expect(stg.landmarks).toHaveLength(3);
    }
    expect(balance.combat.travel.seconds).toBe(2);
    expect(balance.combat.travel.reducedSeconds).toBe(0.35);
    expect(balance.combat.travel.cameraStopRatio).toBeGreaterThanOrEqual(0.8);
    expect(balance.combat.travel.cameraStopRatio).toBeLessThan(1);
  });

  it.each([1, 2, 3, 5])(
    '1-%i 고정 화면·1배속 이동·2배속 이동·연출 축소의 전투 시간과 판정이 완전히 일치한다',
    (stageId) => {
      const fixed = runStage(stageId, { travelSeconds: 0, speed: 1 });
      const move1x = runStage(stageId, { travelSeconds: balance.combat.travel.seconds, speed: 1 });
      const move2x = runStage(stageId, { travelSeconds: balance.combat.travel.seconds, speed: 2 });
      const reduced = runStage(stageId, { travelSeconds: balance.combat.travel.reducedSeconds, speed: 1 });

      expect(fixed.result.clears).toBe(1);
      expect(move1x.summary).toEqual(fixed.summary);
      expect(move2x.summary).toEqual(fixed.summary);
      expect(reduced.summary).toEqual(fixed.summary);

      expect(move1x.engine.heroes).toEqual(fixed.engine.heroes);
      expect(move2x.engine.heroes).toEqual(fixed.engine.heroes);
      expect(reduced.engine.heroes).toEqual(fixed.engine.heroes);

      // 3웨이브 관문 = 무리 사이 이동 2회
      expect(fixed.engine.travelTime).toBe(0);
      expect(move1x.engine.travelTime).toBe(4);
      expect(move2x.engine.travelTime).toBe(4);
      expect(reduced.engine.travelTime).toBe(0.7);
      expect(move1x.engine.roadProgress).toBe(2);

      // 2배속 실소요 시간은 1배속의 정확히 절반이다
      expect(move2x.realElapsed).toBeCloseTo(move1x.realElapsed / 2, 2);
    }
  );

  it('이동 중에는 전투 시간·내공·쿨타임·보호막이 멈추고, 진법·예약은 허용하되 집결은 조우 후 받는다', () => {
    const { engine, save, tick } = fight(1, {
      getTravelSeconds: () => 2
    });
    // 1웨이브가 끝나는 시점까지 진행
    while (engine.enemies.some((e) => !e.dead)) {
      tick();
    }
    // 다음 1틱에 이동 구간 진입
    tick();
    expect(engine.isTraveling).toBe(true);
    expect(engine.waveIdx).toBe(0);
    expect(engine.travelRemaining).toBe(1.99);

    const frozenBattleTime = engine.battleTime;
    const frozenSnapshot = engine.heroes.map((h) => ({
      hp: h.hp,
      mp: h.mp,
      atkCd: h.atkCd,
      skillCd: h.skillCd,
      shieldHp: h.shieldHp,
      shieldUntil: h.shieldUntil
    }));

    // 이동 중 집결 거부(쿨타임 소비 없음), 진법·예약 변경은 허용
    expect(engine.triggerRally(200, 260)).toBe(false);
    expect(engine.rallyCd).toBe(0);
    save.formation = 'spread';
    engine.repositionFormation();
    save.queue = [3, 2];

    // 이동 구간 중반 진행 (1.0초)
    tick(1);
    expect(engine.isTraveling).toBe(true);
    expect(engine.battleTime).toBe(frozenBattleTime);
    expect(
      engine.heroes.map((h) => ({
        hp: h.hp,
        mp: h.mp,
        atkCd: h.atkCd,
        skillCd: h.skillCd,
        shieldHp: h.shieldHp,
        shieldUntil: h.shieldUntil
      }))
    ).toEqual(frozenSnapshot);

    // 남은 0.99초 완료 시 정확히 한 번 다음 무리를 소환하고 조우 직후 집결 가능
    engine.heroes[1].hp = Math.max(1, engine.heroes[1].maxHp - 200);
    const hpBeforeSpawn = engine.heroes[1].hp;
    tick(0.99);
    expect(engine.isTraveling).toBe(false);
    expect(engine.waveIdx).toBe(1);
    expect(engine.travelSegment).toBe(1);
    expect(engine.battleTime).toBe(frozenBattleTime);
    expect(engine.heroes[1].hp).toBe(
      Math.min(engine.heroes[1].maxHp, hpBeforeSpawn + Math.round(engine.heroes[1].maxHp * balance.combat.waveHeal))
    );
    expect(engine.triggerRally(200, 260)).toBe(true);
  });

  it('처치 파편과 절기 인장 스탬프 VFX 메타데이터를 생성하되 전투 난수(seed)에 영향을 주지 않는다', () => {
    const { engine, tick } = fight(3, { getTravelSeconds: () => 2 });
    // 1-3 시작 시 파갑권(2)·추혼침(3) 내공 100
    const foe = engine.enemies[0];
    Object.assign(foe, { entering: false, x: engine.heroes[2].x + 10, y: engine.heroes[2].y, hp: 20 });
    tick();
    const ultStamps = engine.vfx.filter((v) => v.type === 'ult_stamp');
    const deathPuffs = engine.vfx.filter((v) => v.type === 'death_puff');
    expect(ultStamps.length).toBeGreaterThanOrEqual(1);
    expect(ultStamps[0]).toMatchObject({ skillId: 'pagap', label: '파갑권', dur: 0.4 });
    expect(deathPuffs).toHaveLength(1);
    expect(deathPuffs[0]).toMatchObject({ enemyType: 'bandit', rowIdx: 0, dur: 0.38 });
  });

  it('이동 도중 종료 후 복귀하거나 1-1·1-2를 각 10회 반복해도 최초 보상과 순찰 수익은 복제되지 않는다', () => {
    const { get, disk, advance } = fresh();
    const engine = fight(1, {
      getTravelSeconds: () => balance.combat.travel.seconds,
      onStageClear: (id) => {
        get().markStageCleared(id);
      }
    }).engine;

    // 1-1 첫 무리 처치 후 이동 도중 앱 종료·재실행 시뮬레이션
    while (!engine.isTraveling) engine.step(0.02, 0.02);
    expect(engine.isTraveling).toBe(true);
    expect(get().stage.maxCleared).toBe(0);
    expect(get().resources.silver).toBe(balance.initial.silver);

    const reopened = createGameStore(disk, () => baseTime).getState;
    expect(reopened().stage.current).toBe(1);
    expect(reopened().stage.maxCleared).toBe(0);

    // 1-1 10회 반복 + 1-2 10회 반복 (총 20회 이동 전투 완주)
    for (const stageId of [1, 2]) {
      expect(get().setCurrentStage(stageId)).toBe(true);
      let firstClears = 0;
      for (let run = 0; run < 10; run++) {
        const trial = runStage(stageId, { travelSeconds: balance.combat.travel.seconds, speed: 2 });
        expect(trial.result.clears).toBe(1);
        expect(trial.engine.battleTime).toBe(12.09);
        expect(trial.engine.travelTime).toBe(4);
        const res = get().markStageCleared(stageId);
        if (res.firstClear) firstClears++;
      }
      expect(firstClears).toBe(1);
    }

    // 1시간 경과 후 순찰 정산도 단 한 번만 지급
    const silverAfterFirstRewards =
      balance.initial.silver + stages[0].firstReward.silver + stages[1].firstReward.silver;
    expect(get().resources.silver).toBe(silverAfterFirstRewards);
    get().pause();
    advance(hour);
    expect(get().claimPatrol()).toEqual({ silver: stages[1].silverPerHour, xp: stages[1].xpPerHour });
    expect(get().claimPatrol()).toEqual({ silver: 0, xp: 0 });
  });
});
