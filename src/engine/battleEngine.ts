import { addWound, armorBreak, shield, tickWounds } from './effects';
import { emptyCombos, comboTotal, type ComboKind } from './combos';
import heroesData from './party';
import booksData from '../data/books.json';
import stagesData from '../data/stages.json';
import balance, { effects } from '../data/balance.json';
import { ENEMY_DEFS, spawnEnemies, type EnemyKey } from './waves';
import { castExternal, castUltimate, type SkillContext } from './skills';
import { nearest as closest } from './targeting';
import { SkillOrder } from './skillOrder';
import { calcDamage, isArmorBreakActive } from './formulas';
import type { BookState, FormationType } from './types';

export interface RuntimeHero {
  id: number;
  name: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  mp: number;
  atkCd: number;
  skillCd: number;
  yujinStacks: number;
  jahaCasts: number;
  regen?: { source: number; next: number; remaining: number };
  reflectOwner?: number;
  shieldUntil: number;
  demonUntil: number;
  demonHits: number;
  swiftUntil: number;
  rallyStrikeUntil: number;
  guardUntil: number;
  shieldHp: number;
  hitFlash: number;
  atkAnim: number;
  atkTotal: number;
  ultAnim: number;
  walkPhase: number;
  facing: number;
  dead: boolean;
}

export interface RuntimeEnemy {
  uid: number;
  typeKey: EnemyKey;
  rowIdx: number; // 0:bandit, 1:archer, 2:boss, 3:shield
  name: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  aspd: number;
  range: number;
  size: number;
  ranged: boolean;
  shield: boolean;
  boss: boolean;
  atkCd: number;
  wounds: { source: number; atk: number }[];
  woundTick: number;
  woundUntil: number;
  armorBreakAppliedAt: number;
  armorBreakDur: number;
  hitFlash: number;
  atkAnim: number;
  walkPhase: number;
  facing: number;
  entering: boolean;
  slamNext: number;
  slamTelegraph: number;
  slamX: number;
  slamY: number;
  slamRadius: number;
  slamMult: number;
  dead: boolean;
}

export interface VfxItem {
  id?: number;
  type: 'slash' | 'dart' | 'impact' | 'lotus' | 'slam' | 'coin' | 'combo_link' | 'death_puff' | 'ult_stamp';
  x: number;
  y: number;
  tx?: number;
  ty?: number;
  r?: number;
  color: string;
  t: number;
  dur: number;
  skillId?: string;
  label?: string;
  enemyType?: EnemyKey;
  rowIdx?: number;
  size?: number;
}

export interface FloatItem {
  x: number;
  y: number;
  text: string;
  color: string;
  big: boolean;
  life: number;
  maxLife: number;
}

export interface BattleHooks {
  getTrain: () => { sword: number; hp: number; qi: number };
  getBooks: () => Record<string, BookState>;
  getFormation: () => FormationType;
  getQueue: () => number[];
  shiftQueue: (index: number) => void;
  getRepeat?: () => boolean;
  getAutoUlt: () => boolean;
  getTravelSeconds?: (stageId: number, nextWaveIdx: number) => number;

  onKillSilver: (amount: number) => void;
  onCombo: (kind: ComboKind, label: string) => void;
  onStageClear: (stageId: number, patrol: boolean) => void;
  onDefeat: (stageId: number, reason: string, tip: string) => void;
  onSfx: (name: 'slash' | 'crack' | 'dart' | 'heal' | 'combo' | 'slam') => void;
  onBanner: (text: string) => void;
}

export class BattleEngine {
  public width = 540;
  public height = 640;
  public stageId = 1;
  public combos = emptyCombos();
  get comboCount() {
    return comboTotal(this.combos);
  }
  public flurryUntil = 0;
  public hasteUntil = 0;
  private seed = 1;
  // Gameplay RNG is isolated from visual jitter, including in practice.
  public roll(chance: number) {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647 < chance;
  }
  public firstHit: number | null = null;
  public rearDamage = 0;
  public finished = false;
  private order = new SkillOrder();
  private remainder = 0;
  private tankId = heroesData.findIndex((h) => h.trait === 'iron_body');
  get waveCount() {
    return stagesData[this.stageId - 1].waves.length;
  }
  private combo(kind: ComboKind, label: string) {
    this.combos[kind]++;
    this.hooks.onCombo(kind, label);
  }

