import Link from "next/link";
import { getObservatorioData, type ObservatorioFilters } from "@/lib/observatorioIntegrado";
import { SCREENING_LABEL } from "@/lib/screening";
import { RadarChart } from "@/components/admin/RadarChart";
import { Alert, Badge, BarList, Card, CardBody, CardHeader, LinkButton, Stat } from "@/components/ui";

const PRACTICAS_URL = process.env.NEXT_PUBLIC_PRACTICAS_URL || "http://localhost:3002";

interface Props {
  isAdminPanel?: boolean;
  isObservatorioRole?: boolean;
  basePath?: string;
  filters?: ObservatorioFilters;
}

/**
 * Vista unificada del Observatorio de Datos:
 * - Filtros por Año, Empresa y Carrera + Exportación CSV de reportes
 * - Gráfico de Araña (Radar) de la situación de contrataciones y prácticas por año
 * - Seguimiento de pre-selección Secretaría vs. Envío automático (SLA 3d)
 * - Relación Estudiante – Empresa combinada con Prácticas F_AA_119
 */
export function ObservatorioIntegradoView({
  isAdminPanel = false,
  isObservatorioRole = false,
  basePath = "/admin-acceso",
  filters = {},
}: Props) {
  const data = getObservatorioData(filters);
  const { bolsa, practicas, cruceEmpresas, screeningSummary, radar, byYear, relaciones } = data;
  const { anio, empresa, carrera, availableYears, availableEmpresas, availableCareers } = data.filters;
  const { kpis, byStatus, byCareer, topTags, byModality } = bolsa;
  const pctEpn = kpis.students ? Math.round((kpis.epn / kpis.students) * 100) : 0;
  const maxTag = Math.max(1, ...topTags.flatMap((x) => [x.offers, x.students]));

  const exportParams = new URLSearchParams();
  if (anio) exportParams.set("anio", anio);
  if (empresa) exportParams.set("empresa", empresa);
  if (carrera) exportParams.set("carrera", carrera);
  const exportUrl = `/api/observatorio/exportar${exportParams.toString() ? `?${exportParams.toString()}` : ""}`;

  return (
    <div className="flex flex-col gap-7">
      {!isAdminPanel ? (
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0a1a26] via-[#0f2b38] to-[#145962] p-7 text-white shadow-lg md:p-9">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-3xl">
              <Badge variant="theme" className="mb-3 border-teal-300/30 bg-teal-400/15 text-teal-200">
                {isObservatorioRole
                  ? "Rol Exclusivo · Secretaría del Observatorio (Solo Filtros y Reportes)"
                  : "Observatorio de Datos · Unión de Sistemas FIS-EPN"}
              </Badge>
              <h1 className="text-2xl font-bold leading-tight tracking-tight md:text-3xl">
                Observatorio Integrado: Contrataciones, Pasantes y Prácticas F_AA_119
              </h1>
              <p className="mt-2.5 text-[0.875rem] leading-relaxed text-slate-200">
                Consolida en tiempo real la relación <strong>estudiante–empresa</strong> desde la bolsa de empleo
                (filtro de Secretaría de Perfiles, envíos automáticos SLA 3 días hábiles y contrataciones) junto al
                seguimiento académico de <strong>Prácticas Preprofesionales F_AA_119</strong>.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {isObservatorioRole ? (
                <a
                  href={exportUrl}
                  className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-[0.85rem] font-semibold text-[#0a1a26] shadow-sm transition hover:bg-teal-50"
                >
                  Generar reporte CSV ↓
                </a>
              ) : (
                <Link
                  href="/login?acceso=admin"
                  className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-[0.85rem] font-semibold text-[#0a1a26] shadow-sm transition hover:bg-teal-50"
                >
                  Acceso administración / secretarías
                </Link>
              )}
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

      {/* Barra de Filtros y Generación de Reportes */}
      <Card className="p-4">
        <form action={basePath} method="get" className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">
            Año
            <select
              name="anio"
              defaultValue={anio}
              className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900"
            >
              <option value="">Todos los años</option>
              {availableYears.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </label>

          <label className="flex min-w-[180px] flex-1 flex-col gap-1 text-xs font-semibold text-slate-600">
            Empresa
            <select
              name="empresa"
              defaultValue={empresa}
              className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900"
            >
              <option value="">Todas las empresas</option>
              {availableEmpresas.map((e) => (
                <option key={e} value={e}>{e}</option>
              ))}
            </select>
          </label>

          <label className="flex min-w-[180px] flex-1 flex-col gap-1 text-xs font-semibold text-slate-600">
            Carrera
            <select
              name="carrera"
              defaultValue={carrera}
              className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900"
            >
              <option value="">Todas las carreras</option>
              {availableCareers.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              className="inline-flex h-9 items-center rounded-lg bg-theme px-4 text-xs font-semibold text-white transition hover:bg-theme-hover"
            >
              Aplicar filtros
            </button>
            {(anio || empresa || carrera) ? (
              <Link
                href={basePath}
                className="inline-flex h-9 items-center rounded-lg border border-slate-300 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Limpiar
              </Link>
            ) : null}
            {(isObservatorioRole || isAdminPanel) ? (
              <a
                href={exportUrl}
                className="inline-flex h-9 items-center rounded-lg border border-theme bg-theme/10 px-3.5 text-xs font-semibold text-theme transition hover:bg-theme hover:text-white"
              >
                Exportar reporte CSV ↓
              </a>
            ) : null}
          </div>
        </form>
      </Card>

      {/* KPIs Combinados de Ambos Sistemas */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Postulaciones (filtro)"
          value={screeningSummary.totalFiltrado}
          hint={`${screeningSummary.aprobado} aprob. Secretaría · ${screeningSummary.automatico} SLA 3d`}
        />
        <Stat
          label="Pasantes aceptados"
          value={screeningSummary.seleccionados}
          hint={`${screeningSummary.descartado} descartados en pre-filtro`}
        />
        <Stat
          label="Informes F_AA_119"
          value={practicas.totalFormularios}
          hint={`${practicas.totalHoras.toLocaleString("es-EC")} horas académicas`}
        />
        <Stat
          label="Convenios y Empresas"
          value={practicas.totalConvenios}
          hint={`${kpis.companies} empresas · ${practicas.totalTutores} tutores`}
        />
      </section>

      {/* Bloque Destacado: Gráfico de Araña (Radar) + Evolución Anual */}
      <section className="grid gap-5 lg:grid-cols-[1fr_1.15fr]">
        <Card>
          <CardHeader
            title={`Gráfico de Araña · Situación ${anio || "Histórica"}`}
            description="Balance multidimensional de contrataciones, pre-selección de Secretaría, envíos automáticos SLA y prácticas F_AA_119."
          />
          <CardBody>
            <RadarChart data={radar} title={anio ? `Panorama año ${anio}` : "Panorama consolidado"} />
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Evolución Anual de Contrataciones y Prácticas"
            description="Comparativa por año de postulaciones recibidas, pasantes contratados e informes F_AA_119 registrados."
          />
          <CardBody className="flex flex-col gap-4">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2 pr-3 font-semibold">Año</th>
                    <th className="px-3 py-2 text-center font-semibold">Postulaciones</th>
                    <th className="px-3 py-2 text-center font-semibold">Aceptados</th>
                    <th className="px-3 py-2 text-center font-semibold">Informes F_AA_119</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {byYear.map((row) => (
                    <tr key={row.anio} className={anio === row.anio ? "bg-theme/5 font-semibold" : ""}>
                      <td className="py-2.5 pr-3 font-semibold text-theme">{row.anio}</td>
                      <td className="px-3 py-2.5 text-center tabular-nums">{row.postulaciones}</td>
                      <td className="px-3 py-2.5 text-center tabular-nums text-emerald-700">{row.seleccionados}</td>
                      <td className="px-3 py-2.5 text-center tabular-nums text-slate-800">{row.informesPracticas}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 text-xs text-slate-600">
              <div className="mb-1.5 font-semibold text-slate-800">Flujo de pre-selección Secretaría de Perfiles:</div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div>Pendientes: <strong className="text-slate-900">{screeningSummary.pendiente}</strong></div>
                <div>Aprobados: <strong className="text-emerald-700">{screeningSummary.aprobado}</strong></div>
                <div>Auto SLA 3d: <strong className="text-amber-700">{screeningSummary.automatico}</strong></div>
                <div>Descartados: <strong className="text-red-700">{screeningSummary.descartado}</strong></div>
              </div>
            </div>
          </CardBody>
        </Card>
      </section>

      {/* Bloque: Relación Estudiante - Empresa */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-2">
          <div>
            <h2 className="text-[1.25rem] font-bold text-theme">Relación Estudiante – Empresa (Bolsa × Seguimiento F_AA_119)</h2>
            <p className="text-[0.83rem] text-slate-500">
              Trazabilidad individual de postulaciones, resultado del filtro de Secretaría, contratación y horas de práctica registradas.
            </p>
          </div>
          <Badge variant="theme">{relaciones.length} registro{relaciones.length === 1 ? "" : "s"}</Badge>
        </div>

        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[0.83rem]">
              <thead>
                <tr className="bg-[#0a1a26] text-xs uppercase tracking-wider text-white">
                  <th className="px-3.5 py-2.5 font-semibold">Año</th>
                  <th className="px-3.5 py-2.5 font-semibold">Estudiante</th>
                  <th className="px-3.5 py-2.5 font-semibold">Empresa / Vacante</th>
                  <th className="px-3.5 py-2.5 text-center font-semibold">Afinidad</th>
                  <th className="px-3.5 py-2.5 text-center font-semibold">Filtro Secretaría</th>
                  <th className="px-3.5 py-2.5 text-center font-semibold">Estado Empresa</th>
                  <th className="px-3.5 py-2.5 text-center font-semibold">Horas F_AA_119</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {relaciones.length ? (
                  relaciones.map((r) => (
                    <tr key={r.applicationId} className="hover:bg-slate-50">
                      <td className="px-3.5 py-2.5 tabular-nums text-slate-500">{r.anio}</td>
                      <td className="px-3.5 py-2.5">
                        <div className="font-semibold text-slate-900">{r.estudiante}</div>
                        <div className="text-xs text-slate-500">{r.carrera} · {r.origen}</div>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <div className="font-medium text-slate-900">{r.empresa}</div>
                        <div className="text-xs text-slate-500">{r.vacante} ({r.tipoVacante})</div>
                      </td>
                      <td className="px-3.5 py-2.5 text-center font-semibold tabular-nums text-theme">{r.afinidad}%</td>
                      <td className="px-3.5 py-2.5 text-center">
                        <Badge
                          variant={
                            r.filtroSecretaria === "aprobado_empresa"
                              ? "success"
                              : r.filtroSecretaria === "enviado_automatico"
                              ? "warning"
                              : r.filtroSecretaria === "descartado_secretaria"
                              ? "destructive"
                              : "theme"
                          }
                        >
                          {SCREENING_LABEL[r.filtroSecretaria]}
                        </Badge>
                      </td>
                      <td className="px-3.5 py-2.5 text-center">
                        <Badge variant={r.estadoEmpresa === "Seleccionado" ? "success" : r.estadoEmpresa === "Rechazado" ? "destructive" : "secondary"}>
                          {r.estadoEmpresa}
                        </Badge>
                      </td>
                      <td className="px-3.5 py-2.5 text-center tabular-nums font-semibold text-slate-700">{r.horasPracticas} h</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-sm text-muted-foreground">
                      No hay registros que coincidan con los filtros seleccionados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </section>

      {/* Bloque: Indicadores de Bolsa + Prácticas */}
      <section className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Postulaciones por estado" description="Distribución en bolsa de empleo." />
          <CardBody><BarList data={byStatus} /></CardBody>
        </Card>

        <Card>
          <CardHeader title="Informes F_AA_119 por estado" description="Seguimiento académico de prácticas." />
          <CardBody>
            {practicas.byEstado.length ? (
              <BarList data={practicas.byEstado} color="bg-theme" />
            ) : (
              <p className="text-sm text-muted-foreground">Aún no existen informes F_AA_119 para el filtro seleccionado.</p>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Brecha de habilidades demandadas" description="Vacantes activas vs. estudiantes." />
          <CardBody>
            <div className="mb-3 flex gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-theme" />Vacantes</span>
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-chart-2" />Estudiantes</span>
            </div>
            <ul className="flex flex-col gap-2">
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
            <CardHeader title="Vacantes por modalidad" />
            <CardBody><BarList data={byModality} color="bg-chart-4" /></CardBody>
          </Card>
          <Card>
            <CardHeader title="Postulaciones por carrera" />
            <CardBody><BarList data={byCareer} color="bg-theme" /></CardBody>
          </Card>
        </div>
      </section>

      {/* Cruce Estratégico de Organizaciones */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-2">
          <div>
            <h2 className="text-[1.25rem] font-bold text-theme">Cruce Integrado de Organizaciones (Bolsa × Prácticas)</h2>
            <p className="text-[0.83rem] text-slate-500">Empresas cruzadas entre poliEmpleo, informes F_AA_119 y convenios DGIP.</p>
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
                {cruceEmpresas.map((row) => (
                  <tr key={row.empresa} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-900">{row.empresa}</td>
                    <td className="px-4 py-3 text-center tabular-nums">{row.vacantesActivas}</td>
                    <td className="px-4 py-3 text-center tabular-nums">{row.postulaciones}</td>
                    <td className="px-4 py-3 text-center tabular-nums">{row.informesPracticas}</td>
                    <td className="px-4 py-3 text-center tabular-nums">{row.horasPracticas} h</td>
                    <td className="px-4 py-3 text-center">
                      {row.convenioVigente ? <Badge variant="success">Vigente</Badge> : <Badge variant="secondary">Sin convenio</Badge>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </section>
    </div>
  );
}
