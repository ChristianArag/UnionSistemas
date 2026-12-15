import Link from "next/link";
import { getObservatorioData } from "@/lib/observatorioIntegrado";
import { Alert, Badge, BarList, Card, CardBody, CardHeader, LinkButton, Stat } from "@/components/ui";

const PRACTICAS_URL = process.env.NEXT_PUBLIC_PRACTICAS_URL || "http://localhost:3002";

interface Props {
  isAdminPanel?: boolean;
}

/** Vista unificada del Observatorio de Datos: combina Bolsa de Empleos (poliEmpleo) + Prácticas Preprofesionales (F_AA_119 & DGIP). */
export function ObservatorioIntegradoView({ isAdminPanel = false }: Props) {
  const { bolsa, practicas, cruceEmpresas } = getObservatorioData();
  const { kpis, byStatus, byCareer, topTags, byModality } = bolsa;
  const pctEpn = kpis.students ? Math.round((kpis.epn / kpis.students) * 100) : 0;
  const maxTag = Math.max(1, ...topTags.flatMap((x) => [x.offers, x.students]));

  return (
    <div className="flex flex-col gap-7">
      {!isAdminPanel ? (
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0a1a26] via-[#0f2b38] to-[#145962] p-7 text-white shadow-lg md:p-9">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-3xl">
              <Badge variant="theme" className="mb-3 border-teal-300/30 bg-teal-400/15 text-teal-200">
                Observatorio de Datos · Unión de Sistemas FIS-EPN
              </Badge>
              <h1 className="text-2xl font-bold leading-tight tracking-tight md:text-3xl">
                Observatorio Integrado: Bolsa de Empleos + Prácticas Preprofesionales
              </h1>
              <p className="mt-2.5 text-[0.875rem] leading-relaxed text-slate-200">
                Consolidación en tiempo real desde la base compartida (<code className="rounded bg-white/10 px-1.5 py-0.5 text-xs text-teal-200">union_sistemas.db</code>):
                cruza vacantes, demanda de habilidades y postulaciones de <strong>poliEmpleo</strong> con informes{" "}
                <strong>F_AA_119</strong>, horas acumuladas, convenios vigentes y catálogo <strong>DGIP</strong>.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/login?acceso=admin"
                className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-[0.85rem] font-semibold text-[#0a1a26] shadow-sm transition hover:bg-teal-50"
              >
                Ingresar como administración
              </Link>
              <a
                href={PRACTICAS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-teal-300/40 bg-teal-500/15 px-4 py-2.5 text-[0.85rem] font-medium text-teal-100 transition hover:bg-teal-500/25"
              >
                Sistema Prácticas F_AA_119 ↗
              </a>
            </div>
          </div>
        </section>
      ) : null}

      {isAdminPanel && kpis.pendingCompanies ? (
        <Alert
          variant="theme"
          title={`${kpis.pendingCompanies} empresa${kpis.pendingCompanies > 1 ? "s" : ""} pendiente${kpis.pendingCompanies > 1 ? "s" : ""} de verificación`}
          action={<LinkButton href="/admin/usuarios?rol=company" size="sm">Revisar</LinkButton>}
        >
          Verifica el RUC antes de mostrar el sello en sus vacantes.
        </Alert>
      ) : null}

      {/* KPIs Combinados de Ambos Sistemas */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Vacantes activas (Bolsa)"
          value={kpis.activeJobs}
          hint={`${kpis.totalJobs} publicadas · ${kpis.applications} postulaciones`}
        />
        <Stat
          label="Informes F_AA_119 (Prácticas)"
          value={practicas.totalFormularios}
          hint={`${practicas.totalHoras.toLocaleString("es-EC")} horas registradas`}
        />
        <Stat
          label="Convenios y Empresas"
          value={practicas.totalConvenios}
          hint={`${kpis.companies} empresas en poliEmpleo`}
        />
        <Stat
          label="Comunidad académica"
          value={kpis.students + practicas.totalAlumnosDgip}
          hint={`${kpis.students} postulantes · ${practicas.totalTutores} tutores`}
        />
      </section>

      {/* Bloque 1: Bolsa de Empleos (PoliEmpleo) */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-2">
          <div>
            <h2 className="text-[1.25rem] font-bold text-theme">1. Indicadores de Bolsa de Empleos (poliEmpleo)</h2>
            <p className="text-[0.83rem] text-slate-500">Oferta laboral, postulaciones y brecha de competencias tecnológicas.</p>
          </div>
          <Badge variant="theme">Fuente: poliEmpleo</Badge>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader title="Postulaciones por estado" description="Distribución actual de procesos en la bolsa." />
            <CardBody><BarList data={byStatus} /></CardBody>
          </Card>

          <Card>
            <CardHeader title="Postulaciones por carrera" description="Interés laboral según perfil académico." />
            <CardBody><BarList data={byCareer} color="bg-theme" /></CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Brecha de habilidades demandadas"
              description="Vacantes activas que requieren la competencia vs. postulantes que la dominan."
            />
            <CardBody>
              <div className="mb-3 flex gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-theme" />Vacantes</span>
                <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-chart-2" />Estudiantes</span>
              </div>
              <ul className="flex flex-col gap-2.5">
                {topTags.map((t) => (
                  <li key={t.tag} className="grid grid-cols-[8.5rem_1fr] items-center gap-3 text-sm">
                    <span className="truncate text-slate-600">{t.tag}</span>
                    <span className="flex flex-col gap-1">
                      <span className="flex items-center gap-2">
                        <span className="h-2 rounded-full bg-theme" style={{ width: `${(t.offers / maxTag) * 100}%`, minWidth: t.offers ? 4 : 0 }} />
                        <span className="text-xs tabular-nums text-slate-600">{t.offers}</span>
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="h-2 rounded-full bg-chart-2" style={{ width: `${(t.students / maxTag) * 100}%`, minWidth: t.students ? 4 : 0 }} />
                        <span className="text-xs tabular-nums text-slate-600">{t.students}</span>
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>

          <div className="flex flex-col gap-5">
            <Card>
              <CardHeader title="Origen de los postulantes" />
              <CardBody>
                <div className="flex h-3 overflow-hidden rounded-full bg-muted">
                  <span className="bg-theme" style={{ width: `${pctEpn}%` }} />
                  <span className="bg-chart-2" style={{ width: `${100 - pctEpn}%` }} />
                </div>
                <div className="mt-3 flex justify-between text-sm">
                  <span><b>{pctEpn}%</b> EPN ({kpis.epn})</span>
                  <span><b>{100 - pctEpn}%</b> externos ({kpis.external})</span>
                </div>
              </CardBody>
            </Card>
            <Card>
              <CardHeader title="Vacantes activas por modalidad" />
              <CardBody><BarList data={byModality} color="bg-chart-4" /></CardBody>
            </Card>
          </div>
        </div>
      </section>

      {/* Bloque 2: Prácticas Preprofesionales (F_AA_119) y Catálogo DGIP */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-2">
          <div>
            <h2 className="text-[1.25rem] font-bold text-theme">2. Indicadores de Prácticas Preprofesionales (F_AA_119 & DGIP)</h2>
            <p className="text-[0.83rem] text-slate-500">Informes registrados, horas validadas, convenios vigentes y proyectos institucionales.</p>
          </div>
          <Badge variant="theme">Fuente: Prácticas F_AA_119</Badge>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <Stat label="Informes F_AA_119" value={practicas.totalFormularios} />
          <Stat label="Horas totales" value={practicas.totalHoras} />
          <Stat label="Convenios activos" value={practicas.totalConvenios} />
          <Stat label="Tutores DGIP" value={practicas.totalTutores} />
          <Stat label="Proy. Investigación" value={practicas.totalProyectosInv} />
          <Stat label="Proy. Vinculación" value={practicas.totalProyectosVinc} hint={`${practicas.totalActas} actas`} />
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader title="Informes F_AA_119 por estado" description="Flujo de aprobación estudiantil, tutoría y secretaría." />
            <CardBody>
              {practicas.byEstado.length ? (
                <BarList data={practicas.byEstado} color="bg-theme" />
              ) : (
                <p className="text-sm text-muted-foreground">Aún no existen informes F_AA_119 registrados.</p>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Distribución por tipo de práctica y horas" description="Informes y horas acumuladas por modalidad académica." />
            <CardBody>
              {practicas.byTipo.length ? (
                <ul className="flex flex-col gap-3">
                  {practicas.byTipo.map((t) => (
                    <li key={t.tipo} className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm">
                      <span className="font-medium text-slate-800">{t.tipo}</span>
                      <span className="flex items-center gap-2 text-xs">
                        <Badge variant="theme">{t.informes} informe{t.informes === 1 ? "" : "s"}</Badge>
                        <Badge variant="secondary">{t.horas} h</Badge>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">Aún no hay detalles de horas registrados en prácticas.</p>
              )}
            </CardBody>
          </Card>
        </div>
      </section>

      {/* Bloque 3: Cruce Estratégico de Ambos Sistemas */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-2">
          <div>
            <h2 className="text-[1.25rem] font-bold text-theme">3. Cruce Integrado de Organizaciones (Bolsa × Prácticas)</h2>
            <p className="text-[0.83rem] text-slate-500">
              Empresas y entidades receptoras cruzadas entre vacantes de poliEmpleo, informes F_AA_119 y convenios vigentes DGIP.
            </p>
          </div>
          <Badge variant="success">Datos unificados</Badge>
        </div>

        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[0.85rem]">
              <thead>
                <tr className="bg-[#0a1a26] text-xs uppercase tracking-wider text-white">
                  <th className="px-4 py-3 font-semibold">Organización / Empresa</th>
                  <th className="px-4 py-3 text-center font-semibold">Vacantes activas</th>
                  <th className="px-4 py-3 text-center font-semibold">Postulaciones</th>
                  <th className="px-4 py-3 text-center font-semibold">Informes F_AA_119</th>
                  <th className="px-4 py-3 text-center font-semibold">Horas prácticas</th>
                  <th className="px-4 py-3 text-center font-semibold">Convenio</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {cruceEmpresas.length ? (
                  cruceEmpresas.map((row) => (
                    <tr key={row.empresa} className="transition-colors hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-slate-900">{row.empresa}</td>
                      <td className="px-4 py-3 text-center tabular-nums">
                        <span className={row.vacantesActivas ? "font-semibold text-theme" : "text-slate-400"}>
                          {row.vacantesActivas}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center tabular-nums text-slate-700">{row.postulaciones}</td>
                      <td className="px-4 py-3 text-center tabular-nums">
                        <span className={row.informesPracticas ? "font-semibold text-theme" : "text-slate-400"}>
                          {row.informesPracticas}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center tabular-nums text-slate-700">{row.horasPracticas} h</td>
                      <td className="px-4 py-3 text-center">
                        {row.convenioVigente ? (
                          <Badge variant="success">Vigente</Badge>
                        ) : (
                          <Badge variant="secondary">Sin convenio</Badge>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-sm text-muted-foreground">
                      No se encontraron organizaciones registradas todavía.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </section>
    </div>
  );
}
