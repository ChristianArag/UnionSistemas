"use client";

import { useState, useRef, useMemo } from "react";
import { useStudents, useAllFormularios } from "@/hooks/useFirestoreData";
import type { Usuario } from "@/types/user";
import { etiquetaEstado, colorTextoEstado } from "@/types/formulario";
import { useAuth } from "@/contexts/AuthContext";
import { studentAssignedToTutor } from "@/lib/tutorMatch";
import { toUpperCaseSafe } from "@/lib/textFormat";
import { FormPreviewView } from "@/components/excel/FormPreviewView";
import { FormEvaluateView } from "@/components/dashboard/TutorDashboard";
import type { FormDocument } from "@/types/formDocument";
import { extraerPdfHistorico, subirPdfFirmado, descargarPdfFirmado, migrarHistoricoCompleto, deleteFormulario } from "@/lib/api";
import { PdfStatusBanner } from "@/components/ui/PdfStatusBanner";
import { Icon } from "@/components/ui/Icons";
import { ColumnLabel } from "@/components/ui/Tooltip";

interface ConsultarEstudiantesTabProps {
  isActive: boolean;
}

function formatDate(val?: any) {
  if (!val) return "—";
  try {
    if (typeof val === "object" && val !== null && "toDate" in val && typeof val.toDate === "function") {
      return val.toDate().toLocaleDateString("es-EC", {
        day: "2-digit", month: "2-digit", year: "numeric",
      });
    }
    if (typeof val === "object" && val !== null && "seconds" in val) {
      return new Date((val as any).seconds * 1000).toLocaleDateString("es-EC", {
        day: "2-digit", month: "2-digit", year: "numeric",
      });
    }
    const d = new Date(val);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("es-EC", {
      day: "2-digit", month: "2-digit", year: "numeric",
    });
  } catch { return "—"; }
}

function extractTipoPractica(f: any): "SERVICIO COMUNITARIO" | "PRACTICAS LABORALES" {
  const datos = f?.datos;
  const tipoRaw = String(
    f?.tipo_practica ??
    f?.tipoPractica ??
    f?.datos_estudiante?.tipo_practica ??
    datos?.fase_1_registro_estudiante?.informacion_practicas?.tipo_practica ??
    datos?.fase_1_registro_estudiante?.informacion_practicas?.tipo_practica_preprofesional ??
    datos?.informacion_practicas?.tipo_practica ??
    ""
  ).toUpperCase();

  if (tipoRaw.includes("COMUNITARIO") || tipoRaw.includes("SERVICIO")) {
    return "SERVICIO COMUNITARIO";
  }
  return "PRACTICAS LABORALES";
}

const CARRERA_MAP: Array<{ keywords: string[]; canonical: string }> = [
  {
    keywords: ["ciencia de datos", "inteligencia artificial", "datos e inteligencia", "data science", "ia"],
    canonical: "(RRA20) Ciencia de Datos e Inteligencia Artificial",
  },
  {
    keywords: ["computacion", "computation", "ciencias de la computacion", "ciencia de la computacion"],
    canonical: "(RRA20) Computación",
  },
  {
    keywords: ["software"],
    canonical: "(RRA20) Software",
  },
  {
    keywords: ["electricidad", "electrica", "electrical"],
    canonical: "(RRA20) Electricidad",
  },
];

function normalizeCarrera(raw: string): string {
  if (!raw) return raw;
  const c = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  for (const { keywords, canonical } of CARRERA_MAP) {
    if (keywords.some((kw) => c.includes(kw))) return canonical;
  }
  return raw;
}

function getFormHours(f: any): number {
  if (typeof f?.horas === "number" && f.horas > 0) return f.horas;
  if (typeof f?.horas === "string" && !isNaN(Number(f.horas)) && Number(f.horas) > 0) {
    return Number(f.horas);
  }
  const h1 = Number(f?.datos?.fase_2_entidad_receptora?.actividades_realizadas?.numero_total_horas_practicas);
  if (!isNaN(h1) && h1 > 0) return h1;
  const h2 = Number(f?.datos?.fase_1_registro_estudiante?.informacion_practicas?.numero_horas);
  if (!isNaN(h2) && h2 > 0) return h2;
  const h3 = Number(f?.datos?.informacion_practicas?.numero_horas);
  if (!isNaN(h3) && h3 > 0) return h3;
  return 0;
}

function extractEmpresaName(f: any): string {
  const candidates = [
    f?.empresa,
    f?.datos?.fase_1_registro_estudiante?.informacion_practicas?.entidad_receptora,
    f?.datos?.fase_2_entidad_receptora?.datos_generales?.nombre_entidad_receptora,
    f?.datos?.informacion_practicas?.entidad_receptora,
    f?.datos_estudiante?.empresa,
    f?.datos?.metadatos_formulario?.empresa,
  ];

  for (const c of candidates) {
    if (typeof c === "string" && c.trim()) {
      const clean = c.trim();
      const upper = clean.toUpperCase();
      if (upper === "RUC:" || upper === "RUC" || upper === "RUC: -" || upper === "RUC:") continue;

      if (upper.startsWith("RUC:")) {
        const withoutRuc = clean.replace(/^RUC:\s*[\d-]*\s*-?\s*/i, "").trim();
        if (withoutRuc) return withoutRuc;
        continue;
      }
      return clean;
    }
  }

  return "Sin entidad receptora";
}

