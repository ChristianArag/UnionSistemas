import { getDb } from "./db";
import { adminStats } from "./data";
import { processExpiredDeadlines, type ScreeningStatus } from "./screening";

export interface NamedCount {
  label: string;
  value: number;
}

export interface PracticaTipoStat {
  tipo: string;
  informes: number;
  horas: number;
}

export interface EmpresaCruce {
  empresa: string;
  vacantesActivas: number;
  postulaciones: number;
  informesPracticas: number;
  horasPracticas: number;
  convenioVigente: boolean;
}

export interface RelacionEstudianteEmpresa {
  applicationId: number;
  anio: string;
  estudiante: string;
  carrera: string;
  origen: string;
  empresa: string;
  vacante: string;
  tipoVacante: string;
  afinidad: number;
  filtroSecretaria: ScreeningStatus;
  estadoEmpresa: string;
  horasPracticas: number;
}

export interface RadarPoint {
  axis: string;
  value: number;
  max: number;
}

export interface ObservatorioFilters {
  anio?: string;
  empresa?: string;
  carrera?: string;
}

export interface ObservatorioData {
  filters: {
    anio: string;
    empresa: string;
    carrera: string;
    availableYears: string[];
    availableEmpresas: string[];
    availableCareers: string[];
  };
  bolsa: ReturnType<typeof adminStats>;
  screeningSummary: {
    pendiente: number;
    aprobado: number;
    automatico: number;
    descartado: number;
    seleccionados: number;
    totalFiltrado: number;
  };
  radar: RadarPoint[];
  byYear: { anio: string; postulaciones: number; seleccionados: number; informesPracticas: number }[];
  relaciones: RelacionEstudianteEmpresa[];
  practicas: {
    totalFormularios: number;
    totalHoras: number;
    totalActas: number;
    totalConvenios: number;
    totalTutores: number;
    totalAlumnosDgip: number;
    totalProyectosInv: number;
    totalProyectosVinc: number;
    byEstado: NamedCount[];
    byTipo: PracticaTipoStat[];
    topEmpresas: { empresa: string; informes: number; horas: number }[];
  };
  cruceEmpresas: EmpresaCruce[];
}

function safeScalar(sql: string, params: unknown[] = []): number {
  try {
    const db = getDb();
    const row = db.prepare(sql).get(...params) as Record<string, unknown> | undefined;
    if (!row) return 0;
    const first = Object.values(row)[0];
    return Number(first ?? 0) || 0;
  } catch {
    return 0;
  }
}

function safeAll<T = Record<string, unknown>>(sql: string, params: unknown[] = []): T[] {
  try {
    const db = getDb();
    return db.prepare(sql).all(...params) as T[];
  } catch {
    return [];
  }
}

/**
 * Combina métricas en tiempo real desde la base SQLite compartida (`union_sistemas.db`),
 * filtrables por año, empresa y carrera, con datos para el gráfico de araña (radar) y
 * la relación estudiante–empresa (Bolsa de Empleos + Prácticas F_AA_119).
 */
