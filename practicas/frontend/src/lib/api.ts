import type { ConfigPlantilla } from "@/types/plantilla";
import type { InformePracticas } from "@/types/informe";
import type { FormularioHistorico } from "@/types/formulario";
import type { Usuario } from "@/types/user";

const RAW_API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

/**
 * Resuelve la URL base del backend dinámicamente en el navegador:
 * si el build quedó con `localhost` pero el usuario accede desde una IP LAN/servidor
 * (ej. http://172.28.36.26:3002), ajusta el host automáticamente a esa misma IP.
 */
export function getApiUrl(): string {
  if (typeof window === "undefined") return RAW_API_URL;
  try {
    const parsed = new URL(RAW_API_URL);
    if (
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") &&
      window.location.hostname !== "localhost" &&
      window.location.hostname !== "127.0.0.1"
    ) {
      parsed.hostname = window.location.hostname;
    }
    return parsed.toString().replace(/\/$/, "");
  } catch {
    return RAW_API_URL;
  }
}

async function request<T>(
  path: string,
  init?: RequestInit & { timeoutMs?: number },
): Promise<T> {
  const timeoutMs = init?.timeoutMs ?? 60000;
  const { timeoutMs: _ignored, ...fetchInit } = init ?? {};
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${getApiUrl()}${path}`, {
      ...fetchInit,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(fetchInit.headers ?? {}),
      },
    });
    if (!res.ok) {
      const detail = await res.text();
      throw new Error(detail || `HTTP ${res.status}`);
    }
    if (res.status === 204) {
      return undefined as T;
    }
    return res.json() as Promise<T>;
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error(
        "El servidor no respondió a tiempo. Verifique que el backend esté en http://localhost:8000 y que no haya otra instancia colgada.",
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function login(
  email: string,
  password: string,
): Promise<Usuario> {
  const data = await request<{ success: boolean; user?: Usuario; message?: string }>(
    "/auth/login",
    {
      method: "POST",
      body: JSON.stringify({ email, password }),
      timeoutMs: 12000,
    },
  );
  if (!data.success || !data.user) {
    throw new Error(data.message ?? "Error al iniciar sesión");
  }
  return data.user;
}

export async function exchangeSsoToken(token: string): Promise<Usuario> {
  const data = await request<{ success: boolean; user?: Usuario; message?: string }>(
    "/auth/sso-exchange",
    {
      method: "POST",
      body: JSON.stringify({ token }),
      timeoutMs: 12000,
    },
  );
  if (!data.success || !data.user) {
    throw new Error(data.message ?? "Token de acceso rápido inválido o expirado");
  }
  return data.user;
}

export async function issueSsoTokenForPoliEmpleo(
  email: string,
  uid: string,
): Promise<string> {
  const data = await request<{ token: string; email: string; target: string }>(
    "/auth/sso-issue",
    {
      method: "POST",
      body: JSON.stringify({ email, uid, target: "poliempleo" }),
      timeoutMs: 8000,
    },
  );
  if (!data.token) {
    throw new Error("No se pudo generar el token de acceso");
  }
  return data.token;
}

export async function fetchPlantillaActiva(): Promise<ConfigPlantilla> {
  return request<ConfigPlantilla>("/plantillas/activa");
}

export async function listPlantillas(): Promise<ConfigPlantilla[]> {
  return request<ConfigPlantilla[]>("/plantillas");
}

export async function fetchPlantilla(version: string): Promise<ConfigPlantilla> {
  let normalized = version;
  if (version === "template_f_aa_119_v4") {
    normalized = "F_AA_119_v4";
  }
  return request<ConfigPlantilla>(`/plantillas/${encodeURIComponent(normalized)}`);
}

export async function savePlantilla(
  config: ConfigPlantilla,
): Promise<ConfigPlantilla> {
  return request<ConfigPlantilla>(
    `/plantillas/${encodeURIComponent(config.version)}`,
    {
      method: "PUT",
      body: JSON.stringify(config),
    },
  );
}

export async function deletePlantilla(version: string): Promise<{ status: string; message: string }> {
  return request<{ status: string; message: string }>(
    `/plantillas/${encodeURIComponent(version)}`,
    {
      method: "DELETE",
    },
  );
}

export async function importPlantilla(file: File, version: string): Promise<ConfigPlantilla> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("version", version);

  const res = await fetch(`${getApiUrl()}/plantillas/importar`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    const detail = await res.text();
    // Parse error detail from FastAPI
    let errorMsg = detail;
    try {
      const parsed = JSON.parse(detail);
      if (parsed.detail) errorMsg = parsed.detail;
    } catch {
      // Keep raw response text if not JSON
    }
    throw new Error(errorMsg || `HTTP ${res.status}`);
  }
  return res.json() as Promise<ConfigPlantilla>;
}

export async function listFormularios(params?: {
  estudianteId?: string;
  estudianteIdentificacion?: string;
}): Promise<FormularioHistorico[]> {
  const qs = new URLSearchParams();
  if (params?.estudianteId) qs.set("estudiante_id", params.estudianteId);
  if (params?.estudianteIdentificacion) {
    qs.set("estudiante_identificacion", params.estudianteIdentificacion);
  }
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return request<FormularioHistorico[]>(`/formularios${suffix}`);
}

export async function saveFormulario(payload: {
  id?: string;
  version_plantilla?: string;
  estudiante_id?: string;
  estudiante_identificacion?: string;
  empresa?: string;
  horas?: number;
  datos_estudiante?: FormularioHistorico["datos_estudiante"];
  datos: InformePracticas;
  estado?: FormularioHistorico["estado"];
  creado_por?: string;
}): Promise<FormularioHistorico> {
  if (payload.id) {
    return request<FormularioHistorico>(`/formularios/${payload.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        datos: payload.datos,
        estado: payload.estado,
        empresa: payload.empresa,
        horas: payload.horas,
      }),
    });
  }
  return request<FormularioHistorico>("/formularios", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function deleteFormulario(id: string): Promise<void> {
  await request<void>(`/formularios/${id}`, { method: "DELETE" });
}

export async function exportExcel(payload: {
  version_plantilla?: string;
  datos: InformePracticas;
}): Promise<Blob> {
  const res = await fetch(`${getApiUrl()}/formularios/export/excel`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(await res.text());
  }
  return res.blob();
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function extraerPdfHistorico(file: File): Promise<{
  datos: Record<string, unknown>;
  datos_estudiante: {
    nombres: string;
    apellidos: string;
    cedula: string;
    carrera: string;
  };
  tipo_practica: string;
  horas: number;
  empresa: string;
  tutor_academico_epn: string;
  pdf_hash: string;
  pdf_base64: string;
}> {
  const formData = new FormData();
  formData.append("file", file);

  const res = await fetch(`${getApiUrl()}/formularios/extraer-pdf`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    let errorMsg = await res.text();
    try {
      const parsed = JSON.parse(errorMsg);
      if (parsed.detail) errorMsg = parsed.detail;
    } catch {}
    throw new Error(errorMsg || `HTTP ${res.status}`);
  }

  return res.json();
}

export async function subirPdfFirmado(formId: string, file: File): Promise<any> {
  const formData = new FormData();
  formData.append("file", file);

  const res = await fetch(`${getApiUrl()}/formularios/${formId}/subir-pdf-firmado`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    let errorMsg = await res.text();
    try {
      const parsed = JSON.parse(errorMsg);
      if (parsed.detail) errorMsg = parsed.detail;
    } catch {}
    throw new Error(errorMsg || `HTTP ${res.status}`);
  }

  return res.json();
}

export async function descargarPdfFirmado(formId: string, filename?: string): Promise<void> {
  const res = await fetch(`${getApiUrl()}/formularios/${formId}/descargar-pdf-firmado`);
  if (!res.ok) {
    let errorMsg = await res.text();
    try {
      const parsed = JSON.parse(errorMsg);
      if (parsed.detail) errorMsg = parsed.detail;
    } catch {}
    throw new Error(errorMsg || `HTTP ${res.status}`);
  }
  const blob = await res.blob();
  downloadBlob(blob, filename || `Informe_Oficial_Firmado_${formId}.pdf`);
}

export async function migrarHistoricoCompleto(params: {
  file: File;
  datos: Record<string, unknown>;
  cedula: string;
  nombres: string;
  apellidos: string;
  carrera?: string;
  empresa?: string;
  horas?: number;
  tutor_academico_epn?: string;
}): Promise<any> {
  const formData = new FormData();
  formData.append("file", params.file);
  formData.append("datos_json", JSON.stringify(params.datos));
  formData.append("estudiante_identificacion", params.cedula);
  formData.append("estudiante_nombres", params.nombres);
  formData.append("estudiante_apellidos", params.apellidos);
  formData.append("carrera", params.carrera || "");
  formData.append("empresa", params.empresa || "Entidad Receptora");
  formData.append("horas", String(params.horas || 0));
  if (params.tutor_academico_epn) {
    formData.append("tutor_academico_epn", params.tutor_academico_epn);
  }

  const res = await fetch(`${getApiUrl()}/formularios/migrar-historico`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    let errorMsg = await res.text();
    try {
      const parsed = JSON.parse(errorMsg);
      if (parsed.detail) errorMsg = parsed.detail;
    } catch {}
    throw new Error(errorMsg || `HTTP ${res.status}`);
  }

  return res.json();
}

interface CatalogoItem {
  codigo: string;
  titulo: string;
}

export interface RelacionInstitucionalCatalogos {
  convenios: CatalogoItem[];
  proyectos_investigacion: CatalogoItem[];
  proyectos_vinculacion: CatalogoItem[];
}

export async function fetchRelacionInstitucionalCatalogos(): Promise<RelacionInstitucionalCatalogos> {
  try {
    return await request<RelacionInstitucionalCatalogos>(
      "/catalogos/relacion-institucional"
    );
  } catch (err) {
    console.warn("[API] Fallback a catálogos locales para relación institucional:", err);
    return {
      convenios: [
        { codigo: "CONV-2026-001", titulo: "Tech Solutions S.A. - Convenio Marco de Cooperación" },
        { codigo: "CONV-2026-002", titulo: "Banco Pichincha C.A. - Convenio de Prácticas Preprofesionales" },
        { codigo: "CONV-2026-003", titulo: "Corporación Favorita C.A. - Convenio Interinstitucional" },
        { codigo: "CONV-2026-004", titulo: "EPMAPS - Empresa Pública Metropolitana de Agua Potable" },
        { codigo: "CONV-2026-005", titulo: "Kruger Corp - Convenio de Innovación y Desarrollo Tecnológico" },
      ],
      proyectos_investigacion: [
        { codigo: "PI-2025-001", titulo: "Investigación en Inteligencia Artificial y Machine Learning Aplicado a la Salud" },
        { codigo: "PI-2025-002", titulo: "Modelos de Ciberseguridad y Criptografía para Infraestructuras Críticas" },
        { codigo: "PI-2025-003", titulo: "Optimización Energética mediante Internet de las Cosas (IoT)" },
      ],
      proyectos_vinculacion: [
        { codigo: "PV-2025-001", titulo: "Transformación Digital y Alfabetización Tecnológica para Comunidades Rurales" },
        { codigo: "PV-2025-002", titulo: "Desarrollo de Sistemas Web para PyMEs de la Provincia de Pichincha" },
        { codigo: "PV-2025-003", titulo: "Plataforma de Gestión de Riesgos Ambientales en Sectores Vulnerables" },
      ],
    };
  }
}

export async function fetchAsignaturas(carrera?: string): Promise<string[]> {
  try {
    const qs = carrera ? `?carrera=${encodeURIComponent(carrera)}` : "";
    return await request<string[]>(`/catalogos/asignaturas${qs}`);
  } catch (err) {
    console.warn("[API] Fallback a asignaturas locales:", err);
    return [
      "Álgebra Lineal",
      "Cálculo en una Variable",
      "Mecánica Newtoniana",
      "Programación I",
      "Comunicación Oral y Escrita",
      "Ecuaciones Diferenciales Ordinarias",
      "Matemáticas Computacionales y Teoría de la Computación",
      "Fundamentos de Electrónica para Computación",
      "Programación II",
      "Análisis Socioeconómico y Político del Ecuador",
      "Probabilidad y Estadísticas Básicas",
      "Sistemas Operativos",
      "Arquitectura de Computadores",
      "Estructura de Datos y Algoritmos I",
      "Fundamentos de Redes y Conectividad",
      "Asignatura de Artes y Humanidades",
      "Ingeniería de Software y Requerimientos",
      "Compiladores y Lenguajes",
      "Fundamentos de Sistemas de Información",
      "Estructura de Datos y Algoritmos II",
      "Fundamentos de Bases de Datos",
      "Asignatura de Economía y Sociedad",
      "Gestión Organizacional",
      "Diseño de Software",
      "Computación Gráfica",
      "Inteligencia Artificial y Aprendizaje Automático",
      "Bases de Datos Distribuidas",
      "Prácticas de Servicio Comunitario",
      "Aplicaciones Web",
      "Metodologías Ágiles",
      "Construcción y Evolución de Software",
      "Tecnologías de Seguridad",
      "Calidad de Software",
      "Gestión de Procesos y Calidad",
      "Ingeniería Financiera",
      "Aplicaciones Móviles",
      "Interacción Humano Computador",
      "Usabilidad y Accesibilidad",
      "Business Intelligence",
      "Verificación y Validación de Software",
      "Automatización de Procesos",
      "Aplicaciones Web Avanzadas",
      "Desarrollo de Juegos Interactivos",
      "Auditoría Informática",
      "Profesionalismo en Informática",
      "Desarrollo de Software Seguro",
      "Diseño de Integración Curricular para Proyección al Mundo Complejo",
      "Sistemas Embebidos",
      "Gestión de Proyectos de Software",
      "Prácticas Laborales",
      "Trabajo de Integración Curricular / Examen Complexivo",
    ];
  }
}

// ─── Módulo Acta ─────────────────────────────────────────────────────────────

type KpiListItem = { nombre: string; count: number; pct: number };

export interface EstadisticasKpi {
  totalPracticantes: number;
  /** 7 KPIs Comisión (DeepSeek / DOCX) */
  listFormalizacion: KpiListItem[];
  listCobertura: KpiListItem[];
  listSostenibilidad: KpiListItem[];
  listTechStack: KpiListItem[];
  listEficacia: KpiListItem[];
  listEficiencia: KpiListItem[];
  listPartners: KpiListItem[];
  /** Top partners (Sección 3 convenios) */
  listConvenio: KpiListItem[];
  /** Legacy vacíos (compat) */
  listEmpresas?: KpiListItem[];
  listTutores?: KpiListItem[];
  listTipos?: KpiListItem[];
  listConval?: KpiListItem[];
  listTipoConval?: KpiListItem[];
  listGestion?: KpiListItem[];
  listPagadas?: KpiListItem[];
  listCarrera?: KpiListItem[];
  listEstado?: KpiListItem[];
  listOrigen?: KpiListItem[];
}

export async function fetchKpisComision(params?: {
  semestre?: string;
  modalidad?: string;
}): Promise<{ estadisticas_acta: EstadisticasKpi } & Record<string, unknown>> {
  const q = new URLSearchParams();
  if (params?.semestre && params.semestre !== "TODOS") q.set("semestre", params.semestre);
  if (params?.modalidad) q.set("modalidad", params.modalidad);
  const suffix = q.toString() ? `?${q.toString()}` : "";
  return request(`/secretaria/kpis-comision${suffix}`);
}

export interface AnalisisActaResponse {
  analisis: Record<string, string>;
  conclusion_general: string;
  recomendaciones: string;
}

export interface GenerarDocxPayload {
  graficas_seleccionadas: number[];
  estadisticas: EstadisticasKpi;
  analisis: Record<string, string>;
  campos_cabecera: Record<string, string>;
  periodo: string;
  conclusion_general: string;
  recomendaciones: string;
  creado_por?: string;
}

export async function generarAnalisisActa(payload: {
  graficas_seleccionadas: number[];
  estadisticas: EstadisticasKpi;
  api_key: string;
  periodo: string;
}): Promise<AnalisisActaResponse> {
  // DeepSeek realiza 3 llamadas encadenadas (análisis + conclusión + recomendaciones).
  // 180 segundos de margen para múltiples gráficas seleccionadas.
  return request<AnalisisActaResponse>("/acta/generar-analisis", {
    method: "POST",
    body: JSON.stringify(payload),
    timeoutMs: 180_000,
  });
}

export async function generarDocxActa(payload: GenerarDocxPayload): Promise<Blob> {
  const res = await fetch(`${getApiUrl()}/acta/generar-docx`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(detail || `HTTP ${res.status}`);
  }
  return res.blob();
}

export async function guardarActaEnHistorial(
  payload: GenerarDocxPayload
): Promise<{ status: string; acta: ActaHistorialItem }> {
  // La generación del DOCX con gráficas puede tardar varios segundos.
  return request<{ status: string; acta: ActaHistorialItem }>("/acta/guardar", {
    method: "POST",
    body: JSON.stringify(payload),
    timeoutMs: 60_000,
  });
}

export interface ActaHistorialItem {
  id_acta: string;
  periodo: string;
  nombre_archivo: string;
  coordinadora: string;
  secretaria: string;
  total_graficas: number;
  creado_por: string;
  fecha_creacion: string | null;
}

export async function fetchActasHistorial(): Promise<ActaHistorialItem[]> {
  return request<ActaHistorialItem[]>("/acta/historial");
}

export async function descargarActaHistorial(idActa: string, filename?: string): Promise<void> {
  const res = await fetch(`${getApiUrl()}/acta/historial/${idActa}/descargar`);
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(detail || `HTTP ${res.status}`);
  }
  const blob = await res.blob();
  downloadBlob(blob, filename || `Acta_Informe_${idActa}.docx`);
}

export async function eliminarActaHistorial(idActa: string): Promise<void> {
  await request<{ status: string; message: string }>(`/acta/historial/${idActa}`, {
    method: "DELETE",
  });
}
