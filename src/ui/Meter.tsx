import { useReport } from '../store/report';
import { round } from './format';

export function Meter() {
  const report = useReport((s) => s.report);
  if (!report) return null;
  return (
    <div className="pointer-events-none fixed right-4 safe-top rounded-xl bg-panel px-3.5 py-2 text-right text-[13px] leading-snug text-soft tabular-nums">
      <strong className="block text-[22px] leading-tight font-semibold text-ink">{round(report.fps)} fps</strong>
      {report.width} × {report.height}
    </div>
  );
}
