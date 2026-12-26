export const combos = {
  needle: { name: '틈새를 꿰는 침', sources: ['pagap'], target: 'chuhon', effect: '파갑 중 추가 침 1발' },
  pierce: { name: '방패 너머 한 수', sources: ['pagap'], target: 'samjae', effect: '파갑 중 후열 1명 관통' },
  iron: { name: '금강나한', sources: ['geumgang'], target: 'nahan', effect: '보호막을 두른 시전자 피해 +30%' },
  lotus: { name: '연화호신', sources: ['geumgang'], target: 'hoechun', effect: '보호막을 두른 아군 치유량 +30%' },
  blossom: {
    name: '흩날리는 매화',
    sources: ['yuun', 'maehwa_step'],
    target: 'maehwa',
    effect: '연격 중 적마다 1타 추가 · 5성 2타'
  },
  rain: {
    name: '독우만천',
    sources: ['doksa', 'hanbing'],
    target: 'mancheon',
    effect: '내상 1중첩당 공격력 18% 추가 피해'
  },
  thunder: {
    name: '뇌정벽력',
    sources: ['pagap', 'doksa', 'hanbing'],
    target: 'cheonroe',
    effect: '파갑·내상 한 종류당 피해 +35%'
  }
};
export type ComboKind = keyof typeof combos;
export const comboKeys = Object.keys(combos) as ComboKind[];
export type ComboCounts = Record<ComboKind, number>;
export const emptyCombos = (): ComboCounts => Object.fromEntries(comboKeys.map((k) => [k, 0])) as ComboCounts;
export const comboTotal = (counts: ComboCounts) => comboKeys.reduce((sum, key) => sum + counts[key], 0);
