import type { GscMetricEntry } from '../../shared/types.ts';

export function SeoChart({ metrics }: { metrics: GscMetricEntry[] }) {
  // Aggregate by date across cities
  const byDate: Record<string, { impressions: number; clicks: number; conversions: number }> = {};
  for (const m of metrics) {
    if (!byDate[m.date]) {
      byDate[m.date] = { impressions: 0, clicks: 0, conversions: 0 };
    }
    byDate[m.date].impressions += m.impressions;
    byDate[m.date].clicks += m.clicks;
    byDate[m.date].conversions += m.conversions;
  }

  const dates = Object.keys(byDate).sort();
  if (dates.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
        Aucune métrique SEO enregistrée.
      </div>
    );
  }

  const series = dates.map((d) => ({ date: d, ...byDate[d] }));
  const maxImp = Math.max(...series.map((s) => s.impressions), 100);
  const maxClicks = Math.max(...series.map((s) => s.clicks), 10);

  const width = 640;
  const height = 210;
  const padX = 44;
  const padY = 22;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const toX = (idx: number) =>
    series.length === 1 ? padX + innerW / 2 : padX + (idx / (series.length - 1)) * innerW;
  const toYImp = (val: number) => padY + innerH - (val / maxImp) * innerH;
  const toYClicks = (val: number) => padY + innerH - (val / maxClicks) * innerH;

  const impPath = series.map((s, i) => `${i === 0 ? 'M' : 'L'} ${toX(i)} ${toYImp(s.impressions)}`).join(' ');
  const clicksPath = series.map((s, i) => `${i === 0 ? 'M' : 'L'} ${toX(i)} ${toYClicks(s.clicks)}`).join(' ');

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-3 text-xs text-slate-500">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
            <span className="w-3 h-0.5 bg-slate-400 inline-block" /> Impressions (GSC)
          </span>
          <span className="inline-flex items-center gap-1.5 text-blue-700 font-medium">
            <span className="w-3 h-0.5 bg-blue-600 inline-block" /> Clics organiques
          </span>
        </div>
        <span className="font-mono">Source : {metrics[0]?.source === 'mock' ? 'MOCK (démo)' : metrics[0]?.source}</span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-52 overflow-visible">
        {[0, 0.5, 1].map((ratio) => {
          const y = padY + innerH * (1 - ratio);
          return (
            <line
              key={ratio}
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              stroke="#e2e8f0"
              strokeDasharray="3 3"
            />
          );
        })}
        <path d={impPath} fill="none" stroke="#94a3b8" strokeWidth="2" />
        <path d={clicksPath} fill="none" stroke="#1d4ed8" strokeWidth="2.5" />
        {series.map((s, i) => (
          <g key={s.date}>
            <circle cx={toX(i)} cy={toYImp(s.impressions)} r="3.5" fill="#64748b" />
            <circle cx={toX(i)} cy={toYClicks(s.clicks)} r="4" fill="#1d4ed8" />
            <text
              x={toX(i)}
              y={height - 2}
              textAnchor="middle"
              className="fill-slate-500 text-[10px] font-mono"
            >
              {s.date.slice(0, 7)}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
