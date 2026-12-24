import { useCallback, useEffect, useRef, useState } from 'react';
import type { Stage } from '../stage/Stage';
import { useApp } from '../store/settings';
import { Controls } from '../ui/Controls';
import { Intro } from '../ui/Intro';
import { Meter } from '../ui/Meter';
import { SettingsPanel } from '../ui/SettingsPanel';
import { SoundButton } from '../ui/SoundButton';
import { Unsupported } from '../ui/Unsupported';
import { StageView } from './StageView';
import { useAddress } from './useAddress';
import { useIdle } from './useIdle';
import { useSound } from './useSound';

/** Tempo para os textos da página inicial sumirem depois de entrar. */
const INTRO_FADE_MS = 500;

export function App() {
  const { started, paused, visit, enter, leave, togglePause, toggleSound } = useApp();
  const stageRef = useRef<Stage | null>(null);
  const holeRef = useRef<HTMLDivElement>(null);
  const [introGone, setIntroGone] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const idle = useIdle(started && !paused && !panelOpen);

  const followMovement = useSound();
  useAddress();

  const refresh = useCallback(() => stageRef.current?.refresh(), []);
  const shake = useCallback(() => stageRef.current?.input.requestShake(), []);
  const exit = useCallback(() => {
    setPanelOpen(false);
    leave();
  }, [leave]);

  useEffect(() => {
    if (!started) return;
    const timer = window.setTimeout(() => setIntroGone(true), INTRO_FADE_MS);
    return () => {
      window.clearTimeout(timer);
      setIntroGone(false);
    };
  }, [started]);

  useEffect(() => {
    if (!started) return;
    // Qualquer toque ou tecla apressa a travessia do portal.
    const skip = () => stageRef.current?.skipGate();
    window.addEventListener('pointerdown', skip);
    window.addEventListener('keydown', skip);
    return () => {
      window.removeEventListener('pointerdown', skip);
      window.removeEventListener('keydown', skip);
    };
  }, [started]);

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
        case 's':
          toggleSound();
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
  }, [started, panelOpen, shake, exit, togglePause, toggleSound]);

  if (failure) return <Unsupported reason={failure} />;

  return (
    <>
      <StageView key={visit} stageRef={stageRef} holeRef={holeRef} onMovement={followMovement} onFail={setFailure} />
      {started && (
        <>
          <Meter />
          <div
            className={`transition-opacity duration-500 focus-within:opacity-100 motion-reduce:transition-none ${idle ? 'pointer-events-none opacity-0' : ''}`}
          >
            <SoundButton />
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
      )}
      {!(started && introGone) && (
        <Intro
          holeRef={holeRef}
          leaving={started}
          onMove={refresh}
          onEnter={(calm) => {
            enter(calm);
            stageRef.current?.focus();
          }}
        />
      )}
    </>
  );
}