  public waveIdx = 0;
  public patrolMode = false;
  public battleTime = 0;
  public travelRemaining = 0;
  public travelDuration = 0;
  public travelTime = 0;
  public travelSegment = 0;
  get isTraveling() {
    return this.travelRemaining > 0;
  }
  get travelProgress() {
    if (this.travelDuration <= 0 || this.travelRemaining <= 0) return 0;
    return Math.max(0, Math.min(1, 1 - this.travelRemaining / this.travelDuration));
  }
  get roadProgress() {
    return this.travelSegment + this.travelProgress;
  }
  public rallyCd = 0;
  public rallyTimer = 0;
  public rallyTarget: { x: number; y: number } | null = null;
  public heroes: RuntimeHero[] = [];
  public enemies: RuntimeEnemy[] = [];
  public vfx: VfxItem[] = [];
  public floats: FloatItem[] = [];
  public stageDmg: number[] = [0, 0, 0, 0, 0];
  private missedCombo = false;
  private firstCasualty = '';
  private slamHits = 0;
  private defeatTip(timeout: boolean) {
    const holder = (id: string) => heroesData[this.hooks.getBooks()[id]?.holder]?.name;
    const opener = holder('pagap'),
      needle = holder('chuhon'),
      heal = holder('hoechun');
    if (timeout && this.missedCombo && opener && needle)
      return opener + '의 파갑권 다음에 ' + needle + '의 추혼침을 예약하세요.';
    if (this.firstDeadBeforeHeal && heal)
      return '회복 전 전투 불능 · ' + this.firstCasualty + ' / ' + heal + '의 회춘결을 먼저 예약하세요.';
    if (this.slamHits) return '강타에 ' + this.slamHits + '회 피격됐습니다. 예고 범위 밖을 눌러 집결하세요.';
    if (timeout)
      return (
        '남은 적 체력 ' +
        this.enemies.reduce((n, e) => n + e.hp, 0).toLocaleString() +
        ' · 검술과 비급 숙련을 높여 보세요.'
      );
    return '첫 전투 불능 · ' + this.firstCasualty + ' / 체력을 수련하거나 진법을 전환하세요.';
  }

  private healedOnce = false;
  private firstDeadBeforeHeal = false;
  private uidSeq = 1;
  private vfxSeq = 1;

  public nextVfxId() {
    return this.vfxSeq++;
  }

  constructor(private hooks: BattleHooks) {}

  public setBounds(w: number, h: number) {
    this.width = Math.max(320, w);
    this.height = Math.max(320, h);
  }

  public getHeroBooks(heroId: number) {
    const books = this.hooks.getBooks();
    const out: Record<string, string | null> = { external: null, internal: null, footwork: null, ultimate: null };
    for (const def of booksData) {
      const b = books[def.id];
      if (b?.owned && b.holder === heroId) out[def.category] = def.id;
    }
    return out;
  }

  public getBookMult(bookId: string): number {
    const def = booksData.find((b) => b.id === bookId);
    const st = this.hooks.getBooks()[bookId];
    if (!def || !st) return 1;
    return def.baseMult + (st.star - 1) * def.perStar;
  }

  public computeHeroStats(heroId: number) {
    const base = heroesData[heroId];
    const train = this.hooks.getTrain();
    const eq = this.getHeroBooks(heroId);
    const maxHp = Math.round(base.hp * (1 + balance.training.hp * train.hp));
    let atk = base.atk * (1 + balance.training.sword * train.sword);
    if (base.trait === 'iron_body') atk += maxHp * balance.combat.ironBody; // 백호 강골
    let def = base.def;
    let dmgReduce = 0;
    if (eq.internal === 'geumgang') {
      def = Math.round(def * balance.combat.geumgangDef);
      dmgReduce = this.getBookMult('geumgang');
    }
    const hero = this.heroes[heroId];
    const demon = eq.internal === 'cheonma' && hero?.demonUntil > this.battleTime;
    const swift = eq.footwork === 'chilsung' && hero?.swiftUntil > this.battleTime;
    if (eq.footwork === 'budong')
      dmgReduce += this.getBookMult('budong') + (hero?.guardUntil > this.battleTime ? effects.budong.guard : 0);
    if (demon) atk *= 1 + this.getBookMult('cheonma');
    const aspd = base.aspd * (1 + (demon ? effects.cheonma.attackSpeed : 0) + (swift ? effects.chilsung.speed : 0));
    const mpRate =
      base.mpRate *
      (1 + balance.training.qi * train.qi) *
      (eq.internal === 'cheongmyeong' ? 1 + this.getBookMult('cheongmyeong') : 1);
    let moveSpd = balance.combat.moveSpeed;
    if (eq.footwork === 'yuun') moveSpd *= 1 + this.getBookMult('yuun');
    if (swift) moveSpd *= 1 + effects.chilsung.speed;
    if (eq.footwork === 'heogong' && this.rallyTimer > 0) moveSpd *= effects.heogong.speed;
    const rangePx = base.range * balance.combat.rangeScale;
    return { maxHp, atk: Math.round(atk), def, dmgReduce, mpRate, aspd, range: rangePx, moveSpd, eq };
  }

