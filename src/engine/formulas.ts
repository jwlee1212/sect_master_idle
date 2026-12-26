import balance from '../data/balance.json';
export const ARMOR_BREAK_DURATION = balance.combat.armorDuration; // seconds (strictly < 5.0s)
export const ARMOR_BREAK_REDUCTION = balance.combat.armorReduction; // -60% DEF
export const OFFLINE_CAP_SECONDS = balance.patrolHours * 3600; // 12h cap

export function getTrainingStepCost(currentLevel: number): number {
  const { base, step, lateStep } = balance.training;
  return base + currentLevel * step + lateStep * Math.max(0, currentLevel - 3) ** 2;
}

export function getTrainingTotalCost(fromLevel: number, steps: number): number {
  let total = 0;
  for (let i = 0; i < steps; i++) {
    total += getTrainingStepCost(fromLevel + i);
  }
  return total;
}

export function isArmorBreakActive(appliedAt: number, now: number, duration = ARMOR_BREAK_DURATION): boolean {
  return now >= appliedAt && now - appliedAt < duration;
}

export function calcDamage(params: {
  atk: number;
  mult: number;
  def: number;
  armorBroken: boolean;
  bonusMult?: number;
}): number {
  const effDef = params.def * (params.armorBroken ? 1 - ARMOR_BREAK_REDUCTION : 1);
  const raw = params.atk * params.mult * (100 / (100 + effDef)) * (params.bonusMult ?? 1);
  return Math.max(1, Math.round(raw));
}

export interface NeedleComboResult {
  totalHits: number;
  comboTriggered: boolean;
  triggersSecondaryCombo: boolean;
}

export function resolveChuhonNeedleCombo(params: {
  appliedAt: number;
  firstHitAt: number;
  sameTarget: boolean;
  baseHits?: number;
  duration?: number;
}): NeedleComboResult {
  const baseHits = params.baseHits ?? 3;
  const active = params.sameTarget && isArmorBreakActive(params.appliedAt, params.firstHitAt, params.duration);
  return {
    totalHits: active ? baseHits + 1 : baseHits,
    comboTriggered: active,
    triggersSecondaryCombo: false
  };
}

export interface PatrolSettlement {
  silverGained: number;
  xpGained: number;
  nextSilverFrac: number;
  nextXpFrac: number;
  clampedSeconds: number;
}

export function settleOfflinePatrol(params: {
  lastSettledAtMs: number;
  nowMs: number;
  silverPerHour: number;
  xpPerHour: number;
  silverFrac?: number;
  xpFrac?: number;
}): PatrolSettlement {
  const elapsedSec = Math.max(0, (params.nowMs - params.lastSettledAtMs) / 1000);
  const clampedSeconds = Math.min(OFFLINE_CAP_SECONDS, elapsedSec);

  const rawSilver = (clampedSeconds / 3600) * params.silverPerHour + (params.silverFrac ?? 0);
  const rawXp = (clampedSeconds / 3600) * params.xpPerHour + (params.xpFrac ?? 0);

  const silverGained = Math.floor(rawSilver);
  const xpGained = Math.floor(rawXp);

  return {
    silverGained,
    xpGained,
    nextSilverFrac: rawSilver - silverGained,
    nextXpFrac: rawXp - xpGained,
    clampedSeconds
  };
}
