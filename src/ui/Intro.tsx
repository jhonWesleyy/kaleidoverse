import { type RefObject, useEffect } from 'react';
import { useApp } from '../store/settings';
import { Button } from './Button';

interface Props {
  /** O círculo da página por onde se vê a experiência. O palco desenha dentro e em volta dele. */
  holeRef: RefObject<HTMLDivElement | null>;
  /** A pessoa já entrou e os textos estão saindo de cena. */
  leaving: boolean;
  onMove: () => void;
  onEnter: (calm: boolean) => void;
}

export function Intro({ holeRef, leaving, onMove, onEnter }: Props) {
  const calm = useApp((s) => s.calm);

  useEffect(() => {
    if (!holeRef.current) return;
    // O texto muda de altura quando as fontes chegam, e a abertura acompanha.
    const observer = new ResizeObserver(onMove);
    observer.observe(holeRef.current);
    return () => observer.disconnect();
  }, [holeRef, onMove]);

  return (
    <main
      inert={leaving}
      onScroll={onMove}
      className={`fixed inset-0 overflow-auto transition-opacity duration-500 ${leaving ? 'opacity-0' : ''}`}
    >
      <div className="grid min-h-full grid-rows-[minmax(9.5rem,1fr)_auto] gap-4 p-5 wide:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] wide:grid-rows-1 wide:gap-[4vw] wide:px-[6vw] wide:py-8 short:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] short:py-4">
        <div className="gate-space grid place-items-center wide:sticky wide:top-8 wide:order-2 wide:h-[calc(100dvh-4rem)]">
          <div ref={holeRef} className="gate-hole cursor-pointer rounded-full" onClick={() => onEnter(calm)} />
        </div>
        <div className="max-w-[34rem] self-center">
          <h1 className="font-display text-[clamp(2.75rem,14vw,4.5rem)] leading-[.95] wide:text-[clamp(3rem,7.4vw,7.5rem)] short:text-[2.75rem]">
            Kaleidoverse
          </h1>
          <p className="mt-3 max-w-[44ch] leading-snug wide:mt-6 wide:text-xl short:mt-2 short:text-base">
            Atravesse um corredor infinito de vitrais espelhados, desenhado ao vivo no seu navegador.
          </p>
          <p className="mt-4 max-w-[60ch] text-sm leading-snug text-soft wide:mt-6 wide:leading-relaxed short:mt-3 short:leading-snug">
            <strong className="text-ink">Aviso de fotossensibilidade:</strong> há movimento contínuo, cores intensas e
            padrões repetitivos. O brilho muda de forma gradual para evitar flashes, mas isso não garante segurança para
            quem tem epilepsia fotossensível. Se sentir desconforto, pare e olhe para longe da tela.
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5 wide:mt-7 short:mt-4">
            {!calm && (
              <Button filled size="large" onClick={() => onEnter(false)}>
                Entrar
              </Button>
            )}
            <Button filled={calm} size="large" onClick={() => onEnter(true)}>
              Entrar com movimento reduzido
            </Button>
          </div>
        </div>
      </div>
    </main>
  );
}