  public getFormationPos(heroId: number) {
    const f = this.hooks.getFormation();
    const pts =
      f === 'front'
        ? [
            [0.24, 0.54],
            [0.27, 0.69],
            [0.37, 0.56],
            [0.14, 0.63],
            [0.16, 0.77]
          ]
        : [
            [0.28, 0.58],
            [0.22, 0.43],
            [0.33, 0.45],
            [0.18, 0.73],
            [0.28, 0.77]
          ];
    return { x: pts[heroId][0] * this.width, y: pts[heroId][1] * this.height };
  }

  public startStage(stageId: number, patrol = false) {
    if (!Number.isInteger(stageId) || !stagesData[stageId - 1]) throw new RangeError('관문 번호 오류');
    this.seed = 104729 * stageId;
    this.flurryUntil = 0;
    this.hasteUntil = 0;
    this.heroes = [];
    this.stageId = stageId;
    this.finished = false;
    this.rallyCd = 0;
    this.remainder = 0;
    this.combos = emptyCombos();
    this.firstHit = null;
    this.rearDamage = 0;
    this.order = new SkillOrder();
    this.vfx = [];
    this.floats = [];
    this.waveIdx = 0;
    this.patrolMode = patrol;
    this.battleTime = 0;
    this.travelRemaining = 0;
    this.travelDuration = 0;
    this.travelTime = 0;
    this.travelSegment = 0;
    this.vfxSeq = 1;
    this.rallyTarget = null;
    this.rallyTimer = 0;
    this.stageDmg = [0, 0, 0, 0, 0];
    this.missedCombo = false;
    this.healedOnce = false;
    this.firstDeadBeforeHeal = false;
    this.firstCasualty = '';
    this.slamHits = 0;

    this.heroes = heroesData.map((def) => {
      const st = this.computeHeroStats(def.id);
      const pos = this.getFormationPos(def.id);
      const opening: Record<string, number> | undefined = stagesData[stageId - 1].openingMp;
      const startMp = opening?.[st.eq.ultimate ?? ''] ?? balance.combat.startingMp;
      return {
        id: def.id,
        name: def.name,
        x: pos.x,
        y: pos.y,
        hp: st.maxHp,
        maxHp: st.maxHp,
        mp: startMp,
        atkCd: 0.3 + def.id * 0.1,
        skillCd: 1.5,
        yujinStacks: 0,
        jahaCasts: 0,
        shieldUntil: 0,
        swiftUntil: 0,
        demonUntil: 0,
        demonHits: 0,
        rallyStrikeUntil: 0,
        guardUntil: 0,
        shieldHp: 0,
        hitFlash: 0,
        atkAnim: 0,
        atkTotal: 0.24,
        ultAnim: 0,
        walkPhase: 0,
        facing: 1,
        dead: false
      };
    });
    this.spawnWave();
    this.applyAuras();
  }

  private applyAuras() {
    const books = this.hooks.getBooks();
    const aliveHolder = (id: string) => {
      const book = books[id];
      const hero = book?.owned && this.heroes[book.holder];
      return hero && !hero.dead ? hero : null;
    };
    const now = this.battleTime;
    if (aliveHolder('yuun') && (!now || (books.yuun.star === balance.maxStar && now % effects.yuun.interval === 0))) {
      this.hasteUntil = now + balance.combat.yuunTime;
    }
    if (
      aliveHolder('maehwa_step') &&
      books.maehwa_step.star === balance.maxStar &&
      now % effects.maehwa_step.interval === 0
    )
      this.flurryUntil = now + effects.maehwa_step.duration;
    if (now % effects.geumgang.interval === 0 && aliveHolder('geumgang')) {
      const living = this.heroes.filter((h) => !h.dead);
      const front =
        living.find((h) => h.id === this.tankId && this.hooks.getFormation() === 'front') ??
        living.reduce((a, b) => (a.x > b.x ? a : b));
      for (const hero of books.geumgang.star === balance.maxStar ? living : [front])
        shield(
          hero,
          effects.geumgang.shield,
          now + effects.geumgang.duration,
          books.geumgang.star === balance.maxStar ? books.geumgang.holder : undefined
        );
    }
  }

