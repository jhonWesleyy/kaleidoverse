import { defineConfig, devices } from '@playwright/test';

// Sem placa de vídeo no servidor de testes: o SwiftShader desenha por software.
const launchOptions = {
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
};

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  workers: 1,
  forbidOnly: !!process.env.CI,
  use: { baseURL: 'http://localhost:4174', launchOptions, trace: 'retain-on-failure' },
  projects: [
    { name: 'computador', use: { viewport: { width: 640, height: 400 } }, grepInvert: /@so-celular/ },
    { name: 'celular', use: { ...devices['Pixel 7'], launchOptions }, grep: /@celular|@so-celular/ },
  ],
  webServer: {
    command: 'npx vite build --mode e2e --outDir dist-e2e && npx vite preview --outDir dist-e2e --port 4174 --strictPort',
    url: 'http://localhost:4174',
    reuseExistingServer: !process.env.CI,
  },
});
