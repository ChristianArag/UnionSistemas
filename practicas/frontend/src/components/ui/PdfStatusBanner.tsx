"use client";

import { Icon } from "@/components/ui/Icons";

/**
 * Banner/toast de alto impacto para subida/migración de PDFs.
 */
type PdfBannerKind = "loading" | "success" | "error" | "info";

interface PdfStatusBannerProps {
  kind: PdfBannerKind;
  title: string;
  message?: string;
  onClose?: () => void;
}

const STYLES: Record<
  PdfBannerKind,
  { wrap: string; accent: string; iconColor: string }
> = {
  loading: {
    wrap: "border-blue-300 bg-gradient-to-r from-blue-50 to-indigo-50 text-blue-900",
    accent: "border-l-blue-600",
    iconColor: "text-blue-600",
  },
  success: {
    wrap: "border-emerald-300 bg-gradient-to-r from-emerald-50 to-teal-50 text-emerald-900",
    accent: "border-l-emerald-600",
    iconColor: "text-emerald-600",
  },
  error: {
    wrap: "border-red-300 bg-gradient-to-r from-red-50 to-rose-50 text-red-900",
    accent: "border-l-red-600",
    iconColor: "text-red-600",
  },
  info: {
    wrap: "border-slate-300 bg-gradient-to-r from-slate-50 to-blue-50 text-slate-900",
    accent: "border-l-slate-500",
    iconColor: "text-slate-600",
  },
};

export function PdfStatusBanner({
  kind,
  title,
  message,
  onClose,
}: PdfStatusBannerProps) {
  const s = STYLES[kind];
  return (
    <div
      role="status"
      aria-live="polite"
      className={`relative overflow-hidden rounded-2xl border-2 border-l-8 ${s.accent} ${s.wrap} shadow-xl px-4 py-3.5 animate-[slideUp_0.35s_ease-out]`}
    >
      <div className="flex items-start gap-3">
        <div className="relative mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/80 shadow-sm">
          {kind === "loading" ? (
            <span
              className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-blue-600 border-t-transparent"
              aria-hidden
            />
          ) : kind === "success" ? (
            <Icon.CheckCircle size={22} className={s.iconColor} />
          ) : kind === "error" ? (
            <Icon.AlertTriangle size={22} className={s.iconColor} />
          ) : (
            <Icon.FileText size={22} className={s.iconColor} />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold tracking-tight">{title}</p>
          {message ? (
            <p className="mt-0.5 text-xs font-medium opacity-90 leading-relaxed">
              {message}
            </p>
          ) : null}
          {kind === "loading" ? (
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/70">
              <div className="h-full w-2/3 animate-pulse rounded-full bg-blue-600" />
            </div>
          ) : null}
        </div>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-xs opacity-60 hover:bg-white/60 hover:opacity-100 cursor-pointer flex items-center justify-center"
            aria-label="Cerrar"
          >
            <Icon.X size={14} />
          </button>
        ) : null}
      </div>
    </div>
  );
}