  public repositionFormation() {
    this.heroes.forEach((h) => {
      const p = this.getFormationPos(h.id);
      h.x = p.x;
      h.y = p.y;
    });
  }

  public triggerRally(x: number, y: number): boolean {
    if (this.isTraveling || this.rallyCd > 0) return false;
    this.rallyTarget = { x, y };
    const step = this.hooks.getBooks().heogong;
    const holder = this.heroes[step?.holder];
    if (holder && !holder.dead) {
      holder.rallyStrikeUntil = this.battleTime + effects.heogong.duration;
      const enemy = closest(
        holder,
        this.enemies.filter((e) => !e.entering)
      );
      if (step.star === balance.maxStar && enemy) armorBreak(enemy, this.battleTime, effects.heogong.armorDuration);
    }
    this.rallyTimer = balance.combat.rallyDuration;
    this.rallyCd = balance.combat.rallyCooldown;
    return true;
  }

  private spawnWave() {
    this.enemies = spawnEnemies(this, () => this.uidSeq++);
    for (const hero of this.heroes) {
      if (hero.dead || heroesData[hero.id].trait !== 'escort') continue;
      const { shield: ratio, duration } = balance.combat.escort;
      shield(hero, ratio, this.battleTime + duration);
    }
    if (this.waveIdx > 0) {
      this.heroes.forEach((h) => {
        if (!h.dead) {
          const heal = Math.round(h.maxHp * balance.combat.waveHeal);
          h.hp = Math.min(h.maxHp, h.hp + heal);
          this.spawnFloat(h.x, h.y - 34, `+${heal}`, '#7AF0A0', false);
        }
      });
    }
  }

  public isEnemyArmorBroken(e: RuntimeEnemy): boolean {
    return isArmorBreakActive(e.armorBreakAppliedAt, this.battleTime, e.armorBreakDur);
  }

  private spawnFloat(x: number, y: number, text: string, color: string, big: boolean) {
    this.floats.push({ x, y, text, color, big, life: 0.82, maxLife: 0.82 });
  }

  private applyDamageToEnemy(
    hero: RuntimeHero,
    target: RuntimeEnemy,
    mult: number,
    opts?: { bonusMult?: number; crit?: boolean; suppressWeak?: boolean; secondary?: boolean; ignoreDefense?: boolean }
  ) {
    if (hero.dead || target.dead || target.entering) return;
    const st = this.computeHeroStats(hero.id);
    const broken = this.isEnemyArmorBroken(target);
    let bonus = opts?.bonusMult ?? 1.0;
    let weakHit = false;
    if (heroesData[hero.id].trait === 'weak_spot' && broken) {
      bonus *= balance.combat.weakSpot;
      weakHit = true;
    }
    const books = this.hooks.getBooks();
    const direct = !opts?.secondary;
    const critical = opts?.crit || (st.eq.footwork === 'chilsung' && this.roll(this.getBookMult('chilsung')));
    if (critical) bonus *= balance.combat.crit;
    if (direct && st.eq.footwork === 'heogong' && hero.rallyStrikeUntil > this.battleTime) {
      bonus *= 1 + this.getBookMult('heogong');
      hero.rallyStrikeUntil = 0;
    }
    const dmg = calcDamage({
      atk: st.atk,
      mult,
      def: opts?.ignoreDefense ? 0 : target.def,
      armorBroken: broken,
      bonusMult: bonus
    });
    const actual = this.deal(hero, target, dmg, critical, weakHit, opts?.suppressWeak);
    if (!direct) return;
    if (st.eq.footwork === 'chilsung' && target.wounds.length) {
      hero.swiftUntil = Math.max(hero.swiftUntil, this.battleTime + effects.chilsung.duration);
      if (critical && books.chilsung.star === balance.maxStar)
        target.woundUntil = Math.min(
          this.battleTime + effects.chilsung.cap,
          target.woundUntil + effects.chilsung.extend
        );
    }
    if (st.eq.internal === 'hanbing' && this.roll(this.getBookMult('hanbing'))) {
      addWound(target, hero.id, st.atk, 1, this.battleTime);
    }
    if (st.eq.internal === 'cheongmyeong' && books.cheongmyeong.star === balance.maxStar && broken && target.dead)
      hero.mp = Math.min(100, hero.mp + effects.cheongmyeong.mpRefund);
    if (st.eq.internal === 'cheonma') {
      if (hero.demonUntil > this.battleTime) {
        hero.hp = Math.min(hero.maxHp, hero.hp + Math.round(actual * effects.cheonma.lifeSteal));
        if (books.cheonma.star === balance.maxStar) {
          const nearby = this.enemies.filter(
            (e) =>
              e !== target &&
              !e.dead &&
              !e.entering &&
              Math.hypot(e.x - target.x, e.y - target.y) <= effects.cheonma.radius
          );
          for (const other of nearby.slice(0, effects.cheonma.targets))
            this.deal(hero, other, Math.max(1, Math.floor(actual * effects.cheonma.splash)));
        }
      } else if (
        ++hero.demonHits >=
        (books.cheonma.star === balance.maxStar ? effects.cheonma.maxStarHits : effects.cheonma.hits)
      ) {
        hero.demonHits = 0;
        hero.demonUntil = this.battleTime + effects.cheonma.duration;
        this.spawnFloat(hero.x, hero.y - 45, '마인화', '#ff92ca', true);
      }
    }
  }

