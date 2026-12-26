import { defineConfig } from '@playwright/test';

import { portOffset } from './workspace';

const port = 4179 + portOffset;
export default defineConfig({
  testDir: './e2e',
  use: { baseURL: `http://127.0.0.1:${port}`, hasTouch: true, isMobile: true },
  webServer: { command: `npm run dev -- --host 127.0.0.1 --port ${port} --strictPort`, port },
  projects: [[320,640],[390,844],[430,932]].map(([width,height]) => ({
    name: String(width), use: { viewport: { width, height } }
  })),
  expect: { toHaveScreenshot: { animations: 'disabled', maxDiffPixelRatio: 0.001 } }
});