export function getObservatorioData(rawFilters: ObservatorioFilters = {}): ObservatorioData {
  processExpiredDeadlines();
  const bolsa = adminStats();

  const anio = (rawFilters.anio ?? "").trim();
  const empresa = (rawFilters.empresa ?? "").trim();
  const carrera = (rawFilters.carrera ?? "").trim();

  // Opciones disponibles para filtros
  const yearSet = new Set<string>();
  for (const r of safeAll<{ y: string }>("SELECT DISTINCT strftime('%Y', created_at) AS y FROM applications WHERE created_at IS NOT NULL")) {
    if (r.y) yearSet.add(String(r.y));
  }
  for (const r of safeAll<{ y: string }>("SELECT DISTINCT strftime('%Y', FechaCreacion) AS y FROM Formulario WHERE EsEliminado = 0 AND FechaCreacion IS NOT NULL")) {
    if (r.y) yearSet.add(String(r.y));
  }
  yearSet.add(String(new Date().getFullYear()));
  const availableYears = Array.from(yearSet).sort((a, b) => b.localeCompare(a));

  const availableEmpresas = safeAll<{ name: string }>(
    "SELECT DISTINCT name FROM users WHERE role = 'company' AND active = 1 ORDER BY name",
  ).map((r) => String(r.name));

  const availableCareers = safeAll<{ career: string }>(
    "SELECT DISTINCT TRIM(career) AS career FROM student_profiles WHERE career IS NOT NULL AND TRIM(career) != '' ORDER BY career",
  ).map((r) => String(r.career));

  // Horas de prácticas registradas por correo de estudiante (desde Usuario + FormularioDetalle)
  const horasPorEmail = new Map<string, number>();
  for (const r of safeAll<{ email: string; horas: number }>(
    `SELECT LOWER(TRIM(u.Email)) AS email, COALESCE(SUM(fd.TotalHoras), 0) AS horas
     FROM FormularioDetalle fd
     JOIN Usuario u ON u.idUsuario = fd.idUsuario
     WHERE fd.EsEliminado = 0
     GROUP BY LOWER(TRIM(u.Email))`,
  )) {
    if (r.email) horasPorEmail.set(String(r.email), Number(r.horas ?? 0));
  }

  // Relaciones Estudiante–Empresa filtradas
  const relRows = safeAll<{
    id: number;
    anio: string;
    student_name: string;
    student_email: string;
    career: string;
    origin: string;
    company_name: string;
    job_title: string;
    job_type: string;
    match_score: number;
    screening_status: string;
    status: string;
  }>(
    `SELECT a.id,
            COALESCE(strftime('%Y', a.created_at), strftime('%Y', 'now')) AS anio,
            su.name AS student_name,
            LOWER(TRIM(su.email)) AS student_email,
            COALESCE(sp.career, '') AS career,
            COALESCE(sp.origin, 'EPN') AS origin,
            cu.name AS company_name,
            j.title AS job_title,
            j.job_type,
            a.match_score,
            COALESCE(a.screening_status, 'pendiente_secretaria') AS screening_status,
            a.status
     FROM applications a
     JOIN jobs j ON j.id = a.job_id
     JOIN users cu ON cu.id = j.company_id
     JOIN users su ON su.id = a.student_id
     LEFT JOIN student_profiles sp ON sp.user_id = su.id
     WHERE (? = '' OR strftime('%Y', a.created_at) = ?)
       AND (? = '' OR cu.name = ?)
       AND (? = '' OR sp.career = ?)
     ORDER BY a.created_at DESC
     LIMIT 120`,
    [anio, anio, empresa, empresa, carrera, carrera],
  );

  const relaciones: RelacionEstudianteEmpresa[] = relRows.map((r) => ({
    applicationId: Number(r.id),
    anio: String(r.anio ?? ""),
    estudiante: String(r.student_name ?? ""),
    carrera: String(r.career || "Sin especificar"),
    origen: String(r.origin || "EPN"),
    empresa: String(r.company_name ?? ""),
    vacante: String(r.job_title ?? ""),
    tipoVacante: String(r.job_type ?? ""),
    afinidad: Number(r.match_score ?? 0),
    filtroSecretaria: (String(r.screening_status) as ScreeningStatus) || "pendiente_secretaria",
    estadoEmpresa: String(r.status ?? "En revisión"),
    horasPracticas: horasPorEmail.get(String(r.student_email ?? "")) ?? 0,
  }));

  const screeningSummary = {
    pendiente: relaciones.filter((r) => r.filtroSecretaria === "pendiente_secretaria").length,
    aprobado: relaciones.filter((r) => r.filtroSecretaria === "aprobado_empresa").length,
    automatico: relaciones.filter((r) => r.filtroSecretaria === "enviado_automatico").length,
    descartado: relaciones.filter((r) => r.filtroSecretaria === "descartado_secretaria").length,
    seleccionados: relaciones.filter((r) => r.estadoEmpresa === "Seleccionado").length,
    totalFiltrado: relaciones.length,
  };

  // Prácticas F_AA_119 (con filtro de año si aplica)
  const formWhere = anio ? "WHERE EsEliminado = 0 AND strftime('%Y', FechaCreacion) = ?" : "WHERE EsEliminado = 0";
  const formParams = anio ? [anio] : [];

  const totalFormularios = safeScalar(`SELECT COUNT(*) FROM Formulario ${formWhere}`, formParams);
  const totalHoras = safeScalar(
    anio
      ? "SELECT COALESCE(SUM(TotalHoras), 0) FROM FormularioDetalle WHERE EsEliminado = 0 AND strftime('%Y', FechaCreacion) = ?"
      : "SELECT COALESCE(SUM(TotalHoras), 0) FROM FormularioDetalle WHERE EsEliminado = 0",
    formParams,
  );
  const totalActas = safeScalar("SELECT COUNT(*) FROM ActaDocumento WHERE EsEliminado = 0");
  const totalConvenios = safeScalar("SELECT COUNT(*) FROM vwConvenio");
  const totalTutores = safeScalar("SELECT COUNT(*) FROM TBL_TUTORES WHERE Activo = 1");
  const totalAlumnosDgip = safeScalar("SELECT COUNT(*) FROM TBL_ALUMNOS WHERE Activo = 1");
  const totalProyectosInv = safeScalar("SELECT COUNT(*) FROM TBL_PROYECTOS_INVESTIGACION_ACTIVOS WHERE Activo = 1");
  const totalProyectosVinc = safeScalar("SELECT COUNT(*) FROM TBL_PROYECTOS_VINCULACION_ACTIVOS WHERE Activo = 1");

  const estadoLabels: Record<string, string> = {
    borrador: "Borrador",
    enviado: "Enviado a revisión",
    en_revision: "En revisión",
    aprobado_tutor: "Aprobado por tutor",
    aprobado: "Aprobado",
    observado: "Con observaciones",
    rechazado: "Rechazado",
  };

  const byEstado: NamedCount[] = safeAll<{ Estado: string; total: number }>(
    `SELECT COALESCE(NULLIF(TRIM(Estado), ''), 'borrador') AS Estado, COUNT(*) AS total
     FROM Formulario
     ${formWhere}
     GROUP BY Estado
     ORDER BY total DESC`,
    formParams,
  ).map((r) => ({
    label: estadoLabels[String(r.Estado).toLowerCase()] ?? String(r.Estado),
    value: Number(r.total ?? 0),
  }));

  const byTipo: PracticaTipoStat[] = safeAll<{ Tipo: string; informes: number; horas: number }>(
    `SELECT COALESCE(NULLIF(TRIM(Tipo), ''), 'Sin especificar') AS Tipo,
            COUNT(*) AS informes,
            COALESCE(SUM(TotalHoras), 0) AS horas
     FROM FormularioDetalle
     ${formWhere}
     GROUP BY Tipo
     ORDER BY informes DESC, horas DESC`,
    formParams,
  ).map((r) => ({
    tipo: String(r.Tipo),
    informes: Number(r.informes ?? 0),
    horas: Number(r.horas ?? 0),
  }));

  const topEmpresas = safeAll<{ Empresa: string; informes: number; horas: number }>(
    `SELECT TRIM(Empresa) AS Empresa,
            COUNT(*) AS informes,
            COALESCE(SUM(TotalHoras), 0) AS horas
     FROM FormularioDetalle
     ${formWhere} AND Empresa IS NOT NULL AND TRIM(Empresa) != ''
     GROUP BY TRIM(Empresa)
     ORDER BY informes DESC, horas DESC
     LIMIT 8`,
    formParams,
  ).map((r) => ({
    empresa: String(r.Empresa),
    informes: Number(r.informes ?? 0),
    horas: Number(r.horas ?? 0),
  }));

  // Evolución anual (Bolsa + Prácticas)
  const byYear = availableYears.map((y) => ({
    anio: y,
    postulaciones: safeScalar("SELECT COUNT(*) FROM applications WHERE strftime('%Y', created_at) = ?", [y]),
    seleccionados: safeScalar("SELECT COUNT(*) FROM applications WHERE status = 'Seleccionado' AND strftime('%Y', created_at) = ?", [y]),
    informesPracticas: safeScalar("SELECT COUNT(*) FROM Formulario WHERE EsEliminado = 0 AND strftime('%Y', FechaCreacion) = ?", [y]),
  }));

  // Datos para el Gráfico de Araña (6 dimensiones clave del año seleccionado)
  const rawRadar: { axis: string; value: number }[] = [
    { axis: "Postulaciones", value: screeningSummary.totalFiltrado },
    { axis: "Aprob. Secretaría", value: screeningSummary.aprobado },
    { axis: "Envío SLA 3d", value: screeningSummary.automatico },
    { axis: "Contratados", value: screeningSummary.seleccionados },
    { axis: "Informes F_AA_119", value: totalFormularios },
    { axis: "Convenios", value: totalConvenios },
  ];
  const radarMax = Math.max(5, ...rawRadar.map((x) => x.value));
  const radar: RadarPoint[] = rawRadar.map((x) => ({ ...x, max: radarMax }));

  // Cruce de empresas
  const map = new Map<string, EmpresaCruce>();
  const keyOf = (name: string) => name.trim().toLowerCase();
  const ensure = (name: string): EmpresaCruce => {
    const clean = name.trim();
    const k = keyOf(clean);
    let item = map.get(k);
    if (!item) {
      item = {
        empresa: clean,
        vacantesActivas: 0,
        postulaciones: 0,
        informesPracticas: 0,
        horasPracticas: 0,
        convenioVigente: false,
      };
      map.set(k, item);
    }
    return item;
  };

  for (const r of safeAll<{ name: string; vacantes: number; postulaciones: number; convenio_estado: string }>(
    `SELECT u.name,
            COALESCE(cp.convenio_estado, '') AS convenio_estado,
            (SELECT COUNT(*) FROM jobs j WHERE j.company_id = u.id AND j.status = 'active') AS vacantes,
            (SELECT COUNT(*) FROM applications a JOIN jobs j ON j.id = a.job_id WHERE j.company_id = u.id) AS postulaciones
     FROM users u
     LEFT JOIN company_profiles cp ON cp.user_id = u.id
     WHERE u.role = 'company' AND u.active = 1`,
  )) {
    if (!r.name) continue;
    const item = ensure(String(r.name));
    item.vacantesActivas += Number(r.vacantes ?? 0);
    item.postulaciones += Number(r.postulaciones ?? 0);
    if (String(r.convenio_estado).toLowerCase() === "vigente") item.convenioVigente = true;
  }

  for (const r of safeAll<{ Empresa: string; informes: number; horas: number }>(
    `SELECT TRIM(Empresa) AS Empresa, COUNT(*) AS informes, COALESCE(SUM(TotalHoras), 0) AS horas
     FROM FormularioDetalle
     WHERE EsEliminado = 0 AND Empresa IS NOT NULL AND TRIM(Empresa) != ''
     GROUP BY TRIM(Empresa)`,
  )) {
    if (!r.Empresa) continue;
    const item = ensure(String(r.Empresa));
    item.informesPracticas += Number(r.informes ?? 0);
    item.horasPracticas += Number(r.horas ?? 0);
  }

  for (const r of safeAll<{ EntidadReceptora: string }>(
    `SELECT TRIM(EntidadReceptora) AS EntidadReceptora
     FROM TBL_CONVENIOS_ACTIVOS
     WHERE Activo = 1 AND EntidadReceptora IS NOT NULL AND TRIM(EntidadReceptora) != ''`,
  )) {
    if (!r.EntidadReceptora) continue;
    ensure(String(r.EntidadReceptora)).convenioVigente = true;
  }

  const cruceEmpresas = Array.from(map.values())
    .filter((c) => !empresa || c.empresa.toLowerCase() === empresa.toLowerCase())
    .sort((a, b) => {
      const scoreA = a.vacantesActivas * 3 + a.informesPracticas * 4 + a.postulaciones + (a.convenioVigente ? 2 : 0);
      const scoreB = b.vacantesActivas * 3 + b.informesPracticas * 4 + b.postulaciones + (b.convenioVigente ? 2 : 0);
      return scoreB - scoreA;
    })
    .slice(0, 12);

  return {
    filters: { anio, empresa, carrera, availableYears, availableEmpresas, availableCareers },
    bolsa,
    screeningSummary,
    radar,
    byYear,
    relaciones,
    practicas: {
      totalFormularios,
      totalHoras,
      totalActas,
      totalConvenios,
      totalTutores,
      totalAlumnosDgip,
      totalProyectosInv,
      totalProyectosVinc,
      byEstado,
      byTipo,
      topEmpresas,
    },
    cruceEmpresas,
  };
}