  private deal(
    hero: RuntimeHero,
    target: RuntimeEnemy,
    dmg: number,
    critical = false,
    weakHit = false,
    suppressWeak = false
  ) {
    if (target.dead || dmg <= 0) return 0;
    const actual = Math.min(dmg, target.hp);
    this.firstHit ??= this.battleTime;
    if (target.ranged) this.rearDamage += actual;
    target.hp -= actual;
    target.hitFlash = 0.15;
    this.stageDmg[hero.id] += actual;

    this.spawnFloat(
      target.x + (Math.random() - 0.5) * 16,
      target.y - 34,
      `${dmg.toLocaleString()}${critical || weakHit ? '!' : ''}`,
      weakHit ? '#FF8B7A' : critical ? '#FFCB66' : '#FFF8D8',
      Boolean(critical || weakHit)
    );
    if (weakHit && !suppressWeak) {
      this.spawnFloat(target.x, target.y - 54, '약점 간파!', '#FFD479', false);
    }
    if (target.hp <= 0) {
      target.hp = 0;
      target.dead = true;
      if (balance.killSilver) this.hooks.onKillSilver(balance.killSilver);
      this.vfx.push({
        id: this.nextVfxId(),
        type: 'death_puff',
        x: target.x,
        y: target.y,
        color: '#FFF3D1',
        t: 0,
        dur: 0.38,
        enemyType: target.typeKey,
        rowIdx: target.rowIdx,
        size: target.size
      });
    }
    return actual;
  }

  private readonly skills: SkillContext = {
    battle: this,
    getBooks: () => this.hooks.getBooks(),
    onSfx: (name) => this.hooks.onSfx(name),
    combo: (kind, label) => this.combo(kind, label),
    hit: (hero, target, mult, opts) => this.applyDamageToEnemy(hero, target, mult, opts),
    label: (...args) => this.spawnFloat(...args),
    miss: () => {
      this.missedCombo = true;
    },
    heal: () => {
      this.healedOnce = true;
    }
  };

  private damageHero(hero: RuntimeHero, attacker: RuntimeEnemy, slam = false) {
    if (hero.dead) return;
    const st = this.computeHeroStats(hero.id);
    if (!slam && st.eq.footwork === 'maehwa_step' && this.roll(this.getBookMult('maehwa_step'))) {
      this.flurryUntil = this.battleTime + effects.maehwa_step.duration;
      this.spawnFloat(hero.x, hero.y - 42, '회피 · 연격', '#8cf5d2', false);
      return;
    }
    if (slam && st.eq.footwork === 'budong' && this.hooks.getBooks().budong.star === balance.maxStar)
      hero.guardUntil = this.battleTime + effects.budong.duration;
    const rawAtk = attacker.atk * (slam ? attacker.slamMult : 1);
    let dmg = Math.max(1, Math.round(rawAtk * (100 / (100 + st.def)) * (1 - st.dmgReduce)));
    if (hero.shieldHp > 0) {
      const abs = Math.min(hero.shieldHp, dmg);
      hero.shieldHp -= abs;
      dmg -= abs;
      if (hero.reflectOwner !== undefined)
        this.deal(this.heroes[hero.reflectOwner], attacker, Math.floor(abs * effects.geumgang.reflect));
    }
    hero.hp -= dmg;
    hero.hitFlash = 0.14;
    if (hero.hp <= 0) {
      hero.hp = 0;
      hero.dead = true;
      this.firstCasualty ||= hero.name;
      if (!this.healedOnce) this.firstDeadBeforeHeal = true;
      this.spawnFloat(hero.x, hero.y - 30, '전투 불능', '#FF847A', false);
    }
  }

