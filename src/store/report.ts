import { create } from 'zustand';
import type { StageReport } from '../stage/Stage';

/** Medições do palco, atualizadas no máximo duas vezes por segundo. */
export const useReport = create<{ report: StageReport | null }>()(() => ({ report: null }));
