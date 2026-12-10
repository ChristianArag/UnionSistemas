"use client";

import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { useAllFormularios } from "@/hooks/useFirestoreData";
import {
  generarAnalisisActa,
  generarDocxActa,
  guardarActaEnHistorial,
  downloadBlob,
  fetchActasHistorial,
  descargarActaHistorial,
  eliminarActaHistorial,
  fetchKpisComision,
  type EstadisticasKpi,
  type AnalisisActaResponse,
  type ActaHistorialItem,
} from "@/lib/api";
import { calcularPeriodoAcademico } from "@/lib/academicPeriod";
import { KpiChartVisual } from "@/components/ui/KpiCharts";
import { Icon } from "@/components/ui/Icons";
import { ColumnLabel } from "@/components/ui/Tooltip";

// ─── Tipos locales ────────────────────────────────────────────────────────────

interface GraficaMeta {
  numero: number;
  titulo: string;
  id: string;
  tipo_chart: "pie" | "bar";
}

const GRAFICAS_DISPONIBLES: GraficaMeta[] = [
  { numero: 1, id: "listFormalizacion", titulo: "Formalización y Relacionamiento Estratégico", tipo_chart: "pie" },
  { numero: 2, id: "listCobertura", titulo: "Cobertura Institucional (CPP vs Autogestión)", tipo_chart: "pie" },
  { numero: 3, id: "listSostenibilidad", titulo: "Sostenibilidad de la Red", tipo_chart: "bar" },
  { numero: 4, id: "listTechStack", titulo: "Calidad y Pertinencia Académica (Tech Stack)", tipo_chart: "bar" },
  { numero: 5, id: "listEficacia", titulo: "Eficacia de Culminación del Trámite", tipo_chart: "pie" },
  { numero: 6, id: "listEficiencia", titulo: "Eficiencia Operativa del Proceso", tipo_chart: "bar" },
  { numero: 7, id: "listPartners", titulo: "Ranking de Partners Estratégicos", tipo_chart: "bar" },
];

const EMPTY_ESTADISTICAS: EstadisticasKpi = {
  totalPracticantes: 0,
  listFormalizacion: [],
  listCobertura: [],
  listSostenibilidad: [],
  listTechStack: [],
  listEficacia: [],
  listEficiencia: [],
  listPartners: [],
  listConvenio: [],
};

type ActaStep = "seleccion" | "generando" | "editor";
type ViewTab = "generar" | "historial";

// ─── Sub-componentes visuales ─────────────────────────────────────────────────

function GraficaCard({
  grafica,
  selected,
  onToggle,
  hasData,
}: {
  grafica: GraficaMeta;
  selected: boolean;
  onToggle: () => void;
  hasData: boolean;
}) {
  return (
    <div
      onClick={hasData ? onToggle : undefined}
      className={`
        relative flex flex-col gap-2 p-4 rounded-xl border-2 transition-all duration-200 cursor-pointer group
        ${selected
          ? "border-indigo-500 bg-indigo-50 shadow-md shadow-indigo-100"
          : hasData
          ? "border-slate-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/40 hover:shadow-sm"
          : "border-slate-100 bg-slate-50 opacity-60 cursor-not-allowed"
        }
      `}
    >
      <div className="flex items-center justify-between">
        <span
          className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black ${
            selected ? "bg-indigo-600 text-white" : "bg-slate-200 text-slate-600"
          }`}
        >
          {grafica.numero}
        </span>
        <span
          className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
            grafica.tipo_chart === "pie"
              ? "bg-rose-100 text-rose-700"
              : "bg-sky-100 text-sky-700"
          }`}
        >
          {grafica.tipo_chart === "pie" ? (
            <span className="inline-flex items-center gap-1">
              <Icon.PieChart size={11} /> Pastel
            </span>
          ) : (
            <span className="inline-flex items-center gap-1">
              <Icon.BarChart2 size={11} /> Barras
            </span>
          )}
        </span>
      </div>

      <p className={`text-xs font-semibold leading-snug ${selected ? "text-indigo-800" : "text-slate-700"}`}>
        {grafica.titulo}
      </p>

      {selected && (
        <div className="absolute top-2 right-2">
          <div className="w-5 h-5 rounded-full bg-indigo-600 flex items-center justify-center shadow-sm">
            <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
              <path d="M2 6l3 3 5-5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </div>
      )}

      {!hasData && (
        <span className="text-[10px] text-slate-400 font-medium">Sin datos registrados</span>
      )}
    </div>
  );
}

function EditorSeccion({
  titulo,
  nivel,
  children,
}: {
  titulo: string;
  nivel: 1 | 2;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-4">
      {nivel === 1 ? (
        <h2 className="text-[15px] font-bold text-slate-900 uppercase border-b border-slate-300 pb-1 mb-2">
          {titulo}
        </h2>
      ) : (
        <h3 className="text-[13px] font-semibold text-slate-800 mb-1.5">{titulo}</h3>
      )}
      {children}
    </div>
  );
}

