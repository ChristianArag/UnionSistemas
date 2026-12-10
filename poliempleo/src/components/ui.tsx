// Componentes base con estética editorial y táctil (Talento / UnionSistemas).
import Link from "next/link";
import type { ReactNode, ButtonHTMLAttributes, InputHTMLAttributes, TextareaHTMLAttributes, SelectHTMLAttributes } from "react";

export function cn(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

const BTN_BASE =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-transparent text-[14px] font-semibold leading-none transition-[background-color,border-color,color,box-shadow,transform] active:scale-[0.985] disabled:pointer-events-none disabled:opacity-50 select-none";
const BTN_VARIANT = {
  default:
    "bg-gradient-to-b from-[#12707c] to-[#0d535c] text-white shadow-[0_1px_2px_rgba(15,23,42,0.14),inset_0_1px_0_rgba(255,255,255,0.18)] hover:from-[#157e8b] hover:to-[#0f5e68] hover:shadow-sm",
  secondary: "bg-slate-800 text-white shadow-xs hover:bg-slate-700",
  cancel: "border-slate-200 bg-white font-medium text-slate-700 shadow-2xs hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900",
  ghost: "text-slate-700 hover:bg-slate-100 hover:text-slate-900",
  destructive: "bg-red-600 text-white shadow-xs hover:bg-red-500",
  link: "text-theme underline-offset-4 hover:underline px-0",
};
const BTN_SIZE = {
  default: "h-9 px-4",
  sm: "h-8 px-3 text-[13px]",
  xs: "h-7 px-2.5 text-xs rounded-lg",
  lg: "h-11 px-6 text-[15px]",
  icon: "size-9",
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
  default: "border-transparent bg-primary text-primary-foreground",
  secondary: "border-slate-200 bg-slate-100 text-slate-700",
  outline: "border-slate-200 bg-slate-50/80 text-slate-700",
  destructive: "border-rose-200 bg-rose-50 text-rose-700",
  success: "border-emerald-200 bg-emerald-50 text-emerald-800",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
  theme: "border-theme/20 bg-teal-50 text-theme",
};
export function Badge({ variant = "default", className, children }: { variant?: keyof typeof BADGE; className?: string; children: ReactNode }) {
  return (
    <span className={cn("inline-flex h-6 w-fit shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 text-xs font-medium", BADGE[variant], className)}>
      {children}
    </span>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-slate-200/80 bg-white text-sm text-card-foreground shadow-[0_1px_2px_rgba(15,23,42,0.03),0_8px_24px_-6px_rgba(15,23,42,0.05)]",
        className,
      )}
    >
      {children}
    </div>
  );
}
export function CardHeader({ title, description, action }: { title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
      <div>
        <div className="text-base font-semibold leading-snug text-slate-900">{title}</div>
        {description ? <div className="mt-1 text-sm text-slate-500">{description}</div> : null}
      </div>
      {action}
    </div>
  );
}
export function CardBody({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("px-6 py-5", className)}>{children}</div>;
}

const FIELD =
  "w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 shadow-2xs outline-none transition placeholder:text-slate-400 focus-visible:border-theme focus-visible:ring-3 focus-visible:ring-theme/15 disabled:bg-slate-50 disabled:opacity-60 aria-invalid:border-destructive";
export function Input({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(FIELD, "h-10 py-1.5", className)} {...p} />;
}
export function Textarea({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(FIELD, "min-h-24 py-2.5", className)} {...p} />;
}
export function Select({ className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(FIELD, "h-10 py-1.5 pr-8", className)} {...p}>{children}</select>;
}
export function Field({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("flex flex-col gap-1.5", className)}>
      <span className="text-sm font-medium text-slate-700">{label}</span>
      {children}
      {hint ? <span className="text-xs text-slate-500">{hint}</span> : null}
    </label>
  );
}

/** Anillo SVG de afinidad / progreso (0-100). */
export function AffinityRing({ score, size = 44, strokeWidth = 4 }: { score: number | null | undefined; size?: number; strokeWidth?: number }) {
  const valid = typeof score === "number" && !Number.isNaN(score);
  const clamped = valid ? Math.max(0, Math.min(100, Math.round(score))) : 0;
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;
  const stroke = !valid ? "#cbd5e1" : clamped >= 70 ? "#059669" : clamped >= 40 ? "#d97706" : "#e11d48";
  const textCls = !valid ? "text-slate-400" : clamped >= 70 ? "text-emerald-700" : clamped >= 40 ? "text-amber-700" : "text-rose-700";

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      title={valid ? `${clamped}%` : "Sin calcular"}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e2e8f0" strokeWidth={strokeWidth} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
      </svg>
      <span className={cn("absolute font-bold tabular-nums", size >= 50 ? "text-xs" : "text-[10px]", textCls)}>
        {valid ? `${clamped}%` : "—"}
      </span>
    </div>
  );
}

