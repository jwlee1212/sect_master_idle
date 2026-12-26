import { describe, expect, it, vi } from 'vitest';
import books from '../src/data/books.json';
import stages from '../src/data/stages.json';
import { addWound, armorBreak, shield, tickWounds } from '../src/engine/effects';
import { comboKeys, comboTotal, comboSources } from '../src/engine/combos';
import { getTrainingTotalCost, settleOfflinePatrol } from '../src/engine/formulas';
import { practice } from '../src/engine/practice';
import { decode, initialSave, PRIMARY } from '../src/services/saveService';
import { masteryCost } from '../src/store/economy';
import { createGameStore } from '../src/store/gameStore';
import { capture } from '../src/store/inventory';
import { questList } from '../src/store/quests';
import { baseTime, fight, fresh, hour } from './helpers';

function arena(holders: Record<string, number>, star = 1) {
  const { engine, save, tick } = fight();
  for (const [id, book] of Object.entries(save.books)) {
    book.owned = true;
    book.holder = holders[id] ?? -1;
    book.star = star;
  }
  save.queue = [];
  save.autoUlt = false;
  engine.startStage(1);
  const enemy = engine.enemies[0];
  Object.assign(enemy, { x: 250, y: 345, entering: false, hp: 50000, maxHp: 50000, atkCd: 60, def: 0 });
  engine.enemies = [enemy];
  for (const h of engine.heroes) Object.assign(h, { x: 230, y: 345, atkCd: 60, skillCd: 60, mp: 100 });
  function external(id: number) {
    engine.heroes[id].skillCd = 0;
    tick();
  }
  function ultimate(id: number) {
    save.queue = [id];
    tick();
  }
  return { engine, save, tick, enemy, external, ultimate };
}

