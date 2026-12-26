import { test, expect } from '@playwright/test';

declare global {
  interface Window {
    advanceFrames(count: number): void;
    recordDecode(seconds: number): Promise<void>;
  }
}

test('전장과 장경각', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const decoded: number[] = [];
  await page.exposeFunction('recordDecode', (seconds: number) => decoded.push(seconds));
  await page.addInitScript(() => {
    const decode = AudioContext.prototype.decodeAudioData;
    AudioContext.prototype.decodeAudioData = async function (data, success, fail) {
      const buffer = await decode.call(this, data, success, fail);
      await window.recordDecode(buffer.duration);
      return buffer;
    };
    let seed = 42;
    Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  });
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await page.clock.pauseAt(new Date('2026-01-01T00:00:10Z'));
  // Preserve the exact frame for readback even if Chromium skips a compositor frame.
  await page.addInitScript(() => {
    // Drive Pixi at exact 16 ms intervals, including the first frame after loading.
    let now = 0;
    let nextId = 0;
    const frames = new Map<number, FrameRequestCallback>();
    Object.defineProperty(performance, 'now', { value: () => now });
    window.requestAnimationFrame = (callback) => {
      frames.set(++nextId, callback);
      return nextId;
    };
    window.cancelAnimationFrame = (id) => {
      frames.delete(id);
    };
    window.advanceFrames = (count) => {
      for (let i = 0; i < count; i++) {
        now += 16;
        for (const id of Array.from(frames.keys())) {
          const frame = frames.get(id);
          frames.delete(id);
          frame?.(now);
        }
      }
    };
    const proto = HTMLCanvasElement.prototype;
    proto.getContext = new Proxy(proto.getContext, {
      apply(target, canvas, args) {
        if (args[0].startsWith('webgl')) args[1] = { ...args[1], preserveDrawingBuffer: true };
        return Reflect.apply(target, canvas, args);
      }
    });
  });
  await page.goto('/');
  await expect(page.locator('canvas[data-ready]')).toBeVisible();
  await page.evaluate(() => window.advanceFrames(91));
  await page.clock.runFor(1456);
  await page.evaluate(async () => {
    await document.fonts.ready;
    const canvas = document.querySelector('canvas')!;
    const frame = new Image();
    frame.src = canvas.toDataURL();
    await frame.decode();
    frame.style.cssText = canvas.style.cssText;
    canvas.replaceWith(frame);
    frame.id = 'battle-frame';
    frame.addEventListener('restore', () => frame.replaceWith(canvas), { once: true });
  });
  await expect(page.locator('.nav-tab')).toHaveCount(5);
  await expect(page.locator('.top-hud .portrait-box')).toHaveCount(0);
  await expect(page.locator('.hero-pod-name')).toHaveText(['도윤', '유진', '백호', '소연', '아린']);
  await expect(page.locator('.hero-slot img[src$="doyun-face.png"]')).toBeVisible();
  await expect(page).toHaveScreenshot('battle.png');
  await page.locator('#battle-frame').dispatchEvent('restore');
  await page.locator('.res-chip--ticket').click();
  await expect(page.locator('.gacha-screen')).toBeVisible();
  await expect(page).toHaveScreenshot('pavilion.png');
  await page.getByRole('button', { name: /비급 뽑기 1회/ }).click();
  await page.getByRole('button', { name: /연출 건너뛰기/ }).click();
  await page.clock.runFor(1800);
  await page.evaluate(() => window.advanceFrames(30));
  await expect(page.locator('.gacha-reveal')).toBeVisible();
  await expect(page.locator('.gacha-top .res-chip')).toHaveText('1');
  await page.getByRole('button', { name: /전투로/ }).click();
  const mute = page.getByRole('button', { name: '음소거 전환' });
  await mute.click();
  await expect(mute).toHaveText('음소거');
  await mute.click();
  await expect(mute).toHaveText('소리');
  await expect.poll(() => decoded.length).toBe(4);
  const lengths = decoded.sort((a, b) => a - b);
  expect(lengths[0]).toBeGreaterThan(0.15);
  expect(lengths[2]).toBeLessThan(1.5);
  expect(lengths[3]).toBeCloseTo(24, 1);
  expect(errors).toEqual([]);
});