  public step(dt: number, rawDt: number) {
    if (this.finished || !Number.isFinite(dt) || dt <= 0) return;
    const tick = balance.combat.tickMs;
    this.remainder += dt * 1e6;
    while (this.remainder + 1e-6 >= tick * 1000 && !this.finished) {
      this.remainder -= tick * 1000;
      this.tick(tick / 1000, ((rawDt / dt) * tick) / 1000);
    }
  }
  private tick(dt: number, rawDt: number) {
    this.vfx.forEach((v) => {
      v.t += dt;
    });
    this.vfx = this.vfx.filter((v) => v.t < v.dur);
    this.floats.forEach((f) => {
      f.life -= rawDt;
    });
    this.floats = this.floats.filter((f) => f.life > 0);

    const aliveH = this.heroes.filter((h) => !h.dead);
    const aliveE = this.enemies.filter((e) => !e.dead);
    if (!aliveH.length) {
      const tip = this.defeatTip(false);
      this.finished = true;
      this.hooks.onDefeat(this.stageId, '전원 전투 불능', tip);
      return;
    }
    if (!aliveE.length) {
      if (this.waveIdx + 1 < this.waveCount) {
        if (this.travelRemaining <= 0) {
          const travelSec = Math.max(0, this.hooks.getTravelSeconds?.(this.stageId, this.waveIdx + 1) ?? 0);
          if (travelSec <= 0) {
            this.travelSegment++;
            this.waveIdx++;
            this.spawnWave();
            return;
          }
          this.travelDuration = travelSec;
          this.travelRemaining = travelSec;
        }
        const used = Math.min(this.travelRemaining, dt);
        this.travelRemaining = Math.max(0, Math.round((this.travelRemaining - used) * 1000) / 1000);
        this.travelTime = Math.round((this.travelTime + used) * 1000) / 1000;
        if (this.travelRemaining <= 0) {
          this.travelDuration = 0;
          this.travelSegment++;
          this.waveIdx++;
          this.spawnWave();
        }
      } else {
        this.finished = true;
        this.hooks.onStageClear(this.stageId, this.patrolMode);
      }
      return;
    }

    this.battleTime = Math.round((this.battleTime + dt) * 1000) / 1000;
    for (const hero of aliveH) if (hero.shieldUntil <= this.battleTime) hero.shieldHp = 0;
    if (Number.isInteger(this.battleTime)) this.applyAuras();
    if (this.rallyCd > 0) this.rallyCd = Math.max(0, this.rallyCd - dt);
    if (this.rallyTimer > 0) {
      this.rallyTimer = Math.max(0, this.rallyTimer - dt);
      if (this.rallyTimer === 0) this.rallyTarget = null;
    }

    const stg = stagesData.find((s) => s.id === this.stageId)!;
    if (stg.timeLimit > 0 && aliveE.some((e) => e.boss) && this.battleTime >= stg.timeLimit) {
      const tip = this.defeatTip(true);
      this.finished = true;
      this.hooks.onDefeat(this.stageId, '제한 시간 초과', tip);
      return;
    }

    for (const e of aliveE) {
      const tick = tickWounds(e, this.battleTime);
      if (tick) {
        let fraction = 0;
        for (const [id, atk] of tick) {
          fraction += atk * effects.wound.tickPercent;
          this.deal(this.heroes[id], e, Math.floor(fraction / 100));
          fraction %= 100;
        }
        if (e.dead) continue;
      }
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.atkAnim > 0) e.atkAnim = Math.max(0, e.atkAnim - dt);
      if (e.boss && !e.entering) {
        if (e.slamTelegraph > 0) {
          e.slamTelegraph -= dt;
          if (e.slamTelegraph <= 0) {
            this.hooks.onSfx('slam');
            this.vfx.push({ type: 'slam', x: e.slamX, y: e.slamY, r: e.slamRadius, color: '#E85648', t: 0, dur: 0.4 });
            aliveH.forEach((h) => {
              if (Math.hypot(h.x - e.slamX, h.y - e.slamY) <= e.slamRadius) {
                if (!h.dead) this.slamHits++;
                this.damageHero(h, e, true);
              }
            });
            e.slamNext = this.battleTime + (ENEMY_DEFS[e.typeKey].slamInterval ?? 8);
          }
        } else if (this.battleTime >= e.slamNext) {
          const focus = closest(e, aliveH);
          if (!focus) continue;
          e.slamX = focus.x;
          e.slamY = focus.y;
          e.slamTelegraph = ENEMY_DEFS[e.typeKey].slamTelegraph ?? 1.5;
          this.hooks.onBanner('보스 강타 예고! 빈 곳을 눌러 집결 회피');
        }
      }
    }

