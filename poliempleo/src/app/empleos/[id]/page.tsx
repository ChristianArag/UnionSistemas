import Link from "next/link";
import { notFound } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getJob, getStudent, studentApplications } from "@/lib/data";
import { applyAction } from "@/app/actions";
import { Alert, Badge, Card, LinkButton, ScoreBadge, Stepper, TagList, Textarea, fmtDate } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { ApplicationCard } from "@/components/ApplicationCard";
import { JobRow } from "@/components/explore/JobRow";

function Campo({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[0.72rem] font-bold uppercase tracking-[0.04em] text-[#6B7280]">{label}</div>
      <div className="mt-0.5 text-sm font-semibold text-[#1F2937]">{children}</div>
    </div>
  );
}

export default function JobDetail({ params }: { params: { id: string } }) {
  const user = getSession();
  const studentId = user?.role === "student" ? user.id : undefined;
  const job = getJob(Number(params.id), studentId);
  if (!job) notFound();
  const isOwner = user?.role === "company" && user.id === job.company_id;
  if (job.status !== "active" && !isOwner && user?.role !== "admin" && !job.my_status) notFound();
  const st = studentId ? getStudent(studentId) : null;
  const myApp = studentId ? studentApplications(studentId).find((a) => a.job_id === job.id) : undefined;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="flex flex-col gap-4">
        <Link href="/empleos" className="inline-flex w-fit items-center gap-1 rounded-[6px] border border-[#CBD5E1] bg-white px-3 py-1.5 text-sm font-medium text-[#475569] transition hover:border-[#0F2C59] hover:bg-[#EEF2F8] hover:text-[#0F2C59]">
          ← Volver
        </Link>
        <div className="flex flex-col gap-6">
            <JobRow r={{ job, hits: job.match?.matched ?? [], coverage: 0 }} selectedCount={0} />

            <section className="flex flex-col gap-5 rounded-[10px] border border-[#E5E7EB] bg-white p-6 text-[0.9rem] leading-relaxed shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
              <div>
                <h2 className="mb-1.5 text-[1.05rem] font-bold text-[#0F2C59]">Descripción</h2>
                <p className="whitespace-pre-line text-[#334155]">{job.description}</p>
              </div>
              {job.responsibilities ? (
                <div>
                  <h2 className="mb-1.5 text-[1.05rem] font-bold text-[#0F2C59]">Responsabilidades</h2>
                  <p className="whitespace-pre-line text-[#334155]">{job.responsibilities}</p>
                </div>
              ) : null}
              {job.requirements ? (
                <div>
                  <h2 className="mb-1.5 text-[1.05rem] font-bold text-[#0F2C59]">Requisitos</h2>
                  <p className="whitespace-pre-line text-[#334155]">{job.requirements}</p>
                </div>
              ) : null}
              {job.careers.length ? (
                <div>
                  <h2 className="mb-2 text-[1.05rem] font-bold text-[#0F2C59]">Carreras afines</h2>
                  <TagList tags={job.careers} />
                </div>
              ) : null}
            </section>

            <section className="grid gap-x-8 gap-y-4 rounded-[10px] border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.05)] sm:grid-cols-3">
              <Campo label="Remuneración">{job.salary}</Campo>
              <Campo label="Fecha límite"><span className="font-mono text-xs">{job.deadline ? fmtDate(job.deadline) : "Sin fecha límite"}</span></Campo>
              <Campo label="Postulantes"><span className="font-mono tabular-nums">{job.applicant_count}</span></Campo>
              <Campo label="Vacantes"><span className="font-mono tabular-nums">{job.vacancies}</span></Campo>
              <Campo label="Publicada"><span className="font-mono text-xs">{fmtDate(job.created_at)}</span></Campo>
              <Campo label="Ciudad">{job.city}</Campo>
              <Campo label="Empresa">
                <Link href={`/empresas/${job.company_id}`} className="text-[#0F2C59] hover:underline">{job.company_name}</Link>
                {job.company_verified ? <span className="ml-2"><Badge variant="theme">✓ Verificada</Badge></span> : null}
              </Campo>
              {job.status !== "active" ? (
                <Campo label="Estado">
                  <Badge variant="warning">{job.status === "paused" ? "Pausada" : "Cerrada"}</Badge>
                </Campo>
              ) : null}
            </section>
        </div>
      </div>

      <aside className="flex flex-col gap-4">
        {studentId ? (
          myApp ? (
            <ApplicationCard a={myApp} />
          ) : job.status === "active" ? (
            <Card className="p-5">
              <div className="text-[1rem] font-bold text-[#0F2C59]">Postularme</div>
              {!st?.cv_updated_at ? <div className="mt-3"><Alert title="Aún no tienes CV" variant="theme">La empresa verá tu perfil. <Link className="font-semibold text-[#0F2C59] underline" href="/estudiante/cv">Crea tu CV</Link> para mejorar tu afinidad.</Alert></div> : null}
              <form action={applyAction} className="mt-3 flex flex-col gap-3">
                <input type="hidden" name="job_id" value={job.id} />
                <Textarea name="message" placeholder="Mensaje breve para la empresa (opcional)" maxLength={1000} />
                <SubmitButton>Enviar postulación</SubmitButton>
              </form>
              <p className="mt-2 text-xs text-[#6B7280]">Se enviará tu perfil y tu CV en formato Harvard.</p>
            </Card>
          ) : null
        ) : null}

        {studentId && job.match ? (
          <Card className="p-5">
            <div className="flex items-center justify-between"><span className="font-bold text-[#0F2C59]">Tu afinidad</span><ScoreBadge score={job.match.score} size="full" /></div>
            {job.match.matched.length ? <><div className="mt-3 text-xs font-semibold uppercase tracking-[0.04em] text-[#6B7280]">Coinciden</div><div className="mt-1"><TagList tags={job.match.matched} highlight={job.match.matched} /></div></> : null}
            {job.match.missing.length ? <><div className="mt-3 text-xs font-semibold uppercase tracking-[0.04em] text-[#6B7280]">Te faltan (agrégalas a tu perfil si las dominas)</div><div className="mt-1"><TagList tags={job.match.missing} /></div></> : null}
          </Card>
        ) : null}

        {!user ? (
          <Card className="p-5"><div className="font-bold text-[#0F2C59]">¿Te interesa?</div><p className="mt-1 text-sm text-[#6B7280]">Ingresa como estudiante para ver tu afinidad y postularte.</p>
            <LinkButton href={`/login?next=/empleos/${job.id}`} className="mt-3 w-full">Ingresar para postular</LinkButton></Card>
        ) : isOwner ? (
          <Card className="p-5"><LinkButton href={`/empresa/vacantes/${job.id}`} className="w-full">Gestionar postulantes</LinkButton></Card>
        ) : null}
      </aside>
    </div>
  );
}
