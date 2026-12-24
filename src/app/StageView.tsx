import { type RefObject, useEffect, useRef } from 'react';
import type { Movement } from '../audio/Ambience';
import type { Stage } from '../stage/Stage';
import { useReport } from '../store/report';
import { useApp } from '../store/settings';

interface Props {
  stageRef: RefObject<Stage | null>;
  holeRef: RefObject<HTMLElement | null>;
  /** O movimento da cena, para o som acompanhar. Nulo quando ela sai. */
  onMovement: (movement: Movement | null) => void;
  onFail: (reason: string) => void;
}

/** Liga o palco ao React: monta, entrega as configurações e desmonta. */
export function StageView({ stageRef, holeRef, onMovement, onFail }: Props) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let stage: Stage | null = null;
    let cancelled = false;

    const mount = async () => {
      // O Three.js só baixa depois que a tela inicial apareceu.
      const [{ Stage }, { Kaleidoscope }] = await Promise.all([
        import('../stage/Stage'),
        import('../experiences/kaleidoscope'),
      ]);
      if (cancelled || !host.current) return;
      const kaleidoscope = new Kaleidoscope();
      stage = new Stage(host.current, kaleidoscope, {
        label: 'Caleidoscópio generativo: um corredor infinito de vitrais espelhados',
        settings: useApp.getState,
        hole: () => holeRef.current?.getBoundingClientRect() ?? null,
        onReport: (report) => useReport.setState({ report }),
      });
      stageRef.current = stage;
      onMovement(kaleidoscope.motion);
      if (import.meta.env.MODE === 'e2e') window.__palco = stage;
      await stage.start();
      host.current.style.opacity = '1';
      if (useApp.getState().started) stage.focus();
    };
    mount().catch((error: unknown) => {
      console.error(error);
      if (!cancelled) onFail(error instanceof Error ? error.message : String(error));
    });

    return () => {
      cancelled = true;
      stage?.dispose();
      stageRef.current = null;
      onMovement(null);
      useReport.setState({ report: null });
    };
  }, [stageRef, holeRef, onMovement, onFail]);

  return <div ref={host} className="fixed inset-0 opacity-0 transition-opacity duration-700" />;
}
