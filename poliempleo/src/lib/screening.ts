import { getDb, notify, tx } from "./db";

export type ScreeningStatus =
  | "pendiente_secretaria"
  | "aprobado_empresa"
  | "descartado_secretaria"
  | "enviado_automatico";

export type ScreeningPriority = "Alta" | "Media" | "Baja";

export const SCREENING_LABEL: Record<ScreeningStatus, string> = {
  pendiente_secretaria: "Pendiente Secretaría",
  aprobado_empresa: "Aprobado por Secretaría",
  descartado_secretaria: "Descartado por Secretaría",
  enviado_automatico: "Envío automático (SLA 3d)",
};

/** Suma N días laborales (lunes a viernes) a una fecha YYYY-MM-DD. */
export function addBusinessDays(dateStr: string, businessDays = 3): Date | null {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}/.test(dateStr)) return null;
  const [y, m, d] = dateStr.slice(0, 10).split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 23, 59, 59));
  let added = 0;
  while (added < businessDays) {
    dt.setUTCDate(dt.getUTCDate() + 1);
    const day = dt.getUTCDay();
    if (day !== 0 && day !== 6) added++;
  }
  return dt;
}

/** Cuenta días laborales restantes entre hoy y la fecha objetivo (negativo si venció). */
export function countBusinessDaysBetween(from: Date, to: Date): number {
  const start = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()));
  const end = new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate()));
  if (start.getTime() === end.getTime()) return 0;
  const sign = end > start ? 1 : -1;
  const cur = new Date(start);
  let days = 0;
  while ((sign === 1 && cur < end) || (sign === -1 && cur > end)) {
    cur.setUTCDate(cur.getUTCDate() + sign);
    const wd = cur.getUTCDay();
    if (wd !== 0 && wd !== 6) days += sign;
  }
  return days;
}

export interface SlaInfo {
  deadline: string;
  slaDate: string;
  closed: boolean;
  expired: boolean;
  businessDaysLeft: number;
  urgency: "vencido" | "urgente" | "proximo" | "en_plazo" | "sin_deadline";
}

/** Calcula el estado del SLA de 3 días laborales a partir del deadline de la vacante. */
export function computeSla(deadlineStr: string, now = new Date()): SlaInfo {
  if (!deadlineStr || !/^\d{4}-\d{2}-\d{2}/.test(deadlineStr)) {
    return { deadline: "", slaDate: "", closed: false, expired: false, businessDaysLeft: 99, urgency: "sin_deadline" };
  }
  const clean = deadlineStr.slice(0, 10);
  const [y, m, d] = clean.split("-").map(Number);
  const deadlineEnd = new Date(Date.UTC(y, m - 1, d, 23, 59, 59));
  const slaEnd = addBusinessDays(clean, 3)!;
  const slaDate = slaEnd.toISOString().slice(0, 10);
  const closed = now.getTime() > deadlineEnd.getTime();
  const expired = now.getTime() > slaEnd.getTime();
  const businessDaysLeft = countBusinessDaysBetween(now, slaEnd);

  let urgency: SlaInfo["urgency"] = "en_plazo";
  if (expired) urgency = "vencido";
  else if (closed && businessDaysLeft <= 1) urgency = "urgente";
  else if (closed || businessDaysLeft <= 3) urgency = "proximo";

  return { deadline: clean, slaDate, closed, expired, businessDaysLeft, urgency };
}

/**
 * Regla de negocio crítica:
 * Si pasaron más de 3 días laborales desde el deadline de la vacante y la Secretaría de Perfiles
 * no revisó/envió una postulación pendiente, se libera automáticamente directo a la empresa.
 */
export function processExpiredDeadlines(): number {
  const db = getDb();
  const pendientes = db
    .prepare(
      `SELECT a.id, a.job_id, a.student_id, j.title AS job_title, j.company_id, j.deadline, u.name AS student_name
       FROM applications a
       JOIN jobs j ON j.id = a.job_id
       JOIN users u ON u.id = a.student_id
       WHERE COALESCE(a.screening_status, 'pendiente_secretaria') = 'pendiente_secretaria'
         AND j.deadline IS NOT NULL AND TRIM(j.deadline) != ''`,
    )
    .all();

  const now = new Date();
  const expiredRows = pendientes.filter((r) => computeSla(String(r.deadline ?? ""), now).expired);
  if (!expiredRows.length) return 0;

  tx((d) => {
    const upd = d.prepare(
      `UPDATE applications
       SET screening_status = 'enviado_automatico',
           screened_at = datetime('now'),
           screening_note = 'Envío automático por vencimiento de SLA (3 días laborales tras cierre de vacante)',
           updated_at = datetime('now')
       WHERE id = ?`,
    );
    const ev = d.prepare(
      "INSERT INTO application_events (application_id, status, note) VALUES (?, 'En revisión', 'Enviado automáticamente a la empresa tras vencerse el plazo de 3 días laborales')",
    );
    const perfilesUsers = d
      .prepare("SELECT id FROM users WHERE role = 'admin' AND admin_scope = 'perfiles' AND active = 1")
      .all();

    for (const r of expiredRows) {
      const appId = Number(r.id);
      upd.run(appId);
      ev.run(appId);
      notify(
        d,
        Number(r.company_id),
        "Perfil enviado automáticamente (SLA)",
        `${String(r.student_name)} fue enviado directo a tu vacante "${String(r.job_title)}" al cumplirse los 3 días laborales tras el cierre.`,
        `/empresa/vacantes/${Number(r.job_id)}`,
      );
      for (const pu of perfilesUsers) {
        notify(
          d,
          Number(pu.id),
          "SLA vencido: envío automático",
          `El perfil de ${String(r.student_name)} para "${String(r.job_title)}" pasó directo a la empresa por vencimiento de 3 días laborales.`,
          "/secretaria-perfiles",
        );
      }
    }
  });

  return expiredRows.length;
}

