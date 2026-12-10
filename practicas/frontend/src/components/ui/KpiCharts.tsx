"use client";

import React from "react";

export interface ChartDataItem {
  nombre: string;
  count: number;
  pct: number;
}

const COLOR_PALETTES: Record<string, string[]> = {
  listEmpresas: ["#2563EB", "#3B82F6", "#60A5FA", "#93C5FD", "#BFDBFE"],
  listTutores: ["#7C3AED", "#8B5CF6", "#A78BFA", "#C4B5FD", "#DDD6FE"],
  listTipos: ["#059669", "#2563EB", "#D97706", "#DC2626"],
  listGestion: ["#D97706", "#EC4899", "#8B5CF6"],
  listCarrera: ["#0D9488", "#0284C7", "#6366F1", "#F59E0B", "#10B981"],
  listPagadas: ["#E11D48", "#10B981", "#64748B"],
  listConval: ["#0891B2", "#64748B", "#F59E0B"],
  listEstado: ["#10B981", "#F59E0B", "#6366F1", "#EF4444"],
  listTipoConval: ["#0284C7", "#0D9488", "#8B5CF6", "#D97706"],
  listConvenio: ["#2563EB", "#059669", "#D97706", "#DC2626", "#7C3AED"],
  listOrigen: ["#4F46E5", "#0891B2", "#059669"],
  listFormalizacion: ["#1D4ED8", "#94A3B8"],
  listCobertura: ["#2563EB", "#F59E0B"],
  listSostenibilidad: ["#4F46E5", "#CBD5E1"],
  listTechStack: ["#0D9488", "#14B8A6", "#2DD4BF", "#5EEAD4", "#99F6E4"],
  listEficacia: ["#059669", "#94A3B8"],
  listEficiencia: ["#D97706", "#FDE68A"],
  listPartners: ["#1E3A8A", "#2563EB", "#3B82F6", "#60A5FA", "#93C5FD"],
  default: ["#2563EB", "#059669", "#D97706", "#DC2626", "#7C3AED", "#0891B2", "#EC4899"],
};

