import { afterEach, expect, it, vi } from 'vitest';
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { platformStorage, browserStorage } from '../src/services/platformStorage';
import { PRIMARY, BACKUP, openSave, initialSave } from '../src/services/saveService';
import { baseTime } from './helpers';

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: vi.fn() } }));
vi.mock('@capacitor/preferences', () => ({ Preferences: { get: vi.fn(), set: vi.fn() } }));
afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it('웹에서는 동기 저장소 사용', async () => {
  vi.mocked(Capacitor.isNativePlatform).mockReturnValue(false);
  expect(await platformStorage(vi.fn())).toBe(browserStorage);
  expect(Preferences.get).not.toHaveBeenCalled();
});
it('네이티브 최초 실행 시 예전 웹 저장 읽기', async () => {
  vi.mocked(Capacitor.isNativePlatform).mockReturnValue(true);
  vi.mocked(Preferences.get).mockResolvedValue({ value: null });
  const legacy = JSON.stringify(initialSave(baseTime));
  vi.stubGlobal('localStorage', { getItem: (key: string) => (key === PRIMARY ? legacy : null) });
  const storage = await platformStorage(vi.fn());
  expect(storage.getItem(PRIMARY)).toBe(legacy);
});
it('네이티브 저장소 읽기 실패 시 자동 덮어쓰기 금지', async () => {
  vi.mocked(Capacitor.isNativePlatform).mockReturnValue(true);
  vi.mocked(Preferences.get).mockRejectedValue(Error('unavailable'));
  const disk = openSave(await platformStorage(vi.fn()), baseTime);
  expect(disk.write(initialSave(baseTime))).toBe('protected');
  expect(Preferences.set).not.toHaveBeenCalled();
});
it('네이티브 쓰기 순서 유지 및 실패 후 재시도', async () => {
  vi.mocked(Capacitor.isNativePlatform).mockReturnValue(true);
  vi.mocked(Preferences.get).mockResolvedValue({ value: 'old' });
  let done!: () => void;
  const hold = new Promise<void>((resolve) => {
    done = resolve;
  });
  const fail = vi.fn();
  vi.mocked(Preferences.set).mockReturnValueOnce(hold).mockRejectedValueOnce(Error('full')).mockResolvedValueOnce();
  const storage = await platformStorage(fail);
  storage.setItem(BACKUP, 'one');
  storage.setItem(PRIMARY, 'two');
  storage.setItem(PRIMARY, 'three');
  await Promise.resolve();
  expect(Preferences.set).toHaveBeenCalledTimes(1);
  done();
  await vi.waitFor(() => expect(Preferences.set).toHaveBeenCalledTimes(3));
  expect(fail).toHaveBeenCalledOnce();
  expect(Preferences.set).toHaveBeenLastCalledWith({ key: PRIMARY, value: 'three' });
});
