import type { RuntimeEnemy, RuntimeHero } from './battleEngine';
import balance from '../data/balance.json';
type Point = { x: number; y: number };
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export function nearest<T extends Point & { dead: boolean }>(from: Point, pool: T[]) {
  let best: T | undefined,
    min = Infinity;
  for (const unit of pool) {
    if (unit.dead) continue;
    const d = distance(from, unit);
    if (d < min) {
      best = unit;
      min = d;
    }
  }
  return best;
}
// Project onto the caster-to-target ray, including diagonal and leftward attacks.
export function behind(caster: RuntimeHero, target: RuntimeEnemy, pool: RuntimeEnemy[], limit: number) {
  const d = distance(caster, target);
  const dx = d ? (target.x - caster.x) / d : caster.facing,
    dy = d ? (target.y - caster.y) / d : 0;
  const depth = (e: RuntimeEnemy) => (e.x - target.x) * dx + (e.y - target.y) * dy;
  return pool
    .filter(
      (e) =>
        !e.dead &&
        !e.entering &&
        depth(e) > 0 &&
        Math.abs((e.x - target.x) * dy - (e.y - target.y) * dx) <= balance.combat.pierceWidth
    )
    .sort((a, b) => depth(a) - depth(b))
    .slice(0, limit);
}