export interface ScreeningApplication {
  id: number;
  job_id: number;
  job_title: string;
  job_type: string;
  modality: string;
  company_id: number;
  company_name: string;
  student_id: number;
  student_name: string;
  student_email: string;
  student_career: string;
  student_origin: string;
  match_score: number;
  status: string;
  screening_status: ScreeningStatus;
  screening_priority: ScreeningPriority;
  screening_note: string;
  screened_at: string;
  created_at: string;
  sla: SlaInfo;
}

export interface DeadlineAlert {
  job_id: number;
  job_title: string;
  company_name: string;
  pending_count: number;
  sla: SlaInfo;
}

/** Datos completos para la bandeja de la Secretaría de Perfiles. */
export function getPerfilesInboxData() {
  processExpiredDeadlines();
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT a.id, a.job_id, a.student_id, a.match_score, a.status,
              COALESCE(a.screening_status, 'pendiente_secretaria') AS screening_status,
              COALESCE(a.screening_priority, 'Media') AS screening_priority,
              COALESCE(a.screening_note, '') AS screening_note,
              COALESCE(a.screened_at, '') AS screened_at,
              a.created_at,
              j.title AS job_title, j.job_type, j.modality, j.company_id, COALESCE(j.deadline, '') AS deadline,
              c.name AS company_name,
              u.name AS student_name, u.email AS student_email,
              COALESCE(sp.career, '') AS student_career, COALESCE(sp.origin, 'EPN') AS student_origin
       FROM applications a
       JOIN jobs j ON j.id = a.job_id
       JOIN users c ON c.id = j.company_id
       JOIN users u ON u.id = a.student_id
       LEFT JOIN student_profiles sp ON sp.user_id = u.id
       ORDER BY
         CASE COALESCE(a.screening_status, 'pendiente_secretaria')
           WHEN 'pendiente_secretaria' THEN 0
           WHEN 'aprobado_empresa' THEN 1
           WHEN 'enviado_automatico' THEN 2
           ELSE 3
         END,
         CASE COALESCE(a.screening_priority, 'Media')
           WHEN 'Alta' THEN 0
           WHEN 'Media' THEN 1
           ELSE 2
         END,
         a.match_score DESC,
         a.created_at DESC`,
    )
    .all();

  const now = new Date();
  const applications: ScreeningApplication[] = rows.map((r) => ({
    id: Number(r.id),
    job_id: Number(r.job_id),
    job_title: String(r.job_title ?? ""),
    job_type: String(r.job_type ?? ""),
    modality: String(r.modality ?? ""),
    company_id: Number(r.company_id),
    company_name: String(r.company_name ?? ""),
    student_id: Number(r.student_id),
    student_name: String(r.student_name ?? ""),
    student_email: String(r.student_email ?? ""),
    student_career: String(r.student_career ?? ""),
    student_origin: String(r.student_origin ?? "EPN"),
    match_score: Number(r.match_score ?? 0),
    status: String(r.status ?? "En revisión"),
    screening_status: (String(r.screening_status) as ScreeningStatus) || "pendiente_secretaria",
    screening_priority: (String(r.screening_priority) as ScreeningPriority) || "Media",
    screening_note: String(r.screening_note ?? ""),
    screened_at: String(r.screened_at ?? ""),
    created_at: String(r.created_at ?? ""),
    sla: computeSla(String(r.deadline ?? ""), now),
  }));

  const alertMap = new Map<number, DeadlineAlert>();
  for (const a of applications) {
    if (a.screening_status !== "pendiente_secretaria") continue;
    const existing = alertMap.get(a.job_id);
    if (existing) {
      existing.pending_count += 1;
    } else {
      alertMap.set(a.job_id, {
        job_id: a.job_id,
        job_title: a.job_title,
        company_name: a.company_name,
        pending_count: 1,
        sla: a.sla,
      });
    }
  }

  const deadlineAlerts = Array.from(alertMap.values()).sort(
    (a, b) => a.sla.businessDaysLeft - b.sla.businessDaysLeft,
  );

  const counts = {
    pendiente: applications.filter((a) => a.screening_status === "pendiente_secretaria").length,
    aprobado: applications.filter((a) => a.screening_status === "aprobado_empresa").length,
    descartado: applications.filter((a) => a.screening_status === "descartado_secretaria").length,
    automatico: applications.filter((a) => a.screening_status === "enviado_automatico").length,
  };

  return { applications, deadlineAlerts, counts };
}
