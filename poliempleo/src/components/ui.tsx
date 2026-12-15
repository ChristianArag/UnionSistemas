// Componentes base con el sistema de diseño institucional EPN · FIS.
import Link from "next/link";
import type { ReactNode, ButtonHTMLAttributes, InputHTMLAttributes, TextareaHTMLAttributes, SelectHTMLAttributes } from "react";

export function cn(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

const BTN_BASE =
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[6px] border border-transparent text-[0.875rem] font-medium leading-none transition-all duration-200 active:scale-[0.985] disabled:pointer-events-none disabled:opacity-55 select-none";
const BTN_VARIANT = {
  default: "bg-[#0F2C59] text-white font-semibold hover:bg-[#1A3E75] shadow-xs",
  secondary: "border-[#E5E7EB] bg-white text-[#1F2937] hover:bg-[#F3F4F6]",
  cancel: "border-[#CBD5E1] bg-white font-medium text-[#475569] hover:bg-[#EEF2F6] hover:text-[#1F2937]",
  ghost: "text-[#475569] hover:bg-[#EEF2F6] hover:text-[#0F2C59]",
  destructive: "bg-[#EF4444] text-white font-semibold hover:bg-[#DC2626] hover:shadow-[0_2px_8px_rgba(239,68,68,0.30)]",
  link: "text-[#0F2C59] font-semibold underline-offset-4 hover:text-[#1A3E75] hover:underline px-0",
};
const BTN_SIZE = {
  default: "h-9 px-4",
  sm: "h-8 px-3 text-[0.82rem]",
  xs: "h-6 px-2.5 text-xs rounded-[6px]",
  lg: "h-10 px-5 text-[0.9rem]",
  icon: "size-9 rounded-full",
};
export type BtnVariant = keyof typeof BTN_VARIANT;
export type BtnSize = keyof typeof BTN_SIZE;

export function buttonClass(variant: BtnVariant = "default", size: BtnSize = "default", extra?: string) {
  return cn(BTN_BASE, BTN_VARIANT[variant], BTN_SIZE[size], extra);
}

export function Button({ variant = "default", size = "default", className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: BtnSize }) {
  return <button className={buttonClass(variant, size, className)} {...p} />;
}

export function LinkButton({ href, variant = "default", size = "default", className, children }: { href: string; variant?: BtnVariant; size?: BtnSize; className?: string; children: ReactNode }) {
  return <Link href={href} className={buttonClass(variant, size, className)}>{children}</Link>;
}

const BADGE = {
  default: "border-transparent bg-[#0F2C59] text-white",
  secondary: "border-transparent bg-[#EEF2F8] text-[#0F2C59]",
  outline: "border-[#CBD5E1] bg-white text-[#334155]",
  destructive: "border-transparent bg-[#FEE2E2] text-[#991B1B]",
  success: "border-transparent bg-[#D1FAE5] text-[#065F46]",
  warning: "border-transparent bg-[#FEF3C7] text-[#92400E]",
  theme: "border-transparent bg-[#E0F2FE] text-[#0369A1]",
};
export function Badge({ variant = "default", className, children }: { variant?: keyof typeof BADGE; className?: string; children: ReactNode }) {
  return (
    <span className={cn("inline-flex min-h-[22px] w-fit shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-[2px] text-[0.72rem] font-semibold tracking-[0.02em]", BADGE[variant], className)}>
      {children}
    </span>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("rounded-[10px] border border-[#E5E7EB] bg-white text-sm text-[#1F2937] shadow-[0_1px_3px_rgba(0,0,0,0.05)]", className)}>{children}</div>;
}
export function CardHeader({ title, description, action }: { title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 px-6 pb-3 pt-5">
      <div>
        <div className="text-[1.05rem] font-bold leading-snug text-[#0F2C59]">{title}</div>
        {description ? <div className="mt-1 text-[0.82rem] text-[#6B7280]">{description}</div> : null}
      </div>
      {action}
    </div>
  );
}
export function CardBody({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("px-6 py-4 first:pt-5", className)}>{children}</div>;
}

const FIELD =
  "w-full min-w-0 rounded-[6px] border border-[#CBD5E1] bg-white px-3 text-[0.875rem] text-[#1F2937] outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-[#94A3B8] focus-visible:border-[#0F2C59] focus-visible:shadow-[0_0_0_3px_rgba(15,44,89,0.10)] focus-visible:outline-none disabled:bg-[#F9FAFB] disabled:text-[#6B7280] disabled:opacity-70 aria-invalid:border-[#EF4444]";
export function Input({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(FIELD, "h-9 py-1.5", className)} {...p} />;
}
export function Textarea({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(FIELD, "min-h-20 py-2", className)} {...p} />;
}
export function Select({ className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(FIELD, "h-9 bg-white py-1 pr-8", className)} {...p}>{children}</select>;
}
export function Field({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("flex flex-col gap-1.5", className)}>
      <span className="text-[0.8rem] font-semibold text-[#1F2937]">{label}</span>
      {children}
      {hint ? <span className="text-xs text-[#6B7280]">{hint}</span> : null}
    </label>
  );
}

