/**
 * Types for Firestore `config_plantillas` documents.
 * Drives both the Excel-like UI and backend openpyxl injection.
 */

export type CampoTipo =
  | "string"
  | "number"
  | "boolean"
  | "enum"
  | "date"
  | "email"
  | "textarea"
  | "time"
  | "mark";

interface ValidacionCampo {
  patron?: string;
  mensaje?: string;
  min?: number;
  max?: number;
}

export interface CampoMapping {
  path: string;
  celda: string;
  /** Coordenada en la plantilla PDF oficial (si difiere de la UI) */
  pdf_celda?: string | null;
  label: string;
  tipo: CampoTipo;
  fase: string;
  requerido: boolean;
  opciones?: string[];
  columna_ui: string;
  fila_ui: number;
  validacion?: ValidacionCampo;
  readonly?: boolean;
  autocompleteField?: string;
  /** Solo UI web — no se escribe en PDF/XLSX oficial */
  ui_only?: boolean;
  /** Render embebido (p.ej. panel Observaciones en B53) */
  ui_embed?: string;
}

interface FaseMeta {
  id: string;
  titulo: string;
  orden: number;
  rango_filas: [number, number];
}

export type EtiquetaEstilo =
  | "titulo"
  | "titulo_institucion"
  | "seccion"
  | "subtitulo"
  | "aviso"
  | "label"
  | "separator";

export interface EtiquetaEstatica {
  celda: string;
  texto: string;
  estilo: EtiquetaEstilo;
}

interface GridMeta {
  max_col: string;
  max_row: number;
  frozen_rows: number;
  frozen_cols: number;
  column_widths?: Record<string, number>;
  show_headers?: boolean;
  /** Filas oficiales del XLSX que no se muestran en la grilla web (coords PDF intactas). */
  hidden_rows?: number[];
}

export interface ConfigPlantilla {
  id: string;
  version: string;
  tipo_documento: string;
  institucion: string;
  activa: boolean;
  plantilla_xlsx_path: string;
  grid: GridMeta;
  merges?: string[];
  fases: FaseMeta[];
  campos: CampoMapping[];
  etiquetas_estaticas: EtiquetaEstatica[];
  notas?: string;
}