// ─── Componente de Gráfico de Pastel / Dona (Pie Chart SVG interactivo) ──────
export function PieChart({ data }: { data: { label: string; value: number; color: string }[] }) {
  const total = data.reduce((sum, d) => sum + d.value, 0) || 1;
  let cumulativePercent = 0;

  const gradientStops = data
    .map((d) => {
      const start = cumulativePercent;
      const percent = (d.value / total) * 100;
      cumulativePercent += percent;
      return `${d.color} ${start}% ${cumulativePercent}%`;
    })
    .join(", ");

  return (
    <div className="flex flex-col sm:flex-row items-center gap-5 my-2">
      <div className="relative w-36 h-36 flex-shrink-0 flex items-center justify-center">
        <div
          className="w-full h-full rounded-full shadow-md border-4 border-white transition-all duration-500 hover:scale-105"
          style={{ background: data.length > 0 ? `conic-gradient(${gradientStops})` : "#E2E8F0" }}
        />
        <div className="absolute w-18 h-18 bg-white rounded-full flex flex-col items-center justify-center shadow-inner">
          <span className="text-xs font-extrabold text-slate-800 font-mono">{total}</span>
          <span className="text-[9px] text-slate-400 font-bold uppercase">Total</span>
        </div>
      </div>

      <div className="space-y-1.5 flex-1 w-full text-xs max-h-48 overflow-y-auto pr-1">
        {data.map((d, idx) => {
          const pct = Math.round((d.value / total) * 100);
          return (
            <div key={`${d.label}-${idx}`} className="flex items-center justify-between gap-3 p-1 rounded-lg hover:bg-slate-100/80 transition-colors">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-3.5 h-3.5 rounded-full flex-shrink-0 shadow-xs" style={{ backgroundColor: d.color }} />
                <span className="font-semibold text-slate-800 truncate" title={d.label}>{d.label}</span>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <span className="font-mono text-slate-500 font-medium">({d.value})</span>
                <span className="font-mono font-extrabold text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200 text-[11px] shadow-2xs">
                  {pct}%
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Componente de Gráfico de Barras Verticales ──────────────────────────────
function VerticalBarChart({
  data,
  barColor = "#2563EB",
}: {
  data: { label: string; value: number; pct: number }[];
  barColor?: string;
}) {
  const maxVal = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className="space-y-2 w-full my-2">
      <div className="flex items-end justify-between h-36 pt-5 pb-2 px-3 border-b border-l border-slate-300 bg-white rounded-xl shadow-inner gap-2">
        {data.map((d, idx) => {
          const heightPct = Math.max(14, Math.round((d.value / maxVal) * 100));
          return (
            <div key={`${d.label}-${idx}`} className="flex flex-col items-center gap-1.5 flex-1 group h-full justify-end">
              <span className="text-[10px] font-mono font-bold text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 shadow-2xs">
                {d.value} ({d.pct}%)
              </span>
              <div className="w-full max-w-[42px] bg-slate-100 rounded-t-md overflow-hidden flex items-end h-28 border border-slate-200">
                <div
                  className="w-full rounded-t-md transition-all duration-500 group-hover:brightness-110 shadow-sm"
                  style={{ height: `${heightPct}%`, backgroundColor: barColor }}
                />
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-between px-1 text-[10px] text-slate-600 font-semibold gap-1">
        {data.map((d, idx) => (
          <span key={`${d.label}-${idx}`} className="truncate max-w-[85px] text-center flex-1" title={d.label}>
            {d.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Barras horizontales (tech stack / habilidades). */
export function HorizontalBarChart({
  data,
  barColor = "#0D9488",
}: {
  data: { label: string; value: number; pct?: number }[];
  barColor?: string;
}) {
  const maxVal = Math.max(...data.map((d) => d.value), 1);
  if (data.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center text-xs italic text-slate-400">
        Sin coincidencias de tecnologías en habilidades registradas
      </div>
    );
  }
  return (
    <div className="space-y-2.5 w-full">
      {data.map((d, idx) => {
        const widthPct = Math.max(4, Math.round((d.value / maxVal) * 100));
        return (
          <div key={`${d.label}-${idx}`} className="grid grid-cols-[7.5rem_1fr_auto] items-center gap-2">
            <span className="truncate text-xs font-semibold text-slate-700" title={d.label}>
              {d.label}
            </span>
            <div className="h-3 overflow-hidden rounded-full border border-slate-200 bg-slate-100">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${widthPct}%`, backgroundColor: barColor }}
              />
            </div>
            <span className="font-mono text-[11px] font-bold tabular-nums text-slate-800">
              {d.value}
              {typeof d.pct === "number" ? (
                <span className="ml-1 font-medium text-slate-500">({d.pct}%)</span>
              ) : null}
            </span>
          </div>
        );
      })}
    </div>
  );
}

// ─── Componente Unificado para renderizar Gráfico según Tipo y ID ───────────
export function KpiChartVisual({
  tipoChart,
  id,
  data,
}: {
  tipoChart: "pie" | "bar";
  id: string;
  data: ChartDataItem[];
}) {
  if (!data || data.length === 0) {
    return (
      <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-center text-xs text-slate-400 italic">
        Sin datos para visualizar gráfico
      </div>
    );
  }

  const palette = COLOR_PALETTES[id] || COLOR_PALETTES.default;

  if (tipoChart === "pie") {
    const pieData = data.map((item, idx) => {
      let color = palette[idx % palette.length];
      if (item.nombre.includes("Sí")) color = "#059669";
      if (item.nombre.includes("No") && !item.nombre.includes("Convalid")) color = "#DC2626";
      return {
        label: item.nombre,
        value: item.count,
        color,
      };
    });

    return (
      <div className="p-3 bg-slate-50/70 border border-slate-200 rounded-xl my-2">
        <PieChart data={pieData} />
      </div>
    );
  }

  const barData = data.slice(0, 6).map((item) => ({
    label: item.nombre.length > 15 ? item.nombre.slice(0, 15) + "…" : item.nombre,
    value: item.count,
    pct: item.pct,
  }));

  const mainBarColor = palette[0] || "#2563EB";

  return (
    <div className="p-3 bg-slate-50/70 border border-slate-200 rounded-xl my-2">
      <VerticalBarChart data={barData} barColor={mainBarColor} />
    </div>
  );
}
