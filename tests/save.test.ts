import { describe, expect, it } from 'vitest';
import { PRIMARY, BACKUP, decode, initialSave, openSave, type SaveStorage } from '../src/services/saveService';
import { createGameStore } from '../src/store/gameStore';
import { fresh, memory, hour, baseTime } from './helpers';

describe('저장과 복구', () => {
  it('빈 저장소에서 처음 실행하면 재화를 추가하지 않는다', () => {
    const { get } = fresh();
    expect(get().resources).toEqual(initialSave(0).resources);
  });
  it('기존 v1에서 진행도와 소지품을 보존하며 미해금 관문과 잘못된 예약을 정리한다', () => {
    const old = {
      ...initialSave(1),
      stage: { current: 9, maxCleared: 3, autoChallenge: false },
      queue: [0, 2, 2, 3, 9],
      speed: 2
    };
    const s = decode(JSON.stringify(old))!;
    expect(s.stage).toEqual({ current: 4, maxCleared: 3, autoChallenge: false, cleared: [1, 2, 3], patrolMode: false });
    expect(s.books).toEqual(old.books);
    expect(s.resources).toEqual(old.resources);
    expect(s.queue).toEqual([2, 3]);
    expect(s).not.toHaveProperty('speed');
  });
  it.each([
    ['음수 재화', { resources: { ...initialSave(1).resources, silver: -1 } }],
    ['누락된 비급', { books: {} }],
    ['잘못된 경지', { realm: 2 }],
    ['중복 예약', { queue: [2, 2] }],
    ['미장착 절기 예약', { queue: [0] }],
    ['잘못된 진법', { formation: 'missing' }],
    ['시각 누락', { savedAt: null }],
    ['관문 순서 오류', { stage: { ...initialSave(1).stage, cleared: [2], maxCleared: 1 } }],
    ['잘못된 편성', { presets: [{}, null] }],
    ['누락된 수련', { train: { qi: 0 } }],
    ['누락된 도감', { codex: null }],
    ['잔여량 범위', { patrol: { lastSettledAt: 0, silverFrac: 1, xpFrac: 0 } }]
  ])('%s 저장본 거부', (_, bad) => expect(decode(JSON.stringify({ ...initialSave(1), ...bad }))).toBeNull());
  it('이전 정상본을 복구하고 손상된 원본을 백업에 복사하지 않는다', () => {
    const { disk, get } = fresh();
    get().upgradeTrain('sword');
    const backup = disk.getItem(BACKUP);
    disk.setItem(PRIMARY, '{bad');
    const restored = openSave(disk, baseTime);
    expect(restored.status).toBe('recovered');
    expect(restored.save.train.sword).toBe(0);
    restored.write(restored.save);
    expect(disk.getItem(BACKUP)).toBe(backup);
    expect(openSave(disk, baseTime).status).toBe('ready');
  });
  it('두 저장본 모두 손상되면 자동 저장을 차단한다', () => {
    const disk = memory();
    disk.setItem(PRIMARY, 'x');
    disk.setItem(BACKUP, 'y');
    const s = createGameStore(disk).getState;
    s().claimPatrol();
    s().upgradeTrain('hp');
    expect(s().status).toBe('protected');
    expect(disk.getItem(PRIMARY)).toBe('x');
    expect(disk.getItem(BACKUP)).toBe('y');
  });
  it('더 새 버전의 원본을 구버전 백업으로 덮어쓰지 않는다', () => {
    const disk = memory();
    disk.setItem(PRIMARY, '{"version":2}');
    disk.setItem(BACKUP, JSON.stringify(initialSave(0)));
    expect(openSave(disk, 0).status).toBe('protected');
  });
  it('읽기 권한이 없으면 기존 데이터 보호', () => {
    const storage = {
      getItem() {
        throw new Error();
      },
      setItem() {
        throw new Error();
      }
    };
    expect(openSave(storage, 0).status).toBe('protected');
  });
  it('쓰기 실패를 표시하고 저장소 정상화 시 재시도한다', () => {
    const disk: SaveStorage = memory(),
      write = disk.setItem;
    disk.setItem = () => {
      throw Error('quota');
    };
    const s = createGameStore(disk).getState;
    s().claimPatrol();
    expect(s().status).toBe('failed');
    disk.setItem = write;
    s().checkpoint();
    expect(s().status).toBe('ready');
  });
  it('화면 상태와 액션은 저장하지 않는다', () => {
    const { get, disk } = fresh();
    get().toggleSpeed();
    get().checkpoint();
    const raw = JSON.parse(disk.getItem(PRIMARY)!);
    for (const key of ['speed', 'paused', 'trainMult', 'status', 'claimPatrol', 'lastReward'])
      expect(raw).not.toHaveProperty(key);
  });
});
describe('순찰 생명주기', () => {
  it('접속 2시간 뒤 1시간 이탈한 경우 1시간만 지급', () => {
    const { get, advance } = fresh();
    advance(2 * hour);
    get().pause();
    advance(hour);
    expect(get().claimPatrol()).toEqual({ silver: 300, xp: 60 });
  });
  it('활성 상태 재진입 알림은 무시', () => {
    const { get, advance } = fresh();
    advance(2 * hour);
    expect(get().claimPatrol().silver).toBe(0);
  });
  it('중복 백그라운드 이벤트가 시작점을 덮어쓰지 않는다', () => {
    const { get, advance } = fresh();
    get().pause();
    advance(hour);
    get().pause();
    expect(get().claimPatrol().silver).toBe(300);
  });
  it('백그라운드에서 처치 은자를 즉시 저장', () => {
    const { get, disk } = fresh();
    get().addSilver(6);
    get().pause();
    expect(decode(disk.getItem(PRIMARY))?.resources.silver).toBe(38);
  });
  it('재실행 시 12시간 상한과 즉시 재접속 0 적용', () => {
    const { get, disk } = fresh();
    get().pause();
    const reopen = () =>
      createGameStore(disk, () => baseTime + 13 * hour)
        .getState()
        .claimPatrol();
    expect(reopen()).toEqual({ silver: 3600, xp: 720 });
    expect(reopen()).toEqual({ silver: 0, xp: 0 });
  });
  it('소수점 잔여를 다음 복귀에 합산', () => {
    const { get, advance } = fresh();
    get().pause();
    advance(6000);
    expect(get().claimPatrol().silver).toBe(0);
    get().pause();
    advance(6000);
    expect(get().claimPatrol().silver).toBe(1);
  });
  it('시계 역행 후 같은 구간을 두 번 지급하지 않는다', () => {
    const { get, advance } = fresh();
    get().pause();
    advance(-hour);
    expect(get().claimPatrol().silver).toBe(0);
    get().pause();
    advance(hour);
    expect(get().claimPatrol().silver).toBe(0);
  });
  it('진입 중인 관문이 아닌 최고 돌파 관문 단가 사용', () => {
    const { get, advance } = fresh();
    for (let i = 1; i <= 5; i++) {
      get().setCurrentStage(i);
      get().markStageCleared(i);
    }
    get().setCurrentStage(1);
    get().pause();
    advance(hour);
    expect(get().claimPatrol()).toEqual({ silver: 450, xp: 90 });
  });
});

it('다른 탭에서 저장한 최신 진행도 보호', () => {
  const { disk, get } = fresh();
  const second = createGameStore(disk, () => baseTime).getState;
  second().claimPatrol();
  second().upgradeTrain('qi');
  get().upgradeTrain('hp');
  expect(get().status).toBe('protected');
  expect(decode(disk.getItem(PRIMARY))?.train).toEqual({ hp: 0, sword: 0, qi: 1 });
});
