export function Unsupported({ reason }: { reason: string }) {
  return (
    <main className="grid h-full place-content-center gap-3 p-6 text-center">
      <h1 className="font-display text-4xl">Kaleidoscope</h1>
      <p className="max-w-[48ch]">
        {reason === 'webgl2'
          ? 'Este navegador não oferece WebGL 2, necessário para o Kaleidoscope. Atualize o navegador ou ative a aceleração de hardware.'
          : 'Não foi possível iniciar os gráficos neste aparelho. Recarregue a página para tentar de novo.'}
      </p>
    </main>
  );
}
