import stages from '../data/stages.json';
import { settleOfflinePatrol } from '../engine/formulas';
import type { GameSave } from '../engine/types';
export const patrolRate = (s: GameSave) => stages[Math.max(0, s.stage.maxCleared - 1)];
export function settle(s: GameSave, now: number) {
  const rate = patrolRate(s);
  const last = Math.max(s.patrol.lastSettledAt, s.savedAt);
  const {
    silverGained: silver,
    xpGained: xp,
    nextSilverFrac: silverFrac,
    nextXpFrac: xpFrac
  } = settleOfflinePatrol({
    lastSettledAtMs: last,
    nowMs: now,
    silverPerHour: rate.silverPerHour,
    xpPerHour: rate.xpPerHour,
    silverFrac: s.patrol.silverFrac,
    xpFrac: s.patrol.xpFrac
  });
  return {
    resources: { ...s.resources, silver: s.resources.silver + silver, xp: s.resources.xp + xp },
    patrol: { lastSettledAt: Math.max(last, now), silverFrac, xpFrac },
    reward: { silver, xp }
  };
}
