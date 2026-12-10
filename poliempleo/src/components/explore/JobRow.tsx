"use client";

import Link from "next/link";
import type { Plazo } from "@/lib/data";
import type { RankedJob } from "@/lib/explore";
import { AffinityRing } from "@/components/ui";

const PLAZO_DOT: Record<Plazo["unidad"], string> = {
  H: "bg-rose-500",
  S: "bg-amber-400",
  M: "bg-sky-500",
  A: "bg-emerald-500",
  C: "bg-slate-400",
};

function plazoTexto(p: Plazo) {
  if (p.unidad === "A") return "Sin fecha límite";
  if (p.unidad === "C") return "Convocatoria cerrada";
  const n = parseInt(p.etiqueta, 10);
  const unidad = p.unidad === "H" ? "h" : p.unidad === "S" ? "sem" : "mes";
  return `Cierra en ${n} ${unidad}`;
}

export function JobRow({
  r,
  selectedCount,
  active = false,
  onSelect,
}: {
  r: RankedJob;
  selectedCount: number;
  active?: boolean;
  onSelect?: () => void;
}) {
  const { job } = r;
  const pct = selectedCount ? Math.round(r.coverage * 100) : (job.match?.score ?? null);
  const calificada = job.company_rating > 0;
  const visibleTags = job.tags.slice(0, 4);

  return (
    <Link
      href={`/empleos/${job.id}`}
      data-applied-job={job.my_status ? job.id : undefined}
      onClick={(e) => {
        if (onSelect && typeof window !== "undefined" && window.innerWidth >= 1024 && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
          e.preventDefault();
          onSelect();
        }
      }}
      className={`group block rounded-2xl bg-white p-4 transition md:p-5 ${
        active
          ? "border-2 border-theme bg-teal-50/20 shadow-[0_10px_28px_-12px_rgba(15,94,104,0.28)]"
          : job.my_status
            ? "border border-theme/50 shadow-2xs hover:shadow-md"
            : "border border-slate-200/85 shadow-2xs hover:-translate-y-0.5 hover:border-theme/45 hover:shadow-md"
      }`}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3.5">
          <div className="relative shrink-0">
            <span className="grid size-14 place-items-center overflow-hidden rounded-2xl bg-white p-1.5 text-slate-400 ring-1 ring-slate-200/90 shadow-2xs">
              {job.company_logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={job.company_logo} alt={`Logo de ${job.company_name}`} className="size-full object-contain" />
              ) : (
                <span className="text-base font-bold text-slate-500">{job.company_name.charAt(0).toUpperCase()}</span>
              )}
            </span>
            {calificada ? (
              <span
                title={`Empresa calificada: ${job.company_rating.toFixed(1)}`}
                className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-white shadow-xs ring-1 ring-slate-200"
              >
                <svg width="11" height="11" viewBox="0 0 24 24" strokeWidth="2" strokeLinejoin="round" aria-hidden stroke="#f59e0b" fill="#f59e0b">
                  <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />
                </svg>
              </span>
            ) : null}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[16px] font-bold leading-snug text-slate-900 transition-colors group-hover:text-theme">
                {job.title}
              </h2>
              {job.my_status ? (
                <span className="rounded-full bg-theme px-2.5 py-0.5 text-[11px] font-semibold text-white">
                  Postulado · {job.my_status}
                </span>
              ) : null}
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600 md:text-sm">
              <span className="font-semibold text-slate-800">{job.company_name}</span>
              {job.company_verified ? (
                <span title="Empresa verificada" className="inline-flex items-center gap-0.5 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-theme">
                  ✓ Verificada
                </span>
              ) : null}
              <span>· {job.city}</span>
              <span className="font-semibold text-slate-800">· {job.salary}</span>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1.5 text-xs">
              <span className="rounded-full border border-theme/20 bg-teal-50/90 px-2.5 py-0.5 font-medium text-theme">{job.modality}</span>
              <span className="rounded-full border border-slate-200 bg-slate-100/90 px-2.5 py-0.5 font-medium text-slate-700">{job.job_type}</span>
              {r.hits.map((h) => (
                <span key={h} className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-800">
                  ✓ {h}
                </span>
              ))}
              {visibleTags
                .filter((t) => !r.hits.includes(t))
                .map((t) => (
                  <span key={t} className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-slate-600">
                    {t}
                  </span>
                ))}
            </div>
          </div>
        </div>

        <aside className="flex shrink-0 flex-row items-center justify-between gap-3 border-t border-slate-100 pt-3 sm:w-40 sm:flex-col sm:items-end sm:justify-center sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
          {pct !== null ? (
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-medium text-slate-500 sm:hidden">
                {selectedCount ? "Coincidencia" : "Afinidad"}
              </span>
              <AffinityRing score={pct} size={44} strokeWidth={4} />
            </div>
          ) : null}
          <div className="flex flex-col gap-0.5 text-xs text-slate-500 sm:items-end">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
              <span className={`size-2 rounded-full ${PLAZO_DOT[job.plazo.unidad]}`} />
              {plazoTexto(job.plazo)}
            </span>
            <span>
              {job.vacancies} {job.vacancies === 1 ? "cupo" : "cupos"} · {job.applicant_count} post.
            </span>
          </div>
        </aside>
      </div>
    </Link>
  );
}