describe('v0.5 실전 연계', () => {
  it('20종 · 분류당 다섯 권 · 모든 비급 장착 편성의 연무장 재현', () => {
    expect(new Set(books.map((b) => b.id)).size).toBe(20);
    const plan = initialSave(0);
    for (const cat of ['external', 'internal', 'footwork', 'ultimate']) {
      const list = books.filter((b) => b.category === cat);
      expect(list).toHaveLength(5);
      list.forEach((b, holder) => {
        plan.books[b.id] = { owned: true, holder, star: 5 };
      });
    }
    expect(comboKeys).toHaveLength(7);
    const a = practice(plan, 10);
    expect(a.damage).toBeGreaterThan(0);
    expect(practice(plan, 10)).toEqual(a);
    expect(comboTotal(plan.codex)).toBe(0);
  });
  it('금강나한과 연화호신은 보호막 중에만 발동하고, 같은 시전은 한 번만 센다', () => {
    const a = arena({ geumgang: 2, nahan: 2, hoechun: 4 }, 5);
    const tank = a.engine.heroes[2];
    const hp = tank.shieldHp;
    shield(tank, 0.05, 9);
    expect(tank.shieldHp).toBe(hp);
    a.external(2);
    expect(a.engine.combos.iron).toBe(1);
    for (const h of a.engine.heroes) h.hp = 1;
    a.ultimate(4);
    expect(a.engine.combos.lotus).toBe(1);
    expect(tank.hp).toBeGreaterThan(tank.maxHp * 0.34);
    tank.skillCd = 60; // isolate shield expiry from a second automatic Nahan cast
    a.tick(5);
    expect(tank.shieldHp).toBe(0);
    a.external(2);
    expect(a.engine.combos.iron).toBe(1);
  });
  it('독사장 → 만천화우는 내상 소모, 5성은 중첩 유지 및 주변 전이', () => {
    for (const star of [1, 5]) {
      const a = arena({ doksa: 3, mancheon: 4 }, star);
      const other = { ...a.enemy, uid: 42, x: 270, wounds: [] };
      a.engine.enemies.push(other);
      a.external(3);
      expect(a.enemy.wounds.length).toBe(star === 5 ? 3 : 2);
      a.ultimate(4);
      expect(a.engine.combos.rain).toBe(1);
      expect(other.wounds).toHaveLength(star === 5 ? 3 : 0);
      expect(a.enemy.wounds).toHaveLength(star === 5 ? 3 : 0);
    }
  });
  it('뇌정벽력은 파갑과 내상 두 종류만 합산하고 중첩 수에는 영향받지 않는다', () => {
    for (const count of [0, 1, 2]) {
      const a = arena({ cheonroe: 0 });
      if (count >= 1) armorBreak(a.enemy, 0, 5);
      if (count === 2) addWound(a.enemy, 1, 100, 10, 0);
      a.ultimate(0);
      expect(a.engine.combos.thunder).toBe(Number(count > 0));
      expect(a.engine.stageDmg[0]).toBe(Math.round(50 * 3.2 * (1 + count * 0.35)));
    }
  });
  it('매화검법은 연격 중에만 추가타를 주고 다발과 중복하지 않는다', () => {
    const normal = arena({ maehwa: 0 }, 5);
    const buffed = arena({ maehwa: 0, yuun: 1, maehwa_step: 2 }, 5);
    normal.external(0);
    buffed.external(0);
    expect(normal.engine.combos.blossom).toBe(0);
    expect(buffed.engine.combos.blossom).toBe(1);
    expect(buffed.engine.stageDmg[0] - normal.engine.stageDmg[0]).toBe(2 * Math.round(50 * 3.1 * 0.8));
  });
  it('내상 20중첩 제한, 갱신 시 틱 보존, 종료 시각에는 무효', () => {
    const { enemy } = arena({});
    addWound(enemy, 0, 100, 20, 0);
    addWound(enemy, 3, 80, 2, 0.5);
    expect(enemy.wounds).toHaveLength(20);
    expect(tickWounds(enemy, 1)).toEqual(
      new Map([
        [0, 1800],
        [3, 160]
      ])
    );
    expect(tickWounds(enemy, 6.5)).toBeUndefined();
    expect(enemy.wounds).toHaveLength(0);
  });
  it('내상 지속 피해는 직접 명중 효과를 재발동하지 않는다', () => {
    const a = arena({ hanbing: 0 });
    addWound(a.enemy, 0, 100, 2, 0);
    a.tick(1);
    expect(a.engine.stageDmg[0]).toBe(12);
    expect(a.enemy.wounds).toHaveLength(2);
  });
  it('번개쾌검은 네 번 타격하고 천마신공은 5성 15타에서 변신', () => {
    const a = arena({ flash: 0, cheonma: 0, yuun: 1 }, 5);
    a.external(0);
    expect(a.engine.heroes[0].demonHits).toBe(4);
    expect(a.engine.heroes[0].skillCd).toBeCloseTo(3.6);
    for (let i = 0; i < 3; i++) a.external(0);
    expect(a.engine.heroes[0].demonUntil).toBeGreaterThan(10);
    expect(a.engine.computeHeroStats(0).atk).toBe(85);
  });
  it('부동보·청명심법·허공답보·칠성보 수치와 집결 파갑', () => {
    const a = arena({ budong: 2, cheongmyeong: 4, heogong: 0, chilsung: 3 }, 5);
    expect(a.engine.computeHeroStats(2).dmgReduce).toBeCloseTo(0.2);
    expect(a.engine.computeHeroStats(4).mpRate).toBeGreaterThan(arena({}).engine.computeHeroStats(4).mpRate);
    expect(a.engine.triggerRally(400, 400)).toBe(true);
    expect(a.engine.isEnemyArmorBroken(a.enemy)).toBe(true);
    addWound(a.enemy, 0, 50, 1, 0);
    a.engine.heroes[3].atkCd = 0;
    a.tick();
    expect(a.engine.heroes[3].swiftUntil).toBeGreaterThan(3);
  });
});

