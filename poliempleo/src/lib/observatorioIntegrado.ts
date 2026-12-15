import { getDb } from "./db";
import { adminStats } from "./data";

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

export interface ObservatorioData {
  bolsa: ReturnType<typeof adminStats>;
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

function safeScalar(sql: string): number {
  try {
    const db = getDb();
    const row = db.prepare(sql).get() as Record<string, unknown> | undefined;
    if (!row) return 0;
    const first = Object.values(row)[0];
    return Number(first ?? 0) || 0;
  } catch {
    return 0;
  }
}

function safeAll<T = Record<string, unknown>>(sql: string): T[] {
  try {
    const db = getDb();
    return db.prepare(sql).all() as T[];
  } catch {
    return [];
  }
}

/**
 * Combina métricas en tiempo real desde la base SQLite compartida (`union_sistemas.db`):
 * - Bolsa de empleos (PoliEmpleo)
 * - Prácticas preprofesionales (F_AA_119) y tablas maestras DGIP
 * - Cruce estratégico de empresas en ambos sistemas
 */
export function getObservatorioData(): ObservatorioData {
  const bolsa = adminStats();

  const totalFormularios = safeScalar("SELECT COUNT(*) FROM Formulario WHERE EsEliminado = 0");
  const totalHoras = safeScalar("SELECT COALESCE(SUM(TotalHoras), 0) FROM FormularioDetalle WHERE EsEliminado = 0");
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
     WHERE EsEliminado = 0
     GROUP BY Estado
     ORDER BY total DESC`,
  ).map((r) => ({
    label: estadoLabels[String(r.Estado).toLowerCase()] ?? String(r.Estado),
    value: Number(r.total ?? 0),
  }));

  const byTipo: PracticaTipoStat[] = safeAll<{ Tipo: string; informes: number; horas: number }>(
    `SELECT COALESCE(NULLIF(TRIM(Tipo), ''), 'Sin especificar') AS Tipo,
            COUNT(*) AS informes,
            COALESCE(SUM(TotalHoras), 0) AS horas
     FROM FormularioDetalle
     WHERE EsEliminado = 0
     GROUP BY Tipo
     ORDER BY informes DESC, horas DESC`,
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
     WHERE EsEliminado = 0 AND Empresa IS NOT NULL AND TRIM(Empresa) != ''
     GROUP BY TRIM(Empresa)
     ORDER BY informes DESC, horas DESC
     LIMIT 8`,
  ).map((r) => ({
    empresa: String(r.Empresa),
    informes: Number(r.informes ?? 0),
    horas: Number(r.horas ?? 0),
  }));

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

  const poliEmpresas = safeAll<{ name: string; vacantes: number; postulaciones: number; convenio_estado: string }>(
    `SELECT u.name,
            COALESCE(cp.convenio_estado, '') AS convenio_estado,
            (SELECT COUNT(*) FROM jobs j WHERE j.company_id = u.id AND j.status = 'active') AS vacantes,
            (SELECT COUNT(*) FROM applications a JOIN jobs j ON j.id = a.job_id WHERE j.company_id = u.id) AS postulaciones
     FROM users u
     LEFT JOIN company_profiles cp ON cp.user_id = u.id
     WHERE u.role = 'company' AND u.active = 1`,
  );
  for (const r of poliEmpresas) {
    if (!r.name) continue;
    const item = ensure(String(r.name));
    item.vacantesActivas += Number(r.vacantes ?? 0);
    item.postulaciones += Number(r.postulaciones ?? 0);
    if (String(r.convenio_estado).toLowerCase() === "vigente") {
      item.convenioVigente = true;
    }
  }

  const practicasEmpresas = safeAll<{ Empresa: string; informes: number; horas: number }>(
    `SELECT TRIM(Empresa) AS Empresa, COUNT(*) AS informes, COALESCE(SUM(TotalHoras), 0) AS horas
     FROM FormularioDetalle
     WHERE EsEliminado = 0 AND Empresa IS NOT NULL AND TRIM(Empresa) != ''
     GROUP BY TRIM(Empresa)`,
  );
  for (const r of practicasEmpresas) {
    if (!r.Empresa) continue;
    const item = ensure(String(r.Empresa));
    item.informesPracticas += Number(r.informes ?? 0);
    item.horasPracticas += Number(r.horas ?? 0);
  }

  const convenios = safeAll<{ EntidadReceptora: string }>(
    `SELECT TRIM(EntidadReceptora) AS EntidadReceptora
     FROM TBL_CONVENIOS_ACTIVOS
     WHERE Activo = 1 AND EntidadReceptora IS NOT NULL AND TRIM(EntidadReceptora) != ''`,
  );
  for (const r of convenios) {
    if (!r.EntidadReceptora) continue;
    const item = ensure(String(r.EntidadReceptora));
    item.convenioVigente = true;
  }

  const cruceEmpresas = Array.from(map.values())
    .sort((a, b) => {
      const scoreA = a.vacantesActivas * 3 + a.informesPracticas * 4 + a.postulaciones + (a.convenioVigente ? 2 : 0);
      const scoreB = b.vacantesActivas * 3 + b.informesPracticas * 4 + b.postulaciones + (b.convenioVigente ? 2 : 0);
      return scoreB - scoreA;
    })
    .slice(0, 12);

  return {
    bolsa,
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
