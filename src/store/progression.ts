import stages from '../data/stages.json';
import balance from '../data/balance.json';
import type { GameSave } from '../engine/types';

export const lastStage = stages.length;
export function canEnter(stage: GameSave['stage'], id: number) {
  return Number.isInteger(id) && id >= 1 && id <= Math.min(lastStage, stage.maxCleared + 1);
}
export function clearStage(s: GameSave, id: number) {
  if (!canEnter(s.stage, id) || id !== s.stage.current) return null;
  const firstClear = !s.stage.cleared.includes(id);
  const def = stages[id - 1];
  const r = firstClear ? def.firstReward : balance.repeatReward;
  const stage = {
    ...s.stage,
    maxCleared: Math.max(id, s.stage.maxCleared),
    cleared: firstClear ? [...s.stage.cleared, id] : s.stage.cleared
  };
  const resources = {
    silver: s.resources.silver + r.silver,
    xp: s.resources.xp + r.xp,
    tickets: s.resources.tickets + r.tickets,
    debt: Math.max(0, s.resources.debt - r.debt)
  };
  const msg = [
    def.code + (firstClear ? ' 첫 돌파' : ' 순찰'),
    '은자 +' + r.silver,
    '수련치 +' + r.xp,
    r.tickets && '뽑기권 +' + r.tickets,
    r.debt && '빚 ' + r.debt + '냥 상환'
  ]
    .filter(Boolean)
    .join(' · ');
  return { stage, resources, firstClear, msg: firstClear ? msg : def.code + ' 순찰 완료 · 시간당 보상 적립 중' };
}
