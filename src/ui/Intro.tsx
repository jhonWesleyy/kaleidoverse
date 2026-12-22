import { useApp } from '../store/settings';
import { Button } from './Button';

export function Intro({ onEnter }: { onEnter: (calm: boolean) => void }) {
  const calm = useApp((s) => s.calm);
  return (
    <main className="fixed inset-0 grid items-end overflow-auto bg-linear-to-b from-transparent from-10% to-night/95 to-65%">
      <div className="max-w-3xl p-6 pb-8 sm:px-[6vw]">
        <h1 className="font-display text-[clamp(44px,9vw,84px)] leading-none">Kaleidoscope</h1>
        <p className="mt-4 max-w-[56ch]">Um corredor infinito de vitrais espelhados, gerado ao vivo no seu navegador.</p>
        <p className="mt-3 max-w-[56ch]">
          <strong>Aviso de fotossensibilidade:</strong> há movimento contínuo, cores intensas e padrões repetitivos. O
          brilho muda de forma gradual para evitar flashes, mas isso não garante segurança para quem tem epilepsia
          fotossensível. Se sentir desconforto, pare e olhe para longe da tela.
        </p>
        <div className="mt-5 flex flex-wrap gap-2.5">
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
    </main>
  );
}
