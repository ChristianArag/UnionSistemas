"use client";

import { useCallback, useEffect, useState } from "react";
import { HorizontalBarChart, PieChart } from "@/components/ui/KpiCharts";
import { Icon } from "@/components/ui/Icons";
import { ColumnLabel } from "@/components/ui/Tooltip";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

type KpiModalidad = "laborales" | "comunitario";

interface TechItem {
  tecnologia: string;
  frecuencia: number;
  porcentaje: number;
}

interface PartnerRow {
  empresa: string;
  pasantias_remuneradas: number;
  practicas_no_remuneradas: number;
  score: number;
  alta_prioridad: boolean;
}

export interface KpisComisionPayload {
  semestre: string;
  modalidad?: string;
  semestres_disponibles: string[];
  dgip_disponible: boolean;
  totales: {
    formularios: number;
    estudiantes_unicos: number;
    matriculados_asignatura: number;
  };
  formalizacion: {
    porcentaje: number;
    estudiantes_con_convenio_proyecto: number;
    total_estudiantes: number;
    formularios_formalizados: number;
    formularios_autogestion: number;
    donut: { label: string; value: number }[];
  };
  cobertura_institucional: {
    porcentaje: number;
    gestionadas_cpp: number;
    total_practicas: number;
  };
  sostenibilidad_red: {
    porcentaje: number;
    proyectos_multiuso: number;
    total_proyectos_activos: number;
    periodos_ventana: string[];
  };
  pertinencia_academica: { tech_stack: TechItem[] };
  eficacia_culminacion: {
    porcentaje: number;
    estudiantes_finalizados: number;
    alumnos_matriculados: number;
  };
  eficiencia_operativa: {
    porcentaje: number;
    dias_promedio_comision: number;
    dias_promedio_proceso: number;
    muestras: number;
  };
  ranking_partners: PartnerRow[];
  estadisticas_acta?: Record<string, unknown>;
}

interface KpiHoja3ComisionProps {
  semestre: string;
  semestresDisponibles?: string[];
  onSemestreChange?: (s: string) => void;
  modalidad: KpiModalidad;
  onModalidadChange: (m: KpiModalidad) => void;
  onExportPracticas: () => void;
  onExportMatrix: () => void;
}

const DONUT_COLORS = ["#1D4ED8", "#94A3B8"];

function SkeletonRow() {
  return (
    <div className="animate-pulse space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
      <div className="h-4 w-48 rounded bg-slate-200" />
      <div className="h-24 rounded-xl bg-slate-100" />
    </div>
  );
}

