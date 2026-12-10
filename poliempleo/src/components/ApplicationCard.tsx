import Link from "next/link";
import type { Application } from "@/lib/data";
import { withdrawAction } from "@/app/actions";
import { AffinityRing, Card, StatusBadge, Stepper, fmtDate } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

/** Tarjeta de una postulación: estado, progreso, historial y retirar. */
export function ApplicationCard({ a }: { a: Application }) {
  return (
    <Card className="p-5 transition hover:border-slate-300">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <Link href={`/empleos/${a.job_id}`} className="text-base font-bold text-slate-900 hover:text-theme">
            {a.job_title}
          </Link>
          <div className="mt-0.5 text-sm text-slate-500">
            <span className="font-medium text-slate-700">{a.company_name}</span> · postulada el {fmtDate(a.created_at)}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <AffinityRing score={a.match_score} size={42} strokeWidth={4} />
          <StatusBadge status={a.status} />
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
        <Stepper status={a.status} />
      </div>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
        <details className="flex-1 text-sm">
          <summary className="cursor-pointer font-medium text-slate-600 hover:text-slate-900">
            Historial de cambios ({a.events.length})
          </summary>
          <ol className="mt-2.5 flex flex-col gap-2 border-l-2 border-teal-200 pl-4">
            {a.events.map((e, i) => (
              <li key={i} className="text-xs">
                <span className="font-semibold text-slate-900">{e.status}</span>{" "}
                <span className="text-slate-500">· {fmtDate(e.created_at)}{e.note ? ` — ${e.note}` : ""}</span>
              </li>
            ))}
          </ol>
        </details>

        {a.status === "En revisión" ? (
          <form action={withdrawAction}>
            <input type="hidden" name="application_id" value={a.id} />
            <SubmitButton variant="ghost" size="xs" className="text-rose-600 hover:bg-rose-50 hover:text-rose-700" confirm="¿Retirar esta postulación?">
              Retirar postulación
            </SubmitButton>
          </form>
        ) : null}
      </div>
    </Card>
  );
}
