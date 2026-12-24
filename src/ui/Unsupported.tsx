import still from '../assets/corredor.webp';

export function Unsupported({ reason }: { reason: string }) {
  return (
    <main className="grid h-full content-center justify-items-center gap-4 overflow-auto p-6 text-center">
      <img
        src={still}
        width={640}
        height={640}
        alt="Corredor de vitrais espelhados visto pela abertura de um caleidoscópio"
        className="w-[min(70vw,46vh)] rounded-full"
      />
      <h1 className="font-display text-5xl">Kaleidoverse</h1>
      <p className="max-w-[48ch]">
        {reason === 'webgl2'
          ? 'Este navegador não oferece WebGL 2, necessário para a experiência ao vivo. Atualize o navegador ou ative a aceleração de hardware.'
          : 'Não foi possível iniciar os gráficos neste aparelho. Recarregue a página para tentar de novo.'}
      </p>
    </main>
  );
}
