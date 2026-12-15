import Link from "next/link";
import type { Application } from "@/lib/data";
import { withdrawAction } from "@/app/actions";
import { Card, ScoreBadge, StatusBadge, Stepper, fmtDate } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

/** Tarjeta de una postulación: estado, progreso, historial y retirar. Se usa en Inicio y en el detalle de la vacante. */
export function ApplicationCard({ a }: { a: Application }) {
  return (
    <Card className="p-5 transition-all duration-200 hover:border-[#1A3E75]/40 hover:shadow-[0_6px_16px_rgba(0,0,0,0.08)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href={`/empleos/${a.job_id}`} className="text-[1rem] font-bold text-[#0F2C59] transition-colors hover:text-[#1A3E75]">{a.job_title}</Link>
          <div className="text-[0.82rem] text-[#6B7280]">{a.company_name} · postulada el <span className="font-mono text-xs">{fmtDate(a.created_at)}</span></div>
        </div>
        <div className="flex items-center gap-2"><ScoreBadge score={a.match_score} /><StatusBadge status={a.status} /></div>
      </div>
      <div className="mt-4"><Stepper status={a.status} /></div>
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer font-medium text-[#6B7280] hover:text-[#0F2C59]">Historial ({a.events.length})</summary>
        <ol className="mt-2 flex flex-col gap-1 border-l-2 border-[#E5E7EB] pl-4">
          {a.events.map((e, i) => <li key={i}><span className="font-semibold text-[#1F2937]">{e.status}</span> · <span className="text-[#6B7280]"><span className="font-mono text-xs">{fmtDate(e.created_at)}</span>{e.note ? ` — ${e.note}` : ""}</span></li>)}
        </ol>
      </details>
      {a.status === "En revisión" ? (
        <form action={withdrawAction} className="mt-3">
          <input type="hidden" name="application_id" value={a.id} />
          <SubmitButton variant="ghost" size="sm" confirm="¿Retirar esta postulación?">Retirar postulación</SubmitButton>
        </form>
      ) : null}
    </Card>
  );
}