    for (const h of aliveH) {
      if (h.dead) continue;
      const st = this.computeHeroStats(h.id);
      if (st.maxHp !== h.maxHp) {
        const diff = st.maxHp - h.maxHp;
        h.maxHp = st.maxHp;
        if (diff > 0) h.hp = Math.min(h.maxHp, h.hp + diff);
      }
      const regen = h.regen;
      if (regen && regen.next <= this.battleTime) {
        const external = h.id !== regen.source && h.demonUntil > this.battleTime;
        const amount = Math.round(h.maxHp * effects.hoechun.regen * (external ? effects.cheonma.externalHeal : 1));
        h.hp = Math.min(h.maxHp, h.hp + amount);
        regen.next += 1;
        if (--regen.remaining === 0) h.regen = undefined;
      }
      if (h.hitFlash > 0) h.hitFlash = Math.max(0, h.hitFlash - dt);
      if (h.atkAnim > 0) h.atkAnim = Math.max(0, h.atkAnim - dt);
      if (h.ultAnim > 0) h.ultAnim = Math.max(0, h.ultAnim - dt);
      if (st.eq.ultimate) h.mp = Math.min(100, h.mp + st.mpRate * dt);

      const nearest =
        closest(
          h,
          aliveE.filter((e) => !e.entering)
        ) ?? closest(h, aliveE);
      let moved = false;
      if (this.rallyTarget && this.rallyTimer > 0) {
        const gx = Math.max(36, Math.min(this.width - 36, this.rallyTarget.x + ((h.id % 3) - 1) * 32));
        const gy = Math.max(104, Math.min(this.height - 64, this.rallyTarget.y + (Math.floor(h.id / 3) - 0.5) * 32));
        const d = Math.hypot(gx - h.x, gy - h.y);
        if (d > 6) {
          h.facing = gx >= h.x ? 1 : -1;
          h.x += ((gx - h.x) / d) * Math.min(d, st.moveSpd * 1.5 * dt);
          h.y += ((gy - h.y) / d) * Math.min(d, st.moveSpd * 1.5 * dt);
          moved = true;
        }
      } else if (nearest) {
        const goalX = Math.max(36, Math.min(this.width - 36, nearest.x));
        const goalY = Math.max(92, Math.min(this.height - 48, nearest.y));
        const d = Math.hypot(goalX - h.x, goalY - h.y);
        h.facing = goalX >= h.x ? 1 : -1;
        if (d > st.range) {
          h.x += ((goalX - h.x) / d) * Math.min(d - st.range + 2, st.moveSpd * dt);
          h.y += ((goalY - h.y) / d) * Math.min(d - st.range + 2, st.moveSpd * dt);
          moved = true;
        }
      }
      h.walkPhase = moved ? h.walkPhase + dt * 9.5 : 0;

      const aspdMult = this.hasteUntil > this.battleTime ? balance.combat.yuunAspd : 1.0;
      h.atkCd -= dt * aspdMult;
      h.skillCd -= dt;
      if (nearest && !nearest.entering && Math.hypot(nearest.x - h.x, nearest.y - h.y) <= st.range + 18) {
        if (st.eq.external && h.skillCd <= 0) {
          castExternal(this.skills, h, nearest);
          h.atkCd = 0.65 / st.aspd;
        } else if (h.atkCd <= 0) {
          h.atkCd = 1.0 / st.aspd;
          h.atkAnim = 0.22;
          h.atkTotal = 0.22;
          if (h.id < 3) this.hooks.onSfx('slash');
          this.vfx.push({
            type: h.id >= 3 ? 'dart' : 'slash',
            x: h.x + 12 * h.facing,
            y: h.y - 16,
            tx: nearest.x,
            ty: nearest.y - 16,
            color: h.id >= 3 ? '#FF8070' : '#FFF4C8',
            t: 0,
            dur: 0.18
          });
          this.applyDamageToEnemy(h, nearest, 1.0);
          if (this.flurryUntil > this.battleTime) this.applyDamageToEnemy(h, nearest, 1, { secondary: true });
        }
      }
    }

