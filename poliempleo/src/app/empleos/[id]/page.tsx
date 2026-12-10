import Link from "next/link";
import { notFound } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getJob, getStudent, studentApplications } from "@/lib/data";
import { applyAction } from "@/app/actions";
import { Alert, Badge, Card, LinkButton, ScoreBadge, TagList, Textarea, fmtDate } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { ApplicationCard } from "@/components/ApplicationCard";
import { JobRow } from "@/components/explore/JobRow";

function Campo({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{label}</div>
      <div className="mt-1 text-sm font-semibold text-slate-900">{children}</div>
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
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="flex min-w-0 flex-col gap-5">
        <Link
          href="/empleos"
          className="inline-flex w-fit items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50"
        >
          ← Volver a vacantes
        </Link>

        <JobRow r={{ job, hits: job.match?.matched ?? [], coverage: 0 }} selectedCount={0} />

        <Card className="p-6 md:p-8">
          <div className="flex flex-col gap-7 text-[15px] leading-relaxed">
            <div>
              <h2 className="mb-2 text-lg font-bold text-slate-900">Descripción del puesto</h2>
              <p className="whitespace-pre-line text-slate-700">{job.description}</p>
            </div>

            {job.responsibilities ? (
              <div className="border-t border-slate-100 pt-6">
                <h2 className="mb-2 text-lg font-bold text-slate-900">Responsabilidades</h2>
                <p className="whitespace-pre-line text-slate-700">{job.responsibilities}</p>
              </div>
            ) : null}

            {job.requirements ? (
              <div className="border-t border-slate-100 pt-6">
                <h2 className="mb-2 text-lg font-bold text-slate-900">Requisitos</h2>
                <p className="whitespace-pre-line text-slate-700">{job.requirements}</p>
              </div>
            ) : null}

            {job.careers.length ? (
              <div className="border-t border-slate-100 pt-6">
                <h2 className="mb-2.5 text-lg font-bold text-slate-900">Carreras afines</h2>
                <TagList tags={job.careers} />
              </div>
            ) : null}
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="mb-4 text-base font-bold text-slate-900">Detalles de la convocatoria</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <Campo label="Remuneración">{job.salary}</Campo>
            <Campo label="Fecha límite">{job.deadline ? fmtDate(job.deadline) : "Sin fecha límite"}</Campo>
            <Campo label="Postulantes">{job.applicant_count}</Campo>
            <Campo label="Vacantes disponibles">{job.vacancies}</Campo>
            <Campo label="Fecha de publicación">{fmtDate(job.created_at)}</Campo>
            <Campo label="Ciudad">{job.city}</Campo>
            <Campo label="Empresa">
              <div className="flex flex-wrap items-center gap-1.5">
                <Link href={`/empresas/${job.company_id}`} className="text-theme hover:underline">{job.company_name}</Link>
                {job.company_verified ? <Badge variant="theme">✓ Verificada</Badge> : null}
              </div>
            </Campo>
            {job.status !== "active" ? (
              <Campo label="Estado">
                <Badge variant="warning">{job.status === "paused" ? "Pausada" : "Cerrada"}</Badge>
              </Campo>
            ) : null}
          </div>
        </Card>
      </div>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
        {studentId ? (
          myApp ? (
            <ApplicationCard a={myApp} />
          ) : job.status === "active" ? (
            <Card className="p-6">
              <h2 className="text-base font-bold text-slate-900">Postularme a esta vacante</h2>
              {!st?.cv_updated_at ? (
                <div className="mt-3">
                  <Alert title="Aún no tienes CV" variant="theme">
                    La empresa verá tu perfil. <Link className="font-semibold text-theme underline" href="/estudiante/cv">Crea tu CV</Link> para mejorar tu afinidad.
                  </Alert>
                </div>
              ) : null}
              <form action={applyAction} className="mt-4 flex flex-col gap-3">
                <input type="hidden" name="job_id" value={job.id} />
                <Textarea name="message" placeholder="Mensaje breve para la empresa (opcional)" maxLength={1000} />
                <SubmitButton className="w-full" size="lg">Enviar postulación</SubmitButton>
              </form>
              <p className="mt-3 text-xs text-slate-500">Se enviará tu perfil y tu CV en formato Harvard a {job.company_name}.</p>
            </Card>
          ) : null
        ) : null}

        {studentId && job.match ? (
          <Card className="p-6">
            <div className="flex items-center justify-between gap-2">
              <span className="text-base font-bold text-slate-900">Tu afinidad</span>
              <ScoreBadge score={job.match.score} size="full" />
            </div>
            {job.match.matched.length ? (
              <div className="mt-4">
                <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-700">Coinciden contigo</div>
                <TagList tags={job.match.matched} highlight={job.match.matched} />
              </div>
            ) : null}
            {job.match.missing.length ? (
              <div className="mt-4">
                <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">Te faltan (agrégalas si las dominas)</div>
                <TagList tags={job.match.missing} />
              </div>
            ) : null}
          </Card>
        ) : null}

        {!user ? (
          <Card className="p-6">
            <h2 className="text-base font-bold text-slate-900">¿Te interesa esta oportunidad?</h2>
            <p className="mt-1.5 text-sm text-slate-600">Ingresa como estudiante para calcular tu porcentaje de afinidad y postularte en un clic.</p>
            <LinkButton href={`/login?next=/empleos/${job.id}`} className="mt-4 w-full" size="lg">Ingresar para postular</LinkButton>
          </Card>
        ) : isOwner ? (
          <Card className="p-6">
            <h2 className="text-base font-bold text-slate-900">Administración de vacante</h2>
            <p className="mt-1 text-sm text-slate-600">Revisa candidatos ordenados por afinidad y actualiza sus etapas.</p>
            <LinkButton href={`/empresa/vacantes/${job.id}`} className="mt-4 w-full" size="lg">Gestionar postulantes</LinkButton>
          </Card>
        ) : null}
      </aside>
    </div>
  );
}
