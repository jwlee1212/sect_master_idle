import heroesData from '../data/heroes.json';
import booksData from '../data/books.json';
import stagesData from '../data/stages.json';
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
  yuunBuff: number;
  shieldUsed: boolean;
  shieldHp: number;
  hitFlash: number;
  atkAnim: number;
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
  type: 'slash' | 'dart' | 'impact' | 'lotus' | 'slam' | 'coin';
  x: number;
  y: number;
  tx?: number;
  ty?: number;
  r?: number;
  color: string;
  t: number;
  dur: number;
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

type EnemyKey = 'bandit' | 'shield' | 'archer' | 'boss15' | 'boss110';

const ENEMY_DEFS: Record<
  EnemyKey,
  {
    name: string;
    rowIdx: number;
    hp: number;
    atk: number;
    def: number;
    aspd: number;
    range: number;
    size: number;
    ranged: boolean;
    shield: boolean;
    boss: boolean;
    slamFirst?: number;
    slamInterval?: number;
    slamTelegraph?: number;
    slamMult?: number;
    slamRadius?: number;
  }
> = {
  bandit: { name: '산적 졸개', rowIdx: 0, hp: 260, atk: 22, def: 15, aspd: 0.8, range: 58, size: 1.0, ranged: false, shield: false, boss: false },
  shield: { name: '방패병', rowIdx: 3, hp: 520, atk: 20, def: 150, aspd: 0.7, range: 56, size: 1.08, ranged: false, shield: true, boss: false },
  archer: { name: '산적 궁수', rowIdx: 1, hp: 220, atk: 34, def: 10, aspd: 0.9, range: 190, size: 0.96, ranged: true, shield: false, boss: false },
  boss15: { name: '산적 두목', rowIdx: 2, hp: 2200, atk: 48, def: 45, aspd: 0.8, range: 74, size: 1.38, ranged: false, shield: false, boss: true, slamFirst: 8, slamInterval: 8, slamTelegraph: 1.5, slamMult: 1.8, slamRadius: 84 },
  boss110: { name: '산채주', rowIdx: 2, hp: 4800, atk: 65, def: 140, aspd: 0.75, range: 80, size: 1.48, ranged: false, shield: true, boss: true, slamFirst: 8, slamInterval: 10, slamTelegraph: 2.0, slamMult: 2.2, slamRadius: 102 }
};

const STAGE_WAVES: Record<number, EnemyKey[][]> = {
  1: [['bandit', 'bandit', 'bandit'], ['bandit', 'bandit', 'bandit', 'bandit'], ['bandit', 'bandit', 'bandit', 'bandit']],
  2: [['bandit', 'bandit', 'bandit'], ['bandit', 'bandit', 'bandit', 'bandit'], ['bandit', 'bandit', 'bandit', 'bandit']],
  3: [['bandit', 'bandit', 'bandit'], ['shield', 'bandit', 'bandit'], ['shield', 'shield', 'bandit', 'bandit']],
  4: [['bandit', 'bandit', 'bandit', 'bandit'], ['archer', 'archer', 'bandit', 'bandit'], ['shield', 'archer', 'archer', 'bandit']],
  5: [['bandit', 'bandit', 'bandit', 'bandit'], ['shield', 'archer', 'bandit', 'bandit'], ['boss15', 'bandit', 'bandit']],
  6: [['shield', 'bandit', 'bandit', 'bandit'], ['shield', 'archer', 'archer', 'bandit'], ['shield', 'shield', 'archer', 'bandit']],
  7: [['shield', 'bandit', 'bandit', 'bandit'], ['shield', 'shield', 'bandit', 'bandit'], ['shield', 'shield', 'archer', 'bandit', 'bandit']],
  8: [['archer', 'archer', 'bandit', 'bandit'], ['shield', 'archer', 'archer', 'archer'], ['shield', 'archer', 'archer', 'archer', 'archer']],
  9: [['shield', 'shield', 'archer', 'archer'], ['shield', 'shield', 'archer', 'archer', 'bandit'], ['shield', 'shield', 'shield', 'archer', 'archer', 'archer']],
  10: [['shield', 'shield', 'archer', 'archer'], ['shield', 'shield', 'archer', 'archer', 'bandit'], ['boss110', 'archer', 'archer']]
};

