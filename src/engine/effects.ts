import { effects } from '../data/balance.json';
import type { RuntimeHero, RuntimeEnemy } from './battleEngine';

export function shield(h: RuntimeHero, ratio: number, until: number, reflectOwner?: number) {
  const hp = Math.round(h.maxHp * ratio);
  if (hp > h.shieldHp || (hp === h.shieldHp && until > h.shieldUntil)) {
    h.shieldHp = hp;
    h.reflectOwner = reflectOwner;
    h.shieldUntil = until;
  }
}

export function armorBreak(e: RuntimeEnemy, now: number, duration: number) {
  const end = Math.max(e.armorBreakAppliedAt + e.armorBreakDur, now + duration);
  e.armorBreakAppliedAt = now;
  e.armorBreakDur = end - now;
}

export function addWound(e: RuntimeEnemy, source: number, atk: number, count: number, now: number) {
  if (e.dead) return;
  if (now >= e.woundUntil) e.wounds = [];
  if (!e.wounds.length) e.woundTick = Math.round((now + effects.wound.interval) * 1000) / 1000;
  e.woundUntil = Math.max(e.woundUntil, Math.round((now + effects.wound.duration) * 1000) / 1000);
  for (let i = 0; i < count; i++) e.wounds.push({ source, atk });
  e.wounds = e.wounds.slice(-effects.wound.limit);
}

// A refresh never moves the next damage tick. Expiry wins a tie with a tick.
export function tickWounds(e: RuntimeEnemy, now: number) {
  if (!e.wounds.length) return;
  if (now >= e.woundUntil) {
    e.wounds = [];
    return;
  }
  if (now < e.woundTick) return;
  e.woundTick = Math.round((e.woundTick + effects.wound.interval) * 1000) / 1000;
  const byHero = new Map<number, number>();
  for (const w of e.wounds) byHero.set(w.source, (byHero.get(w.source) ?? 0) + w.atk);
  return byHero;
}