describe('v0.5 5성 효과', () => {
  it('파갑권은 주변 세 명까지 약화하고 추혼침의 추가 침은 마기를 쌓지 않는다', () => {
    const a = arena({ pagap: 2, chuhon: 0, cheonma: 0 }, 5);
    a.enemy.def = 100;
    a.engine.enemies.push(...[255, 260, 265, 450].map((x) => ({ ...a.enemy, uid: x, x, wounds: [] })));
    a.ultimate(2);
    expect(a.engine.enemies.filter((e) => a.engine.isEnemyArmorBroken(e))).toHaveLength(3);
    expect(a.enemy.armorBreakDur).toBeCloseTo(6);
    a.ultimate(0);
    expect(a.engine.heroes[0].demonHits).toBe(3);
    expect(a.engine.combos.needle).toBe(1);
    expect(a.engine.stageDmg[0]).toBe(4 * Math.round((50 * 1.55) / 1.4) + Math.round(50 * 1.55 * 1.5));
  });

  it('금강 보호막은 흡수량만 반사하고 회춘결은 생존 아군에게 네 번 더 회복', () => {
    const a = arena({ geumgang: 2, hoechun: 4 }, 5);
    const tank = a.engine.heroes[2];
    Object.assign(a.enemy, { atk: 100, atkCd: 0 });
    const before = tank.shieldHp;
    a.tick();
    expect(a.engine.stageDmg[2]).toBeGreaterThan(0);
    expect(a.engine.stageDmg[2]).toBe(Math.floor((before - tank.shieldHp) * 0.2));
    a.enemy.atkCd = 60;
    tank.hp = 10;
    a.ultimate(4);
    const hp = tank.hp;
    a.tick(4.5);
    expect(tank.hp - hp).toBe(4 * Math.round(tank.maxHp * 0.03));
    expect(tank.regen).toBeUndefined();
  });

  it('한빙진기의 공속 감소는 내상 10중첩, 칠성보의 연장은 내상에만 적용', () => {
    const a = arena({ hanbing: 2, chilsung: 0, maehwa: 0 }, 5);
    addWound(a.enemy, 2, 50, 10, 0);
    a.external(0);
    expect(a.enemy.atkCd).toBeCloseTo(60 - 0.0075);
    expect(a.enemy.woundUntil).toBe(8);
    expect(a.engine.heroes[0].swiftUntil).toBeCloseTo(3.01);
    addWound(a.enemy, 2, 50, 1, 0.1);
    expect(a.enemy.woundUntil).toBe(8);
    a.enemy.wounds = [];
    a.tick();
    expect(a.enemy.atkCd).toBeCloseTo(60 - 0.0175);
  });

  it('자하심법은 외공 3회 이후 다음 시전만 강화한다', () => {
    const a = arena({ jaha: 0, samjae: 0 }, 5);
    const hits = Array.from({ length: 5 }, () => {
      const before = a.enemy.hp;
      a.external(0);
      return before - a.enemy.hp;
    });
    expect(hits).toEqual([152, 152, 152, 213, 152]);
  });

  it('허공답보와 나한권의 시동 연계는 5성부터 표시한다', () => {
    const s = initialSave(0);
    for (const id of ['heogong', 'nahan']) s.books[id] = { holder: 2, owned: true, star: 4 };
    expect(comboSources('needle', s.books)).not.toContain('heogong');
    expect(comboSources('lotus', s.books)).not.toContain('nahan');
    s.books.heogong.star = s.books.nahan.star = 5;
    expect(comboSources('needle', s.books)).toContain('heogong');
    expect(comboSources('lotus', s.books)).toContain('nahan');
  });
});