export interface BattleHooks {
  getTrain: () => { sword: number; hp: number; qi: number };
  getBooks: () => Record<string, BookState>;
  getFormation: () => FormationType;
  getQueue: () => number[];
  shiftQueue: () => void;
  getAutoUlt: () => boolean;
  getAutoStage: () => boolean;
  onKillSilver: (amount: number) => void;
  onCombo: (kind: 'needle' | 'pierce', label: string) => void;
  onStageClear: (stageId: number, patrol: boolean) => void;
  onDefeat: (stageId: number, reason: string, tip: string) => void;
  onSfx: (name: 'slash' | 'crack' | 'dart' | 'heal' | 'combo' | 'slam') => void;
  onBanner: (text: string) => void;
}

export class BattleEngine {
  public width = 540;
  public height = 640;
  public stageId = 3;
  public waveIdx = 0;
  public patrolMode = false;
  public battleTime = 0;
  public mentorBuffTimer = 0;
  public rallyCd = 0;
  public rallyTimer = 0;
  public rallyTarget: { x: number; y: number } | null = null;
  public heroes: RuntimeHero[] = [];
  public enemies: RuntimeEnemy[] = [];
  public vfx: VfxItem[] = [];
  public floats: FloatItem[] = [];
  public stageDmg: number[] = [0, 0, 0, 0, 0];
  private missedCombo = false;
  private healedOnce = false;
  private firstDeadBeforeHeal = false;
  private uidSeq = 1;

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
    const maxHp = Math.round(base.hp * (1 + 0.05 * train.hp));
    let atk = base.atk * (1 + 0.05 * train.sword);
    if (heroId === 2) atk += maxHp * 0.03; // 백호 강골
    let def = base.def;
    let dmgReduce = 0;
    if (eq.internal === 'geumgang') {
      def = Math.round(def * 1.4);
      dmgReduce = this.getBookMult('geumgang');
    }
    const mpRate = base.mpRate * (1 + 0.03 * train.qi);
    let moveSpd = 104;
    if (eq.footwork === 'yuun') moveSpd *= 1 + this.getBookMult('yuun');
    const rangePx = base.range * 44;
    return { maxHp, atk: Math.round(atk), def, dmgReduce, mpRate, aspd: base.aspd, range: rangePx, moveSpd, eq };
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
    this.stageId = Math.max(1, Math.min(10, stageId));
    this.waveIdx = 0;
    this.patrolMode = patrol;
    this.battleTime = 0;
    this.mentorBuffTimer = 0;
    this.rallyTarget = null;
    this.rallyTimer = 0;
    this.stageDmg = [0, 0, 0, 0, 0];
    this.missedCombo = false;
    this.healedOnce = false;
    this.firstDeadBeforeHeal = false;

