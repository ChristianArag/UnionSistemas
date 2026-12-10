"use client";

import { useMemo, useState, useEffect } from "react";
import type { ConfigPlantilla, CampoMapping } from "@/types/plantilla";
import {
  getByPath,
  indexToColLetters,
  setByPath,
  cn,
} from "@/lib/utils";
import { resolveCellReadonly } from "@/lib/rolePermissions";
import { useAuth } from "@/contexts/AuthContext";
import type { RolUsuario } from "@/types/user";
import { ExcelCell } from "./ExcelCell";
import { isPeriodoValid } from "@/lib/actividadesValidation";
import {
  fetchRelacionInstitucionalCatalogos,
  fetchAsignaturas,
  type RelacionInstitucionalCatalogos,
} from "@/lib/api";

import {
  SEGUIMIENTO_ARRAY_PATH,
  SEGUIMIENTO_LAST_MAPPED_ROW,
  SEGUIMIENTO_MAPPED_COUNT,
  buildCellMap,
  buildMergeMaps,
  buildVirtualSeguimientoCampos,
  colWidthFromConfig,
  emptyActividadSeguimiento,
  maxColIndex,
  type CellKind,
} from "@/lib/excelGridHelpers";
import { ObservacionesPanel } from "./ObservacionesPanel";


const MAPPING_CAMPO_ESPECIFICO: Record<string, string[]> = {
  EDUCACION: ["Educación"],
  "ARTES Y HUMANIDADES": ["Artes", "Humanidades", "Idiomas"],
  "CIENCIAS SOCIALES, PERIODISMO, INFORMACION Y DERECHO": [
    "Ciencias sociales y del comportamiento",
    "Periodismo e información",
    "Derecho",
  ],
  ADMINISTRACION: ["Educación comercial y administración"],
  "CIENCIAS NATURALES, MATEMATICAS Y ESTADISTICA": [
    "Ciencias biológicas y afines",
    "Medio ambiente",
    "Ciencias físicas",
    "Matemáticas y estadística",
  ],
  "TECNOLOGIAS DE LA INFORMACION Y LA COMUNICACIÓN (TIC)": [
    "Tecnologías de la información y la comunicación (TIC)",
  ],
  "TECNOLOGIAS DE LA INFORMACION Y LA COMUNICACION (TIC)": [
    "Tecnologías de la información y la comunicación (TIC)",
  ],
  "INGENIERIA, INDUSTRIA Y CONSTRUCCIÓN": [
    "Ingeniería y profesiones afines",
    "Industria y producción",
    "Arquitectura y construcción",
  ],
  "INGENIERIA, INSDUSTRIA Y CONSTRUCCIÓN": [
    "Ingeniería y profesiones afines",
    "Industria y producción",
    "Arquitectura y construcción",
  ],
  "AGRICULTURA, SOLVICULTURA, PESCA Y VETERINARIA": [
    "Agricultura",
    "Silvicultura",
    "Pesca",
    "Veterinaria",
  ],
  "SALUD Y BIENESTAR": ["Salud", "Bienestar"],
  SERVICIOS: [
    "Servicios personales",
    "Servicios de seguridad",
    "Servicios de transporte",
    "Servicios para el medio ambiente",
  ],
};

const ALL_ESPECIFICOS = Array.from(
  new Set(Object.values(MAPPING_CAMPO_ESPECIFICO).flat()),
);

interface ExcelGridProps {
  config: ConfigPlantilla;
  data: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
  activeFaseId?: string | "all";
  readOnly?: boolean;
  userRole?: RolUsuario | null;
  invalidCells?: Set<string>;
  onNotifyError?: (msg: string) => void;
}

type DisplayRow =
  | { type: "plantilla"; row: number }
  | { type: "virtual-actividad"; row: number; activityIndex: number }
  | { type: "add-actividad"; row: number };

