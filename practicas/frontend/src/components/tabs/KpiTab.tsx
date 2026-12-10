"use client";

import { useMemo, useState, useRef } from "react";
import { useAllFormularios } from "@/hooks/useFirestoreData";
import { KpiHoja3Comision } from "@/components/tabs/KpiHoja3Comision";
import { Icon } from "@/components/ui/Icons";
import { ColumnLabel } from "@/components/ui/Tooltip";
import { calcularPeriodoAcademico } from "@/lib/academicPeriod";

interface KpiTabProps {
  isActive?: boolean;
}

// Helper seguro para formateo de strings
function toSafeString(val: any, fallback: string = "S/D"): string {
  if (val === null || val === undefined) return fallback;
  if (typeof val === "string") return val.trim() || fallback;
  if (typeof val === "number" || typeof val === "boolean") return String(val);
  if (typeof val === "object") {
    if (typeof val.descripcion_actividades === "string" && val.descripcion_actividades.trim()) {
      return val.descripcion_actividades.trim();
    }
    if (typeof val.principales_desarrolladas === "string" && val.principales_desarrolladas.trim()) {
      return val.principales_desarrolladas.trim();
    }
    try {
      const parts = Object.values(val)
        .filter((v) => typeof v === "string" && (v as string).trim())
        .map((v) => (v as string).trim());
      if (parts.length > 0) return parts.join(" - ");
    } catch {
      // fallback
    }
  }
  return fallback;
}

