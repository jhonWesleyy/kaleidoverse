import { useEffect, useState } from 'react';
import { Button } from './Button';

interface Props {
  paused: boolean;
  panelOpen: boolean;
  onExit: () => void;
  onShake: () => void;
  onPause: () => void;
  onPanel: () => void;
}

export function Controls({ paused, panelOpen, onExit, onShake, onPause, onPanel }: Props) {
  return (
    <nav aria-label="Controles" className="pointer-events-none fixed inset-x-0 safe-bottom flex justify-center gap-1.5 safe-x sm:gap-2 *:pointer-events-auto">
      <Button onClick={onExit}>Sair</Button>
      <Button onClick={onShake}>Embaralhar</Button>
      <Button filled={paused} onClick={onPause}>
        {paused ? 'Continuar' : 'Pausar'}
      </Button>
      <FullscreenButton />
      <Button filled={panelOpen} aria-expanded={panelOpen} aria-controls="ajustes" onClick={onPanel}>
        Ajustes
      </Button>
    </nav>
  );
}

function FullscreenButton() {
  const [active, setActive] = useState(() => document.fullscreenElement !== null);
  const [allowed, setAllowed] = useState(() => document.fullscreenEnabled);

  useEffect(() => {
    const sync = () => setActive(document.fullscreenElement !== null);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  if (!allowed) return null;
  const toggle = () => {
    const change = active ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    change.catch(() => setAllowed(false));
  };
  return (
    <Button className="max-sm:hidden" onClick={toggle}>
      {active ? 'Sair da tela cheia' : 'Tela cheia'}
    </Button>
  );
}
