import heroesData from '../data/heroes.json';
import booksData from '../data/books.json';
import balance from '../data/balance.json';
import { behind } from './targeting';
import { resolveChuhonNeedleCombo } from './formulas';
import type { BattleEngine, BattleHooks, RuntimeHero, RuntimeEnemy } from './battleEngine';

export interface SkillContext extends Pick<BattleHooks, 'onSfx' | 'getBooks'> {
  battle: Pick<
    BattleEngine,
    | 'heroes'
    | 'enemies'
    | 'vfx'
    | 'battleTime'
    | 'mentorBuffTimer'
    | 'getBookMult'
    | 'computeHeroStats'
    | 'isEnemyArmorBroken'
  >;
  combo: BattleHooks['onCombo'];
  hit: (
    hero: RuntimeHero,
    target: RuntimeEnemy,
    mult: number,
    opts?: { bonusMult?: number; crit?: boolean; suppressWeak?: boolean }
  ) => void;
  label: (x: number, y: number, text: string, color: string, big: boolean) => void;
  miss: () => void;
  heal: () => void;
}

export function castExternal(ctx: SkillContext, hero: RuntimeHero, target: RuntimeEnemy) {
  const st = ctx.battle.computeHeroStats(hero.id);
  const skillId = st.eq.external;
  if (!skillId) return;
  const def = booksData.find((b) => b.id === skillId)!;
  const books = ctx.getBooks();
  const star = books[skillId]?.star ?? 1;
  let mult = ctx.battle.getBookMult(skillId);
  if (heroesData[hero.id].trait === 'steady_effort') {
    hero.yujinStacks = Math.min(balance.combat.steadyMax, hero.yujinStacks + 1);
    mult *= 1 + balance.combat.steadyPerStack * hero.yujinStacks;
  }
  if (st.eq.internal === 'jaha') {
    mult *= 1 + ctx.battle.getBookMult('jaha');
    hero.mp = Math.min(100, hero.mp + balance.combat.jahaMp + ((books.jaha?.star ?? 1) - 1));
  }

  hero.skillCd =
    def.cooldown *
    (st.eq.internal === 'jaha' && (books.jaha?.star ?? 1) >= balance.maxStar ? balance.combat.jahaCooldown : 1.0);
  hero.atkAnim = 0.26;
  hero.atkTotal = 0.26;
  ctx.onSfx('slash');

  if (skillId === 'samjae') {
    const broken = ctx.battle.isEnemyArmorBroken(target);
    ctx.battle.vfx.push({
      type: 'slash',
      skillId: 'samjae',
      x: hero.x + 14 * hero.facing,
      y: hero.y - 18,
      tx: target.x,
      ty: target.y - 18,
      color: '#54B99A',
      t: 0,
      dur: 0.32
    });
    ctx.hit(hero, target, mult);
    const extra = (star >= balance.maxStar ? 1 : 0) + (broken ? 1 : 0);
    if (extra > 0) {
      const targets = behind(hero, target, ctx.battle.enemies, extra);
      targets.forEach((b) => {
        ctx.battle.vfx.push({
          type: 'slash',
          skillId: 'samjae',
          x: target.x,
          y: target.y - 18,
          tx: b.x,
          ty: b.y - 18,
          color: '#8CFFEE',
          t: 0,
          dur: 0.34
        });
        ctx.hit(hero, b, mult * balance.combat.pierce, { crit: true });
      });
      if (broken && targets.length > 0) {
        const openerId = ctx.getBooks().pagap?.holder ?? -1;
        const opener = openerId >= 0 ? ctx.battle.heroes[openerId] : null;
        if (opener && !opener.dead) {
          ctx.battle.vfx.push({
            type: 'combo_link',
            x: opener.x,
            y: opener.y - 24,
            tx: hero.x,
            ty: hero.y - 24,
            color: '#54B99A',
            t: 0,
            dur: 0.52
          });
        }
        ctx.onSfx('combo');
        ctx.combo('pierce', '합공! 방패 너머 한 수');
      }
    }
  } else if (skillId === 'maehwa') {
    const targets = ctx.battle.enemies
      .filter((e) => !e.dead && !e.entering)
      .sort((a, b) => Math.hypot(a.x - hero.x, a.y - hero.y) - Math.hypot(b.x - hero.x, b.y - hero.y))
      .slice(0, balance.combat.maehwaTargets);
    targets.forEach((t) => {
      ctx.battle.vfx.push({
        type: 'slash',
        skillId: 'maehwa',
        x: hero.x + 14 * hero.facing,
        y: hero.y - 18,
        tx: t.x,
        ty: t.y - 18,
        color: '#FF9AD2',
        t: 0,
        dur: 0.36
      });
      ctx.hit(hero, t, mult * balance.combat.maehwaMult, { crit: star >= balance.maxStar });
    });
  }
}

