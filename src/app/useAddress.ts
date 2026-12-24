import { useEffect } from 'react';
import { useApp } from '../store/settings';

const INSIDE = 'kaleidoscope';
const home = location.pathname.replace(new RegExp(`${INSIDE}/?$`), '');
const isInside = () => (history.state as { inside?: boolean } | null)?.inside === true;

/** Mantém o endereço e o botão Voltar do navegador de acordo com a tela. */
export function useAddress() {
  const started = useApp((s) => s.started);

  useEffect(() => {
    // Quem abre o endereço da experiência passa pela página inicial, que traz o aviso.
    if (location.pathname !== home) history.replaceState(null, '', home);
    else if (isInside()) history.replaceState(null, '');

    const onPop = () => {
      const app = useApp.getState();
      if (isInside() && !app.started) app.enter(app.calm);
      else if (!isInside() && app.started) app.leave();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    if (started && !isInside()) history.pushState({ inside: true }, '', home + INSIDE);
    else if (!started && isInside()) history.back();
  }, [started]);
}
