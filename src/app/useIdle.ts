import { useEffect, useState } from 'react';

const EVENTS = ['pointermove', 'pointerdown', 'wheel', 'keydown', 'focusin'] as const;

/** Verdadeiro depois de um tempo sem interação, enquanto estiver ativo. */
export function useIdle(active: boolean, delay = 3500): boolean {
  const [idle, setIdle] = useState(false);

  useEffect(() => {
    if (!active) return;
    let timer = 0;
    const wake = () => {
      setIdle(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setIdle(true), delay);
    };
    const abort = new AbortController();
    for (const name of EVENTS) window.addEventListener(name, wake, { passive: true, signal: abort.signal });
    timer = window.setTimeout(() => setIdle(true), delay);
    return () => {
      abort.abort();
      window.clearTimeout(timer);
    };
  }, [active, delay]);

  return active && idle;
}