export function ConsultarEstudiantesTab({ isActive }: ConsultarEstudiantesTabProps) {
  const { user } = useAuth();
  const { students, loading: studentsLoading } = useStudents();
  const { forms, loading: formsLoading, refetch: refetchForms } = useAllFormularios();
  
  const [query, setQuery] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [selectedForm, setSelectedForm] = useState<FormDocument | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Estados para Carga Histórica PDF (Revisión Online Directa)
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [historicalPdfFile, setHistoricalPdfFile] = useState<File | null>(null);

  // Estados para Carga de PDF Firmado
  const signedPdfFileInputRef = useRef<HTMLInputElement>(null);
  const [targetFormIdForSignedPdf, setTargetFormIdForSignedPdf] = useState<string | null>(null);
  const [uploadingSignedPdf, setUploadingSignedPdf] = useState(false);

  const handleSignedPdfChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !targetFormIdForSignedPdf) return;

    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setUploadError("El archivo subido debe tener formato PDF (.pdf).");
      if (signedPdfFileInputRef.current) signedPdfFileInputRef.current.value = "";
      return;
    }

    setUploadingSignedPdf(true);
    setUploadError(null);
    setUploadSuccess(null);

    try {
      await subirPdfFirmado(targetFormIdForSignedPdf, file);
      setUploadSuccess("PDF firmado subido exitosamente. El estado del informe cambió a FINALIZADO.");
      refetchForms();
      setTimeout(() => setUploadSuccess(null), 6000);
    } catch (err: any) {
      console.error("[SubirPdfFirmado] Error:", err);
      setUploadError(err.message || "Error al subir el PDF firmado.");
    } finally {
      setUploadingSignedPdf(false);
      setTargetFormIdForSignedPdf(null);
      if (signedPdfFileInputRef.current) signedPdfFileInputRef.current.value = "";
    }
  };

  const loading = studentsLoading || formsLoading;

  // Combinar estudiantes registrados con estudiantes procedentes de cargas históricas PDF.
  // Deduplicar por uid/cédula/email para no listar dos veces al mismo estudiante
  // (p. ej. clave por cédula + otra por estudiante_id=est-001).
  const allStudentsCombined = useMemo(() => {
    const list: Usuario[] = [];
    const aliasIndex = new Map<string, number>();

    const personAliases = (s: Pick<Usuario, "uid" | "cedula" | "email">) =>
      [s.uid, s.cedula, s.email]
        .map((k) => (k || "").toLowerCase().trim())
        .filter(Boolean);

    const upsertStudent = (incoming: Usuario) => {
      const aliases = personAliases(incoming);
      if (aliases.length === 0) return;

      let idx = -1;
      for (const a of aliases) {
        const found = aliasIndex.get(a);
        if (found !== undefined) {
          idx = found;
          break;
        }
      }

      if (idx >= 0) {
        const prev = list[idx];
        const merged: Usuario = {
          ...prev,
          ...incoming,
          uid: incoming.uid || prev.uid,
          cedula: incoming.cedula || prev.cedula,
          email: incoming.email || prev.email,
          nombres: incoming.nombres || prev.nombres,
          apellidos: incoming.apellidos || prev.apellidos,
          carrera: incoming.carrera || prev.carrera,
          tutor_academico: incoming.tutor_academico || prev.tutor_academico,
          rol: incoming.rol || prev.rol,
        };
        list[idx] = merged;
        for (const a of personAliases(merged)) aliasIndex.set(a, idx);
        return;
      }

      idx = list.length;
      list.push(incoming);
      for (const a of aliases) aliasIndex.set(a, idx);
    };

    for (const s of students) {
      upsertStudent(s);
    }

    for (const f of forms) {
      const fDatos = (f.datos || {}) as any;
      const datosPrac: any =
        fDatos?.fase_1_registro_estudiante?.datos_practicante ||
        fDatos?.datos_estudiante ||
        {};
      const cedula =
        f.datos_estudiante?.cedula ||
        f.estudiante_identificacion ||
        datosPrac.numero_identificacion ||
        datosPrac.cedula ||
        "";
      const uid = f.estudiante_id || "";

      if (!cedula && !uid) continue;

      let nombres = f.datos_estudiante?.nombres || "";
      let apellidos = f.datos_estudiante?.apellidos || "";
      if (!nombres && datosPrac.nombres_apellidos) {
        nombres = datosPrac.nombres_apellidos;
      }
      if (!nombres && datosPrac.nombres) {
        nombres = datosPrac.nombres;
      }
      if (!apellidos && datosPrac.apellidos) {
        apellidos = datosPrac.apellidos;
      }

      const carrera = normalizeCarrera(
        f.datos_estudiante?.carrera ||
        fDatos?.metadatos_formulario?.carrera ||
        datosPrac.carrera ||
        ""
      );

      upsertStudent({
        uid: uid || `hist_${cedula}`,
        email: `${cedula || uid || "hist"}@epn.edu.ec`,
        cedula: cedula,
        nombres:
          nombres ||
          (f.estudiante_identificacion ? "Estudiante Histórico" : "—"),
        apellidos: apellidos || "",
        carrera: carrera,
        rol: "estudiante",
      } as Usuario);
    }

    // ── Segunda pasada: fusión por nombre normalizado ──────────────────────
    // Si dos entradas tienen el mismo (apellidos normalizado + primer nombre normalizado),
    // se consideran la misma persona aunque tengan cédulas distintas (p. ej. typo).
    const normStr = (s: string) =>
      (s || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim();

    const makeNameKey = (ap: string, nom: string): string => {
      const normAp = normStr(ap);
      const normNom = normStr(nom);
      // Si el campo nombres contiene los apellidos al principio (nombre completo en un solo campo),
      // se elimina ese prefijo para quedarse solo con los nombres propios.
      const effectiveNom = normNom.startsWith(normAp)
        ? normNom.slice(normAp.length).trim()
        : normNom;
      // Clave: primer apellido + primer nombre propio (reduce falsos negativos por datos mal formateados)
      const firstAp = normAp.split(" ")[0] || "";
      const firstNom = effectiveNom.split(" ")[0] || "";
      if (!firstAp || !firstNom) return "";
      return `${firstAp}::${firstNom}`;
    };

    const nameIndex = new Map<string, number>();
    const finalList: (Usuario & { _aliasUids: string[]; _aliasCedulas: string[] })[] = [];

    for (const s of list) {
      const key = makeNameKey(s.apellidos || "", s.nombres || "");
      if (key && nameIndex.has(key)) {
        const idx = nameIndex.get(key)!;
        const prev = finalList[idx];
        // Acumular alias sin duplicados
        const uids = prev._aliasUids;
        const ceds = prev._aliasCedulas;
        if (s.uid && !uids.includes(s.uid)) uids.push(s.uid);
        if (s.cedula && !ceds.includes(s.cedula)) ceds.push(s.cedula);
        // Completar datos faltantes con la entrada nueva
        finalList[idx] = {
          ...prev,
          uid: prev.uid || s.uid,
          cedula: prev.cedula || s.cedula,
          nombres: prev.nombres || s.nombres,
          apellidos: prev.apellidos || s.apellidos,
          carrera: prev.carrera || s.carrera,
          tutor_academico: prev.tutor_academico || s.tutor_academico,
          _aliasUids: uids,
          _aliasCedulas: ceds,
        };
      } else {
        const idx = finalList.length;
        finalList.push({
          ...s,
          _aliasUids: [s.uid].filter(Boolean) as string[],
          _aliasCedulas: [s.cedula].filter(Boolean) as string[],
        });
        if (key) nameIndex.set(key, idx);
      }
    }

    return finalList;
  }, [students, forms]);

  // Filtrar estudiantes asignados si el rol es tutor
  const tutorStudents = allStudentsCombined.filter((s) => {
    if (!user || user.rol !== "tutor") return true;
    return studentAssignedToTutor(s.tutor_academico, user);
  });

  const filteredStudents = query.trim()
    ? tutorStudents.filter((s) => {
        const lower = query.toLowerCase();
        const nombre = `${s.nombres ?? ""} ${s.apellidos ?? ""}`.toLowerCase();
        const aliasCedulas: string[] = (s as any)._aliasCedulas ?? [s.cedula].filter(Boolean);
        return (
          nombre.includes(lower) ||
          aliasCedulas.some((c) => c.includes(lower)) ||
          (s.cedula ?? "").includes(lower) ||
          normalizeCarrera(s.carrera ?? "").toLowerCase().includes(lower)
        );
      })
    : tutorStudents;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validar formato PDF estricto (.pdf y MIME application/pdf)
    const isPdfExtension = file.name.toLowerCase().endsWith(".pdf");
    const isPdfMime = !file.type || file.type === "application/pdf";
    if (!isPdfExtension || !isPdfMime) {
      setUploadError("Únicamente se permiten archivos en formato PDF (.pdf).");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setUploadingPdf(true);
    setUploadError(null);

    try {
      const result = await extraerPdfHistorico(file);

      // Verificar duplicados por PDF Hash SHA-256 (revisando en la raíz y en datos)
      const isDuplicate = forms.some((f: any) => {
        const existingHash = f.pdf_hash || f.datos?.pdf_hash || f.datos?._pdf_hash;
        return existingHash && result.pdf_hash && existingHash === result.pdf_hash;
      });

      if (isDuplicate) {
        setUploadError("⚠️ Este archivo PDF ya fue registrado previamente en el sistema (Hash SHA-256 idéntico detectado). No se permite subir el mismo documento más de 1 vez.");
        setUploadingPdf(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
        return;
      }

      // Buscar si el estudiante ya existe en el sistema
      const studentCedula = result.datos_estudiante?.cedula?.trim();
      const matched = students.find((s) => s.cedula === studentCedula);

      const draftFormDoc: any = {
        id: `draft_hist_${Date.now()}`,
        version_plantilla: "F_AA_119_v4",
        estado: "aprobado",
        estudiante_id: matched?.uid || `hist_${studentCedula || "generico"}`,
        estudiante_identificacion: studentCedula || matched?.cedula || "",
        empresa: result.empresa || "Entidad Receptora",
        horas: result.horas || 0,
        datos_estudiante: {
          nombres: result.datos_estudiante?.nombres || matched?.nombres || "",
          apellidos: result.datos_estudiante?.apellidos || matched?.apellidos || "",
          cedula: studentCedula || matched?.cedula || "",
          carrera: result.datos_estudiante?.carrera || matched?.carrera || "",
        },
        datos: result.datos || {},
        creado_por: "Secretaría (Borrador Histórico PDF)",
        isHistoricalDraft: true,
        tutor_academico_epn: result.tutor_academico_epn || "",
      };

      setHistoricalPdfFile(file);
      setSelectedForm(draftFormDoc);
    } catch (err: any) {
      console.error("[CargaHistóricaPDF] Error:", err);
      setUploadError(err.message || "Error al procesar el archivo PDF.");
    } finally {
      setUploadingPdf(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSaveHistoricalDraft = async (updatedDatos: Record<string, unknown>) => {
    if (!historicalPdfFile || !selectedForm) return;

    const fDatos = updatedDatos as any;
    const datosPrac = fDatos?.fase_1_registro_estudiante?.datos_practicante || {};
    const cedula = selectedForm.datos_estudiante?.cedula || datosPrac.numero_identificacion || selectedForm.estudiante_identificacion || "";
    const nombres = selectedForm.datos_estudiante?.nombres || datosPrac.nombres || "";
    const apellidos = selectedForm.datos_estudiante?.apellidos || datosPrac.apellidos || "";
    const carrera = selectedForm.datos_estudiante?.carrera || fDatos?.metadatos_formulario?.carrera || "";
    const empresa = extractEmpresaName({ datos: updatedDatos, empresa: selectedForm.empresa });
    const horas = getFormHours({ datos: updatedDatos, horas: selectedForm.horas });
    const tutor_epn = (selectedForm as any).tutor_academico_epn || null;

    setUploadingPdf(true);
    setUploadError(null);

    try {
      await migrarHistoricoCompleto({
        file: historicalPdfFile,
        datos: updatedDatos,
        cedula,
        nombres,
        apellidos,
        carrera,
        empresa,
        horas,
        tutor_academico_epn: tutor_epn,
      });

      setUploadSuccess(`✓ Informe histórico de ${nombres} ${apellidos} migrado exitosamente como FINALIZADO.`);
      refetchForms();
      setSelectedForm(null);
      setHistoricalPdfFile(null);
      setTimeout(() => setUploadSuccess(null), 6000);
    } catch (err: any) {
      console.error("[MigrarHistoricoCompleto] Error:", err);
      setUploadError(err.message || "Error al migrar el informe histórico.");
    } finally {
      setUploadingPdf(false);
    }
  };

  // Estados y Hooks de la Grilla de Estudiantes (Deben estar arriba antes de cualquier return)
  type HistoricoSortField =
    | "tramite"
    | "pendientes"
    | "cedula"
    | "apellidos"
    | "nombres"
    | "fecha"
    | "carrera"
    | "horasProfe"
    | "horasComuni";

  const [sortField, setSortField] = useState<HistoricoSortField>("fecha");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  const handleSort = (field: HistoricoSortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortOrder("desc");
    }
  };

  const processedStudents = useMemo(() => {
    const list = filteredStudents.map((s) => {
      const aliasUids: string[] = (s as any)._aliasUids ?? [s.uid].filter(Boolean);
      const aliasCedulas: string[] = (s as any)._aliasCedulas ?? [s.cedula].filter(Boolean);

      const sForms = forms.filter((f) => {
        const isOwner =
          aliasUids.some((uid) => uid && f.estudiante_id === uid) ||
          aliasCedulas.some(
            (ced) => ced && (f.estudiante_identificacion === ced || f.datos_estudiante?.cedula === ced)
          );
        if (!isOwner) return false;
        if (user?.rol === "tutor") return true;
        return f.estado === "aprobado" || f.estado === "aprobado_para_firmar" || f.estado === "finalizado";
      });

      const approvedForms = sForms.filter(
        (f) => f.estado === "aprobado" || f.estado === "aprobado_para_firmar" || f.estado === "finalizado"
      );

      const pendientesFirmas = sForms.filter((f) => {
        const st = f.estado;
        const isAppr = st === "aprobado" || st === "aprobado_para_firmar";
        const hasFirmado = !!(f.datos as any)?.documento_firmado;
        return isAppr && !hasFirmado;
      }).length;

      const horasComunitarias = approvedForms
        .filter((f) => extractTipoPractica(f) === "SERVICIO COMUNITARIO")
        .reduce((acc, f) => acc + getFormHours(f), 0);

      const horasLaborales = approvedForms
        .filter((f) => extractTipoPractica(f) !== "SERVICIO COMUNITARIO")
        .reduce((acc, f) => acc + getFormHours(f), 0);

      let maxTs = 0;
      let latestIso: string | null = null;
      for (const f of sForms) {
        const dateVal = f.actualizado_en || f.creado_en;
        if (!dateVal) continue;
        let ts = 0;
        let iso: string | null = null;
        if (typeof dateVal === "object" && dateVal !== null && "seconds" in dateVal) {
          ts = (dateVal as any).seconds * 1000;
          iso = new Date(ts).toISOString();
        } else if (typeof dateVal === "object" && dateVal !== null && "toDate" in dateVal) {
          const d = (dateVal as any).toDate();
          ts = d.getTime();
          iso = d.toISOString();
        } else if (typeof dateVal === "string") {
          ts = new Date(dateVal).getTime();
          iso = dateVal;
        }
        if (ts > maxTs) {
          maxTs = ts;
          latestIso = iso;
        }
      }

      return {
        student: s,
        sForms,
        totalTramites: sForms.length,
        pendientesFirmas,
        horasComunitarias,
        horasLaborales,
        latestDateStr: formatDate(latestIso),
        latestTs: maxTs,
      };
    });

    return [...list].sort((a, b) => {
      let valA: string | number = "";
      let valB: string | number = "";

      switch (sortField) {
        case "tramite":
          valA = a.totalTramites;
          valB = b.totalTramites;
          break;
        case "pendientes":
          valA = a.pendientesFirmas;
          valB = b.pendientesFirmas;
          break;
        case "cedula":
          valA = (a.student.cedula || "").toLowerCase();
          valB = (b.student.cedula || "").toLowerCase();
          break;
        case "apellidos":
          valA = (a.student.apellidos || "").toLowerCase();
          valB = (b.student.apellidos || "").toLowerCase();
          break;
        case "nombres":
          valA = (a.student.nombres || "").toLowerCase();
          valB = (b.student.nombres || "").toLowerCase();
          break;
        case "fecha":
          valA = a.latestTs;
          valB = b.latestTs;
          break;
        case "carrera":
          valA = (a.student.carrera || "").toLowerCase();
          valB = (b.student.carrera || "").toLowerCase();
          break;
        case "horasProfe":
          valA = a.horasLaborales;
          valB = b.horasLaborales;
          break;
        case "horasComuni":
          valA = a.horasComunitarias;
          valB = b.horasComunitarias;
          break;
      }

      if (valA < valB) return sortOrder === "asc" ? -1 : 1;
      if (valA > valB) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });
  }, [filteredStudents, forms, user, sortField, sortOrder]);

  const renderSortIndicator = (field: HistoricoSortField) => {
    if (sortField !== field) return <span className="ml-1 opacity-40"><Icon.ChevronDown size={9} /></span>;
    return <span className="ml-1">{sortOrder === "asc" ? <Icon.ChevronUp size={9} /> : <Icon.ChevronDown size={9} />}</span>;
  };

  // 1. Si hay un informe seleccionado para ver (o borrador histórico para revisar online)
  if (selectedForm) {
    const isHistDraft = !!(selectedForm as any).isHistoricalDraft;

    return (
      <section id="consult-tab" className={`tab-panel flex flex-col ${isActive ? "active" : ""}`}>
        {user?.rol === "tutor" && !isHistDraft ? (
          <FormEvaluateView
            form={selectedForm}
            onBack={() => {
              setSelectedForm(null);
              setHistoricalPdfFile(null);
            }}
          />
        ) : (
          <FormPreviewView
            form={selectedForm}
            onBack={() => {
              setSelectedForm(null);
              setHistoricalPdfFile(null);
            }}
            readOnly={!isHistDraft && user?.rol !== "secretaria"}
            onSaveData={isHistDraft ? handleSaveHistoricalDraft : undefined}
          />
        )}
      </section>
    );
  }

  // 2. Vista de Detalle de Estudiante Seleccionado
  if (selectedStudentId) {
    const student = allStudentsCombined.find(
      (s) =>
        (s.uid && s.uid.toLowerCase() === selectedStudentId.toLowerCase()) ||
        (s.cedula && s.cedula.toLowerCase() === selectedStudentId.toLowerCase()) ||
        (s.email && s.email.toLowerCase() === selectedStudentId.toLowerCase())
    );
    
    // El Tutor puede ver todos los informes del estudiante.
    // La Secretaría, desde "Consultar Estudiantes", únicamente visualiza informes APROBADOS (histórico oficial).
    const studentAliasUids: string[] = (student as any)?._aliasUids ?? [student?.uid, selectedStudentId].filter(Boolean) as string[];
    const studentAliasCedulas: string[] = (student as any)?._aliasCedulas ?? [student?.cedula, selectedStudentId].filter(Boolean) as string[];

    const studentForms = forms.filter((f: any) => {
      const formUid = f.estudiante_id;
      const formCedula = f.estudiante_identificacion || f.datos_estudiante?.cedula;

      const isOwner =
        studentAliasUids.some((uid) => uid && formUid === uid) ||
        studentAliasCedulas.some((ced) => ced && (formCedula === ced));

      if (!isOwner) return false;
      if (user?.rol === "tutor") return true;
      return f.estado === "aprobado" || f.estado === "aprobado_para_firmar" || f.estado === "finalizado";
    });

    // Las horas acumuladas SOLO se calculan a partir de los informes aprobados/finalizados
    const approvedForms = studentForms.filter(f => f.estado === "aprobado" || f.estado === "aprobado_para_firmar" || f.estado === "finalizado");

    const horasComunitarias = approvedForms
      .filter((f) => extractTipoPractica(f) === "SERVICIO COMUNITARIO")
      .reduce((acc, f) => acc + getFormHours(f), 0);

    const horasLaborales = approvedForms
      .filter((f) => extractTipoPractica(f) !== "SERVICIO COMUNITARIO")
      .reduce((acc, f) => acc + getFormHours(f), 0);

    const firstForm = studentForms[0];
    const fDatos = (firstForm?.datos || {}) as any;
    const datosPrac: any = fDatos?.fase_1_registro_estudiante?.datos_practicante || fDatos?.datos_estudiante || {};
    const fallbackNombres = firstForm?.datos_estudiante?.nombres || datosPrac.nombres_apellidos || datosPrac.nombres || "";
    const fallbackApellidos = firstForm?.datos_estudiante?.apellidos || datosPrac.apellidos || "";
    const fallbackCedula = student?.cedula || firstForm?.datos_estudiante?.cedula || firstForm?.estudiante_identificacion || datosPrac.numero_identificacion || datosPrac.cedula || "—";
    const fallbackCarrera = student?.carrera || firstForm?.datos_estudiante?.carrera || fDatos?.metadatos_formulario?.carrera || datosPrac.carrera || "—";

    const rawFullName = student
      ? `${student.nombres ?? ""} ${student.apellidos ?? ""}`.trim()
      : `${fallbackNombres} ${fallbackApellidos}`.trim();

    const studentName = toUpperCaseSafe(rawFullName || selectedStudentId);

    return (
      <section id="consult-tab" className={`tab-panel flex flex-col space-y-6 ${isActive ? "active" : ""}`}>
        {/* Input oculto para carga de PDF firmado */}
        <input
          type="file"
          ref={signedPdfFileInputRef}
          accept=".pdf,application/pdf"
          onChange={handleSignedPdfChange}
          className="hidden"
        />

        {(uploadingSignedPdf || uploadingPdf) && (
          <PdfStatusBanner
            kind="loading"
            title={uploadingSignedPdf ? "Subiendo PDF firmado…" : "Procesando PDF…"}
            message={
              uploadingSignedPdf
                ? "Registrando el documento firmado en el expediente del estudiante."
                : "Extrayendo datos del informe histórico. Por favor espere."
            }
          />
        )}

        {uploadError && (
          <PdfStatusBanner
            kind="error"
            title="Error al subir PDF"
            message={uploadError}
            onClose={() => setUploadError(null)}
          />
        )}

        {uploadSuccess && (
          <PdfStatusBanner
            kind="success"
            title="Operación completada"
            message={uploadSuccess}
            onClose={() => setUploadSuccess(null)}
          />
        )}

        {/* Encabezado Detalle */}
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <div>
            <button
              type="button"
              onClick={() => setSelectedStudentId(null)}
              className="text-xs font-semibold text-[#0F2C59] hover:underline mb-1 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Icon.ArrowLeft size={13} /> Volver al Listado
            </button>
            <h2 className="text-xl font-bold text-slate-900">{studentName}</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Cédula: {fallbackCedula} · Carrera: {fallbackCarrera}
            </p>
          </div>
        </div>

        {/* Tarjetas de Horas Separadas (Solo Aprobadas) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-xl border border-slate-200 border-l-4 border-l-[#0F766E] bg-white p-5 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#0F766E]/20 bg-[#F0FDFA] text-[#115E59]">
                <Icon.Handshake size={19} strokeWidth={1.75} />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.05em] text-slate-600">
                  Servicio Comunitario (Aprobadas)
                </div>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="font-mono text-2xl font-bold tabular-nums text-[#115E59]">{horasComunitarias}</span>
                  <span className="font-mono text-xs font-semibold text-slate-500">/ 96 hrs</span>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 border-l-4 border-l-[#0F2C59] bg-white p-5 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#0F2C59]/15 bg-[#EEF2F8] text-[#0F2C59]">
                <Icon.Briefcase size={19} strokeWidth={1.75} />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.05em] text-slate-600">
                  Prácticas Laborales (Aprobadas)
                </div>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="font-mono text-2xl font-bold tabular-nums text-[#0F2C59]">{horasLaborales}</span>
                  <span className="font-mono text-xs font-semibold text-slate-500">/ 240 hrs</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Grilla / Tabla Resumen de Informes del Estudiante */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Icon.Clipboard size={16} />
              <span>Resumen de Informes ({studentForms.length})</span>
            </h3>
          </div>

          {studentForms.length === 0 ? (
            <div className="p-8 rounded-xl border border-dashed border-slate-300 text-center text-xs text-slate-500 bg-slate-50">
              No existen informes registrados para este estudiante.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-300 shadow-sm custom-scrollbar">
              <table className="w-full border-collapse text-left text-xs font-sans">
                <thead>
                  <tr className="bg-[#0F2C59] text-white">
                    <th className="border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider text-center">
                      <ColumnLabel name="N°" fullName="Número" />
                    </th>
                    <th className="border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider">
                      <ColumnLabel name="Entidad Receptora (Empresa)" />
                    </th>
                    <th className="border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider">
                      <ColumnLabel name="Tipo de Práctica" />
                    </th>
                    <th className="border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider text-center">
                      <ColumnLabel name="Horas" />
                    </th>
                    <th className="border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider">
                      <ColumnLabel name="Fecha Registro" fullName="Fecha de Registro" />
                    </th>
                    <th className="border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider text-center">
                      <ColumnLabel name="Origen" />
                    </th>
                    <th className="border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider text-center">
                      <ColumnLabel name="Estado" />
                    </th>
                    <th className="border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider text-center">
                      <ColumnLabel name="Acciones" />
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {studentForms.map((r, idx) => {
                    const isEven = idx % 2 === 0;
                    const tipo = extractTipoPractica(r);
                    const isComunitario = tipo === "SERVICIO COMUNITARIO";
                    const horas = getFormHours(r);
                    const isMigrado =
                      r.migrado === 1 ||
                      (r as any).migrado === 1 ||
                      Boolean(r.migrado_detalle) ||
                      (r.datos as any)?.origen_carga === "historico_pdf" ||
                      (r.datos as any)?.origen_carga === "migracion_excel_matriz" ||
                      (r.datos as any)?.origen_carga === "migracion_excel_2025B" ||
                      (r as any).origen_carga === "historico_pdf" ||
                      (typeof r.id === "string" && (r.id.startsWith("FORM-") || r.id.startsWith("MATRIZ-") || r.id.startsWith("hist_")));

                    return (
                      <tr
                        key={r.id || `form_${idx}`}
                        className={`transition-colors hover:bg-sky-100/70 ${
                          isEven ? "bg-[#EAF2FC]/70" : "bg-white"
                        }`}
                      >
                        {/* Index */}
                        <td className="whitespace-nowrap border border-slate-300 px-3 py-2 text-center font-mono font-semibold text-slate-700">
                          {idx + 1}
                        </td>

                        {/* Empresa */}
                        <td className="border border-slate-300 px-3 py-2 font-semibold text-slate-900">
                          {extractEmpresaName(r)}
                        </td>

                        {/* Tipo de Práctica */}
                        <td className="whitespace-nowrap border border-slate-300 px-3 py-2">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                              isComunitario
                                ? "border-[#0F766E]/25 bg-[#F0FDFA] text-[#115E59]"
                                : "border-[#0F2C59]/20 bg-[#EEF2F8] text-[#0F2C59]"
                            }`}
                          >
                            {isComunitario ? (
                              <Icon.Handshake size={13} strokeWidth={1.75} />
                            ) : (
                              <Icon.Briefcase size={13} strokeWidth={1.75} />
                            )}
                            <span>{tipo}</span>
                          </span>
                        </td>

                        {/* Horas */}
                        <td className="whitespace-nowrap border border-slate-300 px-3 py-2 text-center font-mono font-bold text-slate-900">
                          {horas} hrs
                        </td>

                        {/* Fecha */}
                        <td className="whitespace-nowrap border border-slate-300 px-3 py-2 text-slate-600">
                          {formatDate(r.creado_en)}
                        </td>

                        {/* Origen */}
                        <td className="whitespace-nowrap border border-slate-300 px-3 py-2 text-center">
                          {isMigrado ? (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-purple-700">
                              <Icon.FileSignature size={13} /> MIGRADO
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600">
                              <Icon.CheckCircle size={13} /> Sistema Web
                            </span>
                          )}
                        </td>

                        {/* Estado */}
                        <td className="whitespace-nowrap border border-slate-300 px-3 py-2 text-center">
                          <span className={`text-xs font-bold uppercase tracking-wider ${colorTextoEstado(r.estado)}`}>
                            {etiquetaEstado(r.estado)}
                          </span>
                        </td>

                        {/* Acciones */}
                        <td className="whitespace-nowrap border border-slate-300 px-2 py-1.5 text-center">
                          {(() => {
                            const hasSignedPdf = r.estado === "finalizado" || !!(r.datos as any)?.documento_firmado || !!(r.datos as any)?.pdf_base64 || !!(r as any).pdf_base64;

                            return (
                              <div className="flex items-center justify-center gap-3">
                                {/* Botón 1: Subir PDF Firmado (Secretaría) */}
                                {user?.rol === "secretaria" && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setTargetFormIdForSignedPdf(r.id || "");
                                      signedPdfFileInputRef.current?.click();
                                    }}
                                    disabled={uploadingSignedPdf && targetFormIdForSignedPdf === r.id}
                                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 hover:text-amber-800 hover:underline cursor-pointer disabled:opacity-50 transition-colors"
                                    title="Subir PDF escaneado con firmas oficiales"
                                  >
                                    {uploadingSignedPdf && targetFormIdForSignedPdf === r.id ? (
                                      <>
                                        <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-amber-600 border-t-transparent" />
                                        <span>Subiendo...</span>
                                      </>
                                    ) : (
                                      <>
                                        <Icon.Upload size={14} />
                                        <span>Subir PDF Firmado</span>
                                      </>
                                    )}
                                  </button>
                                )}

                                {/* Botón 2: Descargar PDF Firmado (Dinámicamente habilitado al subir) */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (hasSignedPdf) {
                                      descargarPdfFirmado(r.id || "", `Informe_Oficial_Firmado_${r.estudiante_identificacion || "EPN"}.pdf`);
                                    }
                                  }}
                                  disabled={!hasSignedPdf}
                                  className={`inline-flex items-center gap-1.5 text-xs font-semibold transition-colors ${
                                    hasSignedPdf
                                      ? "text-emerald-600 hover:text-emerald-800 hover:underline cursor-pointer"
                                      : "text-slate-400 cursor-not-allowed opacity-60"
                                  }`}
                                  title={hasSignedPdf ? "Descargar PDF Oficial Firmado" : "Aún no se ha subido un PDF firmado para este informe"}
                                >
                                  <Icon.FileSignature size={14} />
                                  <span>Descargar PDF Firmado</span>
                                </button>

                                {/* Botón 3: Eliminar (Exclusivo para informes de origen MIGRADO) */}
                                {isMigrado && (
                                  <button
                                    type="button"
                                    disabled={deletingId === r.id}
                                    onClick={async () => {
                                      if (!r.id) return;
                                      const empresaNombre = extractEmpresaName(r);
                                      const confirmDelete = window.confirm(
                                        `¿Está seguro de que desea eliminar este informe MIGRADO (${empresaNombre})? Esta acción se registrará en la base de datos.`
                                      );
                                      if (!confirmDelete) return;

                                      setDeletingId(r.id);
                                      setUploadError(null);
                                      try {
                                        await deleteFormulario(r.id);
                                        setUploadSuccess("✓ Informe migrado eliminado correctamente de la base de datos.");
                                        refetchForms();
                                        setTimeout(() => setUploadSuccess(null), 5000);
                                      } catch (err: any) {
                                        console.error("[EliminarMigrado] Error:", err);
                                        setUploadError(err.message || "Error al eliminar el informe migrado.");
                                      } finally {
                                        setDeletingId(null);
                                      }
                                    }}
                                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 hover:text-red-800 hover:underline cursor-pointer disabled:opacity-50 transition-colors"
                                    title="Eliminar este informe migrado de la base de datos"
                                  >
                                    {deletingId === r.id ? (
                                      <>
                                        <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-red-600 border-t-transparent" />
                                        <span>Eliminando...</span>
                                      </>
                                    ) : (
                                      <>
                                        <Icon.Trash size={13} />
                                        <span>Eliminar</span>
                                      </>
                                    )}
                                  </button>
                                )}
                              </div>
                            );
                          })()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    );
  }

  // 3. Vista de Listado General de Estudiantes (Bandeja Histórico en Grilla)
  return (
    <section id="consult-tab" className={`tab-panel flex h-full min-h-0 flex-col space-y-4 overflow-hidden ${isActive ? "active" : ""}`}>
      {/* Hidden file inputs */}
      <input
        type="file"
        ref={fileInputRef}
        accept=".pdf,application/pdf"
        onChange={handleFileChange}
        className="hidden"
      />
      <input
        type="file"
        ref={signedPdfFileInputRef}
        accept=".pdf,application/pdf"
        onChange={handleSignedPdfChange}
        className="hidden"
      />

      <div className="mb-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Bandeja Histórico</h2>
        </div>

        {/* Botón Añadir Histórico solo para Secretaría — Color dorado resaltado */}
        {user?.rol === "secretaria" && (
          <div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingPdf}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 via-amber-600 to-yellow-600 hover:from-amber-600 hover:to-yellow-700 text-white text-xs font-bold transition-all duration-200 shadow-md hover:shadow-lg active:scale-95 cursor-pointer flex items-center gap-2 border border-amber-300/50"
            >
              {uploadingPdf ? (
                <>
                  <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Procesando PDF...
                </>
              ) : (
                <>
                  <Icon.Upload size={14} />
                  <span>Migrar Histórico</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Buscador — Estilo e icono con consistencia visual idéntica a Bandeja de Aprobaciones */}
      <div className="relative max-w-xs shrink-0 mb-1">
        <input
          id="student-search-input"
          type="text"
          placeholder="Buscar por cédula, nombre, carrera..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 shadow-sm focus:border-[#0F2C59] focus:outline-none focus:ring-1 focus:ring-[#0F2C59]"
        />
        <Icon.Search
          size={14}
          className="absolute left-2.5 top-2.5 text-slate-400"
        />
      </div>

      {/* ―― Banner PDF (listado) ―― */}
      {(uploadingPdf || uploadingSignedPdf) && (
        <PdfStatusBanner
          kind="loading"
          title={uploadingSignedPdf ? "Subiendo PDF firmado…" : "Procesando PDF…"}
          message={
            uploadingSignedPdf
              ? "Registrando el documento firmado en el expediente."
              : "Extrayendo datos del informe histórico. Por favor espere."
          }
        />
      )}

      {uploadError && (
        <PdfStatusBanner
          kind="error"
          title="Error al subir PDF"
          message={uploadError}
          onClose={() => setUploadError(null)}
        />
      )}

      {uploadSuccess && (
        <PdfStatusBanner
          kind="success"
          title="Informe migrado exitosamente"
          message={uploadSuccess}
          onClose={() => setUploadSuccess(null)}
        />
      )}

      {/* Main scrollable area */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-2 flex flex-col space-y-4">
        {loading ? (
          <div className="empty-state">
            <div className="empty-icon text-slate-400">
              <Icon.Clock size={28} />
            </div>
            <span>Cargando expediente de estudiantes…</span>
          </div>
        ) : processedStudents.length === 0 ? (
          <div className="empty-state" id="students-consult-list">
            <div className="empty-icon text-slate-400">
              <Icon.Users size={28} />
            </div>
            <span>{query ? "No se encontraron resultados." : "No hay estudiantes registrados."}</span>
          </div>
        ) : (
          <div className="max-h-[calc(100vh-250px)] min-h-[350px] overflow-y-auto overflow-x-auto rounded-lg border border-slate-300 shadow-sm custom-scrollbar" id="students-consult-list">
            <table className="w-full border-collapse text-left text-xs font-sans">
              <thead>
                <tr className="bg-[#0F2C59] text-white sticky top-0 z-10 shadow-sm">
                  <th className="border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider text-center">
                    <ColumnLabel name="Acciones" />
                  </th>
                  <th
                    onClick={() => handleSort("tramite")}
                    className="cursor-pointer select-none border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider text-center hover:bg-[#163B72]"
                  >
                    <div className="flex items-center justify-center">
                      <ColumnLabel name="Trámite" fullName="Número de Trámites" />
                      {renderSortIndicator("tramite")}
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort("pendientes")}
                    className="cursor-pointer select-none border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider text-center hover:bg-[#163B72]"
                  >
                    <div className="flex items-center justify-center">
                      <ColumnLabel name="Nro Pendientes" fullName="Número de Pendientes" />
                      {renderSortIndicator("pendientes")}
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort("horasProfe")}
                    className="cursor-pointer select-none border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider text-right hover:bg-[#163B72]"
                  >
                    <div className="flex items-center justify-end">
                      <ColumnLabel name="Horas Profe" fullName="Horas Profesionales" />
                      {renderSortIndicator("horasProfe")}
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort("horasComuni")}
                    className="cursor-pointer select-none border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider text-right hover:bg-[#163B72]"
                  >
                    <div className="flex items-center justify-end">
                      <ColumnLabel name="Horas Comuni" fullName="Horas Comunitarias" />
                      {renderSortIndicator("horasComuni")}
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort("cedula")}
                    className="cursor-pointer select-none border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider hover:bg-[#163B72]"
                  >
                    <div className="flex items-center">
                      <ColumnLabel name="Cedula" fullName="Cédula" />
                      {renderSortIndicator("cedula")}
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort("apellidos")}
                    className="cursor-pointer select-none border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider hover:bg-[#163B72]"
                  >
                    <div className="flex items-center">
                      <ColumnLabel name="Apellidos" />
                      {renderSortIndicator("apellidos")}
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort("nombres")}
                    className="cursor-pointer select-none border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider hover:bg-[#163B72]"
                  >
                    <div className="flex items-center">
                      <ColumnLabel name="Nombres" />
                      {renderSortIndicator("nombres")}
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort("fecha")}
                    className="cursor-pointer select-none border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider hover:bg-[#163B72]"
                  >
                    <div className="flex items-center">
                      <ColumnLabel name="Fecha_Tramite" fullName="Fecha de Trámite" />
                      {renderSortIndicator("fecha")}
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort("carrera")}
                    className="cursor-pointer select-none border border-slate-400/30 px-3 py-2.5 font-bold tracking-wider hover:bg-[#163B72]"
                  >
                    <div className="flex items-center">
                      <ColumnLabel name="Carrera" />
                      {renderSortIndicator("carrera")}
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody>
                {processedStudents.map(({ student: s, totalTramites, pendientesFirmas, horasLaborales, horasComunitarias, latestDateStr }, i) => {
                  const isEven = i % 2 === 0;
                  const apellidos = (s.apellidos || "—").toLowerCase();
                  const nombres = (s.nombres || "—").toLowerCase();
                  const studentKey = s.uid || s.cedula || s.email || "";
                  const rowKey = `${studentKey || "st"}__${s.cedula || ""}__${i}`;

                  return (
                    <tr
                      key={rowKey}
                      className={`transition-colors hover:bg-sky-100/70 ${
                        isEven ? "bg-[#EAF2FC]/70" : "bg-white"
                      }`}
                    >
                      {/* Acciones */}
                      <td className="whitespace-nowrap border border-slate-300 px-3 py-2 text-center text-xs font-semibold">
                        <button
                          type="button"
                          onClick={() => setSelectedStudentId(studentKey)}
                          className="text-blue-700 hover:text-blue-900 hover:underline cursor-pointer font-medium"
                        >
                          Ver
                        </button>
                      </td>

                      {/* Trámite (Contador de trámites) */}
                      <td className="whitespace-nowrap border border-slate-300 px-3 py-2 text-center font-mono text-slate-800 font-semibold">
                        {totalTramites}
                      </td>

                      {/* Nro Pendientes */}
                      <td className="whitespace-nowrap border border-slate-300 px-3 py-2 text-center font-mono font-bold">
                        {pendientesFirmas > 0 ? (
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-red-100 text-red-700 border border-red-300 shadow-sm">
                            {pendientesFirmas}
                          </span>
                        ) : (
                          <span className="inline-block px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                            0
                          </span>
                        )}
                      </td>

                      {/* Horas Profe */}
                      <td className="whitespace-nowrap border border-slate-300 px-3 py-2 text-right font-mono font-semibold text-slate-900">
                        {horasLaborales}
                      </td>

                      {/* Horas Comuni */}
                      <td className="whitespace-nowrap border border-slate-300 px-3 py-2 text-right font-mono font-semibold text-slate-900">
                        {horasComunitarias}
                      </td>

                      {/* Cedula */}
                      <td className="whitespace-nowrap border border-slate-300 px-3 py-2 font-mono text-slate-700">
                        {s.cedula || "—"}
                      </td>

                      {/* Apellidos */}
                      <td className="whitespace-nowrap border border-slate-300 px-3 py-2 text-slate-800 capitalize">
                        {apellidos}
                      </td>

                      {/* Nombres */}
                      <td className="whitespace-nowrap border border-slate-300 px-3 py-2 text-slate-800 capitalize">
                        {nombres}
                      </td>

                      {/* Fecha_Tramite */}
                      <td className="whitespace-nowrap border border-slate-300 px-3 py-2 text-slate-600">
                        {latestDateStr}
                      </td>

                      {/* Carrera */}
                      <td className="whitespace-nowrap border border-slate-300 px-3 py-2 text-slate-800">
                        {normalizeCarrera(s.carrera || "") || "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </section>
  );
}
