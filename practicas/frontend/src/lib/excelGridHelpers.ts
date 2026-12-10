/**
 * Helpers de ExcelGrid que no dependen de la plantilla Firestore.
 * Corrige merges donde el campo cae en celda cubierta (ej. A90 dentro de A89:J90).
 */

import type { CampoMapping, ConfigPlantilla, EtiquetaEstatica } from "@/types/plantilla";
import {
  colLettersToIndex,
  indexToColLetters,
  parseMergeRange,
} from "@/lib/utils";

export interface MergeInfo {
  colSpan: number;
  rowSpan: number;
  master: string;
}

export type CellKind =
  | { kind: "empty" }
  | { kind: "campo"; campo: CampoMapping; labelHint?: string }
  | { kind: "etiqueta"; etiqueta: EtiquetaEstatica };

export function buildMergeMaps(merges: string[] | undefined): {
  masterOf: Map<string, MergeInfo>;
  covered: Set<string>;
  /** coveredAddr → masterAddr */
  masterByCovered: Map<string, string>;
} {
  const masterOf = new Map<string, MergeInfo>();
  const covered = new Set<string>();
  const masterByCovered = new Map<string, string>();

  for (const range of merges ?? []) {
    const m = parseMergeRange(range);
    const master = `${indexToColLetters(m.startCol)}${m.startRow}`;
    masterOf.set(master, {
      colSpan: m.endCol - m.startCol + 1,
      rowSpan: m.endRow - m.startRow + 1,
      master,
    });
    for (let r = m.startRow; r <= m.endRow; r++) {
      for (let c = m.startCol; c <= m.endCol; c++) {
        const addr = `${indexToColLetters(c)}${r}`;
        if (addr !== master) {
          covered.add(addr);
          masterByCovered.set(addr, master);
        }
      }
    }
  }
  return { masterOf, covered, masterByCovered };
}

/**
 * Construye el mapa de celdas. Si un campo cae en una celda cubierta por merge
 * (caso A90 en merge A89:J90), se ancla al master para que sea editable.
 */
export function buildCellMap(
  config: ConfigPlantilla,
  masterByCovered: Map<string, string>,
): Map<string, CellKind> {
  const map = new Map<string, CellKind>();
  const etiquetaByAddr = new Map<string, EtiquetaEstatica>();

  for (const etiqueta of config.etiquetas_estaticas) {
    const addr = etiqueta.celda.toUpperCase();
    etiquetaByAddr.set(addr, etiqueta);
    map.set(addr, { kind: "etiqueta", etiqueta });
  }

  for (const campo of config.campos) {
    // Controles ui_only (almuerzo/remuneración) se renderizan embebidos en Observaciones
    if (campo.ui_only) continue;

    let addr = campo.celda.toUpperCase();
    const master = masterByCovered.get(addr);
    if (master) {
      addr = master;
    }

    const existingLabel = etiquetaByAddr.get(addr);
    map.set(addr, {
      kind: "campo",
      campo,
      labelHint: existingLabel?.texto,
    });
  }

  return map;
}

export const SEGUIMIENTO_ARRAY_PATH =
  "fase_3_tutor_academico.seguimiento_y_evaluacion.registro_actividades_seguimiento";

/** Última fila de plantilla con actividades mapeadas (índices 0 y 1). */
export const SEGUIMIENTO_LAST_MAPPED_ROW = 80;
export const SEGUIMIENTO_MAPPED_COUNT = 2;

export function emptyActividadSeguimiento() {
  return {
    actividad: "",
    fecha: "",
    resultados_obtenidos: "",
  };
}

/** Filas virtuales UI (no están en plantilla; no se exportan a celdas Excel). */
export function buildVirtualSeguimientoCampos(
  activityIndex: number,
  displayRow: number,
): CampoMapping[] {
  const base = SEGUIMIENTO_ARRAY_PATH;
  return [
    {
      path: `${base}.${activityIndex}.actividad`,
      celda: `A${displayRow}`,
      label: `Actividad seguimiento ${activityIndex + 1}`,
      tipo: "string",
      fase: "fase_3_tutor_academico",
      requerido: false,
      columna_ui: "A",
      fila_ui: displayRow,
    },
    {
      path: `${base}.${activityIndex}.fecha`,
      celda: `D${displayRow}`,
      label: `Fecha seguimiento ${activityIndex + 1}`,
      tipo: "date",
      fase: "fase_3_tutor_academico",
      requerido: false,
      columna_ui: "D",
      fila_ui: displayRow,
    },
    {
      path: `${base}.${activityIndex}.resultados_obtenidos`,
      celda: `F${displayRow}`,
      label: `Resultados seguimiento ${activityIndex + 1}`,
      tipo: "string",
      fase: "fase_3_tutor_academico",
      requerido: false,
      columna_ui: "F",
      fila_ui: displayRow,
    },
  ];
}

export function colWidthFromConfig(
  config: ConfigPlantilla,
  col: string,
): number {
  const w = config.grid.column_widths?.[col];
  if (!w) return 96;
  return Math.max(56, Math.round(w * 8.5));
}

export function maxColIndex(config: ConfigPlantilla): number {
  return colLettersToIndex(config.grid.max_col);
}
