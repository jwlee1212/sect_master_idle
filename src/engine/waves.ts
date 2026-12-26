import enemyData from '../data/enemies.json';
import stagesData from '../data/stages.json';
import type { RuntimeEnemy } from './battleEngine';
export type EnemyKey = keyof typeof enemyData;
export const ENEMY_DEFS: Record<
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
> = enemyData;
export function spawnEnemies(
  {
    stageId,
    waveIdx,
    width,
    height,
    battleTime
  }: { stageId: number; waveIdx: number; width: number; height: number; battleTime: number },
  uid: () => number
): RuntimeEnemy[] {
  const stg = stagesData.find((s) => s.id === stageId) ?? stagesData[0];
  const waveDef = stg.waves[waveIdx] as EnemyKey[];
  const padX = 52;
  const padY = 44;

  return waveDef.map((typeKey, idx) => {
    const def = ENEMY_DEFS[typeKey];
    const sc = def.boss ? 1.0 : stg.scale;
    const frac = waveDef.length <= 1 ? 0.5 : idx / (waveDef.length - 1);

    let ex = width + padX + idx * 36;
    let ey = height * (0.28 + frac * 0.44);

    if (def.boss) {
      // 보스는 우측 외곽 중앙에서 묵직하게 진입
      ex = width + padX + 34;
      ey = height * 0.52;
    } else if (waveIdx === 1) {
      // 2웨이브: 우측 + 상단/하단 외곽에서 사방 진입
      const lane = idx % 3;
      if (lane === 0) {
        ex = width + padX + Math.floor(idx / 3) * 44;
        ey = height * (0.36 + (idx % 2) * 0.28);
      } else if (lane === 1) {
        ex = width * (0.58 + (idx % 3) * 0.12);
        ey = -padY - Math.floor(idx / 3) * 32;
      } else {
        ex = width * (0.56 + (idx % 3) * 0.12);
        ey = height + padY + Math.floor(idx / 3) * 32;
      }
    } else if (waveIdx === 2) {
      // 3웨이브: 방패병 선두 진입, 궁수는 우측 상/하 외곽에서 후속 진입
      if (def.shield) {
        ex = width + padX + idx * 24;
        ey = height * (0.34 + frac * 0.34);
      } else if (def.ranged) {
        ex = width + padX + 76 + idx * 28;
        ey = idx % 2 === 0 ? height * 0.24 : height * 0.78;
      } else {
        ex = width + padX + 42 + idx * 30;
        ey = height * (0.26 + frac * 0.48);
      }
    } else {
      // 1웨이브: 우측 외곽에서 시차를 두고 달려 들어옴
      ex = width + padX + idx * 34;
      ey = height * (0.3 + frac * 0.42);
    }

    return {
      uid: uid(),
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
      wounds: [],
      woundTick: 0,
      woundUntil: 0,
      armorBreakAppliedAt: -999,
      armorBreakDur: 5.0,
      hitFlash: 0,
      atkAnim: 0,
      walkPhase: idx * 0.7,
      facing: -1,
      entering: true,
      slamNext: def.boss ? battleTime + (def.slamFirst ?? 8) : 9999,
      slamTelegraph: 0,
      slamX: 0,
      slamY: 0,
      slamRadius: def.slamRadius ?? 90,
      slamMult: def.slamMult ?? 2.0,
      dead: false
    };
  });
}