    this.heroes = heroesData.map((def) => {
      const st = this.computeHeroStats(def.id);
      const pos = this.getFormationPos(def.id);
      const startMp = this.stageId === 3 && (def.id === 2 || def.id === 3) ? 65 : 25;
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
        yuunBuff: st.eq.footwork === 'yuun' ? 3.0 : 0,
        shieldUsed: false,
        shieldHp: 0,
        hitFlash: 0,
        atkAnim: 0,
        walkPhase: 0,
        facing: 1,
        dead: false
      };
    });
    this.spawnWave();
  }

  public repositionFormation() {
    this.heroes.forEach((h) => {
      const p = this.getFormationPos(h.id);
      h.x = p.x;
      h.y = p.y;
    });
  }

  public triggerRally(x: number, y: number): boolean {
    if (this.rallyCd > 0) return false;
    this.rallyTarget = { x, y };
    this.rallyTimer = 1.6;
    this.rallyCd = 3.0;
    return true;
  }

  private spawnWave() {
    const stg = stagesData.find((s) => s.id === this.stageId) ?? stagesData[0];
    const waveDef = STAGE_WAVES[this.stageId][this.waveIdx];
    const padX = 52;
    const padY = 44;

    this.enemies = waveDef.map((typeKey, idx) => {
      const def = ENEMY_DEFS[typeKey];
      const sc = def.boss ? 1.0 : stg.scale;
      const frac = waveDef.length <= 1 ? 0.5 : idx / (waveDef.length - 1);

      let ex = this.width + padX + idx * 36;
      let ey = this.height * (0.28 + frac * 0.44);

      if (def.boss) {
        // 보스는 우측 외곽 중앙에서 묵직하게 진입
        ex = this.width + padX + 34;
        ey = this.height * 0.52;
      } else if (this.waveIdx === 1) {
        // 2웨이브: 우측 + 상단/하단 외곽에서 사방 진입
        const lane = idx % 3;
        if (lane === 0) {
          ex = this.width + padX + Math.floor(idx / 3) * 44;
          ey = this.height * (0.36 + (idx % 2) * 0.28);
        } else if (lane === 1) {
          ex = this.width * (0.58 + (idx % 3) * 0.12);
          ey = -padY - Math.floor(idx / 3) * 32;
        } else {
          ex = this.width * (0.56 + (idx % 3) * 0.12);
          ey = this.height + padY + Math.floor(idx / 3) * 32;
        }
      } else if (this.waveIdx === 2) {
        // 3웨이브: 방패병 선두 진입, 궁수는 우측 상/하 외곽에서 후속 진입
        if (def.shield) {
          ex = this.width + padX + idx * 24;
          ey = this.height * (0.34 + frac * 0.34);
        } else if (def.ranged) {
          ex = this.width + padX + 76 + idx * 28;
          ey = idx % 2 === 0 ? this.height * 0.24 : this.height * 0.78;
        } else {
          ex = this.width + padX + 42 + idx * 30;
          ey = this.height * (0.26 + frac * 0.48);
        }
      } else {
        // 1웨이브: 우측 외곽에서 시차를 두고 달려 들어옴
        ex = this.width + padX + idx * 34;
        ey = this.height * (0.3 + frac * 0.42);
      }

      return {
        uid: this.uidSeq++,
        typeKey,
        rowIdx: def.rowIdx,
        name: def.name,
        x: ex,
        y: ey,
        hp: Math.round(def.hp * sc),
        maxHp: Math.round(def.hp * sc),
        atk: Math.round(def.atk * sc),
        def: def.def,
        aspd: def.aspd,
        range: def.range,
        size: def.size,
        ranged: def.ranged,
        shield: def.shield,
        boss: def.boss,
        atkCd: 0.7 + idx * 0.14,
        armorBreakAppliedAt: -999,
        armorBreakDur: 5.0,
        hitFlash: 0,
        atkAnim: 0,
        walkPhase: idx * 0.7,
        facing: -1,
        entering: true,
        slamNext: def.boss ? this.battleTime + (def.slamFirst ?? 8) : 9999,
        slamTelegraph: 0,
        slamX: 0,
        slamY: 0,
        slamRadius: def.slamRadius ?? 90,
        slamMult: def.slamMult ?? 2.0,
        dead: false
      };
    });

    if (this.waveIdx > 0) {
      this.heroes.forEach((h) => {
        if (!h.dead) {
          const heal = Math.round(h.maxHp * 0.2);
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

  private applyDamageToEnemy(hero: RuntimeHero, target: RuntimeEnemy, mult: number, opts?: { bonusMult?: number; crit?: boolean; suppressWeak?: boolean }) {
    if (target.dead) return;
    const st = this.computeHeroStats(hero.id);
    const broken = this.isEnemyArmorBroken(target);
    let bonus = opts?.bonusMult ?? 1.0;
    let weakHit = false;
    if (hero.id === 3 && broken) {
      bonus *= 1.3;
      weakHit = true;
    }
    if (opts?.crit) bonus *= 1.5;
    const dmg = calcDamage({ atk: st.atk, mult, def: target.def, armorBroken: broken, bonusMult: bonus });
    target.hp -= dmg;
    target.hitFlash = 0.15;
    this.stageDmg[hero.id] += dmg;

    this.spawnFloat(
      target.x + (Math.random() - 0.5) * 16,
      target.y - 34,
      `${dmg.toLocaleString()}${opts?.crit || weakHit ? '!' : ''}`,
      weakHit ? '#FF8B7A' : opts?.crit ? '#FFCB66' : '#FFF8D8',
      Boolean(opts?.crit || weakHit)
    );
    if (weakHit && !opts?.suppressWeak) {
      this.spawnFloat(target.x, target.y - 54, '약점 간파!', '#FFD479', false);
    }
    if (target.hp <= 0) {
      target.hp = 0;
      target.dead = true;
      this.hooks.onKillSilver(6);
      this.vfx.push({ type: 'coin', x: target.x, y: target.y - 14, color: '#FFCB66', t: 0, dur: 0.55 });
    }
  }

  private castHeroExternal(hero: RuntimeHero, target: RuntimeEnemy) {
    const st = this.computeHeroStats(hero.id);
    const skillId = st.eq.external;
    if (!skillId) return;
    const def = booksData.find((b) => b.id === skillId)!;
    const books = this.hooks.getBooks();
    const star = books[skillId]?.star ?? 1;
    let mult = this.getBookMult(skillId);
    if (hero.id === 1) {
      hero.yujinStacks = Math.min(5, hero.yujinStacks + 1);
      mult *= 1 + 0.1 * hero.yujinStacks;
    }
    if (st.eq.internal === 'jaha') {
      mult *= 1 + this.getBookMult('jaha');
      hero.mp = Math.min(100, hero.mp + 6 + ((books.jaha?.star ?? 1) - 1));
    }

    hero.skillCd = def.cooldown * (st.eq.internal === 'jaha' && (books.jaha?.star ?? 1) >= 5 ? 0.9 : 1.0);
    hero.atkAnim = 0.24;
    this.hooks.onSfx('slash');

    if (skillId === 'samjae') {
      const broken = this.isEnemyArmorBroken(target);
      this.vfx.push({ type: 'slash', x: hero.x + 14 * hero.facing, y: hero.y - 18, tx: target.x, ty: target.y - 18, color: '#3CE6C8', t: 0, dur: 0.28 });
      this.applyDamageToEnemy(hero, target, mult);
      const extra = (star >= 5 ? 1 : 0) + (broken ? 1 : 0);
      if (extra > 0) {
        const behind = this.enemies
          .filter((e) => !e.dead && !e.entering && e !== target && e.x >= target.x - 10)
          .sort((a, b) => a.x - b.x)
          .slice(0, extra);
        behind.forEach((b) => {
          this.vfx.push({ type: 'slash', x: target.x, y: target.y - 18, tx: b.x, ty: b.y - 18, color: '#8CFFEE', t: 0, dur: 0.28 });
          this.applyDamageToEnemy(hero, b, mult * 0.75, { crit: true });
        });
        if (broken && behind.length > 0) {
          this.hooks.onSfx('combo');
          this.hooks.onCombo('pierce', '합공! 방패 너머 한 수');
        }
      }
    } else if (skillId === 'maehwa') {
      const targets = this.enemies
        .filter((e) => !e.dead && !e.entering)
        .sort((a, b) => Math.hypot(a.x - hero.x, a.y - hero.y) - Math.hypot(b.x - hero.x, b.y - hero.y))
        .slice(0, 3);
      targets.forEach((t) => {
        this.vfx.push({ type: 'slash', x: hero.x + 14 * hero.facing, y: hero.y - 18, tx: t.x, ty: t.y - 18, color: '#FF9AD2', t: 0, dur: 0.3 });
        this.applyDamageToEnemy(hero, t, mult * 0.8, { crit: star >= 5 });
      });
    }
  }

  private castHeroUlt(hero: RuntimeHero) {
    const st = this.computeHeroStats(hero.id);
    const ultId = st.eq.ultimate;
    const alive = this.enemies.filter((e) => !e.dead && !e.entering);
    if (!ultId || !alive.length) return;

    hero.mp = 0;
    hero.atkAnim = 0.32;
    let mentorBonus = 1.0;
    if (hero.id === 0) {
      this.mentorBuffTimer = 6.0;
    } else if (this.mentorBuffTimer > 0) {
      mentorBonus = 1.25;
      this.mentorBuffTimer = 0;
      this.spawnFloat(hero.x, hero.y - 46, '기초 교습 +25%', '#8CF5D2', false);
    }

    const star = this.hooks.getBooks()[ultId]?.star ?? 1;
    const mult = this.getBookMult(ultId);

    if (ultId === 'pagap') {
      const target = alive.slice().sort((a, b) => b.def - a.def || a.x - b.x)[0];
      this.hooks.onSfx('crack');
      target.armorBreakAppliedAt = this.battleTime;
      target.armorBreakDur = star >= 5 ? 6.0 : 5.0;
      this.vfx.push({ type: 'impact', x: target.x, y: target.y - 16, color: '#FFAE42', t: 0, dur: 0.36 });
      this.applyDamageToEnemy(hero, target, mult, { bonusMult: mentorBonus, crit: true });
      this.spawnFloat(target.x, target.y - 54, '파갑! 방어 -60%', '#FF9E44', false);
    } else if (ultId === 'chuhon') {
      const brokenList = alive.filter((e) => this.isEnemyArmorBroken(e));
      const target = brokenList[0] ?? alive.slice().sort((a, b) => a.x - b.x)[0];
      const isCombo = this.isEnemyArmorBroken(target);
      if (!isCombo && this.stageId === 3) this.missedCombo = true;
      this.hooks.onSfx('dart');
      this.vfx.push({ type: 'dart', x: hero.x + 14 * hero.facing, y: hero.y - 18, tx: target.x, ty: target.y - 18, color: '#FF5C5C', t: 0, dur: 0.25 });
      const hits = isCombo ? 4 : 3;
      for (let i = 0; i < hits; i++) {
        this.applyDamageToEnemy(hero, target, mult, { bonusMult: mentorBonus, crit: i === hits - 1, suppressWeak: i > 0 });
      }
      if (isCombo) {
        this.hooks.onSfx('combo');
        this.hooks.onCombo('needle', '합공! 틈새를 꿰는 침 (+1발)');
      }
    } else if (ultId === 'hoechun') {
      this.hooks.onSfx('heal');
      this.healedOnce = true;
      const aliveH = this.heroes.filter((h) => !h.dead);
      const lowest = aliveH.slice().sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      aliveH.forEach((h) => {
        const ratio = mult + (h === lowest ? 0.1 : 0);
        const heal = Math.round(h.maxHp * ratio * mentorBonus);
        h.hp = Math.min(h.maxHp, h.hp + heal);
        this.vfx.push({ type: 'lotus', x: h.x, y: h.y, color: '#6FF0A5', t: 0, dur: 0.55 });
        this.spawnFloat(h.x, h.y - 32, `+${heal}`, '#7AF0A0', h === lowest);
      });
    }
  }

  private damageHero(hero: RuntimeHero, rawAtk: number) {
    if (hero.dead) return;
    const st = this.computeHeroStats(hero.id);
    let dmg = Math.max(1, Math.round(rawAtk * (100 / (100 + st.def)) * (1 - st.dmgReduce)));
    if (hero.shieldHp > 0) {
      const abs = Math.min(hero.shieldHp, dmg);
      hero.shieldHp -= abs;
      dmg -= abs;
    }
    hero.hp -= dmg;
    hero.hitFlash = 0.14;
    if (hero.hp <= 0) {
      hero.hp = 0;
      hero.dead = true;
      if (!this.healedOnce) this.firstDeadBeforeHeal = true;
      this.spawnFloat(hero.x, hero.y - 30, '전투 불능', '#FF847A', false);
    }
  }

  public step(dt: number, rawDt: number) {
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
      const tip = this.firstDeadBeforeHeal
        ? '체력을 단련하거나 아린(회춘결)을 첫 순서로 예약해 보세요.'
        : '수련이나 절기 예약 순서를 조정한 뒤 다시 도전하세요.';
      this.hooks.onDefeat(this.stageId, '전원 전투 불능', tip);
      return;
    }
    if (!aliveE.length) {
      if (this.waveIdx < 2) {
        this.waveIdx++;
        this.spawnWave();
      } else {
        this.hooks.onStageClear(this.stageId, this.patrolMode);
      }
      return;
    }

    this.battleTime += dt;
    if (this.mentorBuffTimer > 0) this.mentorBuffTimer = Math.max(0, this.mentorBuffTimer - dt);
    if (this.rallyCd > 0) this.rallyCd = Math.max(0, this.rallyCd - dt);
    if (this.rallyTimer > 0) {
      this.rallyTimer = Math.max(0, this.rallyTimer - dt);
      if (this.rallyTimer === 0) this.rallyTarget = null;
    }

    const stg = stagesData.find((s) => s.id === this.stageId)!;
    if (stg.timeLimit > 0 && aliveE.some((e) => e.boss) && this.battleTime >= stg.timeLimit) {
      const tip = this.missedCombo
        ? '백호(파갑권)를 먼저, 소연(추혼침)을 다음으로 예약해 보세요.'
        : '검술 수련을 올리거나 비급 숙련·전수를 조정해 보세요.';
      this.hooks.onDefeat(this.stageId, '제한 시간 초과', tip);
      return;
    }

    for (const e of aliveE) {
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
                this.damageHero(h, e.atk * e.slamMult);
              }
            });
            e.slamNext = this.battleTime + (e.typeKey === 'boss110' ? 10 : 8);
          }
        } else if (this.battleTime >= e.slamNext) {
          const focus = aliveH.slice().sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))[0];
          e.slamX = focus.x;
          e.slamY = focus.y;
          e.slamTelegraph = e.typeKey === 'boss110' ? 2.0 : 1.5;
          this.hooks.onBanner('보스 강타 예고! 빈 곳을 눌러 집결 회피');
        }
      }
    }

    for (const h of aliveH) {
      const st = this.computeHeroStats(h.id);
      if (st.maxHp !== h.maxHp) {
        const diff = st.maxHp - h.maxHp;
        h.maxHp = st.maxHp;
        if (diff > 0) h.hp = Math.min(h.maxHp, h.hp + diff);
      }
      if (h.hitFlash > 0) h.hitFlash = Math.max(0, h.hitFlash - dt);
      if (h.atkAnim > 0) h.atkAnim = Math.max(0, h.atkAnim - dt);
      if (h.yuunBuff > 0) h.yuunBuff = Math.max(0, h.yuunBuff - dt);
      if (st.eq.ultimate) h.mp = Math.min(100, h.mp + st.mpRate * dt);

      const inBoundsEnemies = aliveE.filter((e) => !e.entering);
      const targetPool = inBoundsEnemies.length > 0 ? inBoundsEnemies : aliveE;
      const nearest = targetPool.slice().sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0];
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

      const aspdMult = h.yuunBuff > 0 ? 1.2 : 1.0;
      h.atkCd -= dt * aspdMult;
      h.skillCd -= dt;
      if (nearest && !nearest.entering && Math.hypot(nearest.x - h.x, nearest.y - h.y) <= st.range + 18) {
        if (st.eq.external && h.skillCd <= 0) {
          this.castHeroExternal(h, nearest);
          h.atkCd = 0.65 / st.aspd;
        } else if (h.atkCd <= 0) {
          h.atkCd = 1.0 / st.aspd;
          h.atkAnim = 0.18;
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
        }
      }
    }

    const q = this.hooks.getQueue();
    const engageable = aliveE.some((e) => !e.entering);
    if (engageable) {
      if (q.length > 0) {
        const qHero = this.heroes[q[0]];
        if (!qHero || qHero.dead || !this.getHeroBooks(q[0]).ultimate) {
          this.hooks.shiftQueue();
        } else if (qHero.mp >= 100) {
          this.castHeroUlt(qHero);
          this.hooks.shiftQueue();
        }
      } else if (this.hooks.getAutoUlt()) {
        const ready = aliveH.find((h) => h.mp >= 100 && this.getHeroBooks(h.id).ultimate);
        if (ready) this.castHeroUlt(ready);
      }
    }

    const formation = this.hooks.getFormation();
    for (const e of aliveE) {
      if (e.slamTelegraph > 0) continue;
      let target: RuntimeHero | null = null;
      if (formation === 'front' && !this.heroes[2].dead) {
        const dTank = Math.hypot(this.heroes[2].x - e.x, this.heroes[2].y - e.y);
        if (dTank < 210 || !e.ranged) target = this.heroes[2];
      }
      if (!target) {
        target = aliveH.slice().sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))[0];
      }
      if (!target) continue;

      const insideArena = e.x <= this.width - 28 && e.x >= 28 && e.y >= 88 && e.y <= this.height - 36;
      if (insideArena) e.entering = false;

      const d = Math.hypot(target.x - e.x, target.y - e.y);
      e.facing = target.x <= e.x ? -1 : 1;

      if (e.entering || d > e.range) {
        const baseSpd = e.boss ? 56 : 74;
        const spd = e.entering ? baseSpd * 1.45 : baseSpd;
        const stepDist = e.entering ? spd * dt : Math.min(d - e.range + 2, spd * dt);
        e.x += ((target.x - e.x) / Math.max(1, d)) * stepDist;
        e.y += ((target.y - e.y) / Math.max(1, d)) * stepDist;
        e.walkPhase += dt * 8.5;

        for (const other of aliveE) {
          if (other === e) continue;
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
        e.atkCd -= dt;
        if (e.atkCd <= 0) {
          e.atkCd = 1.0 / e.aspd;
          e.atkAnim = 0.18;
          if (e.ranged) {
            this.vfx.push({ type: 'dart', x: e.x - 10, y: e.y - 16, tx: target.x, ty: target.y - 16, color: '#A36B42', t: 0, dur: 0.2 });
          }
          this.damageHero(target, e.atk);
        }
      }
    }
  }
}
