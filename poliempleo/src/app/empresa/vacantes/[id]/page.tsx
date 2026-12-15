import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getJob, jobApplicants } from "@/lib/data";
import { deleteJobAction, setJobStatusAction, updateApplicationAction } from "@/app/actions";
import { APP_STATUSES, JOB_STATUS_LABEL } from "@/lib/catalog";
import { Avatar, Badge, Card, Empty, LinkButton, PageHeader, ScoreBadge, Stars, TagList, fmtDate } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

export const metadata = { title: "Postulantes" };

const NEXT: Record<string, string[]> = {
  "En revisión": ["Entrevista", "Rechazado"],
  "Entrevista": ["Seleccionado", "Rechazado"],
  "Seleccionado": ["Entrevista"],
  "Rechazado": ["En revisión"],
};

export default function Applicants({ params, searchParams }: { params: { id: string }; searchParams: { origen?: string } }) {
  const u = requireUser("company", "admin");
  const job = getJob(Number(params.id));
  if (!job || (u.role === "company" && job.company_id !== u.id)) notFound();
  const all = jobApplicants(job.id);
  const origin = searchParams.origen;
  const apps = origin ? all.filter((a) => a.student_origin === origin) : all;
  const here = `/empresa/vacantes/${job.id}${origin ? `?origen=${origin}` : ""}`;

  return (
    <>
      <PageHeader title={job.title}
        description={<>{job.modality} · {job.job_type} · publicada {fmtDate(job.created_at)} · <Badge variant={job.status === "active" ? "success" : "warning"}>{JOB_STATUS_LABEL[job.status]}</Badge></>}
        action={u.role === "company" ? (
          <div className="flex flex-wrap gap-2">
            <LinkButton href={`/empleos/${job.id}`} variant="ghost">Ver publicación</LinkButton>
            <LinkButton href={`/empresa/vacantes/${job.id}/editar`} variant="cancel">Editar</LinkButton>
            {(["active", "paused", "closed"] as const).filter((s) => s !== job.status).map((s) => (
              <form key={s} action={setJobStatusAction}>
                <input type="hidden" name="id" value={job.id} /><input type="hidden" name="status" value={s} /><input type="hidden" name="back" value={here} />
                <SubmitButton variant="secondary">{s === "active" ? "Activar" : s === "paused" ? "Pausar" : "Cerrar"}</SubmitButton>
              </form>
            ))}
            <form action={deleteJobAction}><input type="hidden" name="id" value={job.id} />
              <SubmitButton variant="destructive" confirm="¿Eliminar la vacante y todas sus postulaciones? Esta acción no se puede deshacer.">Eliminar</SubmitButton></form>
          </div>
        ) : null} />

      <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold uppercase tracking-[0.04em] text-[#6B7280]">Origen:</span>
        {[["", "Todos"], ["EPN", "Postulantes EPN"], ["EXTERNO", "Postulantes externos"]].map(([v, l]) => (
          <Link key={v} href={v ? `?origen=${v}` : "?"} className={`rounded-full border px-3 py-1.5 font-semibold transition ${(origin ?? "") === v ? "border-[#0F2C59] bg-[#0F2C59] text-white" : "border-[#CBD5E1] bg-white text-[#475569] hover:border-[#0F2C59] hover:bg-[#EEF2F8] hover:text-[#0F2C59]"}`}>
            {l} <span className="font-mono tabular-nums">({v ? all.filter((a) => a.student_origin === v).length : all.length})</span>
          </Link>
        ))}
        <span className="ml-auto text-xs text-[#6B7280]">Ordenados por afinidad · etiquetas en verde = coinciden con la vacante</span>
      </div>

      {all.length === 0 ? <Empty title="Aún no hay postulantes">Comparte la vacante; los postulantes aparecerán aquí ordenados por afinidad.</Empty> : (
        <div className="grid gap-4 lg:grid-cols-4">
          {APP_STATUSES.map((st) => {
            const col = apps.filter((a) => a.status === st);
            return (
              <div key={st} className="flex flex-col gap-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <div className="flex items-center justify-between border-b border-[#E5E7EB] px-1 pb-2 text-xs font-bold uppercase tracking-[0.04em] text-[#0F2C59]">{st}<span className="rounded-full bg-[#EEF2F8] px-2 py-0.5 font-mono text-xs tabular-nums text-[#0F2C59]">{col.length}</span></div>
                {col.map((a) => (
                  <Card key={a.id} className="flex flex-col gap-2.5 p-3.5 transition-all duration-200 hover:border-[#1A3E75]/50 hover:shadow-[0_6px_16px_rgba(0,0,0,0.08)]">
                    <div className="flex items-start gap-2.5">
                      <Avatar name={a.student_name} size="sm" />
                      <div className="min-w-0 flex-1">
                        <Link href={`/candidatos/${a.student_id}?app=${a.id}`} className="block truncate font-semibold text-[#0F2C59] hover:text-[#1A3E75]">{a.student_name}</Link>
                        <div className="truncate text-xs text-[#6B7280]">{a.student_career || a.student_headline}</div>
                      </div>
                      <ScoreBadge score={a.match_score} />
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={a.student_origin === "EPN" ? "theme" : "secondary"}>{a.student_origin === "EPN" ? "EPN" : "Externo"}</Badge>
                      <Stars value={a.rating} />
                    </div>
                    <TagList tags={a.student_tags} highlight={job.tags} max={4} />
                    <div className="flex flex-wrap gap-1.5 border-t border-[#E5E7EB] pt-2.5">
                      {NEXT[st].map((to) => (
                        <form key={to} action={updateApplicationAction}>
                          <input type="hidden" name="application_id" value={a.id} /><input type="hidden" name="status" value={to} /><input type="hidden" name="back" value={here} />
                          <SubmitButton size="xs" variant={to === "Rechazado" ? "ghost" : "cancel"} className={to === "Rechazado" ? "text-[#DC2626] hover:bg-[#FEF2F2] hover:text-[#991B1B]" : ""}>{to === "Rechazado" ? "Rechazar" : `→ ${to}`}</SubmitButton>
                        </form>
                      ))}
                      <LinkButton href={`/candidatos/${a.student_id}?app=${a.id}`} size="xs" variant="ghost">Ver CV</LinkButton>
                    </div>
                  </Card>
                ))}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