export function castUltimate(ctx: SkillContext, hero: RuntimeHero) {
  const st = ctx.battle.computeHeroStats(hero.id);
  const ultId = st.eq.ultimate;
  const alive = ctx.battle.enemies.filter((e) => !e.dead && !e.entering);
  if (hero.dead || hero.mp < 100 || !ultId || !['pagap', 'chuhon', 'hoechun'].includes(ultId) || !alive.length)
    return false;

  hero.mp = 0;
  hero.ultAnim = 0.48;
  hero.atkAnim = 0;
  let mentorBonus = 1.0;
  if (heroesData[hero.id].trait === 'mentor_boost') {
    ctx.battle.mentorBuffTimer = balance.combat.mentorDuration;
  } else if (ctx.battle.mentorBuffTimer > 0) {
    mentorBonus = balance.combat.mentorBonus;
    ctx.battle.mentorBuffTimer = 0;
    ctx.label(hero.x, hero.y - 46, '기초 교습 +25%', '#8CF5D2', false);
  }

  const star = ctx.getBooks()[ultId]?.star ?? 1;
  const mult = ctx.battle.getBookMult(ultId);

  if (ultId === 'pagap') {
    const target = alive.slice().sort((a, b) => b.def - a.def || a.x - b.x)[0];
    ctx.onSfx('crack');
    target.armorBreakAppliedAt = ctx.battle.battleTime;
    target.armorBreakDur = balance.combat.armorDuration + (star >= balance.maxStar ? 1 : 0);
    ctx.battle.vfx.push({ type: 'impact', skillId: 'pagap', x: target.x, y: target.y - 18, color: '#FFBE43', t: 0, dur: 0.42 });
    ctx.hit(hero, target, mult, { bonusMult: mentorBonus, crit: true });
    ctx.label(target.x, target.y - 54, '파갑! 방어 -60%', '#FFBE43', false);
  } else if (ultId === 'chuhon') {
    const brokenList = alive.filter((e) => ctx.battle.isEnemyArmorBroken(e));
    const target = brokenList[0] ?? alive.slice().sort((a, b) => a.x - b.x)[0];
    const { comboTriggered: isCombo, totalHits: hits } = resolveChuhonNeedleCombo({
      appliedAt: target.armorBreakAppliedAt,
      firstHitAt: ctx.battle.battleTime,
      sameTarget: true,
      duration: target.armorBreakDur,
      baseHits: booksData.find((b) => b.id === ultId)?.hits
    });
    if (!isCombo) ctx.miss();
    ctx.onSfx('dart');
    ctx.battle.vfx.push({
      type: 'dart',
      skillId: isCombo ? 'chuhon_combo' : 'chuhon',
      x: hero.x + 14 * hero.facing,
      y: hero.y - 18,
      tx: target.x,
      ty: target.y - 18,
      color: isCombo ? '#FFBE43' : '#D94B3D',
      t: 0,
      dur: 0.3
    });

    for (let i = 0; i < hits; i++) {
      ctx.hit(hero, target, mult, {
        bonusMult: mentorBonus,
        crit: i === hits - 1,
        suppressWeak: i > 0
      });
    }
    if (isCombo) {
      const openerId = ctx.getBooks().pagap?.holder ?? -1;
      const opener = openerId >= 0 ? ctx.battle.heroes[openerId] : null;
      if (opener && !opener.dead) {
        ctx.battle.vfx.push({
          type: 'combo_link',
          x: opener.x,
          y: opener.y - 24,
          tx: hero.x,
          ty: hero.y - 24,
          color: '#FFBE43',
          t: 0,
          dur: 0.55
        });
      }
      ctx.onSfx('combo');
      ctx.combo('needle', '합공! 틈새를 꿰는 침 (+1발)');
    }
  } else if (ultId === 'hoechun') {
    ctx.onSfx('heal');
    ctx.heal();
    const aliveH = ctx.battle.heroes.filter((h) => !h.dead);
    const lowest = aliveH.slice().sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    aliveH.forEach((h) => {
      const ratio = mult + (h === lowest ? balance.combat.healLowest : 0);
      const heal = Math.round(h.maxHp * ratio * mentorBonus);
      h.hp = Math.min(h.maxHp, h.hp + heal);
      ctx.battle.vfx.push({ type: 'lotus', skillId: 'hoechun', x: h.x, y: h.y, color: '#65CE75', t: 0, dur: 0.58 });
      ctx.label(h.x, h.y - 32, `+${heal}`, '#65CE75', h === lowest);
    });
  }
  return true;
}
