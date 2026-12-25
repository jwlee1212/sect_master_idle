import { describe, expect, it } from 'vitest';
import {
  calcDamage,
  getTrainingTotalCost,
  resolveChuhonNeedleCombo,
  settleOfflinePatrol
} from '../src/engine/formulas';

describe('장문인 키우기 v0.4 핵심 회귀 테스트', () => {
  it('1. 파갑 경계: 3.0초 부여 시 7.99초 적중은 합공 발동, 8.00초 및 다른 적은 미발동', () => {
    const hitInWindow = resolveChuhonNeedleCombo({ appliedAt: 3.0, firstHitAt: 7.99, sameTarget: true });
    expect(hitInWindow.comboTriggered).toBe(true);
    expect(hitInWindow.totalHits).toBe(4);
    expect(hitInWindow.triggersSecondaryCombo).toBe(false);

    const hitAtBoundary = resolveChuhonNeedleCombo({ appliedAt: 3.0, firstHitAt: 8.0, sameTarget: true });
    expect(hitAtBoundary.comboTriggered).toBe(false);
    expect(hitAtBoundary.totalHits).toBe(3);

    const otherTarget = resolveChuhonNeedleCombo({ appliedAt: 3.0, firstHitAt: 5.0, sameTarget: false });
    expect(otherTarget.comboTriggered).toBe(false);
  });

  it('2. 파갑 방어 약화(-60%)는 방패병(DEF 150) 상대로 체감 피해를 크게 올린다', () => {
    const normal = calcDamage({ atk: 100, mult: 1.0, def: 150, armorBroken: false });
    const broken = calcDamage({ atk: 100, mult: 1.0, def: 150, armorBroken: true });
    expect(normal).toBe(40);
    expect(broken).toBe(63);
  });

  it('3. 13시간 복귀 시 12시간 캡(5,400냥/1,080수련치) 정산 + 즉시 재실행 시 0원', () => {
    const t0 = 1_700_000_000_000;
    const t13h = t0 + 13 * 3600 * 1000;
    const first = settleOfflinePatrol({
      lastSettledAtMs: t0,
      nowMs: t13h,
      silverPerHour: 450,
      xpPerHour: 90
    });
    expect(first.silverGained).toBe(5400);
    expect(first.xpGained).toBe(1080);

    const immediateRetry = settleOfflinePatrol({
      lastSettledAtMs: t13h,
      nowMs: t13h,
      silverPerHour: 450,
      xpPerHour: 90,
      silverFrac: first.nextSilverFrac,
      xpFrac: first.nextXpFrac
    });
    expect(immediateRetry.silverGained).toBe(0);
    expect(immediateRetry.xpGained).toBe(0);
  });

  it('4. 1장 은자 검산: 582냥으로 수련 4/3/3(320냥) + 현판 100냥 후 162냥 잔여', () => {
    const income = 32 + 100 + 200 + 250;
    const trainCost =
      getTrainingTotalCost(0, 4) +
      getTrainingTotalCost(0, 3) +
      getTrainingTotalCost(0, 3);
    const repairCost = 100;
    expect(income).toBe(582);
    expect(trainCost).toBe(320);
    expect(income - trainCost - repairCost).toBe(162);
  });
});
