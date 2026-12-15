import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getCompany, listJobs } from "@/lib/data";
import { setJobStatusAction } from "@/app/actions";
import { JOB_STATUS_LABEL } from "@/lib/catalog";
import { Alert, Badge, Card, Empty, LinkButton, PageHeader, Stat, fmtDate } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

export const metadata = { title: "Panel de empresa" };

export default function CompanyDashboard({ searchParams }: { searchParams: { estado?: string } }) {
  const u = requireUser("company");
  const c = getCompany(u.id);
  const allJobs = listJobs({ companyId: u.id, status: "all" });
  const estado = ["active", "paused", "closed"].includes(searchParams.estado ?? "") ? searchParams.estado! : "all";
  const jobs = estado === "all" ? allJobs : allJobs.filter((j) => j.status === estado);
  const here = `/empresa${estado !== "all" ? `?estado=${estado}` : ""}`;

  const activeCount = allJobs.filter((j) => j.status === "active").length;
  const pausedCount = allJobs.filter((j) => j.status === "paused").length;
  const closedCount = allJobs.filter((j) => j.status === "closed").length;
  const totalApplicants = allJobs.reduce((acc, j) => acc + j.applicant_count, 0);

  return (
    <>
      <PageHeader
        title={c?.name || u.name}
        description={
          <>
            {[c?.sector, c?.city].filter(Boolean).join(" · ") || "Panel de gestión de vacantes"}
            {" · "}
            {c?.verified ? <Badge variant="theme">✓ Verificada</Badge> : <Badge variant="warning">Verificación pendiente</Badge>}
          </>
        }
        action={
          <div className="flex flex-wrap gap-2">
            <LinkButton href="/empresa/perfil" variant="cancel">Perfil de empresa</LinkButton>
            <LinkButton href="/empresa/vacantes/nueva">Publicar vacante</LinkButton>
          </div>
        }
      />

      {c && !c.verified ? (
        <div className="mb-6">
          <Alert
            variant="theme"
            title="Tu empresa está pendiente de verificación"
            action={<LinkButton href="/empresa/perfil" size="sm">Completar perfil</LinkButton>}
          >
            Mantén tu RUC y datos corporativos actualizados para agilizar la validación institucional.
          </Alert>
        </div>
      ) : null}

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Vacantes activas" value={activeCount} hint={`${allJobs.length} publicadas en total`} />
        <Stat label="Postulantes" value={totalApplicants} hint="En todas tus vacantes" />
        <Stat label="Pausadas" value={pausedCount} />
        <Stat label="Cerradas" value={closedCount} />
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap gap-1.5">
          {[
            ["all", "Todas", allJobs.length],
            ["active", "Activas", activeCount],
            ["paused", "Pausadas", pausedCount],
            ["closed", "Cerradas", closedCount],
          ].map(([v, l, count]) => (
            <Link
              key={String(v)}
              href={v === "all" ? "/empresa" : `/empresa?estado=${v}`}
              className={`rounded-full border px-3 py-1.5 font-semibold transition ${
                estado === v
                  ? "border-[#0F2C59] bg-[#0F2C59] text-white"
                  : "border-[#CBD5E1] bg-white text-[#475569] hover:border-[#0F2C59] hover:bg-[#EEF2F8] hover:text-[#0F2C59]"
              }`}
            >
              {l} <span className="font-mono tabular-nums">({count})</span>
            </Link>
          ))}
        </div>
      </div>

      {jobs.length === 0 ? (
        <Empty
          title={allJobs.length === 0 ? "Aún no tienes vacantes publicadas" : "No hay vacantes con este estado"}
          action={<LinkButton href="/empresa/vacantes/nueva">Publicar vacante</LinkButton>}
        >
          {allJobs.length === 0
            ? "Publica tu primera vacante o pasantía para recibir postulaciones ordenadas por afinidad."
            : "Cambia el filtro superior o publica una nueva vacante."}
        </Empty>
      ) : (
        <Card className="custom-scrollbar overflow-x-auto border-[#CBD5E1]">
          <table className="w-full border-collapse text-[0.85rem]">
            <thead>
              <tr className="bg-[#0F2C59] text-left text-[0.75rem] uppercase tracking-[0.04em] text-white">
                <th className="px-4 py-3 font-bold">Vacante</th>
                <th className="px-3 py-3 font-bold">Estado</th>
                <th className="px-3 py-3 font-bold">Postulantes</th>
                <th className="px-3 py-3 font-bold">Publicada</th>
                <th className="px-4 py-3 text-right font-bold">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((j) => (
                <tr key={j.id} className="border-b border-[#E5E7EB] transition-colors duration-150 last:border-0 even:bg-[#F8FAFC] hover:bg-[#EFF6FF]/60">
                  <td className="px-4 py-3">
                    <Link href={`/empresa/vacantes/${j.id}`} className="font-semibold text-[#0F2C59] hover:text-[#1A3E75] hover:underline">
                      {j.title}
                    </Link>
                    <div className="text-xs text-[#6B7280]">{j.modality} · {j.job_type} · {j.city}</div>
                  </td>
                  <td className="px-3">
                    <Badge
                      variant={j.status === "active" ? "success" : j.status === "paused" ? "warning" : "secondary"}
                      className="uppercase tracking-[0.03em]"
                    >
                      {JOB_STATUS_LABEL[j.status]}
                    </Badge>
                  </td>
                  <td className="px-3">
                    <Link href={`/empresa/vacantes/${j.id}`} className="font-mono font-semibold tabular-nums text-[#0F2C59] hover:underline">
                      {j.applicant_count}
                    </Link>
                  </td>
                  <td className="whitespace-nowrap px-3 font-mono text-xs text-[#6B7280]">{fmtDate(j.created_at)}</td>
                  <td className="px-4">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      <LinkButton href={`/empresa/vacantes/${j.id}`} size="sm" variant="secondary">Postulantes</LinkButton>
                      <LinkButton href={`/empresa/vacantes/${j.id}/editar`} size="sm" variant="ghost">Editar</LinkButton>
                      {(["active", "paused", "closed"] as const).filter((s) => s !== j.status).map((s) => (
                        <form key={s} action={setJobStatusAction}>
                          <input type="hidden" name="id" value={j.id} />
                          <input type="hidden" name="status" value={s} />
                          <input type="hidden" name="back" value={here} />
                          <SubmitButton size="sm" variant="ghost">
                            {s === "active" ? "Activar" : s === "paused" ? "Pausar" : "Cerrar"}
                          </SubmitButton>
                        </form>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