/** Puntaje de afinidad 0-100. 70+ verde, 40-69 ámbar, <40 rojo. */
export function ScoreBadge({ score, label, size = "compact" }: { score: number | null | undefined; label?: string; size?: "compact" | "full" }) {
  const tone =
    score === null || score === undefined
      ? "bg-slate-100 text-slate-500 ring-slate-200"
      : score >= 70
        ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
        : score >= 40
          ? "bg-amber-50 text-amber-700 ring-amber-200"
          : "bg-rose-50 text-rose-700 ring-rose-200";
  const text = score === null || score === undefined ? "—" : size === "full" ? `${score}% afinidad` : `${score}%`;
  return (
    <span className="inline-flex items-center gap-1.5" title={label ?? "Afinidad con la vacante"}>
      <span
        className={cn(
          "inline-flex items-center justify-center rounded-full font-semibold tabular-nums ring-1 ring-inset",
          size === "full" ? "h-7 px-3 text-sm" : "h-6 min-w-10 px-2 text-xs",
          tone,
        )}
      >
        {text}
      </span>
      {label ? <span className="text-xs text-slate-500">{label}</span> : null}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const v = status === "Seleccionado" ? "success" : status === "Rechazado" ? "destructive" : status === "Entrevista" ? "theme" : "secondary";
  return <Badge variant={v}>{status}</Badge>;
}

export function Avatar({ name, size = "default" }: { name: string; size?: "sm" | "default" | "lg" }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
  const sz = size === "sm" ? "size-7 text-[11px]" : size === "lg" ? "size-14 text-lg" : "size-9 text-xs";
  return <span className={cn("inline-flex shrink-0 items-center justify-center rounded-full bg-teal-50 font-bold text-theme ring-1 ring-theme/20", sz)}>{initials}</span>;
}

export function TagList({ tags, highlight = [], max }: { tags: string[]; highlight?: string[]; max?: number }) {
  const h = new Set(highlight.map((t) => t.toLowerCase()));
  const shown = max ? tags.slice(0, max) : tags;
  return (
    <div className="flex flex-wrap gap-1.5">
      {shown.map((t) => (
        <Badge key={t} variant={h.has(t.toLowerCase()) ? "success" : "outline"}>{t}</Badge>
      ))}
      {max && tags.length > max ? <Badge variant="secondary" className="text-slate-500">+{tags.length - max}</Badge> : null}
    </div>
  );
}

const STAT_TONE = {
  teal: "bg-teal-50 text-theme ring-teal-200/70",
  indigo: "bg-indigo-50 text-indigo-700 ring-indigo-200/70",
  amber: "bg-amber-50 text-amber-700 ring-amber-200/70",
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-200/70",
};

export function Stat({ label, value, hint, icon, tone = "teal" }: { label: string; value: ReactNode; hint?: string; icon?: ReactNode; tone?: keyof typeof STAT_TONE }) {
  return (
    <Card className="p-5 transition hover:border-slate-300/80">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{label}</div>
          <div className="mt-1.5 text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums">{value}</div>
        </div>
        {icon ? (
          <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl ring-1 ring-inset", STAT_TONE[tone])}>
            {icon}
          </span>
        ) : null}
      </div>
      {hint ? <div className="mt-2 text-xs text-slate-500">{hint}</div> : null}
    </Card>
  );
}

export function Alert({ title, children, variant = "default", action }: { title: ReactNode; children?: ReactNode; variant?: "default" | "destructive" | "theme"; action?: ReactNode }) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-4 rounded-2xl border px-5 py-4 text-sm shadow-2xs",
        variant === "destructive"
          ? "border-rose-200 bg-rose-50/80 text-rose-800"
          : variant === "theme"
            ? "border-theme/25 bg-teal-50/70 text-slate-800"
            : "border-slate-200 bg-white text-slate-800",
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="font-semibold">{title}</div>
        {children ? <div className={cn("mt-0.5 text-sm", variant === "destructive" ? "text-rose-700" : "text-slate-600")}>{children}</div> : null}
      </div>
      {action}
    </div>
  );
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white/80 px-6 py-12 text-center">
      <div className="text-base font-semibold text-slate-900">{title}</div>
      {children ? <div className="max-w-md text-sm text-slate-500">{children}</div> : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

export function PageHeader({ title, description, action }: { title: string; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200/80 pb-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 md:text-[28px]">{title}</h1>
        {description ? <p className="mt-1.5 text-sm text-slate-600">{description}</p> : null}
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
            <span
              className={cn(
                "inline-flex size-6 items-center justify-center rounded-full text-[11px] font-semibold transition-colors",
                done ? "bg-theme text-white shadow-xs" : "bg-slate-200/70 text-slate-500",
              )}
            >
              {done && i < idx ? "✓" : i + 1}
            </span>
            <span className={done ? "font-semibold text-slate-900" : "text-slate-500"}>{st}</span>
            {i < steps.length - 1 ? <span className={cn("h-0.5 w-6 rounded-full", done && i < idx ? "bg-theme" : "bg-slate-200")} /> : null}
          </li>
        );
      })}
      {rejected ? <li><Badge variant="destructive">Rechazado</Badge></li> : null}
    </ol>
  );
}

export function Stars({ value }: { value: number | null }) {
  return (
    <span className="inline-flex text-sm" aria-label={value ? `${value} de 5` : "Sin valorar"}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={value && n <= value ? "text-amber-500" : "text-slate-300"}>★</span>
      ))}
    </span>
  );
}

/** Barras horizontales simples en SVG/CSS. */
export function BarList({ data, color = "bg-theme" }: { data: { label: string; value: number; extra?: string }[]; color?: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ul className="flex flex-col gap-3">
      {data.map((d) => (
        <li key={d.label} className="grid grid-cols-[minmax(0,11rem)_1fr_auto] items-center gap-3 text-sm">
          <span className="truncate text-slate-600" title={d.label}>{d.label}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-slate-100">
            <span className={cn("block h-2.5 rounded-full transition-all", color)} style={{ width: `${(d.value / max) * 100}%` }} />
          </span>
          <span className="w-10 text-right font-semibold text-slate-800 tabular-nums">{d.extra ?? d.value}</span>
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
