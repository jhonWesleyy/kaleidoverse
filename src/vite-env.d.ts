/// <reference types="vite/client" />
import type { Ambience } from './audio/Ambience';
import type { KaleidoscopeScore } from './experiences/kaleidoscope/score';
import type { Stage } from './stage/Stage';

declare global {
  interface Window {
    /** Só existe na build de testes (modo e2e). */
    __palco?: Stage;
    __som?: { ambience: Ambience; Score: typeof KaleidoscopeScore };
  }
}
