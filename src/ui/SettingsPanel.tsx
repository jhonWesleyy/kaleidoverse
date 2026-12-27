import { type RefObject, useState } from 'react';
import { soundSupported } from '../audio/Ambience';
import { MIRRORS, PALETTE_NAMES } from '../experiences/kaleidoscope/options';
import type { Stage } from '../stage/Stage';
import { LEVELS, type QualityChoice } from '../stage/quality';
import { useReport } from '../store/report';
import { useApp } from '../store/settings';
import { Button } from './Button';
import { round } from './format';

const PALETTES = PALETTE_NAMES.map((name, value) => ({ name, value }));
const QUALITIES: readonly { name: string; value: QualityChoice }[] = [
  { name: 'Auto', value: 'auto' },
  { name: 'Baixa', value: 'baixa' },
  { name: 'Média', value: 'media' },
  { name: 'Alta', value: 'alta' },
];

export function SettingsPanel({ stageRef }: { stageRef: RefObject<Stage | null> }) {
  const { mirrors, palette, quality, calm, sound, volume, set } = useApp();
  const [touch] = useState(() => matchMedia('(pointer: coarse)').matches);

  return (
    <section
      id="ajustes"
      aria-label="Ajustes"
      className="fixed inset-x-3 bottom-[calc(max(1rem,env(safe-area-inset-bottom,0px))+3.5rem)] mx-auto grid max-h-[calc(100%-10rem)] max-w-[430px] gap-4 overflow-auto rounded-3xl border border-line bg-panel px-5 py-4"
    >
      <label className="block font-medium">
        <span className="flex justify-between">
          Espelhos <span className="font-normal text-soft">{mirrors * 2} reflexos</span>
        </span>
        <input
          type="range"
          className="h-11 w-full cursor-pointer accent-accent"
          min={MIRRORS.min}
          max={MIRRORS.max}
          value={mirrors}
          onChange={(e) => set({ mirrors: Number(e.target.value) })}
        />
      </label>
      <Options label="Atmosfera" options={PALETTES} value={palette} onChange={(value) => set({ palette: value })} />
      <Options label="Qualidade" options={QUALITIES} value={quality} onChange={(value) => set({ quality: value })} />
      {soundSupported() && (
        <label className="block font-medium">
          <span className="flex justify-between">
            Volume do som <span className="font-normal text-soft">{sound ? `${volume}%` : 'Som desligado'}</span>
          </span>
          <input
            type="range"
            className="h-11 w-full cursor-pointer accent-accent"
            min={0}
            max={100}
            step={5}
            value={volume}
            onChange={(e) => set({ volume: Number(e.target.value) })}
          />
        </label>
      )}
      <div className="flex items-center justify-between gap-3 text-sm text-soft">
        <p>
          <strong className="block text-ink">Movimento reduzido</strong>Viagem lenta, sem balanço
        </p>
        <Button filled={calm} aria-pressed={calm} aria-label="Movimento reduzido" onClick={() => set({ calm: !calm })}>
          {calm ? 'Ativado' : 'Ativar'}
        </Button>
      </div>
      <Measurement stageRef={stageRef} />
      <p className="text-sm text-soft">
        {touch
          ? 'Arraste para cima ou para baixo para viajar e para os lados para girar. Use dois dedos em pinça para acelerar.'
          : 'Mova o mouse para curvar o corredor, role para viajar, arraste para girar. Teclado: setas, espaço para pausar, E para embaralhar, S para o som, A para ajustes, Esc para sair.'}
      </p>
    </section>
  );
}

interface OptionsProps<T> {
  label: string;
  options: readonly { name: string; value: T }[];
  value: T;
  onChange: (value: T) => void;
}

function Options<T extends string | number>({ label, options, value, onChange }: OptionsProps<T>) {
  return (
    <fieldset>
      <legend className="font-medium">{label}</legend>
      <div className="mt-2 grid grid-cols-4 gap-1.5">
        {options.map((option) => (
          <Button
            key={option.value}
            filled={option.value === value}
            aria-pressed={option.value === value}
            size="small"
            onClick={() => onChange(option.value)}
          >
            {option.name}
          </Button>
        ))}
      </div>
    </fieldset>
  );
}

function Measurement({ stageRef }: { stageRef: RefObject<Stage | null> }) {
  const report = useReport((s) => s.report);
  const [copied, setCopied] = useState(false);
  const [fallback, setFallback] = useState<string | null>(null);

  const copy = async () => {
    if (!report) return;
    const hitches = stageRef.current?.hitches() ?? [];
    const longest = hitches.slice(0, 4).map(({ ms, ago }) => `${round(ms)} ms há ${round(ago)} s`);
    const { quality, sound } = useApp.getState();
    const text = [
      `Kaleidoscope: média ${round(report.average)} fps`,
      `piores quadros ${round(report.worst)} fps`,
      `${report.width}×${report.height}`,
      `engasgos ${hitches.length}${longest.length > 0 ? ` (${longest.join('; ')})` : ''}`,
      `som ${sound ? 'ligado' : 'desligado'}`,
      `qualidade ${quality} (nível ${report.level + 1} de ${LEVELS.length})`,
      `tela ${innerWidth}×${innerHeight} @${devicePixelRatio}`,
      `GPU ${stageRef.current?.gpuName ?? 'desconhecida'}`,
    ].join(', ');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setFallback(text);
    }
  };

  return (
    <div className="flex items-center justify-between gap-3 text-sm text-soft">
      <p className="min-w-0 wrap-break-word select-text">
        <strong className="block text-ink">Medidor de fps</strong>
        {fallback ??
          (report?.average
            ? `Média ${round(report.average)}, piores quadros ${round(report.worst)}`
            : 'Medindo…')}
      </p>
      <Button onClick={() => void copy()}>{copied ? 'Copiado' : 'Copiar'}</Button>
    </div>
  );
}
