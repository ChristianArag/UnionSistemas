import Link from "next/link";
import type { Plazo } from "@/lib/data";
import type { RankedJob } from "@/lib/explore";

const PLAZO_BARRA: Record<Plazo["unidad"], string> = {
  H: "bg-[#EF4444]",
  S: "bg-[#F59E0B]",
  M: "bg-[#2563EB]",
  A: "bg-[#2563EB]",
  C: "bg-[#CBD5E1]",
};

function plazoTexto(p: Plazo) {
  if (p.unidad === "A") return "Sin fecha límite";
  if (p.unidad === "C") return "Convocatoria cerrada";
  const n = parseInt(p.etiqueta, 10);
  const unidad = p.unidad === "H" ? "Hr" : p.unidad === "S" ? "Sem" : "Mes";
  return `Cierra en ${n} ${unidad}`;
}

export function JobRow({ r, selectedCount }: { r: RankedJob; selectedCount: number }) {
  const { job } = r;
  const pct = selectedCount ? Math.round(r.coverage * 100) : (job.match?.score ?? null);
  const tone = pct === null ? "" : pct >= 70 ? "bg-[#D1FAE5] text-[#065F46]" : pct >= 40 ? "bg-[#FEF3C7] text-[#92400E]" : "bg-[#FEE2E2] text-[#991B1B]";
  // La barra lateral sigue el color del chip de afinidad; sin afinidad usa el color del plazo.
  const barra = pct === null ? PLAZO_BARRA[job.plazo.unidad] : pct >= 70 ? "bg-[#10B981]" : pct >= 40 ? "bg-[#F59E0B]" : "bg-[#EF4444]";
  const calificada = job.company_rating > 0;
  return (
    <Link
      href={`/empleos/${job.id}`}
      data-applied-job={job.my_status ? job.id : undefined}
      className={`group block overflow-hidden rounded-[10px] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:ring-[#1A3E75]/60 hover:shadow-[0_6px_16px_rgba(0,0,0,0.08)] ${
        job.my_status ? "ring-2 ring-[#0F2C59]/60" : "ring-1 ring-[#E5E7EB]"
      }`}
    >
      <div className="flex items-stretch">
        <div className="flex w-20 shrink-0 flex-col items-center justify-center gap-1 py-2 pl-3 pr-1">
          <div className="relative">
            {/* Logo de la empresa: si no tiene, se muestra un edificio por defecto */}
            <span className={`grid size-14 place-items-center overflow-hidden text-[#64748B] ${job.company_logo ? "" : "rounded-full bg-[#F1F5F9] ring-2 ring-white shadow-xs"}`}>
              {job.company_logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={job.company_logo} alt={`Logo de ${job.company_name}`} className="size-full object-contain" />
              ) : (
                <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M4 21V5a1 1 0 0 1 1-1h8v17M13 9h6a1 1 0 0 1 1 1v11M3 21h18M7.5 8h2M7.5 12h2M7.5 16h2M16 13h1M16 17h1" />
              </svg>
              )}
            </span>
            <span
              title={calificada ? `Empresa calificada: ${job.company_rating.toFixed(1)}` : "Empresa sin calificación"}
              className="absolute -right-1 -top-1 grid size-6 place-items-center rounded-full bg-white shadow ring-1 ring-[#E2E8F0]"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" strokeWidth="2" strokeLinejoin="round" aria-hidden
                stroke={calificada ? "#F59E0B" : "#94A3B8"} fill={calificada ? "#F59E0B" : "none"}>
                <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />
              </svg>
            </span>
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 py-2.5 pl-2 pr-4">
          <p className="text-[11px] font-bold uppercase leading-tight tracking-tight text-[#0F2C59] group-hover:text-[#1A3E75]">{job.title}</p>
          <p className="truncate text-[11px] text-[#6B7280]">{job.company_name} · {job.city}</p>
          <div className="mt-1 flex flex-wrap gap-1 text-[10px]">
            <span className="rounded-full bg-[#EEF2F8] px-2 py-0.5 font-medium text-[#0F2C59]">{job.job_type}</span>
            <span className="rounded-full bg-[#E0F2FE] px-2 py-0.5 font-medium text-[#0369A1]">{job.modality}</span>
            {job.my_status ? <span className="rounded-full bg-[#0F2C59] px-2 py-0.5 font-semibold uppercase text-white">Postulado · {job.my_status}</span> : null}
            {r.hits.map((h) => <span key={h} className="rounded-full bg-[#D1FAE5] px-2 py-0.5 font-medium text-[#065F46]">✓ {h}</span>)}
          </div>
        </div>

        <span aria-hidden title={`Plazo: ${job.plazo.etiqueta}`} className={`w-[3px] shrink-0 ${barra}`} />

        <aside className="flex w-36 shrink-0 flex-col justify-center gap-1 py-2 pl-2.5 pr-3 text-[11px] font-medium text-[#334155]">
          {pct !== null ? <span className={`self-start rounded-full px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums ${tone}`}>{pct}%</span> : null}
          <Dato icono={<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>} texto={plazoTexto(job.plazo)} />
          <Dato icono={<><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 11a3 3 0 1 0 0-6M18 14c2 .6 3 2.6 3 6" /></>} texto={`${job.vacancies} ${job.vacancies === 1 ? "vacante" : "vacantes"}`} />
        </aside>
      </div>
    </Link>
  );
}

function Dato({ icono, texto }: { icono: React.ReactNode; texto: string }) {
  return (
    <div className="flex items-center gap-2 text-slate-700">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">{icono}</svg>
      <span>{texto}</span>
    </div>
  );
}
