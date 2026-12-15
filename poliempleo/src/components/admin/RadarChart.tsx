import type { RadarPoint } from "@/lib/observatorioIntegrado";

/** Gráfico de araña (Radar Chart SVG) en paleta azul petróleo para visualizar el balance anual del Observatorio. */
export function RadarChart({ data, title }: { data: RadarPoint[]; title?: string }) {
  if (!data.length) return null;

  const size = 320;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 104;
  const levels = [0.2, 0.4, 0.6, 0.8, 1];
  const n = data.length;

  const pointAt = (index: number, ratio: number) => {
    const angle = (Math.PI * 2 * index) / n - Math.PI / 2;
    return {
      x: cx + Math.cos(angle) * radius * ratio,
      y: cy + Math.sin(angle) * radius * ratio,
    };
  };

  const dataPoints = data.map((d, i) => {
    const ratio = d.max > 0 ? Math.max(0.06, Math.min(1, d.value / d.max)) : 0.06;
    return { ...pointAt(i, ratio), ...d };
  });

  const polygonPath = dataPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

  return (
    <div className="flex flex-col items-center">
      {title ? <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</p> : null}
      <svg viewBox={`0 0 ${size} ${size}`} className="h-72 w-full max-w-[340px] overflow-visible" role="img" aria-label={title || "Gráfico de araña del Observatorio"}>
        {/* Telaraña concéntrica */}
        {levels.map((lv) => {
          const pts = data
            .map((_, i) => {
              const p = pointAt(i, lv);
              return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
            })
            .join(" ");
          return (
            <polygon
              key={lv}
              points={pts}
              fill={lv === 1 ? "rgba(20, 89, 98, 0.03)" : "none"}
              stroke="#cbd5e1"
              strokeWidth={lv === 1 ? 1.2 : 0.8}
              strokeDasharray={lv === 1 ? undefined : "3 3"}
            />
          );
        })}

        {/* Ejes radiales */}
        {data.map((d, i) => {
          const end = pointAt(i, 1);
          const lbl = pointAt(i, 1.24);
          const anchor = lbl.x < cx - 10 ? "end" : lbl.x > cx + 10 ? "start" : "middle";
          return (
            <g key={d.axis}>
              <line x1={cx} y1={cy} x2={end.x} y2={end.y} stroke="#cbd5e1" strokeWidth={0.9} />
              <text
                x={lbl.x}
                y={lbl.y}
                textAnchor={anchor}
                dominantBaseline="central"
                className="fill-slate-700 text-[10.5px] font-semibold"
              >
                {d.axis}
              </text>
              <text
                x={lbl.x}
                y={lbl.y + 13}
                textAnchor={anchor}
                dominantBaseline="central"
                className="fill-[#145962] text-[10px] font-bold"
              >
                ({d.value})
              </text>
            </g>
          );
        })}

        {/* Área de datos en azul petróleo */}
        <polygon
          points={polygonPath}
          fill="rgba(20, 89, 98, 0.22)"
          stroke="#145962"
          strokeWidth={2.2}
          strokeLinejoin="round"
        />

        {/* Vértices */}
        {dataPoints.map((p) => (
          <circle key={p.axis} cx={p.x} cy={p.y} r={4} fill="#145962" stroke="#ffffff" strokeWidth={1.8}>
            <title>{`${p.axis}: ${p.value}`}</title>
          </circle>
        ))}
      </svg>
    </div>
  );
}