export function ExcelGrid({
  config,
  data,
  onChange,
  activeFaseId = "all",
  readOnly = false,
  userRole,
  invalidCells = new Set(),
  onNotifyError,
}: ExcelGridProps) {
  const { user } = useAuth();
  const role = userRole ?? user?.rol ?? null;
  const [selected, setSelected] = useState<string | null>(null);
  const [selectedCampo, setSelectedCampo] = useState<CampoMapping | null>(null);
  const [relacionCatalogos, setRelacionCatalogos] = useState<RelacionInstitucionalCatalogos | null>(null);
  const [asignaturasOptions, setAsignaturasOptions] = useState<string[]>([]);

  useEffect(() => {
    fetchRelacionInstitucionalCatalogos()
      .then(setRelacionCatalogos)
      .catch((err) => console.error("[ExcelGrid] Error cargando catálogos DGIP:", err));

    const carreraStr = (user?.carrera || "").trim();
    fetchAsignaturas(carreraStr)
      .then(setAsignaturasOptions)
      .catch((err) => console.error("[ExcelGrid] Error cargando asignaturas DGIP:", err));
  }, [user?.carrera]);

  const periodoValido = useMemo(() => isPeriodoValid(data), [data]);

  const isPathLocked = (path: string, campoReadonly?: boolean) =>
    resolveCellReadonly({
      path,
      role,
      campoReadonly,
      gridReadOnly: readOnly,
    });


  const maxCol = maxColIndex(config);
  const columns = useMemo(
    () => Array.from({ length: maxCol }, (_, i) => indexToColLetters(i + 1)),
    [maxCol],
  );

  const { masterOf, covered, masterByCovered } = useMemo(
    () => buildMergeMaps(config.merges),
    [config.merges],
  );

  const cellMap = useMemo(
    () => buildCellMap(config, masterByCovered),
    [config, masterByCovered],
  );

  const actividades = (getByPath(data, SEGUIMIENTO_ARRAY_PATH) as unknown[]) ?? [];
  const extraCount = Math.max(0, actividades.length - SEGUIMIENTO_MAPPED_COUNT);
  const canAddActividades = role === "tutor" && !readOnly;

  const plantillaRowRange = useMemo(() => {
    if (activeFaseId === "all") {
      return { start: 1, end: config.grid.max_row };
    }
    const fase = config.fases.find((f) => f.id === activeFaseId);
    if (!fase) return { start: 1, end: config.grid.max_row };
    return { start: fase.rango_filas[0], end: fase.rango_filas[1] };
  }, [activeFaseId, config]);

  const hiddenRows = useMemo(
    () => new Set(config.grid.hidden_rows ?? []),
    [config.grid.hidden_rows],
  );

  /** Filas de plantilla + filas virtuales de actividades extra (solo UI). */
  const displayRows: DisplayRow[] = useMemo(() => {
    const list: DisplayRow[] = [];
    const showExtras =
      plantillaRowRange.start <= SEGUIMIENTO_LAST_MAPPED_ROW &&
      plantillaRowRange.end >= SEGUIMIENTO_LAST_MAPPED_ROW;

    for (let r = plantillaRowRange.start; r <= plantillaRowRange.end; r++) {
      if (hiddenRows.has(r)) continue;
      list.push({ type: "plantilla", row: r });
      if (showExtras && r === SEGUIMIENTO_LAST_MAPPED_ROW) {
        for (let i = 0; i < extraCount; i++) {
          list.push({
            type: "virtual-actividad",
            row: SEGUIMIENTO_LAST_MAPPED_ROW + 1 + i,
            activityIndex: SEGUIMIENTO_MAPPED_COUNT + i,
          });
        }
        if (canAddActividades) {
          list.push({
            type: "add-actividad",
            row: SEGUIMIENTO_LAST_MAPPED_ROW + 1 + extraCount,
          });
        }
      }
    }
    return list;
  }, [plantillaRowRange, extraCount, canAddActividades, hiddenRows]);

  const formulaBarValue = selectedCampo
    ? String(getByPath(data, selectedCampo.path) ?? "")
    : selected
      ? (() => {
          const entry = cellMap.get(selected);
          return entry?.kind === "etiqueta" ? entry.etiqueta.texto : "";
        })()
      : "";

  const colWidth = (col: string) => colWidthFromConfig(config, col);

  function handleAddActividad() {
    const current =
      ((getByPath(data, SEGUIMIENTO_ARRAY_PATH) as unknown[]) ?? []).slice();
    // Garantizar al menos las 2 filas mapeadas en plantilla
    while (current.length < SEGUIMIENTO_MAPPED_COUNT) {
      current.push(emptyActividadSeguimiento());
    }
    current.push(emptyActividadSeguimiento());
    onChange(
      setByPath(data, SEGUIMIENTO_ARRAY_PATH, current) as Record<string, unknown>,
    );
  }

  function renderCampoCell(
    addr: string,
    finalCampo: CampoMapping,
    colSpan: number,
    rowSpan: number,
    labelHint?: string,
  ) {
    const isHorarioPath = finalCampo.path.includes("horario_semanal");
    const isPeriodoBlocked = isHorarioPath && !periodoValido;

    const isConvenioDetail =
      finalCampo.path.endsWith("relacion_institucional.codigo") ||
      finalCampo.path.endsWith("relacion_institucional.titulo");
    const isConvenioSiMarked = Boolean(
      ((getByPath(data, "fase_1_registro_estudiante.informacion_practicas.relacion_institucional.convenio_si") as string) || "").trim()
    );

    const isProyectoInvDetail =
      finalCampo.path.endsWith("proyecto_investigacion_codigo") ||
      finalCampo.path.endsWith("proyecto_investigacion_titulo");
    const isProyectoInvSiMarked = Boolean(
      ((getByPath(data, "fase_1_registro_estudiante.informacion_practicas.relacion_institucional.proyecto_investigacion_si") as string) || "").trim()
    );

    const isProyectoVincDetail =
      finalCampo.path.endsWith("proyecto_vinculacion_codigo") ||
      finalCampo.path.endsWith("proyecto_vinculacion_titulo");
    const isProyectoVincSiMarked = Boolean(
      ((getByPath(data, "fase_1_registro_estudiante.informacion_practicas.relacion_institucional.proyecto_vinculacion_si") as string) || "").trim()
    );

    const isDetailBlocked =
      (isConvenioDetail && !isConvenioSiMarked) ||
      (isProyectoInvDetail && !isProyectoInvSiMarked) ||
      (isProyectoVincDetail && !isProyectoVincSiMarked);

    const pathLocked =
      isPathLocked(finalCampo.path, finalCampo.readonly) ||
      isPeriodoBlocked ||
      isDetailBlocked;

    const isInvalid = invalidCells.has(addr.toUpperCase());

    const notifyBlockedPeriodo = () => {
      if (isPeriodoBlocked && onNotifyError) {
        onNotifyError("⚠️ Periodo Inválido: Debe corregir las fechas de Inicio y Terminación del periodo antes de poder ingresar las horas del horario semanal.");
      }
    };

    // Panel embebido en Observaciones (B53) — no desplaza filas oficiales
    if (
      finalCampo.path ===
      "fase_2_entidad_receptora.actividades_realizadas.observaciones_horario"
    ) {
      const act = (getByPath(data, "fase_2_entidad_receptora.actividades_realizadas") ||
        {}) as Record<string, unknown>;
      return (
        <td
          key={addr}
          colSpan={colSpan}
          rowSpan={rowSpan}
          className={cn(
            "border border-[#7f7f7f] p-0 align-top",
            isInvalid && "ring-2 ring-inset ring-red-500",
          )}
          onClick={() => {
            setSelected(addr);
            setSelectedCampo(finalCampo);
          }}
        >
          <ObservacionesPanel
            readOnly={pathLocked}
            isSelected={selected === addr}
            desgloseFestivos={
              (getByPath(
                data,
                "fase_2_entidad_receptora.actividades_realizadas.desglose_dias_festivos",
              ) as any) || null
            }
            values={{
              considera_hora_almuerzo:
                (act.considera_hora_almuerzo as any) ??
                (act.almuerzo_considera as any) ??
                null,
              horas_almuerzo:
                (act.horas_almuerzo as number | null) ??
                (act.almuerzo_horas as number | null) ??
                null,
              dias_hora_almuerzo: act.dias_hora_almuerzo ?? null,
              practica_remunerada: (act.practica_remunerada as any) ?? null,
              valor_mensual_cancelado:
                (act.valor_mensual_cancelado as number | null) ?? null,
              observaciones_horario: String(act.observaciones_horario ?? ""),
            }}
            onSelect={() => {
              setSelected(addr);
              setSelectedCampo(finalCampo);
            }}
            onChange={(patch) => {
              if (pathLocked) return;
              let next = { ...data } as Record<string, unknown>;
              const base =
                "fase_2_entidad_receptora.actividades_realizadas";
              if ("considera_hora_almuerzo" in patch) {
                next = setByPath(
                  next,
                  `${base}.considera_hora_almuerzo`,
                  patch.considera_hora_almuerzo,
                ) as Record<string, unknown>;
                next = setByPath(
                  next,
                  `${base}.almuerzo_considera`,
                  patch.considera_hora_almuerzo,
                ) as Record<string, unknown>;
              }
              if ("horas_almuerzo" in patch) {
                next = setByPath(
                  next,
                  `${base}.horas_almuerzo`,
                  patch.horas_almuerzo,
                ) as Record<string, unknown>;
                next = setByPath(
                  next,
                  `${base}.almuerzo_horas`,
                  patch.horas_almuerzo,
                ) as Record<string, unknown>;
              }
              if ("dias_hora_almuerzo" in patch) {
                next = setByPath(
                  next,
                  `${base}.dias_hora_almuerzo`,
                  patch.dias_hora_almuerzo,
                ) as Record<string, unknown>;
              }
              if ("practica_remunerada" in patch) {
                next = setByPath(
                  next,
                  `${base}.practica_remunerada`,
                  patch.practica_remunerada,
                ) as Record<string, unknown>;
              }
              if ("valor_mensual_cancelado" in patch) {
                next = setByPath(
                  next,
                  `${base}.valor_mensual_cancelado`,
                  patch.valor_mensual_cancelado,
                ) as Record<string, unknown>;
              }
              if ("observaciones_horario" in patch) {
                next = setByPath(
                  next,
                  `${base}.observaciones_horario`,
                  patch.observaciones_horario,
                ) as Record<string, unknown>;
              }
              onChange(next);
            }}
          />
        </td>
      );
    }

    let effectiveCampo = finalCampo;
    if (isConvenioDetail && isConvenioSiMarked && relacionCatalogos?.convenios?.length) {
      effectiveCampo = {
        ...finalCampo,
        tipo: "enum",
        opciones: relacionCatalogos.convenios.map((c) => `${c.codigo} — ${c.titulo}`),
      };
    } else if (isProyectoInvDetail && isProyectoInvSiMarked && relacionCatalogos?.proyectos_investigacion?.length) {
      effectiveCampo = {
        ...finalCampo,
        tipo: "enum",
        opciones: relacionCatalogos.proyectos_investigacion.map((p) => `${p.codigo} — ${p.titulo}`),
      };
    } else if (isProyectoVincDetail && isProyectoVincSiMarked && relacionCatalogos?.proyectos_vinculacion?.length) {
      effectiveCampo = {
        ...finalCampo,
        tipo: "enum",
        opciones: relacionCatalogos.proyectos_vinculacion.map((p) => `${p.codigo} — ${p.titulo}`),
      };
    }

    return (
      <ExcelCell
        key={addr}
        campo={effectiveCampo}
        value={getByPath(data, finalCampo.path)}
        isSelected={selected === addr}
        colSpan={colSpan}
        rowSpan={rowSpan}
        staticText={labelHint}
        desgloseFestivos={
          finalCampo.path === "fase_2_entidad_receptora.actividades_realizadas.observaciones_horario"
            ? (getByPath(data, "fase_2_entidad_receptora.actividades_realizadas.desglose_dias_festivos") as any)
            : null
        }
        asignaturasOptions={asignaturasOptions}
        onSelect={() => {
          setSelected(addr);
          setSelectedCampo(finalCampo);
          notifyBlockedPeriodo();
        }}
        readOnly={pathLocked}
        isInvalid={isInvalid}
        onChange={(v) => {
          if (pathLocked) {
            notifyBlockedPeriodo();
            return;
          }
          let nextData = setByPath(data, finalCampo.path, v);

          if (typeof v === "string" && v.includes(" — ")) {
            const parts = v.split(" — ");
            const cod = parts[0].trim();
            const tit = parts.slice(1).join(" — ").trim();
            if (isConvenioDetail) {
              nextData = setByPath(nextData as Record<string, unknown>, "fase_1_registro_estudiante.informacion_practicas.relacion_institucional.codigo", cod);
              nextData = setByPath(nextData as Record<string, unknown>, "fase_1_registro_estudiante.informacion_practicas.relacion_institucional.titulo", tit);
            } else if (isProyectoInvDetail) {
              nextData = setByPath(nextData as Record<string, unknown>, "fase_1_registro_estudiante.informacion_practicas.relacion_institucional.proyecto_investigacion_codigo", cod);
              nextData = setByPath(nextData as Record<string, unknown>, "fase_1_registro_estudiante.informacion_practicas.relacion_institucional.proyecto_investigacion_titulo", tit);
            } else if (isProyectoVincDetail) {
              nextData = setByPath(nextData as Record<string, unknown>, "fase_1_registro_estudiante.informacion_practicas.relacion_institucional.proyecto_vinculacion_codigo", cod);
              nextData = setByPath(nextData as Record<string, unknown>, "fase_1_registro_estudiante.informacion_practicas.relacion_institucional.proyecto_vinculacion_titulo", tit);
            }
          }

          // Comisión: persistir toggles Sí/No como boolean y limpiar montos
          if (
            finalCampo.path ===
              "fase_2_entidad_receptora.actividades_realizadas.practica_remunerada" ||
            finalCampo.path ===
              "fase_2_entidad_receptora.actividades_realizadas.considera_hora_almuerzo"
          ) {
            const s = String(v ?? "").trim().toLowerCase();
            const isYes = ["sí", "si", "true", "1"].includes(s);
            const isNo = ["no", "false", "0"].includes(s);
            const boolVal = isYes ? true : isNo ? false : null;
            nextData = setByPath(nextData as Record<string, unknown>, finalCampo.path, boolVal);
            if (finalCampo.path.endsWith("considera_hora_almuerzo")) {
              nextData = setByPath(
                nextData as Record<string, unknown>,
                "fase_2_entidad_receptora.actividades_realizadas.almuerzo_considera",
                boolVal,
              );
            }
            if (!isYes) {
              if (finalCampo.path.endsWith("practica_remunerada")) {
                nextData = setByPath(
                  nextData as Record<string, unknown>,
                  "fase_2_entidad_receptora.actividades_realizadas.valor_mensual_cancelado",
                  null,
                );
              } else {
                nextData = setByPath(
                  nextData as Record<string, unknown>,
                  "fase_2_entidad_receptora.actividades_realizadas.horas_almuerzo",
                  null,
                );
                nextData = setByPath(
                  nextData as Record<string, unknown>,
                  "fase_2_entidad_receptora.actividades_realizadas.almuerzo_horas",
                  null,
                );
              }
            }
          }

          if (
            finalCampo.path ===
            "fase_2_entidad_receptora.actividades_realizadas.horas_almuerzo"
          ) {
            nextData = setByPath(
              nextData as Record<string, unknown>,
              "fase_2_entidad_receptora.actividades_realizadas.almuerzo_horas",
              v,
            );
          }

          if (finalCampo.tipo === "mark") {
            const path = finalCampo.path;
            let siblingPath: string | null = null;
            if (path.endsWith("_si")) {
              siblingPath = path.replace(/_si$/, "_no");
            } else if (path.endsWith("_no")) {
              siblingPath = path.replace(/_no$/, "_si");
            }
            if (siblingPath) {
              nextData = setByPath(nextData as Record<string, unknown>, siblingPath, "");
            }

            if (path.endsWith("convenio_no") || (path.endsWith("convenio_si") && !v)) {
              nextData = setByPath(nextData as Record<string, unknown>, "fase_1_registro_estudiante.informacion_practicas.relacion_institucional.codigo", "");
              nextData = setByPath(nextData as Record<string, unknown>, "fase_1_registro_estudiante.informacion_practicas.relacion_institucional.titulo", "");
            }
            if (path.endsWith("proyecto_investigacion_no") || (path.endsWith("proyecto_investigacion_si") && !v)) {
              nextData = setByPath(nextData as Record<string, unknown>, "fase_1_registro_estudiante.informacion_practicas.relacion_institucional.proyecto_investigacion_codigo", "");
              nextData = setByPath(nextData as Record<string, unknown>, "fase_1_registro_estudiante.informacion_practicas.relacion_institucional.proyecto_investigacion_titulo", "");
            }
            if (path.endsWith("proyecto_vinculacion_no") || (path.endsWith("proyecto_vinculacion_si") && !v)) {
              nextData = setByPath(nextData as Record<string, unknown>, "fase_1_registro_estudiante.informacion_practicas.relacion_institucional.proyecto_vinculacion_codigo", "");
              nextData = setByPath(nextData as Record<string, unknown>, "fase_1_registro_estudiante.informacion_practicas.relacion_institucional.proyecto_vinculacion_titulo", "");
            }
          }

          if (
            finalCampo.path ===
            "fase_1_registro_estudiante.informacion_practicas.campo_amplio"
          ) {
            const currentEspecifico = getByPath(
              data,
              "fase_1_registro_estudiante.informacion_practicas.campo_especifico",
            ) as string;
            const allowed = MAPPING_CAMPO_ESPECIFICO[v as string] || [];
            if (currentEspecifico && !allowed.includes(currentEspecifico)) {
              nextData = setByPath(
                nextData,
                "fase_1_registro_estudiante.informacion_practicas.campo_especifico",
                "",
              );
            }
          }
          onChange(nextData as Record<string, unknown>);
        }}
      />
    );
  }

  function resolveFinalCampo(campo: CampoMapping): CampoMapping {
    if (
      campo.path ===
      "fase_1_registro_estudiante.informacion_practicas.campo_especifico"
    ) {
      const amplioVal = getByPath(
        data,
        "fase_1_registro_estudiante.informacion_practicas.campo_amplio",
      ) as string;
      return {
        ...campo,
        opciones: MAPPING_CAMPO_ESPECIFICO[amplioVal] || ALL_ESPECIFICOS,
      };
    }

    // Valor mensual solo editable si Práctica Remunerada = Sí
    if (
      campo.path ===
      "fase_2_entidad_receptora.actividades_realizadas.valor_mensual_cancelado"
    ) {
      const rem = getByPath(
        data,
        "fase_2_entidad_receptora.actividades_realizadas.practica_remunerada",
      );
      const isPaid =
        rem === true ||
        (typeof rem === "string" &&
          ["sí", "si"].includes(String(rem).trim().toLowerCase()));
      return {
        ...campo,
        readonly: !isPaid,
        requerido: isPaid,
      };
    }

    // Duración almuerzo solo editable si Considera Hora de Almuerzo = Sí
    if (
      campo.path ===
      "fase_2_entidad_receptora.actividades_realizadas.horas_almuerzo"
    ) {
      const alm =
        getByPath(
          data,
          "fase_2_entidad_receptora.actividades_realizadas.considera_hora_almuerzo",
        ) ??
        getByPath(
          data,
          "fase_2_entidad_receptora.actividades_realizadas.almuerzo_considera",
        );
      const isYes =
        alm === true ||
        (typeof alm === "string" &&
          ["sí", "si"].includes(String(alm).trim().toLowerCase()));
      return {
        ...campo,
        readonly: !isYes,
        requerido: isYes,
      };
    }
    return campo;
  }

  function renderPlantillaRow(row: number) {
    /** Fila 91 (aviso comisión) debe ser un bloque A:J continuo como la 92. */
    const forceFullWidth = row === 91;
    return (
      <tr key={`p-${row}`} id={`row-${row}`} className="h-[28px]">
        <th className="sticky left-0 z-10 border border-[#a0a0a0] bg-[#d9d9d9] px-1 text-center font-normal text-neutral-500">
          {row}
        </th>
        {columns.map((col) => {
          const addr = `${col}${row}`;
          if (forceFullWidth && col !== "A") return null;
          if (!forceFullWidth && covered.has(addr)) return null;

          const merge = masterOf.get(addr);
          let colSpan = merge?.colSpan ?? 1;
          let rowSpan = merge?.rowSpan ?? 1;
          if (forceFullWidth) {
            colSpan = columns.length;
            rowSpan = 1;
          }
          const entry: CellKind = cellMap.get(addr) ?? { kind: "empty" };

          if (entry.kind === "etiqueta") {
            return (
              <ExcelCell
                key={addr}
                value={null}
                isSelected={selected === addr}
                estilo={forceFullWidth ? "aviso" : entry.etiqueta.estilo}
                staticText={entry.etiqueta.texto}
                colSpan={colSpan}
                rowSpan={rowSpan}
                onSelect={() => {
                  setSelected(addr);
                  setSelectedCampo(null);
                }}
                onChange={() => undefined}
              />
            );
          }

          if (entry.kind === "campo") {
            return renderCampoCell(
              addr,
              resolveFinalCampo(entry.campo),
              colSpan,
              rowSpan,
              entry.labelHint,
            );
          }

          return (
            <ExcelCell
              key={addr}
              value={null}
              isSelected={selected === addr}
              colSpan={colSpan}
              rowSpan={rowSpan}
              onSelect={() => {
                setSelected(addr);
                setSelectedCampo(null);
              }}
              onChange={() => undefined}
            />
          );
        })}
      </tr>
    );
  }

  function renderVirtualActividadRow(displayRow: number, activityIndex: number) {
    const [actCampo, fechaCampo, resCampo] = buildVirtualSeguimientoCampos(
      activityIndex,
      displayRow,
    );

    return (
      <tr key={`v-${activityIndex}`} className="h-[28px] bg-[#f0f7f4]">
        <th className="sticky left-0 z-10 border border-[#a0a0a0] bg-[#c5ddd0] px-1 text-center font-normal text-neutral-600">
          +{activityIndex + 1}
        </th>
        {renderCampoCell(actCampo.celda.toUpperCase(), actCampo, 3, 1)}
        {renderCampoCell(fechaCampo.celda.toUpperCase(), fechaCampo, 2, 1)}
        {renderCampoCell(
          resCampo.celda.toUpperCase(),
          resCampo,
          Math.max(1, maxCol - 5),
          1,
        )}
      </tr>
    );
  }

  function renderAddRow() {
    return (
      <tr key="add-actividad" className="h-[32px]">
        <th className="sticky left-0 z-10 border border-[#a0a0a0] bg-[#d9d9d9] px-1 text-center font-normal text-neutral-500">
          +
        </th>
        <td
          colSpan={maxCol}
          className="border border-[#7f7f7f] bg-[#e8f5ee] px-2 py-1"
        >
          <button
            type="button"
            onClick={handleAddActividad}
            className="inline-flex items-center gap-1.5 rounded border border-[#217346] bg-white px-3 py-1 text-[11px] font-semibold text-[#217346] hover:bg-[#e8f5ee]"
          >
            <span className="text-sm leading-none">+</span>
            Agregar actividad de seguimiento
          </button>
          <span className="ml-2 text-[10px] text-neutral-500">
            Las actividades adicionales se guardan en el informe; Excel exporta
            las 2 filas oficiales de la plantilla.
          </span>
        </td>
      </tr>
    );
  }

  return (
    <div className="flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden rounded border border-[#7f7f7f] bg-white shadow-sheet">
      <div className="flex shrink-0 items-center gap-2 border-b border-[#b0b0b0] bg-[#e6e6e6] px-2 py-1.5">
        <div className="flex h-7 min-w-[56px] items-center justify-center rounded border border-[#a0a0a0] bg-white px-2 font-mono text-xs text-neutral-600">
          {selected ?? "—"}
        </div>
        <div className="text-neutral-400">ƒx</div>
        <input
          readOnly={
            !selectedCampo ||
            isPathLocked(selectedCampo.path, selectedCampo.readonly)
          }
          className="h-7 flex-1 rounded border border-[#a0a0a0] bg-white px-2 text-xs outline-none focus:ring-1 focus:ring-[#217346] read-only:bg-neutral-100 read-only:text-neutral-500 read-only:cursor-not-allowed"
          value={formulaBarValue}
          onChange={(e) => {
            if (
              !selectedCampo ||
              isPathLocked(selectedCampo.path, selectedCampo.readonly)
            ) {
              return;
            }
            onChange(
              setByPath(data, selectedCampo.path, e.target.value) as Record<
                string,
                unknown
              >,
            );
          }}
          placeholder={
            !selectedCampo
              ? "Seleccione una celda editable"
              : isPathLocked(selectedCampo.path, selectedCampo.readonly)
                ? "Campo de solo lectura (autocalculado)"
                : "Edite el valor de la celda"
          }
        />
      </div>

      <div className="min-h-0 flex-1 overflow-x-auto overflow-y-auto overscroll-contain bg-[#cfcfcf] scrollbar-blue">
        <table
          className="border-collapse font-sheet text-[10px]"
          style={{ tableLayout: "fixed", width: "max-content", minWidth: "100%" }}
        >
          <colgroup>
            <col style={{ width: 36 }} />
            {columns.map((col) => (
              <col key={col} style={{ width: colWidth(col) }} />
            ))}
          </colgroup>
          <thead className="sticky top-0 z-20">
            <tr>
              <th className="sticky left-0 z-30 h-5 border border-[#a0a0a0] bg-[#d9d9d9] font-normal text-neutral-500" />
              {columns.map((col) => (
                <th
                  key={col}
                  className="h-5 border border-[#a0a0a0] bg-[#d9d9d9] px-1 text-center text-[10px] font-semibold text-neutral-600"
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {displayRows.map((dr) => {
              if (dr.type === "plantilla") return renderPlantillaRow(dr.row);
              if (dr.type === "virtual-actividad") {
                return renderVirtualActividadRow(dr.row, dr.activityIndex);
              }
              return renderAddRow();
            })}
          </tbody>
        </table>
      </div>

      <div className="flex shrink-0 items-center justify-between border-t border-[#a0a0a0] bg-[#d9d9d9] px-3 py-1 text-[10px] text-neutral-600">
        <span>
          {selectedCampo
            ? `${selectedCampo.label} → ${selectedCampo.celda} · ${selectedCampo.path}`
            : "FORMULARIO F_AA_119 — vista alineada a la plantilla oficial"}
        </span>
        <span>
          {config.version} · {config.campos.length} campos ·{" "}
          {(config.merges ?? []).length} merges
        </span>
      </div>
    </div>
  );
}
