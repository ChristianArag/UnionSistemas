"use client";

import { cn } from "@/lib/utils";

interface ObservacionesPanelValues {
  considera_hora_almuerzo: boolean | null | string;
  horas_almuerzo: number | null;
  dias_hora_almuerzo?: {
    lunes?: boolean;
    martes?: boolean;
    miercoles?: boolean;
    jueves?: boolean;
    viernes?: boolean;
    sabado?: boolean;
    domingo?: boolean;
  } | null;
  practica_remunerada: boolean | null | string;
  valor_mensual_cancelado: number | null;
  observaciones_horario: string;
}

interface ObservacionesPanelProps {
  values: ObservacionesPanelValues;
  readOnly?: boolean;
  isSelected?: boolean;
  desgloseFestivos?: { horas_descontadas: number; notas: string[] } | null;
  onChange: (patch: Partial<ObservacionesPanelValues>) => void;
  onSelect?: () => void;
  onOpenFestivos?: () => void;
}

function asSiNo(v: unknown): "" | "Sí" | "No" {
  if (v === true || v === "Sí" || v === "Si" || v === "sí" || v === "si") return "Sí";
  if (v === false || v === "No" || v === "no") return "No";
  return "";
}

/**
 * Panel embebido DENTRO de la celda oficial Observaciones (B53).
 * No consume filas extra de la grilla (mantiene 114 filas 1:1).
 */
export function ObservacionesPanel({
  values,
  readOnly = false,
  isSelected = false,
  desgloseFestivos,
  onChange,
  onSelect,
  onOpenFestivos,
}: ObservacionesPanelProps) {
  const alm = asSiNo(values.considera_hora_almuerzo);
  const rem = asSiNo(values.practica_remunerada);
  const almYes = alm === "Sí";
  const remYes = rem === "Sí";

  return (
    <div
      className={cn(
        "flex h-full min-h-[72px] w-full flex-col gap-1 bg-white p-1 text-[10px]",
        isSelected && "ring-2 ring-inset ring-[#217346] bg-[#e8f5ee]",
      )}
      onClick={onSelect}
    >
      {/* Subfila 1: Almuerzo */}
      <div className="flex flex-col gap-1.5 border-b border-slate-200 pb-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-semibold text-neutral-700 shrink-0">
            Considera Hora de Almuerzo:
          </span>
          <select
            disabled={readOnly}
            className="h-6 rounded border border-slate-300 bg-white px-1 outline-none disabled:bg-slate-100"
            value={alm}
            onChange={(e) => {
              const v = e.target.value;
              const isYes = v === "Sí";
              const isNo = v === "No";
              onChange({
                considera_hora_almuerzo: isYes ? true : isNo ? false : null,
                horas_almuerzo: isYes ? values.horas_almuerzo : null,
              });
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <option value="">—</option>
            <option value="Sí">Sí</option>
            <option value="No">No</option>
          </select>
          <span className="text-neutral-500 shrink-0">Horas:</span>
          <input
            type="number"
            min={0}
            step={0.5}
            disabled={readOnly || !almYes}
            className="h-6 w-16 rounded border border-slate-300 px-1 outline-none disabled:bg-slate-100 disabled:text-neutral-400"
            value={values.horas_almuerzo ?? ""}
            placeholder="0"
            onChange={(e) => {
              const raw = e.target.value;
              onChange({
                horas_almuerzo: raw === "" ? null : Number(raw),
              });
            }}
            onClick={(e) => e.stopPropagation()}
          />
        </div>
        {/* Días de la semana donde aplica el almuerzo */}
        {almYes && (
          <div className="flex flex-wrap items-center gap-1 text-[9px]">
            <span className="text-neutral-600 shrink-0">Días:</span>
            {["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"].map((dia) => {
              const checked = values.dias_hora_almuerzo?.[dia as keyof typeof values.dias_hora_almuerzo] ?? true;
              const diaLabel = dia.charAt(0).toUpperCase() + dia.slice(1, 3);
              return (
                <label key={dia} className="flex items-center gap-0.5 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={readOnly}
                    className="h-3 w-3"
                    checked={checked}
                    onChange={(e) => {
                      const newDias = {
                        ...values.dias_hora_almuerzo,
                        [dia]: e.target.checked,
                      };
                      onChange({
                        dias_hora_almuerzo: newDias,
                      });
                    }}
                    onClick={(e) => e.stopPropagation()}
                  />
                  <span className="text-neutral-600">{diaLabel}</span>
                </label>
              );
            })}
          </div>
        )}
      </div>

      {/* Subfila 2: Pasantía */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-1">
        <span className="font-semibold text-neutral-700 shrink-0">
          Pasantía Remunerada / Pagada:
        </span>
        <select
          disabled={readOnly}
          className="h-6 rounded border border-slate-300 bg-white px-1 outline-none disabled:bg-slate-100"
          value={rem}
          onChange={(e) => {
            const v = e.target.value;
            const isYes = v === "Sí";
            const isNo = v === "No";
            onChange({
              practica_remunerada: isYes ? true : isNo ? false : null,
              valor_mensual_cancelado: isYes
                ? values.valor_mensual_cancelado
                : null,
            });
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <option value="">—</option>
          <option value="Sí">Sí</option>
          <option value="No">No</option>
        </select>
        <span className="text-neutral-500 shrink-0">Valor mensual ($):</span>
        <input
          type="number"
          min={0}
          step={0.01}
          disabled={readOnly || !remYes}
          className="h-6 w-20 rounded border border-slate-300 px-1 outline-none disabled:bg-slate-100 disabled:text-neutral-400"
          value={values.valor_mensual_cancelado ?? ""}
          placeholder="0"
          onChange={(e) => {
            const raw = e.target.value;
            onChange({
              valor_mensual_cancelado: raw === "" ? null : Number(raw),
            });
          }}
          onClick={(e) => e.stopPropagation()}
        />
      </div>

      {/* Subfila 3: Observaciones libres */}
      <div className="flex min-h-0 flex-1 flex-col">
        {desgloseFestivos &&
        desgloseFestivos.notas &&
        desgloseFestivos.notas.length > 0 ? (
          <div className="mb-0.5 flex items-center justify-between">
            <span className="font-semibold text-neutral-700">Observaciones:</span>
            <button
              type="button"
              className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-900 border border-amber-300 cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                onOpenFestivos?.();
              }}
            >
              Festivos (-{desgloseFestivos.horas_descontadas}h)
            </button>
          </div>
        ) : (
          <span className="mb-0.5 font-semibold text-neutral-700">
            Observaciones:
          </span>
        )}
        <textarea
          readOnly={readOnly}
          className={cn(
            "min-h-[28px] w-full flex-1 resize-y rounded border border-slate-200 bg-transparent px-1 py-0.5 outline-none",
            readOnly && "text-neutral-500",
          )}
          placeholder="Observaciones adicionales…"
          value={values.observaciones_horario || ""}
          onChange={(e) => onChange({ observaciones_horario: e.target.value })}
          onClick={(e) => e.stopPropagation()}
          rows={2}
        />
      </div>
    </div>
  );
}
