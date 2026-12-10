import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getCompany, listCompaniesWithLogos, listJobs } from "@/lib/data";
import { deleteJobAction, setJobStatusAction } from "@/app/actions";
import { JOB_STATUS_LABEL } from "@/lib/catalog";
import { Alert, Badge, Card, Empty, LinkButton, Stat, fmtDate } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

export const metadata = { title: "Panel de empresa" };

export default function CompanyHome() {
  const u = requireUser("company");
  const company = getCompany(u.id);
  const logo = listCompaniesWithLogos().find((x) => x.id === u.id)?.logo ?? "";
  const jobs = listJobs({ companyId: u.id, status: "all" });
  const activeCount = jobs.filter((j) => j.status === "active").length;
  const totalApplicants = jobs.reduce((acc, j) => acc + j.applicant_count, 0);

  return (
    <div className="flex flex-col gap-7">
      {/* Banner corporativo */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-6 shadow-[0_10px_30px_-12px_rgba(15,23,42,0.08)] md:p-7">
        <div aria-hidden className="pointer-events-none absolute right-0 top-0 h-full w-1/3 bg-gradient-to-l from-teal-50/70 to-transparent" />
        <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white p-1.5 ring-1 ring-slate-200 shadow-xs">
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logo} alt={company?.name || u.name} className="size-full object-contain" />
              ) : (
                <span className="text-xl font-bold text-theme">{(company?.name || u.name).charAt(0).toUpperCase()}</span>
              )}
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 md:text-[28px]">
                  {company?.name || u.name}
                </h1>
                {company?.verified ? (
                  <Badge variant="theme">✓ Empresa verificada</Badge>
                ) : (
                  <Badge variant="warning">Pendiente de verificación</Badge>
                )}
              </div>
              <p className="mt-1 text-sm text-slate-600">
                {company?.sector || "Sector no especificado"}
                {company?.ruc ? ` · RUC ${company.ruc}` : ""}
                {company?.city ? ` · ${company.city}` : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <LinkButton href="/empresa/perfil" variant="cancel">Editar perfil</LinkButton>
            <LinkButton href="/empresa/vacantes/nueva">+ Publicar vacante</LinkButton>
          </div>
        </div>
      </div>

      {!company?.verified ? (
        <Alert
          variant="theme"
          title="Tu empresa está pendiente de verificación por la coordinación"
          action={<LinkButton href="/empresa/perfil" size="sm" variant="cancel">Revisar datos</LinkButton>}
        >
          Ya puedes publicar vacantes y revisar postulantes. Cuando la coordinación valide tu RUC aparecerá el sello de empresa verificada.
        </Alert>
      ) : null}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="Vacantes activas" value={activeCount} hint="Recibiendo postulaciones" tone="teal" />
        <Stat label="Total publicadas" value={jobs.length} hint="Activas, pausadas y cerradas" tone="indigo" />
        <Stat label="Postulaciones" value={totalApplicants} hint="En todas tus vacantes" tone="amber" />
        <Stat label="Estado de cuenta" value={company?.verified ? "Verificada" : "En revisión"} hint={company?.city || "Quito"} tone="emerald" />
      </div>

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Mis vacantes publicadas</h2>
            <p className="text-sm text-slate-500">Gestiona postulantes en el tablero Kanban, edita requisitos o cambia el estado.</p>
          </div>
          <LinkButton href="/empresa/vacantes/nueva" size="sm">+ Nueva vacante</LinkButton>
        </div>

        {jobs.length === 0 ? (
          <Empty
            title="Aún no has publicado vacantes"
            action={<LinkButton href="/empresa/vacantes/nueva">Publicar mi primera vacante</LinkButton>}
          >
            Publica pasantías, prácticas preprofesionales o empleos para recibir candidatos ordenados por afinidad.
          </Empty>
        ) : (
          <div className="flex flex-col gap-3">
            {jobs.map((j) => (
              <Card key={j.id} className="p-5 transition hover:border-theme/40">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/empresa/vacantes/${j.id}`}
                        className="text-base font-bold text-slate-900 hover:text-theme"
                      >
                        {j.title}
                      </Link>
                      <Badge variant={j.status === "active" ? "success" : j.status === "paused" ? "warning" : "secondary"}>
                        {JOB_STATUS_LABEL[j.status] ?? j.status}
                      </Badge>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span>{j.modality}</span>
                      <span>· {j.job_type}</span>
                      <span>· {j.vacancies} {j.vacancies === 1 ? "cupo" : "cupos"}</span>
                      <span>· Publicada {fmtDate(j.created_at)}</span>
                      <span>· Cierre: {j.deadline ? fmtDate(j.deadline) : "Sin fecha límite"}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <LinkButton href={`/empresa/vacantes/${j.id}`} size="sm">
                      Postulantes ({j.applicant_count})
                    </LinkButton>
                    <LinkButton href={`/empleos/${j.id}`} size="sm" variant="ghost">
                      Ver
                    </LinkButton>
                    <LinkButton href={`/empresa/vacantes/${j.id}/editar`} size="sm" variant="cancel">
                      Editar
                    </LinkButton>
                    {(["active", "paused", "closed"] as const)
                      .filter((s) => s !== j.status)
                      .map((s) => (
                        <form key={s} action={setJobStatusAction}>
                          <input type="hidden" name="id" value={j.id} />
                          <input type="hidden" name="status" value={s} />
                          <input type="hidden" name="back" value="/empresa" />
                          <SubmitButton size="sm" variant="cancel">
                            {s === "active" ? "Activar" : s === "paused" ? "Pausar" : "Cerrar"}
                          </SubmitButton>
                        </form>
                      ))}
                    <form action={deleteJobAction}>
                      <input type="hidden" name="id" value={j.id} />
                      <SubmitButton
                        size="sm"
                        variant="ghost"
                        className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        confirm="¿Eliminar la vacante y todas sus postulaciones? Esta acción no se puede deshacer."
                      >
                        Eliminar
                      </SubmitButton>
                    </form>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