/** Puntaje de afinidad 0-100. 70+ verde, 40-69 ámbar, <40 rojo. */
export function ScoreBadge({ score, label, size = "compact" }: { score: number | null | undefined; label?: string; size?: "compact" | "full" }) {
  const tone =
    score === null || score === undefined ? "bg-[#F1F5F9] text-[#64748B]"
      : score >= 70 ? "bg-[#D1FAE5] text-[#065F46]"
      : score >= 40 ? "bg-[#FEF3C7] text-[#92400E]"
      : "bg-[#FEE2E2] text-[#991B1B]";
  return (
    <span className="inline-flex items-center gap-1.5" title={label ?? "Afinidad con la vacante"}>
      <span className={cn("inline-flex h-6 items-center justify-center rounded-full font-mono font-semibold tabular-nums", size === "full" ? "min-w-12 px-2.5 text-sm" : "min-w-10 px-2 text-xs", tone)}>
        {score === null || score === undefined ? "—" : `${score}%`}
      </span>
      {label ? <span className="text-xs text-[#6B7280]">{label}</span> : null}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const v = status === "Seleccionado" ? "success" : status === "Rechazado" ? "destructive" : status === "Entrevista" ? "theme" : "warning";
  return <Badge variant={v} className="uppercase tracking-[0.03em]">{status}</Badge>;
}

export function Avatar({ name, size = "default" }: { name: string; size?: "sm" | "default" | "lg" }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
  const sz = size === "sm" ? "size-7 text-[11px]" : size === "lg" ? "size-12 text-base" : "size-9 text-xs";
  return <span className={cn("inline-flex shrink-0 items-center justify-center rounded-full bg-[#EEF2F8] font-semibold text-[#0F2C59] ring-1 ring-[#0F2C59]/15", sz)}>{initials}</span>;
}

export function TagList({ tags, highlight = [], max }: { tags: string[]; highlight?: string[]; max?: number }) {
  const h = new Set(highlight.map((t) => t.toLowerCase()));
  const shown = max ? tags.slice(0, max) : tags;
  return (
    <div className="flex flex-wrap gap-1.5">
      {shown.map((t) => (
        <Badge key={t} variant={h.has(t.toLowerCase()) ? "success" : "outline"}>{t}</Badge>
      ))}
      {max && tags.length > max ? <Badge variant="secondary" className="font-mono text-[#6B7280]">+{tags.length - max}</Badge> : null}
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <Card className="px-5 py-4 transition-all duration-200 hover:border-[#1A3E75]/40 hover:shadow-[0_2px_8px_rgba(15,44,89,0.10)]">
      <div className="text-[0.72rem] font-bold uppercase tracking-[0.05em] text-[#6B7280]">{label}</div>
      <div className="mt-1.5 font-mono text-[1.6rem] font-bold leading-none tabular-nums text-[#0F2C59]">{value}</div>
      {hint ? <div className="mt-1.5 text-xs text-[#6B7280]">{hint}</div> : null}
    </Card>
  );
}

export function Alert({ title, children, variant = "default", action }: { title: ReactNode; children?: ReactNode; variant?: "default" | "destructive" | "theme"; action?: ReactNode }) {
  return (
    <div className={cn("flex items-start justify-between gap-4 rounded-[10px] border border-l-4 px-4 py-3 text-sm shadow-xs",
      variant === "destructive"
        ? "border-[#FECACA] border-l-[#EF4444] bg-[#FEF2F2] text-[#991B1B]"
        : variant === "theme"
          ? "border-[#93C5FD] border-l-[#0F2C59] bg-[#EFF6FF] text-[#0F2C59]"
          : "border-[#E5E7EB] border-l-[#0F2C59] bg-white text-[#1F2937]")}>
      <div>
        <div className="font-semibold">{title}</div>
        {children ? <div className={cn("mt-0.5 text-[0.83rem]", variant === "destructive" ? "text-[#991B1B]/90" : variant === "theme" ? "text-[#1E3A8A]/90" : "text-[#6B7280]")}>{children}</div> : null}
      </div>
      {action}
    </div>
  );
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-[10px] border border-dashed border-[#CBD5E1] bg-white/80 px-6 py-12 text-center">
      <div className="text-[1rem] font-semibold text-[#1F2937]">{title}</div>
      {children ? <div className="max-w-md text-[0.875rem] text-[#6B7280]">{children}</div> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function PageHeader({ title, description, action }: { title: string; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[1.35rem] font-bold leading-tight text-[#0F2C59]">{title}</h1>
        {description ? <p className="mt-1 text-[0.83rem] text-[#6B7280]">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

/** Pasos del proceso de una postulación. */
export function Stepper({ status }: { status: string }) {
  const steps = ["En revisión", "Entrevista", "Seleccionado"];
  const rejected = status === "Rechazado";
  const idx = rejected ? -1 : steps.indexOf(status);
  return (
    <ol className="flex flex-wrap items-center gap-2 text-xs">
      {steps.map((st, i) => {
        const done = !rejected && i <= idx;
        return (
          <li key={st} className="flex items-center gap-2">
            <span className={cn("inline-flex size-5 items-center justify-center rounded-full font-mono text-[10px] font-bold", done ? "bg-[#0F2C59] text-white" : "bg-[#E2E8F0] text-[#64748B]")}>{i + 1}</span>
            <span className={done ? "font-semibold text-[#0F2C59]" : "text-[#6B7280]"}>{st}</span>
            {i < steps.length - 1 ? <span className={cn("h-px w-6", done && i < idx ? "bg-[#0F2C59]" : "bg-[#CBD5E1]")} /> : null}
          </li>
        );
      })}
      {rejected ? <li><Badge variant="destructive" className="uppercase tracking-[0.03em]">Rechazado</Badge></li> : null}
    </ol>
  );
}

export function Stars({ value }: { value: number | null }) {
  return (
    <span className="inline-flex text-sm" aria-label={value ? `${value} de 5` : "Sin valorar"}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={value && n <= value ? "text-[#F59E0B]" : "text-[#CBD5E1]"}>★</span>
      ))}
    </span>
  );
}

/** Barras horizontales simples en SVG/CSS (sin librerías de gráficos). */
export function BarList({ data, color = "bg-[#2563EB]" }: { data: { label: string; value: number; extra?: string }[]; color?: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ul className="flex flex-col gap-2.5">
      {data.map((d) => (
        <li key={d.label} className="grid grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-3 text-[0.82rem]">
          <span className="truncate font-medium text-[#475569]" title={d.label}>{d.label}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-[#F1F5F9]">
            <span className={cn("block h-2.5 rounded-full transition-[width] duration-500", color)} style={{ width: `${(d.value / max) * 100}%` }} />
          </span>
          <span className="w-10 text-right font-mono font-semibold tabular-nums text-[#0F2C59]">{d.extra ?? d.value}</span>
        </li>
      ))}
    </ul>
  );
}

export function fmtDate(d: string | null | undefined) {
  if (!d) return "—";
  const date = new Date(d.includes("T") ? d : d.replace(" ", "T") + "Z");
  if (Number.isNaN(date.getTime())) return d;
  return date.toLocaleDateString("es-EC", { day: "numeric", month: "short", year: "numeric" });
}

export function daysSince(d: string | null | undefined) {
  if (!d) return Infinity;
  const date = new Date(d.includes("T") ? d : d.replace(" ", "T") + "Z");
  return Math.floor((Date.now() - date.getTime()) / 86400000);
}
