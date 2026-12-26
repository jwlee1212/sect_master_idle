import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  use: { baseURL: 'http://127.0.0.1:4179', hasTouch: true, isMobile: true },
  webServer: { command: 'npm run dev -- --host 127.0.0.1 --port 4179 --strictPort', port: 4179 },
  projects: [[320,640],[390,844],[430,932]].map(([width,height]) => ({
    name: String(width), use: { viewport: { width, height } }
  })),
  expect: { toHaveScreenshot: { animations: 'disabled', maxDiffPixelRatio: 0.001 } }
});