describe('v0.5 성장과 저장', () => {
  it('모든 관문에서 불규칙한 저장 간격으로 잘라도 한 시간 정산과 정확히 같다', () => {
    for (const { silverPerHour, xpPerHour } of stages) {
      let silver = 0,
        xp = 0,
        silverFrac = 0,
        xpFrac = 0;
      for (let t = 0; t < hour; t += 4173) {
        const s = settleOfflinePatrol({
          lastSettledAtMs: t,
          nowMs: Math.min(hour, t + 4173),
          silverPerHour,
          xpPerHour,
          silverFrac,
          xpFrac
        });
        silver += s.silverGained;
        xp += s.xpGained;
        silverFrac = s.nextSilverFrac;
        xpFrac = s.nextXpFrac;
      }
      expect({ silver, xp, silverFrac, xpFrac }).toEqual({
        silver: silverPerHour,
        xp: xpPerHour,
        silverFrac: 0,
        xpFrac: 0
      });
    }
  });
  it('기존 8권의 소유, 강화, 예약, 편성 두 벌 및 합공 기록을 보존', () => {
    const old = initialSave(baseTime);
    old.books.pagap.star = 4;
    old.codex.needle = 8;
    old.presets = [capture(old), capture(old)];
    old.books = Object.fromEntries(Object.entries(old.books).slice(0, 8));
    for (const p of old.presets) if (p) p.holders = Object.fromEntries(Object.entries(p.holders).slice(0, 8));
    const migrated = decode(JSON.stringify({ ...old, growth: undefined, codex: { needle: 8, pierce: 4 } }))!;
    expect(migrated.books.pagap).toEqual(old.books.pagap);
    expect(migrated.books.nahan).toEqual({ owned: false, star: 1, holder: -1 });
    expect(migrated.presets[1]?.holders.nahan).toBe(-1);
    expect(migrated.queue).toEqual([2, 3]);
    expect(comboTotal(migrated.codex)).toBe(12);
    expect(decode(JSON.stringify(migrated))).toEqual(migrated);
  });
  it('선행 과제 미완료, 재접속, 개별·일괄 수령이 겹쳐도 한 번만 지급', () => {
    const { get, disk } = fresh();
    get().savePreset(0);
    expect(get().claimQuests(16).count).toBe(0);
    for (let id = 1; id <= 5; id++) {
      get().setCurrentStage(id);
      get().markStageCleared(id);
    }
    expect(get().claimQuests(16).tickets).toBe(5);
    const reopened = createGameStore(disk, () => baseTime).getState;
    expect(reopened().claimQuests(16).count).toBe(0);
    expect(reopened().claimQuests().tickets).toBe(0);
    expect(reopened().claimQuests().count).toBe(0);
    const saved = JSON.parse(disk.getItem(PRIMARY)!);
    saved.growth.claimed.push(16);
    expect(decode(JSON.stringify(saved))).toBeNull();
  });
  it('최악의 중복 추첨에서도 추가 재화 없이 30개 과제와 전종 수집 가능', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0);
    try {
      const { get } = fresh();
      for (const stage of stages) {
        get().setCurrentStage(stage.id);
        get().markStageCleared(stage.id);
      }
      for (const key of ['hp', 'qi', 'sword'] as const) for (let i = 0; i < 4; i++) get().upgradeTrain(key);
      get().breakthroughRealm();
      get().recordCombo('needle');
      get().toggleFormation();
      get().toggleQueue(2);
      get().savePreset(0);
      get().savePreset(1);
      get().markGrowth('rally');
      get().markGrowth('ledger');
      get().markGrowth('compared');
      get().claimQuests();
      for (let i = 0; i < 27; i++) {
        expect(get().doGacha().ok).toBe(true);
        get().claimQuests();
      }
      expect(Object.values(get().books).every((b) => b.owned)).toBe(true);
      get().transferBook('flash', 1);
      get().transferBook('budong', 2);
      get().transferBook('hanbing', 4);
      expect(get().upgradeBook('samjae')).toBe(true);
      get().claimQuests();
      expect(questList(get()).filter((q) => q.claimed)).toHaveLength(30);
      expect(get().resources.tickets).toBe(7);
    } finally {
      random.mockRestore();
    }
  });
  it('실시간과 방치 단가는 같고 반복 클리어·배속·재접속으로 수익을 복제하지 않는다', () => {
    const { get, advance } = fresh();
    get().setCurrentStage(1);
    get().markStageCleared(1);
    const before = get().resources;
    get().toggleSpeed();
    for (let i = 0; i < 60; i++) {
      advance(hour / 60);
      get().markStageCleared(1);
    }
    expect(get().resources.silver - before.silver).toBe(300);
    expect(get().resources.xp - before.xp).toBe(60);
    get().pause();
    advance(hour);
    expect(get().claimPatrol()).toEqual({ silver: 300, xp: 60 });
    expect(get().claimPatrol()).toEqual({ silver: 0, xp: 0 });
  });
  it('관문 단가가 바뀔 때 직전 구간에는 이전 단가를 적용한다', () => {
    const { get, advance } = fresh();
    for (let id = 1; id <= 4; id++) {
      get().setCurrentStage(id);
      get().markStageCleared(id);
    }
    get().setCurrentStage(5);
    const { silver } = get().resources;
    advance(hour);
    get().markStageCleared(5);
    advance(hour);
    get().checkpoint();
    expect(get().resources.silver - silver).toBe(300 + stages[4].firstReward.silver + 450);
  });
  it('1장 총액과 전체 강화 비용은 실제 데이터로 산출', () => {
    expect(stages.reduce((n, s) => n + s.firstReward.silver, initialSave(0).resources.silver)).toBe(582);
    expect(getTrainingTotalCost(0, 4)).toBe(140);
    expect(getTrainingTotalCost(0, 20) * 3).toBe(51780);
    expect(books.reduce((n, b) => n + [1, 2, 3, 4].reduce((sum, k) => sum + masteryCost(b.id, k), 0), 0)).toBe(111000);
  });
});
