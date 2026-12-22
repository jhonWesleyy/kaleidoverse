/// <reference types="vite/client" />
import type { Stage } from './stage/Stage';

declare global {
  interface Window {
    /** Só existe na build de testes (modo e2e). */
    __palco?: Stage;
  }
}
