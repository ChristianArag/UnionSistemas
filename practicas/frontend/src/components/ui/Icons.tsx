/**
 * Icons.tsx — Única fuente de verdad para iconos del sistema EPN.
 *
 * Todos los SVGs siguen el estilo Lucide Icons (MIT License):
 * - viewBox="0 0 24 24", stroke="currentColor", fill="none"
 * - strokeWidth configurable (default: 2)
 * - Heredan color del padre vía `currentColor`
 *
 * Uso:
 *   import { Icon } from "@/components/ui/Icons";
 *   <Icon.Search size={16} className="text-slate-400" />
 */

import React from "react";

interface IconProps {
  size?: number;
  className?: string;
  strokeWidth?: number;
  "aria-hidden"?: boolean | "true" | "false";
}

const defaults: Required<Pick<IconProps, "size" | "strokeWidth">> = {
  size: 16,
  strokeWidth: 2,
};

function makeIcon(paths: (sw: number) => React.ReactNode) {
  return function IconComponent({
    size = defaults.size,
    className,
    strokeWidth = defaults.strokeWidth,
    "aria-hidden": ariaHidden = true,
  }: IconProps) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden={ariaHidden}
        focusable="false"
      >
        {paths(strokeWidth)}
      </svg>
    );
  };
}

// ─── Navegación y UI General ────────────────────────────────────────────────

/** Hamburger / menú */
const Menu = makeIcon(() => (
  <>
    <line x1="4" y1="6" x2="20" y2="6" />
    <line x1="4" y1="12" x2="20" y2="12" />
    <line x1="4" y1="18" x2="20" y2="18" />
  </>
));

/** X / Cerrar */
const X = makeIcon(() => (
  <>
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </>
));

/** Flecha izquierda (Volver) */
const ArrowLeft = makeIcon(() => (
  <>
    <path d="M19 12H5" />
    <path d="m12 5-7 7 7 7" />
  </>
));

/** Flecha derecha */
const ArrowRight = makeIcon(() => (
  <>
    <path d="M5 12h14" />
    <path d="m12 5 7 7-7 7" />
  </>
));

/** Chevron arriba (sort ASC) */
const ChevronUp = makeIcon(() => (
  <path d="m18 15-6-6-6 6" />
));

/** Chevron abajo (sort DESC / inactivo) */
const ChevronDown = makeIcon(() => (
  <path d="m6 9 6 6 6-6" />
));

/** Chevron izquierda */
const ChevronLeft = makeIcon(() => (
  <path d="m15 18-6-6 6-6" />
));

/** Chevron derecha */
const ChevronRight = makeIcon(() => (
  <path d="m9 18 6-6-6-6" />
));

/** Lupa / Búsqueda */
const Search = makeIcon(() => (
  <>
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.35-4.35" />
  </>
));

/** Logout / Salir */
const LogOut = makeIcon(() => (
  <>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <polyline points="16 17 21 12 16 7" />
    <line x1="21" y1="12" x2="9" y2="12" />
  </>
));

/** Actualizar / Refresh */
const RefreshCw = makeIcon(() => (
  <>
    <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
    <path d="M21 3v5h-5" />
    <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
    <path d="M8 16H3v5" />
  </>
));

/** Plus / Agregar (+) */
const Plus = makeIcon(() => (
  <>
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </>
));

// ─── Checkmarks, Estados y Alertas ──────────────────────────────────────────

/** Check simple (✓) */
const Check = makeIcon(() => (
  <path d="M20 6 9 17l-5-5" />
));

/** Check en círculo (✅) */
const CheckCircle = makeIcon(() => (
  <>
    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
    <path d="m9 11 3 3L22 4" />
  </>
));

/** Alerta / Advertencia (⚠️) */
const AlertTriangle = makeIcon(() => (
  <>
    <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
    <line x1="12" y1="9" x2="12" y2="13" />
    <line x1="12" y1="17" x2="12.01" y2="17" />
  </>
));

/** Información (ℹ️) */
const Info = makeIcon(() => (
  <>
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="16" x2="12" y2="12" />
    <line x1="12" y1="8" x2="12.01" y2="8" />
  </>
));

/** Reloj / Tiempo / En espera (⏳ / 🕒) */
const Clock = makeIcon(() => (
  <>
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </>
));

/** Actividad / En proceso / Trámites Activos (🟢) */
const Activity = makeIcon(() => (
  <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
));

/** Historial cronológico (🕒 / 📂) */
const History = makeIcon(() => (
  <>
    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
    <path d="M3 3v5h5" />
    <path d="M12 7v5l4 2" />
  </>
));

