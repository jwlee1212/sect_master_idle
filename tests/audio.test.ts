import { afterEach, expect, it, vi } from 'vitest';
import { soundManager } from '../src/audio/soundManager';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('첫 터치에 한 번 로드하고, 타격 중첩과 백그라운드 음소거 해제를 막는다', async () => {
  const start = vi.fn();
  const resume = vi.fn(async () => {});
  const suspend = vi.fn(async () => {});
  class AudioContext {
    state = 'running';
    currentTime = 1;
    resume = resume;
    suspend = suspend;
    decodeAudioData = async () => ({});
    createBufferSource = () => ({ connect: (node: unknown) => node, start });
    createGain = () => ({ gain: { value: 0 }, connect: vi.fn() });
  }
  vi.stubGlobal('window', { AudioContext });
  const fetchFile = vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) }));
  vi.stubGlobal('fetch', fetchFile);
  vi.stubEnv('VITE_AUDIO_FILES', 'assets/audio/sfx/sfx_atk_slash.mp3,assets/audio/bgm/bgm_bamboo_battle.mp3');
  soundManager.unlock();
  soundManager.unlock();
  await vi.waitFor(() => expect(start).toHaveBeenCalledTimes(1));
  expect(fetchFile).toHaveBeenCalledTimes(2);
  soundManager.play('slash');
  soundManager.play('slash');
  expect(start).toHaveBeenCalledTimes(2);
  soundManager.setMuted(true);
  soundManager.suspend();
  soundManager.setMuted(false);
  expect(resume).not.toHaveBeenCalled();
  soundManager.resume();
  expect(resume).toHaveBeenCalledOnce();
});
