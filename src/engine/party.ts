import disciples from '../data/heroes.json';

// Saved book holders and queue entries address formation slots, not permanent disciple IDs.
// Slot zero inherits the former leader's loadout in both existing presets.
export function resolveParty(ids: readonly number[]) {
  if (ids.length !== 5 || new Set(ids).size !== 5) throw new Error('제자 5명을 중복 없이 편성하세요.');
  return ids.map((discipleId, id) => {
    const def = disciples.find((hero) => hero.id === discipleId);
    if (!def) throw new Error('알 수 없는 제자입니다.');
    return { ...def, discipleId, id };
  });
}

export default resolveParty([5, 1, 2, 3, 4]);