    const q = this.hooks.getQueue();
    if (aliveE.some((e) => !e.dead && !e.entering)) {
      const repeat = this.hooks.getRepeat?.() ?? false;
      const slot = this.order.next(
        q,
        repeat,
        (id) => !!this.heroes[id] && !this.heroes[id].dead && !!this.getHeroBooks(id).ultimate
      );
      if (slot && this.heroes[slot.id].mp >= 100) {
        if (castUltimate(this.skills, this.heroes[slot.id])) {
          if (repeat) this.order.advance(slot.index);
          else this.hooks.shiftQueue(slot.index);
        }
      } else if (this.hooks.getAutoUlt()) {
        // Unreserved support skills can fire without disturbing the planned sequence.
        const ready = aliveH.find(
          (h) => !h.dead && !q.includes(h.id) && h.mp >= 100 && this.getHeroBooks(h.id).ultimate
        );
        if (ready) castUltimate(this.skills, ready);
      }
    }

    const formation = this.hooks.getFormation();
    for (const e of aliveE) {
      if (e.dead || e.slamTelegraph > 0) continue;
      let target: RuntimeHero | null = null;
      if (formation === 'front' && !this.heroes[this.tankId].dead) {
        const dTank = Math.hypot(this.heroes[this.tankId].x - e.x, this.heroes[this.tankId].y - e.y);
        if (dTank < 210 || !e.ranged) target = this.heroes[this.tankId];
      }
      if (!target) {
        target = closest(e, aliveH) ?? null;
      }
      if (!target) continue;

      const insideArena = e.x <= this.width - 28 && e.x >= 28 && e.y >= 88 && e.y <= this.height - 36;
      if (insideArena) e.entering = false;

      const d = Math.hypot(target.x - e.x, target.y - e.y);
      e.facing = target.x <= e.x ? -1 : 1;

      if (e.entering || d > e.range) {
        const baseSpd = (e.boss ? 56 : 74) * (e.wounds.length ? effects.wound.moveSpeed : 1);
        const spd = e.entering ? baseSpd * 1.45 : baseSpd;
        const stepDist = e.entering ? spd * dt : Math.min(d - e.range + 2, spd * dt);
        e.x += ((target.x - e.x) / Math.max(1, d)) * stepDist;
        e.y += ((target.y - e.y) / Math.max(1, d)) * stepDist;
        e.walkPhase += dt * 8.5;

        for (const other of aliveE) {
          if (other.dead || other === e) continue;
          const ox = e.x - other.x;
          const oy = e.y - other.y;
          const od = Math.hypot(ox, oy);
          const minDist = 30 * Math.max(e.size, other.size);
          if (od > 0.1 && od < minDist) {
            const push = (minDist - od) * 2.2 * dt;
            e.x += (ox / od) * push;
            e.y += (oy / od) * push;
          }
        }
      } else {
        e.walkPhase = 0;
        const ice = this.hooks.getBooks().hanbing;
        const chilled =
          ice?.star === balance.maxStar &&
          ice.holder >= 0 &&
          !this.heroes[ice.holder].dead &&
          e.wounds.length >= effects.hanbing.stacks;
        e.atkCd -= dt * (chilled ? 1 - effects.hanbing.attackSlow : 1);
        if (e.atkCd <= 0) {
          e.atkCd = 1.0 / e.aspd;
          e.atkAnim = 0.18;
          if (e.ranged) {
            this.vfx.push({
              type: 'dart',
              x: e.x - 10,
              y: e.y - 16,
              tx: target.x,
              ty: target.y - 16,
              color: '#A36B42',
              t: 0,
              dur: 0.2
            });
          }
          this.damageHero(target, e);
        }
      }
    }
  }
}
