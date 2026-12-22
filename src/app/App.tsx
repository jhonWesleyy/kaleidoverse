import { useCallback, useEffect, useRef, useState } from 'react';
import type { Stage } from '../stage/Stage';
import { useApp } from '../store/settings';
import { Controls } from '../ui/Controls';
import { Intro } from '../ui/Intro';
import { Meter } from '../ui/Meter';
import { SettingsPanel } from '../ui/SettingsPanel';
import { Unsupported } from '../ui/Unsupported';
import { StageView } from './StageView';
import { useIdle } from './useIdle';

export function App() {
  const { started, paused, visit, enter, leave, togglePause } = useApp();
  const stageRef = useRef<Stage | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const idle = useIdle(started && !paused && !panelOpen);

  const shake = useCallback(() => stageRef.current?.input.requestShake(), []);
  const exit = useCallback(() => {
    setPanelOpen(false);
    leave();
  }, [leave]);

  useEffect(() => {
    if (!started) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const onControl = e.target instanceof Element && e.target.closest('button, input') !== null;
      switch (e.key.toLowerCase()) {
        case 'escape':
          if (panelOpen) setPanelOpen(false);
          else exit();
          break;
        case 'e':
          shake();
          break;
        case 'a':
          setPanelOpen((open) => !open);
          break;
        case ' ':
          // Em um botão, espaço já aciona o próprio botão.
          if (onControl) break;
          e.preventDefault();
          togglePause();
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [started, panelOpen, shake, exit, togglePause]);

  if (failure) return <Unsupported reason={failure} />;

  return (
    <>
      <StageView key={visit} stageRef={stageRef} onFail={setFailure} />
      {started ? (
        <>
          <Meter />
          <div
            className={`transition-opacity duration-500 focus-within:opacity-100 motion-reduce:transition-none ${idle ? 'pointer-events-none opacity-0' : ''}`}
          >
            {panelOpen && <SettingsPanel stageRef={stageRef} />}
            <Controls
              paused={paused}
              panelOpen={panelOpen}
              onExit={exit}
              onShake={shake}
              onPause={togglePause}
              onPanel={() => setPanelOpen((open) => !open)}
            />
          </div>
        </>
      ) : (
        <Intro
          onEnter={(calm) => {
            enter(calm);
            stageRef.current?.focus();
          }}
        />
      )}
    </>
  );
}