// ─── Archivos, Documentos y Acciones ────────────────────────────────────────

/** Documento de texto / PDF */
const FileText = makeIcon(() => (
  <>
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
    <line x1="16" y1="13" x2="8" y2="13" />
    <line x1="16" y1="17" x2="8" y2="17" />
    <polyline points="10 9 9 9 8 9" />
  </>
));

/** Descarga de archivo */
const Download = makeIcon(() => (
  <>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </>
));

/** Subida de archivo (Upload / 📤) */
const Upload = makeIcon(() => (
  <>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" y1="3" x2="12" y2="15" />
  </>
));

/** Portapapeles / Clipboard (📋) */
const Clipboard = makeIcon(() => (
  <>
    <rect x="9" y="2" width="6" height="4" rx="1" ry="1" />
    <path d="M9 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2h-3" />
    <line x1="9" y1="12" x2="15" y2="12" />
    <line x1="9" y1="16" x2="15" y2="16" />
  </>
));

/** Carpeta / Historial (📁 / 📂) */
const Folder = makeIcon(() => (
  <>
    <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
  </>
));

/** Excel / Hoja de cálculo (📑) */
const FileSpreadsheet = makeIcon(() => (
  <>
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
    <line x1="8" y1="13" x2="16" y2="13" />
    <line x1="8" y1="17" x2="16" y2="17" />
    <line x1="10" y1="9" x2="10" y2="9.01" />
    <line x1="14" y1="9" x2="14" y2="9.01" />
  </>
));

/** Guardar / Disk (💾) */
const Save = makeIcon(() => (
  <>
    <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
    <polyline points="17 21 17 13 7 13 7 21" />
    <polyline points="7 3 7 8 15 8" />
  </>
));

/** Editar / Lapiz (✏️) */
const Edit = makeIcon(() => (
  <>
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
  </>
));

/** Ver / Ojo (👁 / 🔍) */
const Eye = makeIcon(() => (
  <>
    <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
    <circle cx="12" cy="12" r="3" />
  </>
));

/** Eliminar / Papelera (🗑️) */
const Trash = makeIcon(() => (
  <>
    <path d="M3 6h18" />
    <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
    <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
    <line x1="10" y1="11" x2="10" y2="17" />
    <line x1="14" y1="11" x2="14" y2="17" />
  </>
));

/** Comentario / Mensaje (💬) */
const MessageSquare = makeIcon(() => (
  <>
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </>
));

/** Enviar / Avión de papel (🚀 / ✈️) */
const Send = makeIcon(() => (
  <>
    <line x1="22" y1="2" x2="11" y2="13" />
    <polygon points="22 2 15 22 11 13 2 9 22 2" />
  </>
));

// ─── Personas y Comunicación ────────────────────────────────────────────────

/** Usuarios / Personas */
const Users = makeIcon(() => (
  <>
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </>
));

/** Bandeja de entrada */
const Inbox = makeIcon(() => (
  <>
    <polyline points="22 12 16 12 14 15 10 15 8 12 2 12" />
    <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
  </>
));

/** Correo / Email (📩 / 📧) */
const Mail = makeIcon(() => (
  <>
    <rect width="20" height="16" x="2" y="4" rx="2" />
    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
  </>
));

// ─── Gráficos y Estadísticas ────────────────────────────────────────────────

/** Gráfico de barras vertical (📊) */
const BarChart2 = makeIcon(() => (
  <>
    <line x1="18" y1="20" x2="18" y2="10" />
    <line x1="12" y1="20" x2="12" y2="4" />
    <line x1="6" y1="20" x2="6" y2="14" />
  </>
));

/** Gráfico de barras sidebar (KPI) */
const BarChart = makeIcon(() => (
  <>
    <line x1="18" y1="20" x2="18" y2="10" />
    <line x1="12" y1="20" x2="12" y2="4" />
    <line x1="6" y1="20" x2="6" y2="14" />
  </>
));

/** Gráfico de pastel / Pie (🥧) */
const PieChart = makeIcon(() => (
  <>
    <path d="M21.21 15.89A10 10 0 1 1 8 2.83" />
    <path d="M22 12A10 10 0 0 0 12 2v10z" />
  </>
));

/** Tendencia / TrendingUp (📈) */
const TrendingUp = makeIcon(() => (
  <>
    <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
    <polyline points="17 6 23 6 23 12" />
  </>
));

// ─── Ajustes y Configuración ────────────────────────────────────────────────

