import { defineConfig, devices } from '@playwright/test';

// Sem placa de vídeo no servidor de testes: o SwiftShader desenha por software.
const chromium = {
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
};

const SMALL = { width: 640, height: 400 };

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  workers: 1,
  forbidOnly: !!process.env.CI,
  // Uma linha por teste, com a duração: ajuda a separar servidor lento de defeito.
  reporter: 'list',
  use: { baseURL: 'http://localhost:4174', trace: 'retain-on-failure' },
  projects: [
    { name: 'computador', use: { viewport: SMALL, launchOptions: chromium }, grepInvert: /@so-celular/ },
    { name: 'celular', use: { ...devices['Pixel 7'], launchOptions: chromium }, grep: /@celular|@so-celular/ },
    // Os outros motores rodam no GitHub. A medição de flashes fica só no Chromium, porque o shader é o mesmo.
    {
      name: 'firefox',
      use: { browserName: 'firefox', viewport: SMALL, launchOptions: { firefoxUserPrefs: { 'webgl.force-enabled': true } } },
      grepInvert: /@so-celular/,
      testIgnore: /flashes/,
    },
    { name: 'safari', use: { browserName: 'webkit', viewport: SMALL }, grepInvert: /@so-celular/, testIgnore: /flashes/ },
    { name: 'iphone', use: { ...devices['iPhone 15'] }, grep: /@celular|@so-celular/ },
  ],
  webServer: {
    command: 'npx vite build --mode e2e --outDir dist-e2e && npx vite preview --outDir dist-e2e --port 4174 --strictPort',
    url: 'http://localhost:4174',
    reuseExistingServer: !process.env.CI,
  },
});
