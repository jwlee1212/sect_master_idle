import { growth as rewards } from '../data/balance.json';
import type { GameSave, GrowthState } from '../engine/types';
import { comboTotal } from '../engine/combos';

type Destination = 'train' | 'books' | 'stages' | 'sect' | 'ledger' | 'gacha' | 'battle';
type Quest = {
  id: number;
  title: string;
  destination: Destination;
  goal: number;
  read: (s: GameSave) => number;
  unlock: number;
  tickets: number;
  xp: number;
};

const quests: Quest[] = [];
const add = (id: number, title: string, destination: Destination, goal: number, read: Quest['read']) =>
  quests.push({
    id,
    title,
    destination,
    goal,
    read,
    unlock: id === 21 ? 7 : id === 14 || id === 16 ? 5 : 0,
    tickets: rewards.ticketQuestIds.includes(id) ? rewards.tickets : 0,
    xp: id % rewards.milestoneEvery === 0 ? rewards.milestoneXp : rewards.xp
  });
const stage = (id: number, n: number) => add(id, '1-' + n + ' 관문 돌파', 'stages', n, (s) => s.stage.maxCleared);
const draw = (id: number, n: number) => add(id, '비급 ' + n + '회 뽑기', 'gacha', n, (s) => s.growth.draws);
const owned = (s: GameSave) => Object.values(s.books).filter((b) => b.owned).length;
export const equipped = (books: GameSave['books']) => Object.values(books).filter((b) => b.holder >= 0).length;
const trained = (s: GameSave) => s.train.sword + s.train.hp + s.train.qi;
const mastered = (s: GameSave) => Math.max(...Object.values(s.books).map((b) => b.star));

add(1, '검술 1단계 수련', 'train', 1, (s) => s.train.sword);
stage(2, 1);
add(3, '전투 장부 확인', 'ledger', 1, (s) => +s.growth.ledger);
stage(4, 2);
draw(5, 1);
add(6, '비급 전수하기', 'books', 1, (s) => +s.growth.transfer);
add(7, '절기 예약 변경', 'battle', 1, (s) => +s.growth.queue);
stage(8, 3);
add(9, '합공 첫 성공', 'books', 1, (s) => comboTotal(s.codex));
add(10, '전장 터치로 집결', 'battle', 1, (s) => +s.growth.rally);
stage(11, 4);
add(12, '진법 바꾸기', 'sect', 1, (s) => +s.growth.formation);
stage(13, 5);
add(14, '비급 7종 수집', 'gacha', 7, owned);
draw(15, 5);
add(16, '편성 1 저장', 'sect', 1, (s) => +!!s.presets[0]);
add(17, '편성 2 저장', 'sect', 1, (s) => +!!s.presets[1]);
stage(18, 6);
stage(19, 7);
add(20, '비급 8권 장착', 'books', 8, (s) => Math.max(s.growth.equippedPeak, equipped(s.books)));
add(21, '연무장 편성 비교', 'sect', 1, (s) => +s.growth.compared);
draw(22, 15);
stage(23, 8);
add(24, '수련 합계 4단계', 'train', 4, trained);
draw(25, 25);
stage(26, 9);
add(27, '비급 2성 달성', 'books', 2, mastered);
stage(28, 10);
add(29, '비급 20종 수집', 'gacha', 20, owned);
add(30, '이류 경지 돌파', 'train', 1, (s) => s.realm);

export const growthQuests: readonly Quest[] = quests;
export const growthEvents = ['transfer', 'queue', 'formation', 'rally', 'ledger', 'compared'] as const;
export const initialGrowth = (): GrowthState => ({
  draws: 0,
  claimed: [] as number[],
  equippedPeak: 0,
  transfer: false,
  queue: false,
  formation: false,
  rally: false,
  ledger: false,
  compared: false
});
export function questList(s: GameSave) {
  return growthQuests.map((q) => {
    const current = Math.min(q.goal, q.read(s));
    const locked = s.stage.maxCleared < q.unlock;
    return { ...q, current, locked, done: !locked && current >= q.goal, claimed: s.growth.claimed.includes(q.id) };
  });
}