/** Sliders / Configuración */
const Sliders = makeIcon(() => (
  <>
    <line x1="4" y1="21" x2="4" y2="14" />
    <line x1="4" y1="10" x2="4" y2="3" />
    <line x1="12" y1="21" x2="12" y2="12" />
    <line x1="12" y1="8" x2="12" y2="3" />
    <line x1="20" y1="21" x2="20" y2="16" />
    <line x1="20" y1="12" x2="20" y2="3" />
    <line x1="1" y1="14" x2="7" y2="14" />
    <line x1="9" y1="8" x2="15" y2="8" />
    <line x1="17" y1="16" x2="23" y2="16" />
  </>
));

/** Calendario */
const Calendar = makeIcon(() => (
  <>
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </>
));

/** Target / Objetivo (🎯) */
const Target = makeIcon(() => (
  <>
    <circle cx="12" cy="12" r="10" />
    <circle cx="12" cy="12" r="6" />
    <circle cx="12" cy="12" r="2" />
  </>
));

// ─── Iconos Institucionales y de Negocio ─────────────────────────────────────

/**
 * Escuela / Institución académica (school)
 * Mantiene el path institucional original del AppHeader.
 */
function School({
  size = defaults.size,
  className,
  "aria-hidden": ariaHidden = true,
}: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden={ariaHidden}
      focusable="false"
    >
      <path d="M12 3L1 9l4 2.18v6L12 21l7-3.82v-6L23 9 12 3zm6.82 6L12 12.72 5.18 9 12 5.28 18.82 9zM17 15.99l-5 2.73-5-2.73v-3.72L12 15l5-2.73v3.72z" />
    </svg>
  );
}

/** Maletín / Prácticas Laborales (💼) */
const Briefcase = makeIcon(() => (
  <>
    <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
    <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
  </>
));

/** Firma / Documento oficial con firma (📜 / ✍️) */
const FileSignature = makeIcon(() => (
  <>
    <path d="M20 19.5v.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8.5L18 5.5" />
    <path d="M15 2v4.5l4.5 0" />
    <path d="M13.5 15.5 17 12l-3.5-3.5" />
  </>
));

/**
 * Servicio Comunitario / Solidaridad / Vinculación Social (🤝 / 💛)
 * Diseño oficial Lucide HeartHandshake:
 * Combina el compromiso social y la colaboración interinstitucional de manera limpia y nítida.
 */
const Handshake = makeIcon(() => (
  <>
    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
    <path d="M12 5 9.04 7.96a2.17 2.17 0 0 0 0 3.08v0c.82.82 2.13.85 3 .07l2.07-1.9a2.82 2.82 0 0 1 3.79 0l2.96 2.66" />
    <path d="m18 15-2-2" />
    <path d="m15 18-2-2" />
  </>
));

/**
 * Handshake clásico (Apretón de manos alternativo)
 */
const HandshakeClassic = makeIcon(() => (
  <>
    <path d="m11 17 2 2a1 1 0 1 0 3-3" />
    <path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4" />
    <path d="m21 3 1 11h-2" />
    <path d="M3 3 2 14l10 7 4-4-6-6" />
    <path d="m3 3 4 4" />
  </>
));

// ─── Namespace exportado ─────────────────────────────────────────────────────

/**
 * Namespace único de iconos del sistema EPN.
 *
 * @example
 * import { Icon } from "@/components/ui/Icons";
 * <Icon.Search size={14} className="text-slate-400" />
 * <Icon.Briefcase size={20} />
 * <Icon.Save size={16} className="mr-1" />
 */
export const Icon = {
  // Navegación y UI General
  Menu,
  X,
  ArrowLeft,
  ArrowRight,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  LogOut,
  RefreshCw,
  Plus,
  // Estado, Alertas y Tiempos
  Check,
  CheckCircle,
  AlertTriangle,
  Info,
  Clock,
  Activity,
  History,
  // Archivos, Documentos y Acciones
  FileText,
  Download,
  Upload,
  Clipboard,
  Folder,
  FileSpreadsheet,
  FileSignature,
  Save,
  Edit,
  Eye,
  Trash,
  MessageSquare,
  Send,
  // Personas y Comunicación
  Users,
  Inbox,
  Mail,
  // Gráficos y Estadísticas
  BarChart,
  BarChart2,
  PieChart,
  TrendingUp,
  // Configuración
  Sliders,
  Calendar,
  Target,
  // Institucional y Negocio
  School,
  Briefcase,
  Handshake,
  HandshakeClassic,
} as const;