export function KpiHoja3Comision({
  semestre,
  semestresDisponibles,
  onSemestreChange,
  modalidad,
  onModalidadChange,
  onExportPracticas,
  onExportMatrix,
}: KpiHoja3ComisionProps) {
  const [data, setData] = useState<KpisComisionPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (semestre && semestre !== "TODOS") params.set("semestre", semestre);
      params.set("modalidad", modalidad);
      const res = await fetch(
        `${API_URL}/secretaria/kpis-comision?${params.toString()}`,
      );
      if (!res.ok) throw new Error((await res.text()) || `HTTP ${res.status}`);
      setData((await res.json()) as KpisComisionPayload);
    } catch (err) {
      console.error("[KpiHoja3]", err);
      setError(
        err instanceof Error ? err.message : "No se pudieron cargar los KPIs.",
      );
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [semestre, modalidad]);

  useEffect(() => {
    void load();
  }, [load]);

  const donut =
    data?.formalizacion.donut.map((d, i) => ({
      label: d.label,
      value: d.value,
      color: DONUT_COLORS[i % DONUT_COLORS.length],
    })) ?? [];

  const coberturaDonut = data
    ? [
        {
          label: "Gestionadas CPP",
          value: data.cobertura_institucional.gestionadas_cpp,
          color: "#0284C7",
        },
        {
          label: "Autogestión",
          value: Math.max(
            0,
            data.cobertura_institucional.total_practicas -
              data.cobertura_institucional.gestionadas_cpp,
          ),
          color: "#94A3B8",
        },
      ]
    : [];

  const eficaciaDonut = data
    ? [
        {
          label: "Finalizados",
          value: data.eficacia_culminacion.estudiantes_finalizados,
          color: "#059669",
        },
        {
          label: "Pendientes / no finalizados",
          value: Math.max(
            0,
            data.eficacia_culminacion.alumnos_matriculados -
              data.eficacia_culminacion.estudiantes_finalizados,
          ),
          color: "#CBD5E1",
        },
      ]
    : [];

  const techBars =
    data?.pertinencia_academica.tech_stack.map((t) => ({
      label: t.tecnologia,
      value: t.frecuencia,
      pct: t.porcentaje,
    })) ?? [];

  return (
    <div className="space-y-6 bg-slate-50 p-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          {/* Título "KPI" y selector de modalidad integrado */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-4">
            <h2 className="text-xl font-extrabold tracking-tight text-slate-900">
              KPI
            </h2>
            <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200/80 shadow-xs">
              <button
                type="button"
                onClick={() => onModalidadChange("laborales")}
                className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all ${
                  modalidad === "laborales"
                    ? "bg-[#0F2C59] text-white shadow-xs"
                    : "text-slate-600 hover:text-[#0F2C59]"
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Icon.Briefcase size={14} strokeWidth={1.75} />
                  Prácticas Laborales
                </span>
              </button>
              <button
                type="button"
                onClick={() => onModalidadChange("comunitario")}
                className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all ${
                  modalidad === "comunitario"
                    ? "bg-[#0F766E] text-white shadow-xs"
                    : "text-slate-600 hover:text-[#115E59]"
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Icon.Handshake size={14} strokeWidth={1.75} />
                  Servicio Comunitario
                </span>
              </button>
            </div>
          </div>

          {/* Selector de Semestre y Botones de acción unificados */}
          <div className="flex flex-wrap items-center gap-3">
            {onSemestreChange && (
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
                <span className="text-slate-500 uppercase tracking-wider text-[11px]">Semestre:</span>
                <select
                  value={semestre}
                  onChange={(e) => onSemestreChange(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-xs outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                >
                  {(semestresDisponibles || ["TODOS"]).map((s) => (
                    <option key={s} value={s}>
                      {s === "TODOS" ? "Todos los semestres" : s}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <div className="h-5 w-px bg-slate-200 hidden sm:block" />

            <button
              type="button"
              onClick={onExportPracticas}
              className="cursor-pointer rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 flex items-center gap-1.5"
            >
              <span className="inline-flex items-center gap-1.5">
                <Icon.BarChart2 size={14} />
                <span>Exportar Prácticas / Convenios</span>
              </span>
            </button>
            <button
              type="button"
              onClick={onExportMatrix}
              className="cursor-pointer rounded-xl bg-slate-700 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-slate-800 flex items-center gap-1.5"
            >
              <span className="inline-flex items-center gap-1.5">
                <Icon.FileSpreadsheet size={14} />
                <span>Matriz 3 hojas</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => void load()}
              className="cursor-pointer rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-xs transition hover:bg-slate-50 flex items-center gap-1.5"
            >
              <span className="inline-flex items-center gap-1.5">
                <Icon.RefreshCw size={13} />
                <span>Actualizar</span>
              </span>
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {error}
          </div>
        )}

        {data && !loading ? (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
            <span>
              Semestre: <strong className="font-semibold text-slate-900">{semestre}</strong>
            </span>
            <span className="text-slate-300">·</span>
            <span>
              Registros en vista:{" "}
              <strong className="font-mono text-slate-900">
                {data.totales.formularios}
              </strong>
            </span>
            <span className="text-slate-300">·</span>
            <span>
              Estudiantes únicos:{" "}
              <strong className="font-mono text-slate-900">
                {data.totales.estudiantes_unicos}
              </strong>
            </span>
            <span className="text-slate-300">·</span>
            <span>
              DGIP:{" "}
              <strong className={data.dgip_disponible ? "text-emerald-700" : "text-slate-500"}>
                {data.dgip_disponible ? "conectado" : "no disponible"}
              </strong>
            </span>
          </div>
        ) : null}
      </div>

      {loading && !data ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </div>
      ) : data ? (
        <>
          {/* 1–2 */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900">
                  1. Formalización y Relacionamiento Estratégico
                </h3>
                <span className="font-mono text-lg font-extrabold text-blue-700">
                  {data.formalizacion.porcentaje}%
                </span>
              </div>
              <PieChart data={donut} />
            </div>

            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900">
                  2. Cobertura Institucional (CPP vs Autogestión)
                </h3>
                <span className="font-mono text-lg font-extrabold text-sky-700">
                  {data.cobertura_institucional.porcentaje}%
                </span>
              </div>
              <PieChart data={coberturaDonut} />
              <p className="text-xs text-slate-600">
                {data.cobertura_institucional.gestionadas_cpp} CPP /{" "}
                {data.cobertura_institucional.total_practicas} prácticas
              </p>
            </div>
          </div>

          {/* 3–4 */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900">
                  3. Sostenibilidad de la Red
                </h3>
                <span className="font-mono text-lg font-extrabold text-indigo-700">
                  {data.sostenibilidad_red.porcentaje}%
                </span>
              </div>
              <div className="h-3 overflow-hidden rounded-full border border-slate-200 bg-slate-100">
                <div
                  className="h-full rounded-full bg-indigo-600 transition-all duration-700"
                  style={{
                    width: `${Math.min(100, Math.max(0, data.sostenibilidad_red.porcentaje))}%`,
                  }}
                />
              </div>
              <p className="text-xs text-slate-600">
                {data.sostenibilidad_red.proyectos_multiuso} multiuso /{" "}
                {data.sostenibilidad_red.total_proyectos_activos} activos
              </p>
              <HorizontalBarChart
                data={[
                  {
                    label: "Multiuso",
                    value: data.sostenibilidad_red.proyectos_multiuso,
                    pct: data.sostenibilidad_red.porcentaje,
                  },
                  {
                    label: "Resto activos",
                    value: Math.max(
                      0,
                      data.sostenibilidad_red.total_proyectos_activos -
                        data.sostenibilidad_red.proyectos_multiuso,
                    ),
                    pct: Math.max(
                      0,
                      100 - data.sostenibilidad_red.porcentaje,
                    ),
                  },
                ]}
                barColor="#4F46E5"
              />
            </div>

            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="border-b border-slate-100 pb-3 text-sm font-bold text-slate-900">
                4. Calidad y Pertinencia Académica (Tech Stack)
              </h3>
              <HorizontalBarChart data={techBars} barColor="#0F766E" />
            </div>
          </div>

          {/* 5–6 */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900">
                  5. Eficacia de Culminación del Trámite
                </h3>
                <span className="font-mono text-lg font-extrabold text-emerald-700">
                  {data.eficacia_culminacion.porcentaje}%
                </span>
              </div>
              <PieChart data={eficaciaDonut} />
              <p className="text-xs text-slate-600">
                {data.eficacia_culminacion.estudiantes_finalizados}/
                {data.eficacia_culminacion.alumnos_matriculados} matriculados
              </p>
            </div>

            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900">
                  6. Eficiencia Operativa del Proceso
                </h3>
                <span className="font-mono text-lg font-extrabold text-amber-800">
                  {data.eficiencia_operativa.porcentaje}%
                </span>
              </div>
              <HorizontalBarChart
                data={[
                  {
                    label: "Días comisión",
                    value: data.eficiencia_operativa.dias_promedio_comision,
                  },
                  {
                    label: "Días proceso",
                    value: data.eficiencia_operativa.dias_promedio_proceso,
                  },
                ]}
                barColor="#D97706"
              />
              <p className="text-xs text-slate-600">
                Muestra: {data.eficiencia_operativa.muestras} trámites con fechas
              </p>
            </div>
          </div>

          {/* 7 */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-3 border-b border-slate-100 pb-3 text-sm font-bold text-slate-900">
              7. Ranking de Partners Estratégicos
            </h3>
            <div className="max-h-80 overflow-auto rounded-xl border border-slate-200">
              <table className="min-w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-800 text-white">
                  <tr>
                    <th className="px-3 py-2"><ColumnLabel name="#" fullName="Número" /></th>
                    <th className="px-3 py-2"><ColumnLabel name="Empresa" /></th>
                    <th className="px-3 py-2 text-right"><ColumnLabel name="Rem." fullName="Pasantías remuneradas" /></th>
                    <th className="px-3 py-2 text-right"><ColumnLabel name="No rem." fullName="Pasantías no remuneradas" /></th>
                    <th className="px-3 py-2 text-right"><ColumnLabel name="Score" /></th>
                    <th className="px-3 py-2"><ColumnLabel name="Prioridad" /></th>
                  </tr>
                </thead>
                <tbody>
                  {data.ranking_partners.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-3 py-6 text-center italic text-slate-400"
                      >
                        Sin empresas en esta modalidad/periodo
                      </td>
                    </tr>
                  ) : (
                    data.ranking_partners.map((row, idx) => (
                      <tr
                        key={`${row.empresa}-${idx}`}
                        className={idx % 2 === 0 ? "bg-white" : "bg-slate-50/80"}
                      >
                        <td className="px-3 py-2 font-mono text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-2 font-semibold text-slate-800">
                          {row.empresa}
                        </td>
                        <td className="px-3 py-2 text-right font-mono">
                          {row.pasantias_remuneradas}
                        </td>
                        <td className="px-3 py-2 text-right font-mono">
                          {row.practicas_no_remuneradas}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-extrabold">
                          {row.score}
                        </td>
                        <td className="px-3 py-2">
                          {row.alta_prioridad ? (
                            <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold uppercase text-amber-800">
                              Alta
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
