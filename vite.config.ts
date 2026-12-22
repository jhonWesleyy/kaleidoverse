import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Caminhos relativos: a mesma build funciona em qualquer endereço.
  base: './',
  plugins: [react(), tailwindcss()],
  test: { include: ['tests/unit/**/*.test.ts'] },
});
