import { useEffect, useState } from 'react';
import { Ambience, soundSupported } from '../audio/Ambience';
import { KaleidoscopeScore } from '../experiences/kaleidoscope/score';
import { useApp } from '../store/settings';

/** Liga o som às escolhas da pessoa. Devolve por onde a cena conta o seu movimento e por onde ouve o que toca. */
export function useSound() {
  const [ambience] = useState(() => new Ambience((ctx, out) => new KaleidoscopeScore(ctx, out)));

  useEffect(() => {
    if (!soundSupported()) return;
    if (import.meta.env.MODE === 'e2e') window.__som = { ambience, Score: KaleidoscopeScore };

    const sync = () => {
      const { started, paused, sound, volume, palette, calm } = useApp.getState();
      ambience.update({ wanted: started && sound && !paused, volume, palette, calm });
    };
    // Assinatura direta: roda ainda dentro do clique, como os navegadores exigem para liberar o som.
    const unsubscribe = useApp.subscribe(sync);
    const abort = new AbortController();
    const { signal } = abort;
    document.addEventListener('visibilitychange', sync, { signal });
    for (const name of ['pointerup', 'keydown'] as const) window.addEventListener(name, () => ambience.wake(), { signal });
    return () => {
      unsubscribe();
      abort.abort();
      ambience.dispose();
    };
  }, [ambience]);

  return ambience;
}
