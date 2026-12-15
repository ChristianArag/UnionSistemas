import Link from "next/link";
import { requireAdminScope } from "@/lib/auth";
import { getPerfilesInboxData, SCREENING_LABEL, type ScreeningStatus } from "@/lib/screening";
import { screenApplicationAction } from "@/app/actions";
import { Alert, Avatar, Badge, Card, CardBody, CardHeader, Empty, ScoreBadge, Stat, fmtDate } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

export const metadata = {
  title: "Bandeja de Perfiles · Secretaría",
  description: "Revisión inicial de perfiles estudiantiles por afinidad y prioridad con alertas de deadline y SLA de 3 días laborales.",
};

export default function SecretariaPerfilesPage({
  searchParams,
}: {
  searchParams: { estado?: string; prioridad?: string; job?: string };
}) {
  const user = requireAdminScope("perfiles", "general");
  const { applications, deadlineAlerts, counts } = getPerfilesInboxData();

  const estado = searchParams.estado ?? "pendiente_secretaria";
  const prioridad = searchParams.prioridad ?? "";
  const jobFilter = Number(searchParams.job || 0);

  const filtered = applications.filter((a) => {
    if (estado !== "all" && a.screening_status !== estado) return false;
    if (prioridad && a.screening_priority !== prioridad) return false;
    if (jobFilter && a.job_id !== jobFilter) return false;
    return true;
  });

  const qParams = new URLSearchParams();
  if (estado) qParams.set("estado", estado);
  if (prioridad) qParams.set("prioridad", prioridad);
  if (jobFilter) qParams.set("job", String(jobFilter));
  const here = `/secretaria-perfiles?${qParams.toString()}`;

  const urgencyBadge = (u: string) =>
    u === "urgente" || u === "vencido" ? "destructive" : u === "proximo" ? "warning" : "theme";

  const statusBadge = (s: ScreeningStatus) =>
    s === "aprobado_empresa"
      ? "success"
      : s === "descartado_secretaria"
      ? "destructive"
      : s === "enviado_automatico"
      ? "warning"
      : "theme";

  return (
    <div className="flex flex-col gap-6">
      {/* Cabecera de bandeja exclusiva de Secretaría de Perfiles */}
      <section className="rounded-2xl bg-gradient-to-r from-[#0a1a26] via-[#0f2b38] to-[#145962] p-6 text-white shadow-md md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-3xl">
            <Badge variant="theme" className="mb-2 border-teal-300/30 bg-teal-400/15 text-teal-200">
              Rol Exclusivo · Secretaría de Perfiles
            </Badge>
            <h1 className="text-2xl font-bold tracking-tight">
              Bandeja de Pre-selección y Control de Deadlines
            </h1>
            <p className="mt-1.5 text-[0.875rem] text-slate-200">
              Revisa las postulaciones estudiantiles según afinidad y prioridad antes de enviarlas a cada empresa.
              Si transcurren <strong>3 días laborales</strong> desde el cierre del deadline de una vacante sin acción,
              los perfiles pendientes se envían automáticamente a la empresa.
            </p>
          </div>
          <div className="text-right text-xs text-teal-200">
            <div className="font-semibold text-white">{user.name}</div>
            <div>{user.email}</div>
          </div>
        </div>
      </section>

      {/* KPIs de la bandeja */}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Pendientes de filtro" value={counts.pendiente} hint="esperando tu revisión" />
        <Stat label="Aprobados a empresa" value={counts.aprobado} hint="enviados tras pre-selección" />
        <Stat label="Envío automático (SLA)" value={counts.automatico} hint="liberados tras 3 días hábiles" />
        <Stat label="Descartados" value={counts.descartado} hint="no cumplen afinidad/perfil" />
      </section>

      {/* Alertas de Deadlines y SLA de 3 días laborales */}
      {deadlineAlerts.length > 0 ? (
        <Card>
          <CardHeader
            title="Alertas de Deadlines y Ventana SLA (3 días laborales)"
            description="Vacantes con perfiles pendientes ordenadas por urgencia de envío automático."
          />
          <CardBody className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {deadlineAlerts.map((al) => (
              <Link
                key={al.job_id}
                href={`/secretaria-perfiles?estado=pendiente_secretaria&job=${al.job_id}`}
                className={`flex flex-col gap-2 rounded-xl border p-3.5 transition hover:border-theme hover:shadow-sm ${
                  jobFilter === al.job_id ? "border-theme bg-theme/5 ring-1 ring-theme" : "border-slate-200 bg-white"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-slate-900">{al.job_title}</div>
                    <div className="truncate text-xs text-slate-500">{al.company_name}</div>
                  </div>
                  <Badge variant={urgencyBadge(al.sla.urgency)}>
                    {al.pending_count} pend.
                  </Badge>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs text-slate-600">
                  <span>Cierre: <strong>{al.sla.deadline || "—"}</strong></span>
                  <span>
                    Límite SLA: <strong className={al.sla.businessDaysLeft <= 1 ? "text-red-600" : "text-theme"}>{al.sla.slaDate || "—"}</strong>
                    {al.sla.slaDate ? ` (${Math.max(0, al.sla.businessDaysLeft)}d háb.)` : ""}
                  </span>
                </div>
              </Link>
            ))}
          </CardBody>
        </Card>
      ) : (
        <Alert variant="theme" title="Sin alertas urgentes de deadline">
          Todas las postulaciones pendientes han sido atendidas o liberadas dentro del SLA de 3 días laborales.
        </Alert>
      )}

      {/* Filtros de bandeja */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {[
          ["pendiente_secretaria", `Pendientes (${counts.pendiente})`],
          ["aprobado_empresa", `Aprobados (${counts.aprobado})`],
          ["enviado_automatico", `Automático SLA (${counts.automatico})`],
          ["descartado_secretaria", `Descartados (${counts.descartado})`],
          ["all", `Todas (${applications.length})`],
        ].map(([val, label]) => (
          <Link
            key={val}
            href={`/secretaria-perfiles?estado=${val}${prioridad ? `&prioridad=${prioridad}` : ""}`}
            className={`rounded-full border px-3 py-1.5 font-medium transition ${
              estado === val ? "border-theme bg-theme text-white" : "border-slate-300 bg-white text-slate-700 hover:border-theme"
            }`}
          >
            {label}
          </Link>
        ))}

        <div className="ml-auto flex items-center gap-1.5">
          <span className="text-slate-500">Prioridad:</span>
          {["", "Alta", "Media", "Baja"].map((p) => (
            <Link
              key={p || "todas"}
              href={`/secretaria-perfiles?estado=${estado}${p ? `&prioridad=${p}` : ""}${jobFilter ? `&job=${jobFilter}` : ""}`}
              className={`rounded-full border px-2.5 py-1 font-medium ${
                prioridad === p ? "border-theme bg-theme text-white" : "border-slate-200 bg-white text-slate-600 hover:border-theme"
              }`}
            >
              {p || "Todas"}
            </Link>
          ))}
          {jobFilter ? (
            <Link
              href={`/secretaria-perfiles?estado=${estado}`}
              className="rounded-full bg-slate-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-300"
            >
              Quitar filtro vacante ×
            </Link>
          ) : null}
        </div>
      </div>

      {/* Lista de postulaciones */}
      {filtered.length === 0 ? (
        <Empty title="No hay postulaciones en esta vista">
          Cambia el filtro de estado o prioridad para ver otras aplicaciones registradas.
        </Empty>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((a) => (
            <Card key={a.id} className="p-4">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-start gap-3">
                  <Avatar name={a.student_name} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/candidatos/${a.student_id}?app=${a.id}`} className="text-base font-semibold text-slate-900 hover:text-theme">
                        {a.student_name}
                      </Link>
                      <ScoreBadge score={a.match_score} />
                      <Badge variant={statusBadge(a.screening_status)}>{SCREENING_LABEL[a.screening_status]}</Badge>
                      <Badge variant={a.screening_priority === "Alta" ? "destructive" : a.screening_priority === "Media" ? "warning" : "secondary"}>
                        Prioridad {a.screening_priority}
                      </Badge>
                    </div>
                    <div className="mt-0.5 text-xs text-slate-600">
                      {a.student_career || "Sin carrera"} · {a.student_origin} · {a.student_email}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span>Vacante: <strong className="text-slate-800">{a.job_title}</strong> ({a.company_name})</span>
                      <span>Aplicó: {fmtDate(a.created_at)}</span>
                      {a.sla.deadline ? (
                        <span>
                          Deadline: <strong>{a.sla.deadline}</strong> · Límite SLA 3d: <strong className="text-theme">{a.sla.slaDate}</strong>
                        </span>
                      ) : null}
                    </div>
                    {a.screening_note ? (
                      <div className="mt-1.5 text-xs italic text-slate-500">Nota: {a.screening_note}</div>
                    ) : null}
                  </div>
                </div>

                {/* Acciones de revisión */}
                <div className="flex flex-col gap-2 lg:min-w-[330px]">
                  {a.screening_status === "pendiente_secretaria" ? (
                    <form action={screenApplicationAction} className="flex flex-col gap-2">
                      <input type="hidden" name="application_id" value={a.id} />
                      <input type="hidden" name="back" value={here} />
                      <div className="flex gap-2">
                        <select
                          name="priority"
                          defaultValue={a.screening_priority}
                          className="h-8 rounded-md border border-slate-300 bg-white px-2 text-xs font-medium text-slate-700"
                        >
                          <option value="Alta">Prioridad Alta</option>
                          <option value="Media">Prioridad Media</option>
                          <option value="Baja">Prioridad Baja</option>
                        </select>
                        <input
                          name="note"
                          placeholder="Observación opcional..."
                          className="h-8 flex-1 rounded-md border border-slate-300 px-2.5 text-xs outline-none focus:border-theme"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <Link
                          href={`/candidatos/${a.student_id}?app=${a.id}`}
                          className="inline-flex h-8 items-center rounded-md border border-slate-300 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Ver CV
                        </Link>
                        <SubmitButton
                          size="sm"
                          variant="ghost"
                          name="decision"
                          value="descartado_secretaria"
                          className="text-red-600 hover:bg-red-50"
                        >
                          Descartar
                        </SubmitButton>
                        <SubmitButton
                          size="sm"
                          variant="default"
                          name="decision"
                          value="aprobado_empresa"
                        >
                          Aprobar y enviar a empresa →
                        </SubmitButton>
                      </div>
                    </form>
                  ) : (
                    <div className="flex items-center justify-end gap-2">
                      <Link
                        href={`/candidatos/${a.student_id}?app=${a.id}`}
                        className="inline-flex h-8 items-center rounded-md border border-slate-300 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Ver CV del estudiante
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