function EditableBlock({
  id,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  rows?: number;
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const adjustHeight = useCallback(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, []);

  useEffect(() => {
    adjustHeight();
  }, [value, adjustHeight]);

  return (
    <textarea
      ref={textareaRef}
      id={id}
      value={value}
      onChange={(e) => {
        onChange(e.target.value);
        adjustHeight();
      }}
      placeholder={placeholder ?? "Edita este bloque de texto…"}
      rows={1}
      className="w-full text-[12.5px] text-slate-900 leading-relaxed bg-transparent border-b border-dashed border-slate-200 hover:border-slate-400 focus:border-indigo-500 focus:bg-indigo-50/20 focus:outline-none rounded-none px-1 py-1 resize-none overflow-hidden font-serif transition-all"
    />
  );
}

// ─── Componente Principal ActaTab ─────────────────────────────────────────────

interface ActaTabProps {
  isActive?: boolean;
}

export function ActaTab({ isActive }: ActaTabProps) {
  const { forms } = useAllFormularios();

  const [viewTab, setViewTab] = useState<ViewTab>("generar");
  const [step, setStep] = useState<ActaStep>("seleccion");
  const [graficasSeleccionadas, setGraficasSeleccionadas] = useState<number[]>([1, 2, 4, 5, 7]);
  const [periodo, setPeriodo] = useState("2025-A");
  const [apiKey, setApiKey] = useState("");
  const [showApiKey, setShowApiKey] = useState(false);

  // Historial en SQLite
  const [historialList, setHistorialList] = useState<ActaHistorialItem[]>([]);
  const [loadingHistorial, setLoadingHistorial] = useState(false);
  const [historialFilter, setHistorialFilter] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Campos por defecto de cabecera
  const [camposCabecera, setCamposCabecera] = useState<Record<string, string>>({
    coordinadora: "PhD Myriam Peñafiel",
    miembro: "PhD. Victor Velepucha",
    secretaria: "Ab. Nancy Naranjo",
    fecha: "4-9-2025",
    periodo: "2025-A",
  });

  const [marcoLegalText, setMarcoLegalText] = useState(
    `El marco legal bajo el cual actúa la comisión es:\na) Código del Trabajo.\nb) Reglamento de Régimen Académico RRA CODIFICADORPC-SO-08-No.111-2019, TÍTULO V, VINCULACIÓN CON LA SOCIEDAD, PRÁCTICAS PREPROFESIONALES Y REDES ACADÉMICAS.\nc) "Guía Procedimental para Prácticas Preprofesionales de las Carreras de Tercer Nivel" v2 (EPN-VD-DD-1-8-001) del 28-02-2020.\nd) "Guía para el Estudiante", punto N. Prácticas Preprofesionales y punto P. Actividades Académicas ítem 6.\ne) Procedimiento Convalidación de actividades extracurriculares como prácticas preprofesionales pare el período académico 2024-B.\nf) INSTRUCTIVO QUE REGULA EL PROCEDIMIENTO PARA LA SUSCRIPCIÓN, EJECUCIÓN, TERMINACIÓN Y LIQUIDACIÓN DE CONVENIOS INTERINSTITUCIONALES, CARTAS DE INTENCIÓN O COMPROMISO DE LA EPN, Expedido mediante Resolución Administrativa Nro. 007-2021, de 30 de diciembre de 2021.\n\nMediante memorando No. EPN-FISD-2025-228-M, con fecha 22 de abril de 2025, se comunica bajo Res. CFIS-052-2025 la conformación de la Comisión de Prácticas Pre-profesionales para el período académico 2024B; sus integrantes son PhD Myriam Peñafiel quien actúo como Jefe de comisión y PhD. Victor Velepucha actúa como miembro de la comisión.\n\nLa comisión se reunió durante el período académico 2025-A los días viernes de 8-10 am de horas, con la colaboración activa eficiente y responsable de la abogada Nancy Naranjo que actuó como secretaria.`
  );

  const [marcoConceptualText, setMarcoConceptualText] = useState(
    `Practicas Pre-profesionales\nLa conceptualización de pasantías y prácticas preprofesionales se define en el "RRA CODIFICADORPC-SO-08-No.111-2019, TÍTULO V, Artículo 53.- Prácticas preprofesionales y pasantías en las carreras de tercer nivel":\n\n"Las pasantías pueden realizarse tanto en el sector público como privado, con algún tipo de compensación. Las pasantías se regularán por la normativa aplicable e incluirán la afiliación del estudiante al Instituto Ecuatoriano de Seguridad Social; sin modificar el carácter y los efectos académicos de las mismas. Las prácticas preprofesionales no generan ningún vínculo u obligación laboral. La experiencia laboral podrá ser reconocida como práctica preprofesional, incluidas las horas de servicios a la comunidad, siempre y cuando las actividades realizadas resulten pertinentes al perfil de egreso, lo cual debe ser validado por evidencias definidas por las IES".\n\nEl "RRA CODIFICADORPC-SO-08-No.111-2019, TÍTULO V, Artículo 54.- Características y componentes de las prácticas preprofesionales y pasantías en las carreras de tercer nivel", indica que para nivel de grado se requieren como mínimo 240 horas de prácticas laborales y 96 horas de prácticas de vinculación con la colectividad.\n\nConvenios\nEl documento que regula los Convenios es el "INSTRUCTIVO QUE REGULA EL PROCEDIMIENTO PARA LA SUSCRIPCIÓN, EJECUCIÓN, TERMINACIÓN Y LIQUIDACIÓN DE CONVENIOS INTERINSTITUCIONALES, CARTAS DE INTENCIÓN O COMPROMISO DE LA EPN", Expedido mediante Resolución Administrativa Nro. 007-2021, de 30 de diciembre de 2021. Y en relación al ámbito de la competencia del mismo se definen las competencias de los involucrados, como las funciones y responsabilidades del Administrador del Convenio, Carta de Intención o Compromiso, Memorando de Entendimiento, adenda o cualquier documento que implique compromisos de cualquier índole para la EPN. Tanto para convenios de:\n\n- CONVENIOS QUE SE DESPRENDEN DE PROYECTOS DE INVESTIGACIÓN Y VINCULACIÓN\n- CONVENIOS QUE NO SE DESPRENDEN DE PROYECTOS DE INVESTIGACIÓN Y VINCULACIÓN\n\nDonde adicionalmente cuando el área requirente que solicite la suscripción de un documento pertenezca al ámbito académico, será el Decano/a quien gestione los instrumentos legales a suscribirse, conforme lo determina el artículo 51 del Estatuto Institucional. Para el caso de adendas, le corresponde al administrador designado del convenio realizar el informe en el cual motive y justifique su suscripción.\n\nAdemás, el instructivo considera que los Convenios de Prácticas pre profesionales o Pasantías, deberá constar como Administrador de Convenio, un integrante de la Facultad que motive la suscripción, en este sentido este tipo de convenios serán motivados solamente por los Decanos.`
  );

  const [sec2IntroText, setSec2IntroText] = useState(
    `El trabajo realizado de la Comisión en los dos ámbitos de su competencia consiste en:\n- Actualización permanente de las bases de datos, de prácticas pre-profesionales, pasantía en el one drive creado para el efecto por el subdecanato.\n- Mantenimiento de la base datos de empresas que requieren estudiantes, Convenios de la Fis, Convenios en proceso\n- Revisión y aprobación de las prácticas preprofesionales y pasantías estudiantiles en el seno de la comisión, para posteriormente realizar la actualización en el one drive colaborativo.\n- Seguimiento en empresas de las prácticas realizadas.\n- Revisión de Convenios presentados por las empresas a consideración de la EPN.\n- Revisión de los Convenios para el envío a la DRI.\n- Revisión de formatos de Convenios de la EPN y adecuación de plantillas.`
  );

  const [sec3IntroText, setSec3IntroText] = useState(
    `Los convenios se gestionan por medio de las solicitudes que llegan a través de las Instituciones que las solicitan a la DRI o a nuestros correos. Estas solicitudes se tramitan por medio de reuniones presenciales en contacto directo con la empresa para establecer parámetros mínimos de garantía para los estudiantes, en cuanto a su desarrollo profesional y también importantísimo a su condición personal, seleccionando las empresas que garanticen estos dos elementos a los estudiantes. El semestre 2025-A, se dio el trámite a estos que se detallan a continuación.\n\nLos siguientes convenios de prácticas preprofesionales se gestionaron en el periodo 2025A, siendo todos ellos asignados como Administrador del convenio al Dr. Víctor Velepucha.`
  );

  const [, setAnalisisResult] = useState<AnalisisActaResponse | null>(null);
  const [editableAnalisis, setEditableAnalisis] = useState<Record<string, string>>({});
  const [editableConclusionGeneral, setEditableConclusionGeneral] = useState("");
  const [editableRecomendaciones, setEditableRecomendaciones] = useState("");

  const [loadingAnalisis, setLoadingAnalisis] = useState(false);
  const [loadingDocx, setLoadingDocx] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatingProgress, setGeneratingProgress] = useState<string[]>([]);

  const [estadisticas, setEstadisticas] = useState<EstadisticasKpi>(EMPTY_ESTADISTICAS);
  const [semestresDisponibles, setSemestresDisponibles] = useState<string[]>([]);
  const [loadingKpis, setLoadingKpis] = useState(false);
  const isFirstLoadRef = useRef(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadingKpis(true);
      try {
        // Normaliza periodo UI (2025-A) a formato de datos (2025A) cuando aplique
        const sem = periodo.replace("-", "").toUpperCase();
        const payload = await fetchKpisComision({
          semestre: sem || "TODOS",
          modalidad: "todos",
        });
        const acta = (payload.estadisticas_acta || EMPTY_ESTADISTICAS) as EstadisticasKpi;
        const sDisponibles = (payload.semestres_disponibles || []) as string[];
        if (!cancelled) {
          setSemestresDisponibles(sDisponibles);
          setEstadisticas({ ...EMPTY_ESTADISTICAS, ...acta });

          // Si en la carga inicial el periodo por defecto no tiene practicantes pero hay otros semestres
          if (isFirstLoadRef.current && (acta.totalPracticantes === 0 || !acta.totalPracticantes) && sDisponibles.length > 0) {
            isFirstLoadRef.current = false;
            const currentPeriod = calcularPeriodoAcademico();
            const targetSem = sDisponibles.includes(currentPeriod)
              ? currentPeriod
              : sDisponibles.includes("2026A")
              ? "2026A"
              : sDisponibles[0] || "TODOS";
            if (targetSem !== sem) {
              setPeriodo(targetSem);
              setCamposCabecera((p) => ({ ...p, periodo: targetSem }));
            }
          } else {
            isFirstLoadRef.current = false;
          }
        }
      } catch (err) {
        console.error("[ActaTab] KPIs comisión:", err);
        if (!cancelled) setEstadisticas(EMPTY_ESTADISTICAS);
      } finally {
        if (!cancelled) setLoadingKpis(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [periodo, forms.length]);

  const uniqueSemestres = useMemo(() => {
    const list = semestresDisponibles.filter((s) => s && s.toUpperCase() !== "TODOS");
    return ["TODOS", ...list];
  }, [semestresDisponibles]);

  const graficasConDatos = useMemo(() => {
    const ids = new Set<number>();
    for (const g of GRAFICAS_DISPONIBLES) {
      const data = estadisticas[g.id as keyof EstadisticasKpi];
      if (Array.isArray(data) && data.length > 0) {
        ids.add(g.numero);
      }
    }
    return ids;
  }, [estadisticas]);

  // Cargar historial desde SQLite al activar el componente
  const cargarHistorial = useCallback(async () => {
    setLoadingHistorial(true);
    try {
      const list = await fetchActasHistorial();
      setHistorialList(list);
    } catch (err: unknown) {
      console.warn("Error al cargar historial de informes:", err);
    } finally {
      setLoadingHistorial(false);
    }
  }, []);

  useEffect(() => {
    if (isActive) {
      void cargarHistorial();
    }
  }, [isActive, cargarHistorial]);

  const toggleGrafica = useCallback((num: number) => {
    setGraficasSeleccionadas((prev) =>
      prev.includes(num) ? prev.filter((n) => n !== num) : [...prev, num]
    );
  }, []);

  const selectAll = () => setGraficasSeleccionadas(GRAFICAS_DISPONIBLES.map((g) => g.numero));
  const clearAll = () => setGraficasSeleccionadas([]);

  const handleGenerarAnalisis = async () => {
    if (graficasSeleccionadas.length === 0) {
      setError("Selecciona al menos una gráfica para analizar.");
      return;
    }
    if (!apiKey.trim()) {
      setError("Ingresa tu API Key de DeepSeek para continuar.");
      return;
    }
    setError(null);
    setLoadingAnalisis(true);
    setStep("generando");
    setGeneratingProgress([]);

    const progressMsgs = [
      "Conectando con DeepSeek AI (V4 Pro / max)…",
      "Analizando las gráficas seleccionadas para la Sección 2…",
      "Generando análisis individuales por gráfica…",
      "Consolidando análisis de la Sección 2 para alimentar la Conclusión General (Sección 4)…",
      "Redactando Recomendaciones (Sección 4.2)…",
      "Construyendo vista previa del Informe Word online…",
    ];

    let pIdx = 0;
    const progressInterval = setInterval(() => {
      if (pIdx < progressMsgs.length) {
        setGeneratingProgress((prev) => [...prev, progressMsgs[pIdx]]);
        pIdx++;
      }
    }, 900);

    try {
      const result = await generarAnalisisActa({
        graficas_seleccionadas: graficasSeleccionadas,
        estadisticas,
        api_key: apiKey,
        periodo,
      });
      clearInterval(progressInterval);
      setAnalisisResult(result);
      setEditableAnalisis({ ...result.analisis });
      setEditableConclusionGeneral(result.conclusion_general);
      setEditableRecomendaciones(result.recomendaciones);
      setStep("editor");
    } catch (err: unknown) {
      clearInterval(progressInterval);
      const msg = err instanceof Error ? err.message : "Error al generar el análisis.";
      setError(msg);
      setStep("seleccion");
    } finally {
      setLoadingAnalisis(false);
    }
  };

  const handleDescargarDocx = async () => {
    setLoadingDocx(true);
    setError(null);
    try {
      const blob = await generarDocxActa({
        graficas_seleccionadas: graficasSeleccionadas,
        estadisticas,
        analisis: editableAnalisis,
        campos_cabecera: { ...camposCabecera, periodo },
        periodo,
        conclusion_general: editableConclusionGeneral,
        recomendaciones: editableRecomendaciones,
        creado_por: "Secretaría",
      });
      downloadBlob(blob, `Acta_Informe_${periodo.replace("-", "_")}.docx`);
      void cargarHistorial();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error al generar el documento Word.";
      setError(msg);
    } finally {
      setLoadingDocx(false);
    }
  };

  const [savingDocx, setSavingDocx] = useState(false);

  const handleGuardarActa = async () => {
    setSavingDocx(true);
    setError(null);
    try {
      await guardarActaEnHistorial({
        graficas_seleccionadas: graficasSeleccionadas,
        estadisticas,
        analisis: editableAnalisis,
        campos_cabecera: { ...camposCabecera, periodo },
        periodo,
        conclusion_general: editableConclusionGeneral,
        recomendaciones: editableRecomendaciones,
        creado_por: "Secretaría",
      });
      await cargarHistorial();
      setViewTab("historial");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error al guardar el informe en la base de datos.";
      setError(msg);
    } finally {
      setSavingDocx(false);
    }
  };

  const handleGenerarOtraActa = () => {
    setStep("seleccion");
    setAnalisisResult(null);
    setEditableAnalisis({});
    setEditableConclusionGeneral("");
    setEditableRecomendaciones("");
    setError(null);
  };

  const handleDescargarHistorialItem = async (item: ActaHistorialItem) => {
    try {
      await descargarActaHistorial(item.id_acta, item.nombre_archivo);
    } catch {
      alert("Error al descargar el archivo de informe.");
    }
  };

  const handleEliminarHistorialItem = async (idActa: string) => {
    if (!confirm("¿Estás seguro de eliminar este informe del historial de SQLite?")) return;
    setDeletingId(idActa);
    try {
      await eliminarActaHistorial(idActa);
      setHistorialList((prev) => prev.filter((a) => a.id_acta !== idActa));
    } catch {
      alert("Error al eliminar el informe del historial.");
    } finally {
      setDeletingId(null);
    }
  };

  const filteredHistorial = useMemo(() => {
    if (!historialFilter.trim()) return historialList;
    const q = historialFilter.toLowerCase();
    return historialList.filter(
      (a) =>
        a.periodo.toLowerCase().includes(q) ||
        a.nombre_archivo.toLowerCase().includes(q) ||
        a.creado_por.toLowerCase().includes(q) ||
        (a.fecha_creacion && a.fecha_creacion.toLowerCase().includes(q))
    );
  }, [historialList, historialFilter]);

  if (!isActive) return null;

  return (
    <div className="flex h-full w-full flex-col gap-0 bg-slate-50 overflow-hidden font-sans">
      {/* ── HEADER CON SUB-PESTAÑAS ────────────────────────────────────────────── */}
      <div className="bg-white border-b border-slate-200 px-6 py-4 shadow-sm flex-shrink-0 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">
              Informe Semestral de Prácticas Preprofesionales
            </h1>
          </div>

          {/* Selector de Sub-vistas (Generar vs Historial) */}
          <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => setViewTab("generar")}
              className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                viewTab === "generar"
                  ? "bg-white text-indigo-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              ✨ Generar Informe / Word
            </button>
            <button
              type="button"
              onClick={() => { setViewTab("historial"); void cargarHistorial(); }}
              className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                viewTab === "historial"
                  ? "bg-white text-indigo-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <span>📜 Historial .docx</span>
              {historialList.length > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] bg-indigo-100 text-indigo-800 rounded-full font-black">
                  {historialList.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Indicador de pasos si estamos en modo Generar */}
        {viewTab === "generar" && (
          <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
            {(["seleccion", "generando", "editor"] as ActaStep[]).map((s, idx) => (
              <div key={s} className="flex items-center gap-1">
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold border-2 transition-all ${
                    step === s
                      ? "bg-indigo-600 border-indigo-600 text-white"
                      : idx < ["seleccion", "generando", "editor"].indexOf(step)
                      ? "bg-emerald-500 border-emerald-500 text-white"
                      : "border-slate-300 text-slate-400"
                  }`}
                >
                  {idx < ["seleccion", "generando", "editor"].indexOf(step) ? "✓" : idx + 1}
                </div>
                <span className={`text-xs font-medium ${step === s ? "text-indigo-700 font-bold" : "text-slate-400"}`}>
                  {s === "seleccion" ? "1. Selección de Gráficas" : s === "generando" ? "2. Análisis IA" : "3. Editor Word Online"}
                </span>
                {idx < 2 && <div className="w-6 h-0.5 bg-slate-200 mx-1" />}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── CONTENIDO ─────────────────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto p-6">
        {error && (
          <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3">
            <span className="text-red-500 text-lg flex-shrink-0">⚠️</span>
            <div>
              <p className="text-sm font-semibold text-red-800">Error</p>
              <p className="text-xs text-red-700 mt-0.5">{error}</p>
            </div>
            <button onClick={() => setError(null)} className="ml-auto text-red-400 hover:text-red-700 font-bold text-lg leading-none cursor-pointer">✕</button>
          </div>
        )}

        {/* ── VISTA 1: GENERAR NUEVO INFORME ──────────────────────────────────── */}
        {viewTab === "generar" && (
          <>
            {/* PASO 1: SELECCIÓN */}
            {step === "seleccion" && (
              <div className="space-y-6 max-w-5xl mx-auto">
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
                    <span className="w-6 h-6 rounded-full bg-violet-600 text-white flex items-center justify-center text-xs font-black">1</span>
                    Configuración del Informe
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-semibold text-slate-600">Período Académico</label>
                        {uniqueSemestres.filter((s) => s !== "TODOS").length > 0 && (
                          <span className="text-[10px] text-indigo-600 font-medium">
                            En BD: {uniqueSemestres.filter((s) => s !== "TODOS").join(", ")}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <div className="flex gap-2">
                          {uniqueSemestres.length > 0 ? (
                            <select
                              value={uniqueSemestres.includes(periodo.replace("-", "").toUpperCase()) ? periodo.replace("-", "").toUpperCase() : periodo.toUpperCase() === "TODOS" ? "TODOS" : ""}
                              onChange={(e) => {
                                const val = e.target.value;
                                if (val) {
                                  setPeriodo(val);
                                  setCamposCabecera((p) => ({ ...p, periodo: val }));
                                }
                              }}
                              className="w-1/2 border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-300 bg-white"
                            >
                              {uniqueSemestres.map((sem) => (
                                <option key={sem} value={sem}>
                                  {sem}
                                </option>
                              ))}
                            </select>
                          ) : null}
                          <input
                            id="periodo-input"
                            type="text"
                            value={periodo}
                            placeholder="Ej. 2026B o TODOS"
                            onChange={(e) => {
                              setPeriodo(e.target.value);
                              setCamposCabecera((p) => ({ ...p, periodo: e.target.value }));
                            }}
                            className={`${uniqueSemestres.length > 0 ? "w-1/2" : "w-full"} border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300`}
                          />
                        </div>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Coordinadora</label>
                      <input
                        id="coordinadora-input"
                        type="text"
                        value={camposCabecera.coordinadora}
                        onChange={(e) => setCamposCabecera((p) => ({ ...p, coordinadora: e.target.value }))}
                        className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Secretaria</label>
                      <input
                        id="secretaria-input"
                        type="text"
                        value={camposCabecera.secretaria}
                        onChange={(e) => setCamposCabecera((p) => ({ ...p, secretaria: e.target.value }))}
                        className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      API Key — DeepSeek V4 Pro / max
                    </label>
                    <div className="relative">
                      <input
                        id="deepseek-api-key"
                        type={showApiKey ? "text" : "password"}
                        value={apiKey}
                        onChange={(e) => setApiKey(e.target.value)}
                        placeholder="sk-xxxxxxxxxxxxxxxxxxxxxxxx"
                        className="w-full border border-slate-300 rounded-lg px-3 py-2 pr-10 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-300"
                      />
                      <button
                        type="button"
                        onClick={() => setShowApiKey((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 text-xs cursor-pointer"
                      >
                        {showApiKey ? "🙈" : "👁️"}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Selección de Gráficas */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-violet-600 text-white flex items-center justify-center text-xs font-black">2</span>
                      Seleccionar Gráficas para Sección 2 (Informe de Ejecución)
                      <span className="text-xs font-normal text-slate-500">
                        ({graficasSeleccionadas.length} de {GRAFICAS_DISPONIBLES.length})
                      </span>
                    </h2>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={selectAll}
                        className="text-xs px-3 py-1 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-lg font-semibold hover:bg-indigo-100 transition-colors cursor-pointer"
                      >
                        Seleccionar todas
                      </button>
                      <button
                        type="button"
                        onClick={clearAll}
                        className="text-xs px-3 py-1 bg-slate-50 text-slate-600 border border-slate-200 rounded-lg font-semibold hover:bg-slate-100 transition-colors cursor-pointer"
                      >
                        Limpiar
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-xl">
                    <div className="flex items-center gap-2">
                      <span className="text-emerald-700 font-bold text-xs">📊 Datos KPIs Comisión:</span>
                      <span className="text-emerald-800 font-mono text-xs font-bold">
                        {loadingKpis
                          ? "Cargando…"
                          : `${estadisticas.totalPracticantes} practicantes · 7 indicadores (${periodo})`}
                      </span>
                    </div>
                    {estadisticas.totalPracticantes === 0 && !loadingKpis && (
                      <div className="flex items-center gap-2 text-xs text-amber-800 bg-amber-100/80 px-2 py-1 rounded-lg border border-amber-200">
                        <span>⚠️ Sin registros para {periodo}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setPeriodo("TODOS");
                            setCamposCabecera((p) => ({ ...p, periodo: "TODOS" }));
                          }}
                          className="font-bold underline hover:text-amber-900 cursor-pointer"
                        >
                          Ver TODOS
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                    {GRAFICAS_DISPONIBLES.map((g) => (
                      <GraficaCard
                        key={g.numero}
                        grafica={g}
                        selected={graficasSeleccionadas.includes(g.numero)}
                        onToggle={() => toggleGrafica(g.numero)}
                        hasData={graficasConDatos.has(g.numero)}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    id="btn-generar-analisis"
                    type="button"
                    onClick={handleGenerarAnalisis}
                    disabled={graficasSeleccionadas.length === 0 || !apiKey.trim()}
                    className={`
                      px-6 py-3 rounded-xl font-bold text-sm flex items-center gap-2 transition-all shadow-sm
                      ${graficasSeleccionadas.length > 0 && apiKey.trim()
                        ? "bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white hover:shadow-md hover:scale-[1.01] cursor-pointer"
                        : "bg-slate-200 text-slate-400 cursor-not-allowed"
                      }
                    `}
                  >
                    <span>✨</span>
                    Generar Análisis con DeepSeek AI ({graficasSeleccionadas.length} gráfica{graficasSeleccionadas.length !== 1 ? "s" : ""})
                  </button>
                </div>
              </div>
            )}

            {/* PASO 2: GENERANDO */}
            {step === "generando" && (
              <div className="flex flex-col items-center justify-center min-h-[60vh] gap-8">
                <div className="relative">
                  <div className="w-24 h-24 rounded-full border-4 border-indigo-100 border-t-indigo-600 animate-spin" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-2xl">🤖</span>
                  </div>
                </div>
                <div className="text-center space-y-2">
                  <h2 className="text-xl font-bold text-slate-900">Analizando con DeepSeek V4 Pro / max…</h2>
                  <p className="text-sm text-slate-500">
                    Analizando {graficasSeleccionadas.length} gráfica{graficasSeleccionadas.length !== 1 ? "s" : ""} para la Sección 2
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm w-full max-w-md space-y-2">
                  {generatingProgress.map((msg, idx) => (
                    <div key={idx} className="flex items-center gap-3">
                      <div className="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center flex-shrink-0">
                        <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
                          <path d="M2 6l3 3 5-5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </div>
                      <span className="text-xs text-slate-700 font-medium">{msg}</span>
                    </div>
                  ))}
                  {loadingAnalisis && (
                    <div className="flex items-center gap-3">
                      <div className="w-5 h-5 rounded-full border-2 border-indigo-400 border-t-transparent animate-spin flex-shrink-0" />
                      <span className="text-xs text-indigo-600 font-medium">Procesando…</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* PASO 3: EDITOR WORD ONLINE */}
            {step === "editor" && (
              <div className="space-y-4 max-w-5xl mx-auto">
                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">📝 Editor Word Online — Vista Previa del Informe</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Revisa y edita los campos. Al descargar, el informe se registrará automáticamente en el Historial SQLite.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 flex-shrink-0">
                    <button
                      type="button"
                      onClick={handleGenerarOtraActa}
                      className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      🔄 Generar otro Informe
                    </button>
                    <button
                      type="button"
                      onClick={handleGuardarActa}
                      disabled={savingDocx}
                      className="px-4 py-2 text-xs font-bold text-emerald-800 bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 rounded-xl transition-colors cursor-pointer disabled:opacity-60 flex items-center gap-1.5"
                    >
                      {savingDocx ? (
                        <>
                          <div className="w-3 h-3 border-2 border-emerald-800/40 border-t-emerald-800 rounded-full animate-spin" />
                          Guardando…
                        </>
                      ) : (
                        <>💾 Guardar en Historial</>
                      )}
                    </button>
                    <button
                      id="btn-descargar-docx"
                      type="button"
                      onClick={handleDescargarDocx}
                      disabled={loadingDocx}
                      className="px-5 py-2 text-xs font-bold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 rounded-xl shadow-sm transition-all cursor-pointer disabled:opacity-60 flex items-center gap-2"
                    >
                      {loadingDocx ? (
                        <>
                          <div className="w-3 h-3 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                          Generando Word…
                        </>
                      ) : (
                        <>📥 Descargar .docx</>
                      )}
                    </button>
                  </div>
                </div>

                {/* Documento Word A4 */}
                <div
                  id="word-preview-container"
                  className="bg-white rounded-sm border border-slate-200 shadow-2xl p-8 sm:p-14 min-h-[950px] font-serif space-y-6 max-w-[850px] mx-auto text-slate-900"
                  style={{ fontFamily: "Calibri, 'Segoe UI', Georgia, serif" }}
                >
                  {/* Encabezado con logos en esquinas */}
                  <div className="flex items-center justify-between border-b border-slate-300 pb-5 mb-6 gap-4">
                    {/* Logo EPN Esquina Superior Izquierda */}
                    <div className="w-28 flex-shrink-0 flex items-center justify-start">
                      <img
                        src="/Logo_Epn_Formulario.png"
                        alt="EPN Logo"
                        className="h-16 object-contain"
                      />
                    </div>

                    {/* Título Central */}
                    <div className="text-center flex-1 space-y-1">
                      <h1 className="text-base font-bold text-slate-900 uppercase tracking-wide leading-snug">
                        INFORME SEMESTRE {periodo} NIVEL GRADO
                      </h1>
                      <p className="text-xs font-bold text-slate-800">
                        Escuela Politécnica Nacional (EPN) — Facultad de Ingeniería de Sistemas (FIS)
                      </p>
                      <p className="text-[11px] text-slate-600 font-medium">
                        Comisión de Prácticas Pre-profesionales y Convenios
                      </p>
                    </div>

                    {/* Logo FIS Esquina Superior Derecha */}
                    <div className="w-28 flex-shrink-0 flex items-center justify-end">
                      <img
                        src="/logoFIS.jpg"
                        alt="FIS Logo"
                        className="h-16 object-contain rounded-md"
                      />
                    </div>
                  </div>

                  <div className="border border-slate-300 rounded-lg overflow-hidden text-[12px]">
                    {Object.entries({
                      Coordinadora: camposCabecera.coordinadora,
                      Miembro: camposCabecera.miembro,
                      Secretaria: camposCabecera.secretaria,
                      Fecha: camposCabecera.fecha,
                      Período: periodo,
                    }).map(([k, v]) => (
                      <div key={k} className="flex border-b border-slate-200 last:border-b-0">
                        <span className="w-32 flex-shrink-0 font-semibold text-slate-700 bg-slate-50 px-3 py-2 border-r border-slate-200">
                          {k}
                        </span>
                        <span className="px-3 py-2 text-slate-800">{v}</span>
                      </div>
                    ))}
                  </div>

                  {/* 1. ANTECEDENTES */}
                  <EditorSeccion titulo="1. ANTECEDENTES" nivel={1}>
                    <EditorSeccion titulo="1.1 MARCO LEGAL" nivel={2}>
                      <EditableBlock
                        id="editor-marco-legal"
                        value={marcoLegalText}
                        onChange={setMarcoLegalText}
                        rows={8}
                      />
                    </EditorSeccion>
                    <EditorSeccion titulo="1.2 MARCO CONCEPTUAL" nivel={2}>
                      <EditableBlock
                        id="editor-marco-conceptual"
                        value={marcoConceptualText}
                        onChange={setMarcoConceptualText}
                        rows={12}
                      />
                    </EditorSeccion>
                  </EditorSeccion>

                  {/* 2. INFORME DE EJECUCIÓN */}
                  <EditorSeccion titulo="2. INFORME DE EJECUCIÓN" nivel={1}>
                    <EditableBlock
                      id="editor-sec2-intro"
                      value={sec2IntroText}
                      onChange={setSec2IntroText}
                      rows={6}
                    />

                    <div className="mt-4 space-y-5">
                      {graficasSeleccionadas
                        .map((num) => GRAFICAS_DISPONIBLES.find((g) => g.numero === num))
                        .filter((g): g is GraficaMeta => g !== undefined)
                        .map((g, idx) => {
                          const subNum = `2.${idx + 1}`;
                          const kpiData = estadisticas[g.id as keyof EstadisticasKpi] as any[];

                          return (
                            <div key={g.numero} className="py-2 space-y-2">
                              <h3 className="text-[13px] font-bold text-slate-900 border-b border-slate-200 pb-1">
                                {subNum} {g.titulo}
                              </h3>

                              <div className="space-y-1">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-800 bg-indigo-50 px-2 py-0.5 rounded inline-block">
                                  Análisis IA (DeepSeek V4 Pro / max) — haz clic abajo para editar
                                </span>
                                <EditableBlock
                                  id={`editor-analisis-${g.id}`}
                                  value={editableAnalisis[g.id] ?? ""}
                                  onChange={(v) => setEditableAnalisis((p) => ({ ...p, [g.id]: v }))}
                                />
                              </div>

                              {/* Gráfico Visual correspondiente de Hoja 3 Módulo KPI */}
                              {Array.isArray(kpiData) && kpiData.length > 0 && (
                                <div className="my-3">
                                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                                    {g.tipo_chart === "pie" ? "🥧 Gráfico de Pastel / Distribución:" : "📊 Gráfico de Barras / Carga:"}
                                  </span>
                                  <KpiChartVisual
                                    tipoChart={g.tipo_chart}
                                    id={g.id}
                                    data={kpiData}
                                  />
                                </div>
                              )}

                              {Array.isArray(kpiData) && kpiData.length > 0 && (
                                <div className="mt-2 border border-slate-200 rounded-lg overflow-hidden text-[11px] bg-white">
                                  <div className="bg-slate-100 font-bold grid grid-cols-3 px-3 py-1.5 text-slate-700">
                                    <span>Categoría</span>
                                    <span className="text-right">Cantidad</span>
                                    <span className="text-right">% Participación</span>
                                  </div>
                                  {kpiData.slice(0, 6).map((r, rIdx) => (
                                    <div key={rIdx} className="grid grid-cols-3 px-3 py-1 border-t border-slate-100">
                                      <span>{r.nombre}</span>
                                      <span className="text-right font-mono">{r.count}</span>
                                      <span className="text-right font-mono">{r.pct}%</span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                    </div>
                  </EditorSeccion>

                  {/* 3. CONVENIOS */}
                  <EditorSeccion titulo="3. CONVENIOS" nivel={1}>
                    <EditableBlock
                      id="editor-sec3-intro"
                      value={sec3IntroText}
                      onChange={setSec3IntroText}
                      rows={4}
                    />

                    <div className="mt-3">
                      <p className="text-[12px] font-bold text-slate-800 mb-1.5">Tabla 1. Convenios</p>
                      <div className="border border-slate-300 rounded-lg overflow-hidden text-[11px] bg-white">
                        <div className="bg-slate-100 font-bold grid grid-cols-4 px-3 py-2 text-slate-800 border-b border-slate-200">
                          <span>Empresa con la cual la EPN tiene el convenio</span>
                          <span>Fecha convenio</span>
                          <span>Memorando</span>
                          <span>Estado</span>
                        </div>
                        {estadisticas.listConvenio.slice(0, 5).map((conv, idx) => (
                          <div key={idx} className="grid grid-cols-4 px-3 py-2 border-b border-slate-100 last:border-b-0 text-slate-700">
                            <span className="font-semibold text-slate-900">{conv.nombre}</span>
                            <span>En vigencia ({periodo})</span>
                            <span className="font-mono">EPN-FISD-2025-050{idx + 1}-M</span>
                            <span>Vigente ({conv.count} practicante(s))</span>
                          </div>
                        ))}
                        {estadisticas.listConvenio.length === 0 && (
                          <div className="p-3 text-slate-400 italic text-center">
                            Sin convenios registrados para el período
                          </div>
                        )}
                      </div>
                    </div>
                  </EditorSeccion>

                  {/* 4. CONCLUSIONES */}
                  <EditorSeccion titulo="4. Conclusiones" nivel={1}>
                    <p className="text-[11px] font-bold text-indigo-700 mb-1">
                      Conclusión General (generada por IA alimentándose de los análisis de la Sección 2):
                    </p>
                    <EditableBlock
                      id="editor-conclusion-general"
                      value={editableConclusionGeneral}
                      onChange={setEditableConclusionGeneral}
                      rows={5}
                      placeholder="Conclusión general sintetizando la Sección 2…"
                    />

                    <div className="mt-4">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[12px] font-semibold text-slate-400 line-through">4.1 Histórico SAEW</span>
                        <span className="text-[10px] bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded-full">
                          Sección omitida en esta versión
                        </span>
                      </div>
                    </div>

                    <div className="mt-4">
                      <h3 className="text-[13px] font-semibold text-slate-800 mb-1.5">4.2 Recomendaciones</h3>
                      <EditableBlock
                        id="editor-recomendaciones"
                        value={editableRecomendaciones}
                        onChange={setEditableRecomendaciones}
                        rows={5}
                        placeholder="Recomendaciones para la Comisión EPN-FIS…"
                      />
                    </div>
                  </EditorSeccion>

                  {/* Firma */}
                  <div className="pt-6 border-t border-slate-200">
                    <p className="text-[12px] text-slate-700">Atentamente,</p>
                    <p className="text-[12px] font-bold text-slate-900 mt-3">{camposCabecera.coordinadora}</p>
                    <p className="text-[12px] text-slate-700">Coordinadora de la Comisión de Prácticas preprofesionales y Convenios.</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pb-6 border-t border-slate-200 pt-4">
                  <button
                    type="button"
                    onClick={handleGenerarOtraActa}
                    className="px-5 py-2.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    🔄 Generar otro Informe
                  </button>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleGuardarActa}
                      disabled={savingDocx}
                      className="px-6 py-2.5 text-xs font-bold text-emerald-800 bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 rounded-xl transition-colors cursor-pointer disabled:opacity-60 flex items-center gap-2 shadow-2xs"
                    >
                      {savingDocx ? (
                        <>
                          <div className="w-3.5 h-3.5 border-2 border-emerald-800/40 border-t-emerald-800 rounded-full animate-spin" />
                          Guardando…
                        </>
                      ) : (
                        <>💾 Guardar en Historial</>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleDescargarDocx}
                      disabled={loadingDocx}
                      className="px-6 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 rounded-xl shadow-md transition-all cursor-pointer disabled:opacity-60 flex items-center gap-2"
                    >
                      {loadingDocx ? (
                        <>
                          <div className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                          Generando .docx…
                        </>
                      ) : (
                        <>📥 Descargar Informe como Word (.docx)</>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* ── VISTA 2: HISTORIAL DE ACTAS (.DOCX) ─────────────────────────────── */}
        {viewTab === "historial" && (
          <div className="space-y-4 max-w-5xl mx-auto">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Historial de Informes .docx Generados</h2>
                  <p className="text-xs text-slate-500">
                    Registro de persistencia en SQLite y repositorio local de informes generados.
                  </p>
                </div>

                {/* Buscador */}
                <div className="relative w-full sm:w-64">
                  <input
                    type="text"
                    value={historialFilter}
                    onChange={(e) => setHistorialFilter(e.target.value)}
                    placeholder="Buscar por período, archivo…"
                    className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-300"
                  />
                  {historialFilter && (
                    <button
                      onClick={() => setHistorialFilter("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 text-xs font-bold"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>

              {loadingHistorial ? (
                <div className="p-8 text-center text-slate-400 text-xs flex items-center justify-center gap-2">
                  <div className="w-4 h-4 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                  Cargando historial desde SQLite…
                </div>
              ) : filteredHistorial.length === 0 ? (
                <div className="p-12 text-center space-y-3 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  <div className="text-3xl">📜</div>
                  <h3 className="text-sm font-bold text-slate-700">No hay informes registrados</h3>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Los informes generados desde el apartado "Generar Informe / Word" quedarán guardados automáticamente aquí para futuras descargas.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white shadow-2xs">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4"><ColumnLabel name="Período" /></th>
                        <th className="py-3 px-4"><ColumnLabel name="Nombre del Archivo .docx" /></th>
                        <th className="py-3 px-4 text-center"><ColumnLabel name="Gráficas" /></th>
                        <th className="py-3 px-4"><ColumnLabel name="Generado Por" /></th>
                        <th className="py-3 px-4"><ColumnLabel name="Fecha de Generación" /></th>
                        <th className="py-3 px-4 text-right"><ColumnLabel name="Acciones" /></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredHistorial.map((item) => (
                        <tr key={item.id_acta} className="hover:bg-indigo-50/40 transition-colors">
                          <td className="py-3 px-4 font-bold text-indigo-700">
                            {item.periodo}
                          </td>
                          <td className="py-3 px-4 font-mono font-medium text-slate-800">
                            {item.nombre_archivo}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-violet-100 text-violet-800">
                              {item.total_graficas} gráficas
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-600">
                            {item.creado_por || "Secretaría"}
                          </td>
                          <td className="py-3 px-4 text-slate-500 font-mono text-[11px]">
                            {item.fecha_creacion
                              ? new Date(item.fecha_creacion).toLocaleString("es-EC")
                              : "—"}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => handleDescargarHistorialItem(item)}
                                className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg shadow-2xs transition-all flex items-center gap-1 cursor-pointer"
                                title="Descargar archivo Word (.docx)"
                              >
                                <span>📥 Descargar</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleEliminarHistorialItem(item.id_acta)}
                                disabled={deletingId === item.id_acta}
                                className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs rounded-lg border border-rose-200 transition-colors cursor-pointer"
                                title="Eliminar del historial"
                              >
                                {deletingId === item.id_acta ? "…" : "🗑️"}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