export function KpiTab({ isActive = true }: KpiTabProps) {
  const { forms, loading: formsLoading, refetch } = useAllFormularios();

  // Estados de navegación Excel
  const [activeSheet, setActiveSheet] = useState<"fp002" | "monitoreo" | "estadisticas">("fp002");
  const [kpiSubView, setKpiSubView] = useState<"laborales" | "comunitario">("laborales");
  const [semestre, setSemestre] = useState<string>("TODOS");
  const [selectedCell, setSelectedCell] = useState<string>("B2");
  const [formulaValue, setFormulaValue] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState<string>("");

  // Modal para Subir Excel Matriz
  const [isUploadModalOpen, setIsUploadModalOpen] = useState<boolean>(false);
  const [uploading, setUploading] = useState<boolean>(false);
  const [uploadResult, setUploadResult] = useState<any | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // 1. DATA HOJA 1: "FP002 PRACTICAS" (31 Columnas Oficiales)
  const fp002Rows = useMemo(() => {
    return forms.map((f, idx) => {
      const d = (f.datos || {}) as any;
      const fp = d.fp002 || {};
      const reg = d.fase_1_registro_estudiante || {};
      const ent = d.fase_2_entidad_receptora || {};

      const numId = toSafeString(fp.id_num || idx + 1);
      const nombreEst = toSafeString(
        fp.nombre_estudiante ||
        (f.datos_estudiante?.nombres ? `${f.datos_estudiante.nombres} ${f.datos_estudiante.apellidos || ""}`.trim() : null) ||
        reg.datos_practicante?.nombres_apellidos ||
        f.estudiante_identificacion,
        "Estudiante EPN"
      );
      const creditos = toSafeString(fp.creditos_aprobados || (f.datos_estudiante as any)?.creditos_aprobados, "S/D");
      const tipoPractica = toSafeString(fp.tipo_practica || (f as any).tipo_practica || reg.informacion_practicas?.tipo_practica, "Prácticas Laborales");
      const entidadReceptora = toSafeString(fp.entidad_receptora || f.empresa || ent.datos_generales?.nombre_entidad_receptora, "EPN");
      const repLegal = toSafeString(fp.rep_legal_director || ent.datos_generales?.nombre_representante_legal, "S/D");
      const tutorAcademico = toSafeString(fp.tutor_academico || f.tutor_academico_epn || reg.datos_practicante?.tutor_academico, "S/D");
      const contacto = toSafeString(fp.contacto || ent.datos_generales?.telefono || reg.datos_practicante?.correo_institucional, "S/D");
      const areaDept = toSafeString(fp.area_departamento || ent.datos_generales?.area_departamento, "S/D");
      const jefeInmediato = toSafeString(fp.jefe_inmediato || ent.datos_generales?.nombre_tutor_especifico, "S/D");
      const actividades = toSafeString(fp.actividades || ent.actividades_realizadas?.descripcion_actividades, "S/D");
      const fechaInicio = toSafeString(fp.fecha_inicio || reg.informacion_practicas?.fecha_inicio || f.creado_en?.slice(0, 10), "S/D");
      const fechaFin = toSafeString(fp.fecha_fin || reg.informacion_practicas?.fecha_fin || f.actualizado_en?.slice(0, 10), "S/D");
      const periodo = toSafeString(
        fp.periodo_academico ||
          (f.datos as any)?.metadatos_formulario?.periodo_academico ||
          (f.datos as any)?.metadatos_formulario?.semestre,
        calcularPeriodoAcademico(f.creado_en || (f as any).FechaCreacion)
      );
      const convalidacion = toSafeString(fp.convalidacion, "No");
      const tipoConvalidacion = toSafeString(fp.tipo_convalidacion, "No aplica");
      const convenio = toSafeString(
        fp.convenio_proyecto ||
        fp.convenio ||
        fp.nombre_convenio_proyecto ||
        d.convenio ||
        reg.informacion_practicas?.relacion_institucional?.detalle_convenio ||
        reg.informacion_practicas?.convenio ||
        reg.informacion_practicas?.proyecto_vinculacion ||
        ent.datos_generales?.nombre_convenio,
        "S/D"
      );
      const gestion = toSafeString(fp.gestion, "Autogestión");
      const remBool = ent.actividades_realizadas?.practica_remunerada;
      const remFromForm =
        remBool === true
          ? "Sí"
          : remBool === false
            ? "No"
            : ent.actividades_realizadas?.pasantia_pagada?.es_pagada === true
              ? "Sí"
              : null;
      const pagadas = toSafeString(remFromForm || fp.pagadas, "No");
      const valorCancelado =
        ent.actividades_realizadas?.valor_mensual_cancelado ??
        ent.actividades_realizadas?.pasantia_pagada?.valor_mensual ??
        fp.remuneracion;
      const remuneracion = toSafeString(valorCancelado, "S/D");
      const horasNetas = Number(
        fp.horas_realizadas ||
          f.horas ||
          ent.actividades_realizadas?.numero_total_horas_practicas ||
          reg.informacion_practicas?.numero_horas ||
          96,
      );
      const carrera = toSafeString(fp.carrera || f.datos_estudiante?.carrera || reg.datos_practicante?.carrera, "Software");
      const estado = toSafeString(fp.estado || (f.estado === "finalizado" ? "Finalizada" : "En curso"), "En curso");
      const documentos = toSafeString(fp.documentos, "Entregado");
      const alerta = toSafeString(fp.alerta, "Ninguna");
      const fisicosElect = toSafeString(fp.fisicos_electronicos, "Electrónico");
      const fIngDocs = toSafeString(fp.fecha_ingreso_docs, "S/D");
      const fValCpp = toSafeString(fp.fecha_validacion_cpp, "S/D");
      const fAprCpp = toSafeString(fp.fecha_aprobacion_cpp, "S/D");
      const fRegSis = toSafeString(fp.fecha_registro_sistema, "S/D");
      const observacion = toSafeString(
        fp.observacion || (f.historial_comentarios && f.historial_comentarios.length > 0 ? f.historial_comentarios[f.historial_comentarios.length - 1].comentario : null),
        "Sin observaciones"
      );

      return {
        num: idx + 1,
        idNum: numId,
        nombreEstudiante: nombreEst,
        creditos,
        horas: horasNetas,
        tipoPractica,
        entidadReceptora,
        repLegal,
        tutorAcademico,
        contacto,
        areaDept,
        jefeInmediato,
        actividades,
        fechaInicio,
        fechaFin,
        periodo,
        convalidacion,
        tipoConvalidacion,
        convenio,
        gestion,
        pagadas,
        remuneracion,
        carrera,
        estado,
        documentos,
        alerta,
        fisicosElect,
        fIngDocs,
        fValCpp,
        fAprCpp,
        fRegSis,
        observacion,
        rawFormId: f.id,
      };
    });
  }, [forms]);

  // 2. DATA HOJA 2: "MONITOREO PRÁCTICAS" (17 Columnas Oficiales)
  const monitoreoRows = useMemo(() => {
    return forms.map((f, idx) => {
      const d = (f.datos || {}) as any;
      const mon = d.monitoreo || {};
      const fp = d.fp002 || {};

      const nombreEst = toSafeString(
        mon.nombre_estudiante ||
        fp.nombre_estudiante ||
        (f.datos_estudiante?.nombres ? `${f.datos_estudiante.nombres} ${f.datos_estudiante.apellidos || ""}`.trim() : null) ||
        f.estudiante_identificacion,
        "Estudiante EPN"
      );
      const periodo = toSafeString(
        mon.periodo ||
          fp.periodo_academico ||
          (f.datos as any)?.metadatos_formulario?.periodo_academico ||
          (f.datos as any)?.metadatos_formulario?.semestre,
        calcularPeriodoAcademico(f.creado_en || (f as any).FechaCreacion)
      );
      const convalidacion = toSafeString(mon.convalidacion || fp.convalidacion, "NO");
      const tipoConval = toSafeString(mon.tipo_convalidacion || fp.tipo_convalidacion, "No aplica");
      const tutor = toSafeString(mon.tutor || fp.tutor_academico || f.tutor_academico_epn, "S/D");
      const fechaIni = toSafeString(mon.fecha_inicio || fp.fecha_inicio || f.creado_en?.slice(0, 10), "S/D");
      const primerSeg = toSafeString(mon.primer_seguimiento, "Realizada");
      const alerta1 = toSafeString(mon.alerta1, "Ninguna");
      const segundoSeg = toSafeString(mon.segundo_seguimiento, "Realizada");
      const alerta2 = toSafeString(mon.alerta2, "Ninguna");
      const fechaFin = toSafeString(mon.fecha_fin || fp.fecha_fin || f.actualizado_en?.slice(0, 10), "S/D");
      const estado4 = toSafeString(mon.estado4 || fp.estado || f.estado, "finalizado");
      const fechaEspDocs = toSafeString(mon.fecha_esperado_docs, "S/D");
      const documentos = toSafeString(mon.documentos || fp.documentos, "Entregado");
      const alertaDocs = toSafeString(mon.alerta_docs, "Ninguna");
      const memorando = toSafeString(mon.memorando, `MEMO-EPN-2025-${idx + 1}`);
      const cumplimiento = toSafeString(mon.cumplimiento, "Sí");

      return {
        num: idx + 1,
        nombreEstudiante: nombreEst,
        periodo,
        convalidacion,
        tipoConvalidacion: tipoConval,
        tutor,
        fechaInicio: fechaIni,
        primerSeguimiento: primerSeg,
        alerta1,
        segundoSeguimiento: segundoSeg,
        alerta2,
        fechaFin,
        estado4,
        fechaEspDocs,
        documentos,
        alertaDocs,
        memorando,
        cumplimiento,
      };
    });
  }, [forms]);

  const semestresDisponibles = useMemo(() => {
    const current = calcularPeriodoAcademico();
    const set = new Set<string>([current]);
    fp002Rows.forEach((r) => {
      if (r.periodo && r.periodo !== "S/D") set.add(r.periodo);
    });
    return ["TODOS", ...Array.from(set).sort().reverse()];
  }, [fp002Rows]);

  const fp002BySemestre = useMemo(() => {
    if (semestre === "TODOS") return fp002Rows;
    return fp002Rows.filter((r) => (r.periodo || "").toUpperCase() === semestre.toUpperCase());
  }, [fp002Rows, semestre]);

  // Filtrado de búsquedas
  const filteredFp002 = useMemo(() => {
    const base = fp002BySemestre;
    if (!searchTerm.trim()) return base;
    const q = searchTerm.toLowerCase();
    return base.filter(
      (r) =>
        r.nombreEstudiante.toLowerCase().includes(q) ||
        r.entidadReceptora.toLowerCase().includes(q) ||
        r.tutorAcademico.toLowerCase().includes(q) ||
        r.carrera.toLowerCase().includes(q)
    );
  }, [fp002BySemestre, searchTerm]);

  const filteredMonitoreo = useMemo(() => {
    const base =
      semestre === "TODOS"
        ? monitoreoRows
        : monitoreoRows.filter(
            (r) => (r.periodo || "").toUpperCase() === semestre.toUpperCase(),
          );
    if (!searchTerm.trim()) return base;
    const q = searchTerm.toLowerCase();
    return base.filter(
      (r) =>
        r.nombreEstudiante.toLowerCase().includes(q) ||
        r.tutor.toLowerCase().includes(q) ||
        r.tipoConvalidacion.toLowerCase().includes(q)
    );
  }, [monitoreoRows, searchTerm, semestre]);

  // Acción: Descargar Matriz Oficial (.xlsx de 3 hojas)
  const handleDownloadOfficialMatrix = async () => {
    const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";
    try {
      window.open(`${API_URL}/formularios/matriz-excel/exportar`, "_blank");
    } catch {
      alert("Error al solicitar descarga de la matriz Excel.");
    }
  };

  /** Export Comisión: 2 hojas (Prácticas + Convenios) filtrable por semestre */
  const handleDownloadPracticasConvenios = async () => {
    const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";
    const q =
      semestre && semestre !== "TODOS"
        ? `?semestre=${encodeURIComponent(semestre)}`
        : "";
    window.open(`${API_URL}/reportes/exportar-practicas-convenios${q}`, "_blank");
  };

  // Acción: Subir Archivo Excel Matriz
  const handleUploadMatrix = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";
    const formData = new FormData();
    formData.append("file", file);

    setUploading(true);
    setUploadError(null);
    setUploadResult(null);

    try {
      const res = await fetch(`${API_URL}/formularios/matriz-excel/subir`, {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || "Error al procesar el archivo Excel Matriz.");
      }

      const data = await res.json();
      setUploadResult(data);
      if (refetch) refetch();
    } catch (err: any) {
      setUploadError(err.message || "Error al subir el archivo.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  if (!isActive) return null;

  return (
    <div className="flex h-full w-full flex-col gap-4 p-6 overflow-y-auto bg-slate-50 font-sans">
      {/* Header del Libro Excel KPI (Solo para Hoja 1 y Hoja 2) */}
      {activeSheet !== "estadisticas" && (
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">Módulo KPI & Matriz de Prácticas</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Inspección y gestión en tiempo real de matrices, Monitoreo y Estadísticas con gráficos interactivos.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <label className="flex flex-col gap-1 text-[11px] font-bold text-slate-600 uppercase tracking-wide">
              Semestre académico
              <select
                value={semestre}
                onChange={(e) => setSemestre(e.target.value)}
                className="min-w-[140px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-sm outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {semestresDisponibles.map((s) => (
                  <option key={s} value={s}>
                    {s === "TODOS" ? "Todos los semestres" : s}
                  </option>
                ))}
              </select>
            </label>
            {/* Buscador — Estilo e icono con consistencia visual idéntica a Bandeja de Aprobaciones e Histórico */}
            <div className="relative max-w-xs shrink-0 w-full sm:w-64">
              <input
                type="text"
                placeholder="Buscar por cédula, nombre, carrera..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 shadow-sm focus:border-[#0F2C59] focus:outline-none focus:ring-1 focus:ring-[#0F2C59]"
              />
              <Icon.Search
                className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400"
                size={14}
              />
            </div>
          </div>
        </div>
      )}

      {/* WORKBOOK CONTAINER (ESTILO EXCEL PROFESIONAL) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col overflow-hidden min-h-[600px]">
        {/* Barra de Fórmulas y Selector de Celda */}
        {activeSheet !== "estadisticas" && (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-100 px-4 py-2.5 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-emerald-800 bg-emerald-200 px-2 py-0.5 rounded uppercase">
                {activeSheet === "fp002" ? "HOJA 1: FP002 PRACTICAS (31 COLS)" : "HOJA 2: MONITOREO PRÁCTICAS (17 COLS)"}
              </span>
              <div className="h-4 w-px bg-slate-300 mx-1" />
              <input
                type="text"
                value={selectedCell}
                onChange={(e) => setSelectedCell(e.target.value)}
                className="w-14 bg-white border border-slate-300 text-center font-mono text-xs font-bold py-1 rounded focus:outline-none"
              />
              <span className="text-slate-400 font-bold text-xs font-mono">fx</span>
              <input
                type="text"
                value={formulaValue}
                onChange={(e) => setFormulaValue(e.target.value)}
                placeholder="=VALOR DE LA CELDA..."
                className="w-64 sm:w-96 bg-white border border-slate-300 font-mono text-xs py-1 px-2.5 rounded focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="text-xs text-slate-500 font-medium">
              Mostrando {activeSheet === "fp002" ? filteredFp002.length : filteredMonitoreo.length} registros
            </div>
          </div>
        )}

        {/* CONTENIDO DE LA HOJA SELECCIONADA */}
        <div className="flex-1 overflow-x-auto">
          {/* HOJA 1: "FP002 PRACTICAS" (31 Encabezados Azules Oficiales) */}
          {activeSheet === "fp002" && (
            <div className="w-full min-w-[3400px]">
              <table className="w-full border-collapse font-sans text-xs text-left">
                <thead>
                  <tr className="bg-[#68A6DF] text-white font-bold text-center border-b-2 border-blue-400">
                    <th className="w-12 border border-blue-300 py-2.5 px-2 bg-[#5293CD]"><ColumnLabel name="ID Nº" fullName="Identificación Número" /></th>
                    <th className="w-56 border border-blue-300 py-2.5 px-3"><ColumnLabel name="Nombre del estudiante" /></th>
                    <th className="w-24 border border-blue-300 py-2.5 px-2"><ColumnLabel name="% Créditos" fullName="Porcentaje de Créditos" /></th>
                    <th className="w-24 border border-blue-300 py-2.5 px-2"><ColumnLabel name="Horas" /></th>
                    <th className="w-36 border border-blue-300 py-2.5 px-3"><ColumnLabel name="Tipo de Práctica" /></th>
                    <th className="w-52 border border-blue-300 py-2.5 px-3"><ColumnLabel name="Entidad receptora" /></th>
                    <th className="w-52 border border-blue-300 py-2.5 px-3"><ColumnLabel name="Representante Legal / Dir. Proyecto" fullName="Representante Legal / Director de Proyecto" /></th>
                    <th className="w-48 border border-blue-300 py-2.5 px-3"><ColumnLabel name="Tutor Académico" /></th>
                    <th className="w-36 border border-blue-300 py-2.5 px-3"><ColumnLabel name="Contacto" /></th>
                    <th className="w-40 border border-blue-300 py-2.5 px-3"><ColumnLabel name="Área / departamento" /></th>
                    <th className="w-44 border border-blue-300 py-2.5 px-3"><ColumnLabel name="Jefe inmediato" /></th>
                    <th className="w-64 border border-blue-300 py-2.5 px-3"><ColumnLabel name="Actividades sugeridas a realizar" /></th>
                    <th className="w-28 border border-blue-300 py-2.5 px-2"><ColumnLabel name="Fecha Inicio" fullName="Fecha de Inicio" /></th>
                    <th className="w-28 border border-blue-300 py-2.5 px-2"><ColumnLabel name="Fecha Fin" fullName="Fecha de Fin" /></th>
                    <th className="w-24 border border-blue-300 py-2.5 px-2"><ColumnLabel name="Periodo" fullName="Periodo Académico" /></th>
                    <th className="w-24 border border-blue-300 py-2.5 px-2"><ColumnLabel name="Convalidación" /></th>
                    <th className="w-44 border border-blue-300 py-2.5 px-3"><ColumnLabel name="Tipo Convalidación" fullName="Tipo de Convalidación" /></th>
                    <th className="w-48 border border-blue-300 py-2.5 px-3"><ColumnLabel name="Nombre del Convenio / Proyecto" /></th>
                    <th className="w-28 border border-blue-300 py-2.5 px-2"><ColumnLabel name="Gestión" /></th>
                    <th className="w-20 border border-blue-300 py-2.5 px-2"><ColumnLabel name="Pagadas" /></th>
                    <th className="w-24 border border-blue-300 py-2.5 px-2"><ColumnLabel name="Remuneración" /></th>
                    <th className="w-40 border border-blue-300 py-2.5 px-3"><ColumnLabel name="Carrera" /></th>
                    <th className="w-24 border border-blue-300 py-2.5 px-2"><ColumnLabel name="Estado" /></th>
                    <th className="w-24 border border-blue-300 py-2.5 px-2"><ColumnLabel name="Documentos" /></th>
                    <th className="w-28 border border-blue-300 py-2.5 px-2"><ColumnLabel name="Alerta" /></th>
                    <th className="w-28 border border-blue-300 py-2.5 px-2"><ColumnLabel name="Físicos / Electrónicos" /></th>
                    <th className="w-32 border border-blue-300 py-2.5 px-2"><ColumnLabel name="Fecha Ingreso Docs" fullName="Fecha de Ingreso de Documentos" /></th>
                    <th className="w-32 border border-blue-300 py-2.5 px-2"><ColumnLabel name="Fecha Val. CPP" fullName="Fecha de Validación CPP" /></th>
                    <th className="w-32 border border-blue-300 py-2.5 px-2"><ColumnLabel name="Fecha Aprob. CPP" fullName="Fecha de Aprobación CPP" /></th>
                    <th className="w-32 border border-blue-300 py-2.5 px-2"><ColumnLabel name="Fecha Reg. Sistema" fullName="Fecha de Registro en el Sistema" /></th>
                    <th className="w-56 border border-blue-300 py-2.5 px-3"><ColumnLabel name="Observación" /></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredFp002.length === 0 ? (
                    <tr>
                      <td colSpan={31} className="py-8 text-center text-slate-400 italic bg-slate-50">
                        {formsLoading ? "Cargando matriz FP002..." : "No se encontraron registros de prácticas."}
                      </td>
                    </tr>
                  ) : (
                    filteredFp002.map((row) => (
                      <tr key={row.num} className="hover:bg-blue-50/60 transition-colors">
                        <td className="border border-slate-300 text-center bg-slate-100 font-mono font-bold text-slate-600 py-2">
                          {row.idNum}
                        </td>
                        <td
                          onClick={() => { setSelectedCell(`B${row.num + 1}`); setFormulaValue(row.nombreEstudiante); }}
                          className="border border-slate-300 px-3 py-2 font-semibold text-slate-900 cursor-pointer hover:underline"
                        >
                          {row.nombreEstudiante}
                        </td>
                        <td className="border border-slate-300 px-2 py-2 text-center font-mono">{row.creditos}</td>
                        <td className="border border-slate-300 px-2 py-2 text-center font-mono font-bold text-slate-800">{row.horas}</td>
                        <td className="border border-slate-300 px-3 py-2 text-slate-800">{row.tipoPractica}</td>
                        <td className="border border-slate-300 px-3 py-2 font-medium text-slate-900">{row.entidadReceptora}</td>
                        <td className="border border-slate-300 px-3 py-2 text-slate-600">{row.repLegal}</td>
                        <td className="border border-slate-300 px-3 py-2 text-slate-700">{row.tutorAcademico}</td>
                        <td className="border border-slate-300 px-3 py-2 text-slate-600">{row.contacto}</td>
                        <td className="border border-slate-300 px-3 py-2 text-slate-600">{row.areaDept}</td>
                        <td className="border border-slate-300 px-3 py-2 text-slate-600">{row.jefeInmediato}</td>
                        <td className="border border-slate-300 px-3 py-2 text-slate-600 truncate max-w-[240px]" title={row.actividades}>
                          {row.actividades}
                        </td>
                        <td className="border border-slate-300 px-2 py-2 text-center font-mono">{row.fechaInicio}</td>
                        <td className="border border-slate-300 px-2 py-2 text-center font-mono">{row.fechaFin}</td>
                        <td className="border border-slate-300 px-2 py-2 text-center font-mono">{row.periodo}</td>
                        <td className="border border-slate-300 px-2 py-2 text-center font-bold text-emerald-700">{row.convalidacion}</td>
                        <td className="border border-slate-300 px-3 py-2 text-slate-800">{row.tipoConvalidacion}</td>
                        <td className="border border-slate-300 px-3 py-2 text-slate-700">{row.convenio}</td>
                        <td className="border border-slate-300 px-2 py-2 text-center text-slate-700">{row.gestion}</td>
                        <td className="border border-slate-300 px-2 py-2 text-center font-mono">{row.pagadas}</td>
                        <td className="border border-slate-300 px-2 py-2 text-center font-mono">{row.remuneracion}</td>
                        <td className="border border-slate-300 px-3 py-2 text-slate-800">{row.carrera}</td>
                        <td className="border border-slate-300 px-2 py-2 text-center">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            row.estado.toLowerCase().includes("final") ? "bg-emerald-100 text-emerald-800" : "bg-blue-100 text-blue-800"
                          }`}>
                            {row.estado}
                          </span>
                        </td>
                        <td className="border border-slate-300 px-2 py-2 text-center text-slate-700">{row.documentos}</td>
                        <td className="border border-slate-300 px-2 py-2 text-center text-slate-600">{row.alerta}</td>
                        <td className="border border-slate-300 px-2 py-2 text-center text-slate-700">{row.fisicosElect}</td>
                        <td className="border border-slate-300 px-2 py-2 text-center font-mono">{row.fIngDocs}</td>
                        <td className="border border-slate-300 px-2 py-2 text-center font-mono">{row.fValCpp}</td>
                        <td className="border border-slate-300 px-2 py-2 text-center font-mono">{row.fAprCpp}</td>
                        <td className="border border-slate-300 px-2 py-2 text-center font-mono">{row.fRegSis}</td>
                        <td className="border border-slate-300 px-3 py-2 text-slate-500 truncate max-w-[200px]" title={row.observacion}>
                          {row.observacion}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* HOJA 2: "MONITOREO PRÁCTICAS" (17 Encabezados Amarillos Oficiales) */}
          {activeSheet === "monitoreo" && (
            <div className="w-full min-w-[2200px]">
              <table className="w-full border-collapse font-sans text-xs text-left">
                <thead>
                  <tr className="bg-[#FCD259] text-slate-900 font-bold text-center border-b-2 border-amber-400">
                    <th className="w-10 border border-amber-400 py-2.5 px-2 bg-[#E9BC38]"><ColumnLabel name="#" fullName="Número" /></th>
                    <th className="w-56 border border-amber-400 py-2.5 px-3"><ColumnLabel name="NOMBRE DEL ESTUDIANTE" fullName="Nombre del estudiante" /></th>
                    <th className="w-24 border border-amber-400 py-2.5 px-2"><ColumnLabel name="PERIODO" fullName="Periodo Académico" /></th>
                    <th className="w-28 border border-amber-400 py-2.5 px-2"><ColumnLabel name="CONVALIDACIÓN" /></th>
                    <th className="w-44 border border-amber-400 py-2.5 px-3"><ColumnLabel name="TIPO DE CONVALIDACIÓN" /></th>
                    <th className="w-48 border border-amber-400 py-2.5 px-3"><ColumnLabel name="Tutor" fullName="Tutor Académico" /></th>
                    <th className="w-28 border border-amber-400 py-2.5 px-2"><ColumnLabel name="FECHA DE INICIO" /></th>
                    <th className="w-32 border border-amber-400 py-2.5 px-2"><ColumnLabel name="1er SEGUIMIENTO" fullName="Primer Seguimiento" /></th>
                    <th className="w-24 border border-amber-400 py-2.5 px-2"><ColumnLabel name="ALERTA" /></th>
                    <th className="w-32 border border-amber-400 py-2.5 px-2"><ColumnLabel name="2do SEGUIMIENTO" fullName="Segundo Seguimiento" /></th>
                    <th className="w-24 border border-amber-400 py-2.5 px-2"><ColumnLabel name="ALERTA2" fullName="Segunda Alerta" /></th>
                    <th className="w-28 border border-amber-400 py-2.5 px-2"><ColumnLabel name="FECHA DE FIN" /></th>
                    <th className="w-28 border border-amber-400 py-2.5 px-2"><ColumnLabel name="ESTADO4" fullName="Estado" /></th>
                    <th className="w-44 border border-amber-400 py-2.5 px-3"><ColumnLabel name="FECHA ESPERADO DE DOCUMENTOS" fullName="Fecha Esperada de Documentos" /></th>
                    <th className="w-36 border border-amber-400 py-2.5 px-3"><ColumnLabel name="DOCUMENTOS" /></th>
                    <th className="w-24 border border-amber-400 py-2.5 px-2"><ColumnLabel name="ALERTA" /></th>
                    <th className="w-40 border border-amber-400 py-2.5 px-3"><ColumnLabel name="Memorando" /></th>
                    <th className="w-28 border border-amber-400 py-2.5 px-2"><ColumnLabel name="CUMPLIMIENTO" /></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMonitoreo.length === 0 ? (
                    <tr>
                      <td colSpan={18} className="py-8 text-center text-slate-400 italic bg-slate-50">
                        {formsLoading ? "Cargando matriz de monitoreo..." : "No existen registros de monitoreo."}
                      </td>
                    </tr>
                  ) : (
                    filteredMonitoreo.map((row) => (
                      <tr key={row.num} className="hover:bg-amber-50/60 transition-colors">
                        <td className="border border-slate-300 text-center bg-slate-100 font-mono font-bold text-slate-600 py-2">
                          {row.num}
                        </td>
                        <td
                          onClick={() => { setSelectedCell(`A${row.num + 1}`); setFormulaValue(row.nombreEstudiante); }}
                          className="border border-slate-300 px-3 py-2 font-semibold text-slate-900 cursor-pointer hover:underline"
                        >
                          {row.nombreEstudiante}
                        </td>
                        <td className="border border-slate-300 px-2 py-2 text-center font-mono">{row.periodo}</td>
                        <td className="border border-slate-300 px-2 py-2 text-center text-emerald-700 font-bold">{row.convalidacion}</td>
                        <td className="border border-slate-300 px-3 py-2 text-slate-800 font-medium">{row.tipoConvalidacion}</td>
                        <td className="border border-slate-300 px-3 py-2 text-slate-700">{row.tutor}</td>
                        <td className="border border-slate-300 px-2 py-2 text-center font-mono">{row.fechaInicio}</td>
                        <td className="border border-slate-300 px-2 py-2 text-center text-slate-700">{row.primerSeguimiento}</td>
                        <td className="border border-slate-300 px-2 py-2 text-center">
                          <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded text-[10px] font-bold">
                            {row.alerta1}
                          </span>
                        </td>
                        <td className="border border-slate-300 px-2 py-2 text-center text-slate-700">{row.segundoSeguimiento}</td>
                        <td className="border border-slate-300 px-2 py-2 text-center">
                          <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded text-[10px] font-bold">
                            {row.alerta2}
                          </span>
                        </td>
                        <td className="border border-slate-300 px-2 py-2 text-center font-mono">{row.fechaFin}</td>
                        <td className="border border-slate-300 px-2 py-2 text-center font-mono font-bold text-slate-800">{row.estado4}</td>
                        <td className="border border-slate-300 px-3 py-2 text-center font-mono">{row.fechaEspDocs}</td>
                        <td className="border border-slate-300 px-3 py-2 text-emerald-700 font-semibold">{row.documentos}</td>
                        <td className="border border-slate-300 px-2 py-2 text-center">
                          <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded text-[10px] font-bold">
                            {row.alertaDocs}
                          </span>
                        </td>
                        <td className="border border-slate-300 px-3 py-2 font-mono text-slate-700">{row.memorando}</td>
                        <td className="border border-slate-300 px-2 py-2 text-center font-extrabold text-emerald-700 font-mono">
                          {row.cumplimiento}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* HOJA 3: KPIs Comisión (Laborales / Comunitario) */}
          {activeSheet === "estadisticas" && (
            <KpiHoja3Comision
              semestre={semestre}
              semestresDisponibles={semestresDisponibles}
              onSemestreChange={setSemestre}
              modalidad={kpiSubView}
              onModalidadChange={setKpiSubView}
              onExportPracticas={handleDownloadPracticasConvenios}
              onExportMatrix={handleDownloadOfficialMatrix}
            />
          )}
        </div>

        {/* Pestañas Inferiores del Libro Excel (Sheet Tabs) */}
        <div className="flex items-center gap-1 bg-slate-200 px-3 py-1.5 border-t border-slate-300">
          <button
            type="button"
            onClick={() => setActiveSheet("fp002")}
            className={`px-4 py-1.5 text-xs font-bold rounded-t-lg transition-all ${
              activeSheet === "fp002"
                ? "bg-[#68A6DF] text-white shadow"
                : "bg-slate-300 text-slate-700 hover:bg-slate-100"
            }`}
          >
            <Icon.FileText size={14} /> Hoja 1: FP002 PRACTICAS
          </button>
          <button
            type="button"
            onClick={() => setActiveSheet("monitoreo")}
            className={`px-4 py-1.5 text-xs font-bold rounded-t-lg transition-all ${
              activeSheet === "monitoreo"
                ? "bg-[#FCD259] text-slate-900 shadow"
                : "bg-slate-300 text-slate-700 hover:bg-slate-100"
            }`}
          >
            <Icon.BarChart2 size={14} /> Hoja 2: MONITOREO PRÁCTICAS
          </button>
          <button
            type="button"
            onClick={() => setActiveSheet("estadisticas")}
            className={`px-4 py-1.5 text-xs font-bold rounded-t-lg transition-all ${
              activeSheet === "estadisticas"
                ? "bg-slate-900 text-white shadow"
                : "bg-slate-300 text-slate-700 hover:bg-slate-100"
            }`}
          >
            <Icon.TrendingUp size={14} /> Hoja 3: KPIs (Laborales / Comunitario)
          </button>
        </div>
      </div>

      {/* MODAL: SUBIR EXCEL MATRIZ */}
      {isUploadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Subir Archivo Excel Matriz</h3>
                <p className="text-xs text-slate-500">Mapeo dinámico e importación de libro de prácticas (.xlsx / .xlsm)</p>
              </div>
              <button
                type="button"
                onClick={() => setIsUploadModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 text-lg font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div className="p-4 border-2 border-dashed border-slate-300 rounded-xl bg-slate-50 text-center hover:bg-slate-100 transition-colors cursor-pointer">
                <input
                  type="file"
                  accept=".xlsx, .xlsm"
                  ref={fileInputRef}
                  onChange={handleUploadMatrix}
                  className="hidden"
                  id="excel-matriz-input"
                  disabled={uploading}
                />
                <label htmlFor="excel-matriz-input" className="cursor-pointer space-y-2 block">
                  <div className="w-12 h-12 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center mx-auto text-xl font-bold">
                  <Icon.BarChart2 size={20} className="text-indigo-600" />
                  </div>
                  <span className="text-xs font-bold text-indigo-700 block">
                    {uploading ? "Procesando archivo e interpretando estructura..." : "Haz clic para seleccionar o arrastra el archivo Excel"}
                  </span>
                  <span className="text-[11px] text-slate-400 block">
                    Soporta PRÁCTICAS BASE DE DATOS 2025B.xlsx y plantillas afines
                  </span>
                </label>
              </div>

              {/* Mensaje de Error */}
              {uploadError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl flex items-center gap-1.5">
                  <Icon.AlertTriangle size={13} /> {uploadError}
                </div>
              )}

              {/* Resultado del Mapeo */}
              {uploadResult && (
                <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs rounded-xl space-y-2">
                  <div className="font-bold flex items-center gap-1.5">
                    <Icon.CheckCircle size={14} className="text-emerald-600" />
                    <span>Archivo procesado exitosamente:</span>
                    <span className="font-mono text-emerald-800">{uploadResult.archivo}</span>
                  </div>
                  <div className="text-[11px] space-y-1 text-slate-700">
                    <p>• <strong>Registros importados/actualizados:</strong> {uploadResult.registros_importados}</p>
                    <p>• <strong>Hoja FP002 usada:</strong> {uploadResult.hoja_principal_usada} (31 columnas mapeadas con fallback a S/D)</p>
                    <p>• <strong>Hoja Monitoreo usada:</strong> {uploadResult.hoja_monitoreo_usada || "No presente"} (17 columnas mapeadas)</p>
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsUploadModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
