import { addWound, armorBreak, shield } from './effects';
import { combos, comboSources, type ComboKind } from './combos';
import heroesData from './party';
import booksData from '../data/books.json';
import balance, { effects } from '../data/balance.json';
import { behind, distance } from './targeting';
import { resolveChuhonNeedleCombo } from './formulas';
import type { BattleEngine, BattleHooks, RuntimeHero, RuntimeEnemy } from './battleEngine';

export interface SkillContext extends Pick<BattleHooks, 'onSfx' | 'getBooks'> {
  battle: Pick<
    BattleEngine,
    | 'heroes'
    | 'roll'
    | 'flurryUntil'
    | 'hasteUntil'
    | 'enemies'
    | 'vfx'
    | 'battleTime'
    | 'getBookMult'
    | 'computeHeroStats'
    | 'isEnemyArmorBroken'
    | 'nextVfxId'
  >;
  combo: BattleHooks['onCombo'];
  hit: (
    hero: RuntimeHero,
    target: RuntimeEnemy,
    mult: number,
    opts?: { bonusMult?: number; crit?: boolean; suppressWeak?: boolean; secondary?: boolean; ignoreDefense?: boolean }
  ) => void;
  label: (x: number, y: number, text: string, color: string, big: boolean) => void;
  miss: () => void;
  heal: () => void;
}

function trigger(ctx: SkillContext, kind: ComboKind, hero: RuntimeHero) {
  const combo = combos[kind];
  const books = ctx.getBooks();
  const escort = ctx.battle.heroes.find(h => heroesData[h.id].trait === 'escort' && h.shieldHp > 0 && !h.dead);
  const source = comboSources(kind, books)
    .map((id) => ctx.battle.heroes[books[id]?.holder])
    .find((h) => h && !h.dead) ?? (kind === 'lotus' ? escort : undefined);
  if (source && source !== hero) {
    ctx.battle.vfx.push({
      type: 'combo_link',
      x: source.x,
      y: source.y - 24,
      tx: hero.x,
      ty: hero.y - 24,
      color: '#ffcf60',
      t: 0,
      dur: 0.52
    });
  }
  ctx.onSfx('combo');
  ctx.combo(kind, '합공! ' + combo.name);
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
    if (books.jaha.star === balance.maxStar && ++hero.jahaCasts > effects.jaha.casts) {
      mult *= 1 + effects.jaha.bonus;
      hero.jahaCasts = 0;
    }
    hero.mp = Math.min(100, hero.mp + balance.combat.jahaMp + ((books.jaha?.star ?? 1) - 1));
  }

  hero.skillCd =
    def.cooldown *
    (st.eq.internal === 'jaha' && (books.jaha?.star ?? 1) >= balance.maxStar ? balance.combat.jahaCooldown : 1.0);
  hero.atkAnim = 0.26;
  hero.atkTotal = 0.26;
  ctx.onSfx('slash');

  const now = ctx.battle.battleTime;
  const chain = ctx.battle.hasteUntil > now || ctx.battle.flurryUntil > now;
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
        ctx.hit(hero, b, mult * balance.combat.pierce, { crit: true, secondary: true });
      });
      if (broken && targets.length) trigger(ctx, 'pierce', hero);
    }
  } else if (skillId === 'nahan') {
    const guarded = hero.shieldHp > 0;
    ctx.battle.vfx.push({
      type: 'impact',
      skillId,
      x: target.x,
      y: target.y - 24,
      color: guarded ? '#66e4ff' : '#ffd580',
      t: 0,
      dur: 0.29
    });
    ctx.hit(hero, target, mult, { bonusMult: guarded ? 1 + effects.nahan.guardBonus : 1 });
    if (guarded) trigger(ctx, 'iron', hero);
    if (star === balance.maxStar) shield(hero, effects.nahan.shield, now + effects.nahan.duration);
  } else if (skillId === 'doksa') {
    ctx.battle.vfx.push({ type: 'impact', skillId, x: target.x, y: target.y - 24, color: '#b270ff', t: 0, dur: 0.34 });
    ctx.hit(hero, target, mult);
    addWound(
      target,
      hero.id,
      st.atk,
      star === balance.maxStar ? effects.doksa.maxStarStacks : effects.doksa.stacks,
      now
    );
    if (!target.dead) ctx.label(target.x, target.y - 52, '내상 ×' + target.wounds.length, '#b48dff', false);
  } else if (skillId === 'flash') {
    let reduced = false;
    for (let i = 0; i < effects.flash.hits && !target.dead; i++) {
      ctx.battle.vfx.push({
        type: 'slash',
        skillId,
        x: hero.x,
        y: hero.y - 30,
        tx: target.x,
        ty: target.y - 38 + i * 9,
        color: '#b6f3ff',
        t: 0,
        dur: 0.16 + i * 0.06
      });
      const crit = (chain && star === balance.maxStar) || ctx.battle.roll(effects.flash.crit);
      ctx.hit(hero, target, mult, { crit });
      reduced ||= crit;
    }
    if (reduced) hero.skillCd -= effects.flash.cooldownRefund;
  } else if (skillId === 'maehwa') {
    const targets = ctx.battle.enemies
      .filter((e) => !e.dead && !e.entering)
      .sort((a, b) => Math.hypot(a.x - hero.x, a.y - hero.y) - Math.hypot(b.x - hero.x, b.y - hero.y))
      .slice(0, balance.combat.maehwaTargets);
    let extraHit = false;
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
      const hitMult = mult * balance.combat.maehwaMult;
      ctx.hit(hero, t, hitMult, { crit: star >= balance.maxStar });
      if (chain && !t.dead) {
        extraHit = true;
        for (
          let i = 0;
          i < (star === balance.maxStar ? effects.maehwa.maxStarExtra : effects.maehwa.extra) && !t.dead;
          i++
        )
          ctx.hit(hero, t, hitMult, { secondary: true });
      }
    });
    if (extraHit) trigger(ctx, 'blossom', hero);
  }
  if (skillId !== 'maehwa' && ctx.battle.flurryUntil > now && !target.dead)
    ctx.hit(hero, target, mult, { secondary: true });
}

