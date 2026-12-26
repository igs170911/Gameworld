import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  timeout: 180_000,
  use: {
    baseURL: 'http://localhost:4173',
    viewport: { width: 390, height: 760 },
    // 測試機沒有顯示卡，畫素少一點才跑得動；版面大小不變
    deviceScaleFactor: 0.5,
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  },
  webServer: { command: 'npx vite preview --port 4173', port: 4173, reuseExistingServer: false },
});
