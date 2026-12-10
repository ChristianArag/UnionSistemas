"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import type { CampoMapping, CampoTipo, EtiquetaEstilo } from "@/types/plantilla";

interface ExcelCellProps {
  campo?: CampoMapping;
  value: unknown;
  isSelected: boolean;
  estilo?: EtiquetaEstilo;
  staticText?: string;
  colSpan?: number;
  rowSpan?: number;
  onSelect: () => void;
  onChange: (value: unknown) => void;
  readOnly?: boolean;
  isInvalid?: boolean;
  desgloseFestivos?: { horas_descontadas: number; notas: string[] } | null;
  asignaturasOptions?: string[];
}

function coerceInputValue(tipo: CampoTipo, raw: string): unknown {
  if (tipo === "number") {
    if (raw === "") return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  }
  if (tipo === "boolean") {
    return raw === "true" || raw === "SÍ" || raw === "SI" || raw === "SÍ ";
  }
  if (tipo === "mark") {
    if (!raw) return "";
    const trimmed = raw.trim();
    if (trimmed === "x" || trimmed === "X" || trimmed === "") return trimmed;
    return "";
  }
  return raw;
}

function toInputDateValue(val: unknown): string {
  if (val === null || val === undefined) return "";
  const str = String(val).trim();
  if (!str) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const m = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/.exec(str);
  if (m) {
    const [, d, mon, y] = m;
    return `${y}-${mon.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  return str;
}

function toInputTimeValue(val: unknown): string {
  if (val === null || val === undefined) return "";
  const str = String(val).trim();
  if (!str) return "";
  const m = /^(\d{1,2}):(\d{2})$/.exec(str);
  if (m) {
    const [, h, min] = m;
    return `${h.padStart(2, "0")}:${min}`;
  }
  return str;
}

function labelClass(estilo?: EtiquetaEstilo): string {
  switch (estilo) {
    case "titulo_institucion":
      return "border border-[#7f7f7f] bg-[#003366] px-2 py-2 text-center text-[13px] font-bold uppercase tracking-wide text-white";
    case "titulo":
      return "border border-[#7f7f7f] bg-[#1f4e79] px-2 py-3 text-center text-[12px] font-bold uppercase leading-snug text-white";
    case "seccion":
      return "border border-[#7f7f7f] bg-[#bcd6ee] px-2 py-1.5 text-left text-[11px] font-bold text-[#1f4e79]";
    case "subtitulo":
      return "border border-[#7f7f7f] bg-[#d6e3f0] px-2 py-1 text-left text-[10px] font-bold text-[#1f4e79]";
    case "aviso":
      return "border border-[#7f7f7f] bg-[#fff2cc] px-2 py-1 text-center text-[9px] italic text-[#7f6000]";
    case "separator":
      return "border-y border-[#7f7f7f] border-x-0 bg-[#fafafa]";
    case "label":
    default:
      return "border border-[#7f7f7f] bg-[#f2f2f2] px-2 py-1 text-left text-[10px] font-semibold text-neutral-800 whitespace-pre-wrap";
  }
}

function getNormalizedEnumValue(value: unknown, opciones: string[]): string {
  if (!value) return "";
  const valStr = String(value).trim();
  
  // Exact match
  if (opciones.includes(valStr)) return valStr;
  
  // Known legacy mappings
  const legacyMap: Record<string, string> = {
    "07 Ingeniería, Industria y Construcción": "INGENIERIA, INDUSTRIA Y CONSTRUCCIÓN",
    "0714 Electrónica y Automatización": "Ingeniería y profesiones afines",
    "07 Ingeniería, Industria y Construcción ": "INGENIERIA, INDUSTRIA Y CONSTRUCCIÓN",
    "0714 Electrónica y Automatización ": "Ingeniería y profesiones afines",
    "LABORAL": "PRESENCIAL",
  };
  if (legacyMap[valStr]) {
    const mapped = legacyMap[valStr];
    if (opciones.includes(mapped)) return mapped;
  }

  // Case & Accent insensitive match
  const clean = (s: string) =>
    s.toUpperCase()
     .normalize("NFD")
     .replace(/[\u0300-\u036f]/g, "")
     .replace(/[^A-Z0-9]/g, "");

  const valClean = clean(valStr);
  for (const opt of opciones) {
    if (clean(opt) === valClean) return opt;
  }

  // Fuzzy match (contains / contained in)
  for (const opt of opciones) {
    const optClean = clean(opt);
    if (valClean.includes(optClean) || optClean.includes(valClean)) {
      return opt;
    }
  }

  return "";
}

export function ExcelCell({
  campo,
  value,
  isSelected,
  estilo,
  staticText,
  colSpan = 1,
  rowSpan = 1,
  onSelect,
  onChange,
  readOnly = false,
  isInvalid = false,
  desgloseFestivos,
  asignaturasOptions,
}: ExcelCellProps) {
  const [showHolidayModal, setShowHolidayModal] = useState(false);

  if (!campo) {
    if (staticText !== undefined || estilo) {
      return (
        <td
          colSpan={colSpan}
          rowSpan={rowSpan}
          className={labelClass(estilo)}
          onClick={onSelect}
        >
          {staticText}
        </td>
      );
    }
    return (
      <td
        colSpan={colSpan}
        rowSpan={rowSpan}
        className="border border-[#7f7f7f] bg-white"
        onClick={onSelect}
      />
    );
  }

  const isSiNoEnum =
    (campo.path.endsWith("practica_remunerada") ||
      campo.path.endsWith("considera_hora_almuerzo")) &&
    campo.tipo === "enum" &&
    !!campo.opciones;
  const display =
    typeof value === "boolean"
      ? isSiNoEnum
        ? value
          ? "Sí"
          : "No"
        : value
          ? "true"
          : "false"
      : (value ?? "");
  const isReadonly = readOnly || !!campo.readonly;
  const isFacultad = campo.path === "metadatos_formulario.facultad";

  let selectValue = String(display);
  if (campo.tipo === "enum" && campo.opciones) {
    selectValue = getNormalizedEnumValue(display, campo.opciones);
  }

  return (
    <td
      colSpan={colSpan}
      rowSpan={rowSpan}
      className={cn(
        "border border-[#7f7f7f] p-0 align-middle transition-colors",
        !isFacultad && "bg-white",
        !isFacultad && isReadonly && "bg-[#f2f6fa]",
        isFacultad && "bg-[#003366]",
        isSelected && !isFacultad && (isReadonly ? "ring-2 ring-inset ring-neutral-400 bg-neutral-100" : "ring-2 ring-inset ring-[#217346] bg-[#e8f5ee]"),
        isSelected && isFacultad && "ring-2 ring-inset ring-blue-300",
        isInvalid && "bg-red-50 ring-2 ring-inset ring-red-500"
      )}
      onClick={onSelect}
      title={`${campo.celda} — ${campo.label}${campo.requerido ? " *" : ""}${
        isReadonly ? " (Autocompletado)" : ""
      }`}
    >
      {campo.tipo === "enum" && campo.opciones ? (
        <select
          disabled={isReadonly}
          className={cn(
            "h-full min-h-[26px] w-full bg-transparent px-1.5 py-1 text-[10px] outline-none",
            isReadonly && "text-neutral-500 cursor-not-allowed"
          )}
          value={selectValue}
          onChange={(e) => onChange(e.target.value)}
          onFocus={onSelect}
        >
          <option value="">—</option>
          {campo.opciones.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      ) : campo.tipo === "boolean" ? (
        <select
          disabled={isReadonly}
          className={cn(
            "h-full min-h-[26px] w-full bg-transparent px-1.5 py-1 text-center text-[10px] font-semibold outline-none",
            isReadonly && "text-neutral-500 cursor-not-allowed"
          )}
          value={value === true ? "true" : value === false ? "false" : ""}
          onChange={(e) => onChange(e.target.value === "true")}
          onFocus={onSelect}
        >
          <option value="">—</option>
          <option value="true">SI</option>
          <option value="false">NO</option>
        </select>
      ) : campo.tipo === "mark" ? (
        <input
          type="text"
          readOnly={isReadonly}
          maxLength={1}
          className={cn(
            "h-full min-h-[26px] w-full bg-transparent text-center text-[11px] font-bold outline-none uppercase",
            isReadonly && "text-neutral-500 cursor-not-allowed"
          )}
          value={String(display)}
          onKeyDown={(e) => {
            const key = e.key;
            if (
              key.length === 1 &&
              key !== "x" &&
              key !== "X" &&
              !e.ctrlKey &&
              !e.metaKey &&
              !e.altKey
            ) {
              e.preventDefault();
            }
          }}
          onChange={(e) => {
            const val = e.target.value;
            if (val === "" || val === "x" || val === "X") {
              onChange(val);
            }
          }}
          onFocus={onSelect}
        />
      ) : campo.tipo === "textarea" ? (
        <div className="flex h-full min-h-[28px] flex-col relative">
          {desgloseFestivos && desgloseFestivos.notas && desgloseFestivos.notas.length > 0 ? (
            <div className="flex items-center justify-between border-b border-amber-200 bg-amber-50 px-2 py-1">
              <span className="text-[9.5px] font-bold text-amber-900">
                {staticText || "Observaciones:"}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowHolidayModal(true);
                }}
                className="inline-flex items-center gap-1 rounded-md bg-amber-200 hover:bg-amber-300 px-2 py-0.5 text-[9.5px] font-extrabold text-amber-900 border border-amber-300 shadow-2xs transition cursor-pointer"
              >
                ℹ️ Detalle Días Festivos (-{desgloseFestivos.horas_descontadas}h)
              </button>
            </div>
          ) : campo.path === "fase_1_registro_estudiante.informacion_practicas.asignaturas_mayor_utilidad" && asignaturasOptions && asignaturasOptions.length > 0 ? (
            <div className="flex items-center gap-1.5 border-b border-[#b0c4de] bg-[#e8eff8] px-2 py-1">
              <span className="text-[9.5px] font-bold text-[#0F2C59] shrink-0">📚 Asignaturas (Vista SQL):</span>
              <select
                disabled={isReadonly}
                value=""
                onChange={(e) => {
                  const selectedMateria = e.target.value;
                  if (!selectedMateria) return;
                  const currentStr = String(display).trim();
                  let nextText = "";
                  if (!currentStr) {
                    nextText = selectedMateria;
                  } else if (currentStr.includes(selectedMateria)) {
                    nextText = currentStr;
                  } else {
                    nextText = `${currentStr}, ${selectedMateria}`;
                  }
                  onChange(nextText);
                }}
                className="flex-1 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[9.5px] font-medium text-slate-800 outline-none cursor-pointer truncate"
              >
                <option value="">+ Seleccionar asignatura de mi carrera —</option>
                {asignaturasOptions.map((asig) => (
                  <option key={asig} value={asig}>
                    {asig}
                  </option>
                ))}
              </select>
            </div>
          ) : staticText ? (
            <div className="border-b border-[#d0d0d0] bg-[#f2f2f2] px-1.5 py-0.5 text-[9px] font-semibold text-neutral-700">
              {staticText}
            </div>
          ) : null}
          <textarea
            readOnly={isReadonly}
            className={cn(
              "min-h-[26px] w-full flex-1 resize-y bg-transparent px-1.5 py-1 text-[10px] outline-none leading-snug",
              isReadonly && "text-neutral-500 cursor-not-allowed",
            )}
            value={String(display)}
            placeholder={
              isReadonly
                ? "Solo lectura"
                : campo.path.endsWith("observaciones_horario")
                  ? "Observaciones adicionales del horario…"
                  : "Escriba aquí las observaciones / acciones de mejora…"
            }
            onChange={(e) => onChange(e.target.value)}
            onFocus={onSelect}
            rows={rowSpan > 1 ? Math.min(4, Math.max(2, rowSpan + 1)) : 2}
          />

          {/* Modal Informativo de Días Festivos */}
          {showHolidayModal && desgloseFestivos && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
              onClick={(e) => {
                e.stopPropagation();
                setShowHolidayModal(false);
              }}
            >
              <div
                className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                      🎉 Detalle de Descuento por Días Festivos
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Descuento total aplicado: <strong className="text-amber-800 font-bold">-{desgloseFestivos.horas_descontadas} hora(s)</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowHolidayModal(false)}
                    className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <div className="space-y-2 max-h-[260px] overflow-y-auto custom-scrollbar p-1">
                  {desgloseFestivos.notas.map((nota, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl border border-amber-200 bg-amber-50/80 text-xs font-semibold text-amber-900"
                    >
                      {nota}
                    </div>
                  ))}
                </div>

                <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-[11px] text-blue-900 leading-relaxed">
                  ℹ️ <strong>Nota importante:</strong> Este desglose es informativo en pantalla para justificar la diferencia de horas. <strong>NO se incluye</strong> en la celda de observaciones al exportar el archivo descargado en Excel o PDF.
                </div>

                <div className="flex justify-end pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowHolidayModal(false)}
                    className="px-4 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#1A3E75] text-white text-xs font-semibold shadow-sm transition cursor-pointer"
                  >
                    Entendido / Cerrar
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <input
          type={
            campo.tipo === "number"
              ? "number"
              : campo.tipo === "date"
                ? "date"
                : campo.tipo === "email"
                  ? "email"
                  : campo.tipo === "time"
                    ? "time"
                    : "text"
          }
          readOnly={isReadonly}
          className={cn(
            "h-full w-full bg-transparent outline-none",
            isFacultad
              ? "min-h-[26px] px-2 py-2 text-center text-[13px] font-bold uppercase tracking-wide text-white"
              : "min-h-[26px] px-1.5 text-[10px]",
            !isFacultad && isReadonly && "text-neutral-500 cursor-not-allowed",
            isFacultad && isReadonly && "cursor-not-allowed"
          )}
          value={
            campo.tipo === "date"
              ? toInputDateValue(display)
              : campo.tipo === "time"
                ? toInputTimeValue(display)
                : String(display)
          }
          placeholder={
            campo.tipo === "date"
              ? "DD/MM/AAAA"
              : campo.tipo === "time"
                ? "hh:mm"
                : undefined
          }
          onChange={(e) =>
            onChange(coerceInputValue(campo.tipo, e.target.value))
          }
          onFocus={onSelect}
        />
      )}
    </td>
  );
}