export function castUltimate(ctx: SkillContext, hero: RuntimeHero) {
  const st = ctx.battle.computeHeroStats(hero.id);
  const ultId = st.eq.ultimate;
  const alive = ctx.battle.enemies.filter((e) => !e.dead && !e.entering);
  if (hero.dead || hero.mp < 100 || !ultId || !alive.length) return false;

  hero.mp = 0;
  hero.ultAnim = 0.48;
  hero.atkAnim = 0;
  ctx.battle.vfx.push({
    id: ctx.battle.nextVfxId(),
    type: 'ult_stamp',
    skillId: ultId,
    label: booksData.find((b) => b.id === ultId)?.name ?? ultId,
    x: hero.x,
    y: hero.y - 58,
    color: heroesData[hero.id]?.color ?? '#FFBE43',
    t: 0,
    dur: 0.4
  });
  let ultimateBonus = 1;
  const star = ctx.getBooks()[ultId]?.star ?? 1;
  const mult = ctx.battle.getBookMult(ultId);
  const now = ctx.battle.battleTime;
  if (st.eq.internal === 'cheongmyeong' && ultId !== 'hoechun')
    ultimateBonus *= 1 + ctx.battle.getBookMult('cheongmyeong');

  if (ultId === 'pagap') {
    const target = alive.slice().sort((a, b) => b.def - a.def || a.x - b.x)[0];
    ctx.onSfx('crack');
    const targets = [target];
    if (star >= balance.maxStar) {
      targets.push(
        ...alive
          .filter((e) => e !== target && distance(e, target) <= effects.pagap.radius)
          .sort((a, b) => distance(a, target) - distance(b, target))
          .slice(0, effects.pagap.targets - 1)
      );
    }
    for (const victim of targets) {
      if (victim.dead) continue;
      armorBreak(victim, now, balance.combat.armorDuration + (star >= balance.maxStar ? effects.pagap.extension : 0));
      ctx.battle.vfx.push({
        type: 'impact',
        skillId: 'pagap',
        x: victim.x,
        y: victim.y - 18,
        color: '#FFBE43',
        t: 0,
        dur: 0.42
      });
      ctx.hit(hero, victim, mult, { bonusMult: ultimateBonus, crit: true });
      ctx.label(victim.x, victim.y - 54, '파갑! 방어 -60%', '#FFBE43', false);
    }
  } else if (ultId === 'chuhon') {
    const brokenList = alive.filter((e) => ctx.battle.isEnemyArmorBroken(e));
    const target = brokenList[0] ?? alive.slice().sort((a, b) => a.x - b.x)[0];
    const baseHits = booksData.find((b) => b.id === ultId)?.hits ?? 3;
    const { comboTriggered: isCombo, totalHits: hits } = resolveChuhonNeedleCombo({
      appliedAt: target.armorBreakAppliedAt,
      firstHitAt: ctx.battle.battleTime,
      sameTarget: true,
      duration: target.armorBreakDur,
      baseHits,
      extraHits: star === balance.maxStar ? effects.chuhon.maxStarExtra : effects.chuhon.extra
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
        bonusMult: ultimateBonus,
        crit: i === hits - 1,
        secondary: i >= baseHits,
        ignoreDefense: star === balance.maxStar && i === hits - 1,
        suppressWeak: i > 0
      });
    }
    if (isCombo) trigger(ctx, 'needle', hero);
  } else if (ultId === 'mancheon') {
    ctx.onSfx('dart');
    const victims = alive.map((e) => ({ e, stacks: e.wounds.length }));
    const first = victims.find((v) => v.stacks)?.e;
    for (const { e, stacks } of victims) {
      if (e.dead) continue;
      ctx.hit(hero, e, mult + effects.mancheon.perStack * stacks, { bonusMult: ultimateBonus });
      ctx.battle.vfx.push({
        type: 'dart',
        skillId: ultId,
        x: hero.x,
        y: hero.y - 24,
        tx: e.x,
        ty: e.y - 20,
        color: '#bc91ff',
        t: 0,
        dur: 0.32
      });
    }
    if (star < balance.maxStar) {
      for (const e of alive) e.wounds = [];
    } else if (first) {
      for (const e of alive
        .filter((e) => e !== first && !e.dead && distance(first, e) <= effects.mancheon.radius)
        .slice(0, effects.mancheon.targets))
        addWound(e, hero.id, st.atk, effects.mancheon.stacks, now);
    }
    if (first) trigger(ctx, 'rain', hero);
  } else if (ultId === 'cheonroe') {
    ctx.onSfx('crack');
    const stacks = (e: RuntimeEnemy) => Number(ctx.battle.isEnemyArmorBroken(e)) + Number(e.wounds.length > 0);
    const target = alive.sort((a, b) => stacks(b) - stacks(a) || distance(a, hero) - distance(b, hero))[0];
    const count = stacks(target);
    ctx.hit(hero, target, mult, { bonusMult: ultimateBonus * (1 + effects.cheonroe.perType * count) });
    ctx.battle.vfx.push({
      type: 'impact',
      skillId: ultId,
      x: target.x,
      y: target.y - 20,
      color: '#9beaff',
      t: 0,
      dur: 0.5
    });
    if (count) trigger(ctx, 'thunder', hero);
    if (star === balance.maxStar && target.dead) hero.mp = Math.min(100, hero.mp + effects.cheonroe.mpRefund);
  } else if (ultId === 'hoechun') {
    ctx.onSfx('heal');
    ctx.heal();
    const aliveH = ctx.battle.heroes.filter((h) => !h.dead);
    const lowest = aliveH.slice().sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    let enhanced = false;
    aliveH.forEach((h) => {
      const ratio = mult + (h === lowest ? balance.combat.healLowest : 0);
      const guarded = h.shieldHp > 0;
      const demon = hero !== h && h.demonUntil > now;
      const heal = Math.round(
        h.maxHp *
          ratio *
          ultimateBonus *
          (guarded ? 1 + effects.hoechun.guardBonus : 1) *
          (demon ? effects.cheonma.externalHeal : 1)
      );
      if (guarded && h.hp < h.maxHp) enhanced = true;
      if (star === balance.maxStar)
        h.regen = { source: hero.id, next: Math.round((now + 1) * 1000) / 1000, remaining: effects.hoechun.ticks };
      h.hp = Math.min(h.maxHp, h.hp + heal);
      ctx.battle.vfx.push({ type: 'lotus', skillId: 'hoechun', x: h.x, y: h.y, color: '#65CE75', t: 0, dur: 0.58 });
      ctx.label(h.x, h.y - 32, `+${heal}`, '#65CE75', h === lowest);
    });
    if (enhanced) trigger(ctx, 'lotus', hero);
  }
  return true;
}
