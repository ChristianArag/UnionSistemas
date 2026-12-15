"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { useAuth } from "@/contexts/AuthContext";
import { Icon } from "@/components/ui/Icons";

interface InicioProcesoTabProps {
  isActive: boolean;
  onTabChange?: (tab: any, newFormId?: string) => void;
}

// ─── Helpers ────────────────────────────────────────────────────────────────

/** Extrae el valor de una línea "Clave: valor" del textarea de empresa */
function extraerCampoEmpresa(texto: string, clave: string): string {
  const regex = new RegExp(`^${clave}:\\s*(.*)$`, "m");
  const match = texto.match(regex);
  return match?.[1]?.trim() ?? "";
}

// ─── Subcomponente: Modal de Carta Formal ───────────────────────────────────

interface CartaModalProps {
  onClose: () => void;
  studentData: {
    nombres: string;
    apellidos: string;
    cedula: string;
    carrera: string;
    emailInstitucional: string;
    emailPersonal: string;
    semestre: string;
    celular: string;
    fechaInicio: string;
    fechaFin: string;
  };
  empresaData: {
    razonSocial: string;
    ruc: string;
    responsable: string;
    cargo: string;
    telefono: string;
    celularEmpresa: string;
    correoEmpresa: string;
    direccion: string;
    sitioWeb: string;
  };
  tipoText: string;
  tutorEmail: string;
}

function CartaFormalModal({
  onClose,
  studentData,
  empresaData,
  tipoText,
  tutorEmail,
}: CartaModalProps) {
  const cartaRef = useRef<HTMLDivElement>(null);

  // Fecha actual formateada
  const fechaHoy = new Date().toLocaleDateString("es-EC", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const nombreCompleto =
    `${studentData.apellidos} ${studentData.nombres}`.trim() || "Estudiante EPN";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Barra superior del modal */}
        <div className="bg-[#0F2C59] px-6 py-3 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <Icon.FileText size={18} className="text-white" />
            <div>
              <p className="text-white text-sm font-bold tracking-wide">
                Carta de Solicitud — Vista Previa
              </p>
              <p className="text-slate-300 text-[10px]">
                Este es el documento que se adjuntará a su notificación
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-white/70 hover:text-white transition text-xl leading-none cursor-pointer"
            aria-label="Cerrar"
          >
            <Icon.X size={16} />
          </button>
        </div>

        {/* Contenido scrollable de la carta */}
        <div className="overflow-y-auto flex-1 bg-slate-100 p-6">
          {/* Hoja carta A4-like */}
          <div
            ref={cartaRef}
            className="bg-white mx-auto shadow-lg rounded-lg overflow-hidden"
            style={{ maxWidth: "720px", fontFamily: "'Times New Roman', Times, serif" }}
          >
            {/* Encabezado con logo y datos institucionales */}
            <div className="border-b-4 border-[#0F2C59] px-10 pt-8 pb-5">
              <div className="flex items-center gap-5">
                <div className="shrink-0">
                  <Image
                    src="/EPN_logo_big.png"
                    alt="Logo Escuela Politécnica Nacional"
                    width={90}
                    height={90}
                    className="object-contain"
                  />
                </div>
                <div className="flex-1">
                  <p className="text-[10px] text-slate-500 uppercase tracking-widest font-sans">
                    República del Ecuador
                  </p>
                  <h1 className="text-[15px] font-bold text-[#0F2C59] leading-tight">
                    ESCUELA POLITÉCNICA NACIONAL
                  </h1>
                  <p className="text-[11px] text-slate-600 font-sans">
                    Facultad de Ingeniería de Sistemas — Prácticas Preprofesionales
                  </p>
                </div>
                <div className="text-right text-[10px] text-slate-500 font-sans shrink-0">
                  <p className="font-semibold text-slate-700">Quito, {fechaHoy}</p>
                  <p className="mt-0.5">practicasfis@epn.edu.ec</p>
                  <p>www.epn.edu.ec</p>
                </div>
              </div>
            </div>

            {/* Cuerpo de la carta */}
            <div className="px-10 py-7 space-y-5 text-[12px] text-slate-800 leading-relaxed">
              {/* Destinatarios */}
              <div className="text-[11px] text-slate-600 space-y-0.5">
                <p>
                  <span className="font-bold">Para:</span>{" "}
                  {tutorEmail} / practicasfis@epn.edu.ec
                </p>
                <p>
                  <span className="font-bold">De:</span>{" "}
                  {nombreCompleto} &lt;{studentData.emailInstitucional}&gt;
                </p>
                <p>
                  <span className="font-bold">Asunto:</span> Notificación de inicio de
                  prácticas preprofesionales ({tipoText})
                </p>
              </div>

              <hr className="border-slate-200" />

              {/* Saludo y cuerpo formal */}
              <div className="space-y-3">
                <p>
                  Estimados señores/señoras autoridades académicas y coordinadores de
                  Prácticas Preprofesionales de la Facultad de Ingeniería de Sistemas:
                </p>
                <p>
                  Por medio de la presente, yo,{" "}
                  <strong>{nombreCompleto}</strong>, estudiante de la carrera de{" "}
                  <strong>
                    {studentData.carrera || "Ingeniería en Sistemas / Computación"}
                  </strong>
                  , con cédula de ciudadanía <strong>{studentData.cedula || "—"}</strong>,
                  me dirijo a ustedes con el propósito de notificar formalmente el inicio
                  de mis prácticas preprofesionales en la modalidad de{" "}
                  <strong>{tipoText}</strong>.
                </p>
                <p>
                  En cumplimiento con los lineamientos establecidos por la Escuela
                  Politécnica Nacional para la realización de prácticas preprofesionales,
                  solicito respetuosamente la apertura de mi expediente académico digital
                  en el sistema institucional, a fin de dar seguimiento formal al proceso y
                  proceder con el registro y llenado de los informes correspondientes.
                </p>
                <p>
                  Las prácticas se llevarán a cabo en la institución o empresa que se
                  detalla a continuación, durante el período comprendido entre el{" "}
                  <strong>
                    {studentData.fechaInicio || "___/___/______"}
                  </strong>{" "}
                  y el{" "}
                  <strong>
                    {studentData.fechaFin || "___/___/______"}
                  </strong>
                  , bajo la supervisión del responsable indicado.
                </p>
              </div>

              {/* Datos del Estudiante */}
              <div className="rounded-lg border border-[#0F2C59]/20 overflow-hidden">
                <div className="bg-[#0F2C59] px-4 py-2">
                  <p className="text-white text-[11px] font-bold tracking-wider uppercase">
                    Datos del Estudiante
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 px-4 py-3 text-[11px]">
                  <FieldRow label="Apellidos" value={studentData.apellidos} />
                  <FieldRow label="Nombres" value={studentData.nombres} />
                  <FieldRow label="Cédula" value={studentData.cedula} />
                  <FieldRow label="Carrera" value={studentData.carrera} />
                  <FieldRow label="Semestre" value={studentData.semestre} />
                  <FieldRow label="Número celular" value={studentData.celular} />
                  <FieldRow label="Correo personal" value={studentData.emailPersonal} />
                  <FieldRow
                    label="Correo institucional"
                    value={studentData.emailInstitucional}
                  />
                  <FieldRow
                    label="Fecha de inicio de prácticas"
                    value={studentData.fechaInicio}
                  />
                  <FieldRow
                    label="Fecha de fin de prácticas"
                    value={studentData.fechaFin}
                  />
                </div>
              </div>

              {/* Datos de la Empresa */}
              <div className="rounded-lg border border-emerald-700/20 overflow-hidden">
                <div className="bg-emerald-700 px-4 py-2">
                  <p className="text-white text-[11px] font-bold tracking-wider uppercase">
                    Datos de la Empresa o Institución
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 px-4 py-3 text-[11px]">
                  <FieldRow label="Razón social" value={empresaData.razonSocial} />
                  <FieldRow label="RUC" value={empresaData.ruc} />
                  <FieldRow label="Responsable" value={empresaData.responsable} />
                  <FieldRow label="Cargo del responsable" value={empresaData.cargo} />
                  <FieldRow label="Teléfono" value={empresaData.telefono} />
                  <FieldRow label="Número convencional" value={empresaData.celularEmpresa} />
                  <FieldRow
                    label="Correo de contacto (empresarial)"
                    value={empresaData.correoEmpresa}
                  />
                  <FieldRow label="Dirección" value={empresaData.direccion} />
                  <FieldRow label="Sitio web" value={empresaData.sitioWeb} />
                </div>
              </div>

              {/* Cierre formal */}
              <div className="space-y-2 pt-1">
                <p>
                  En espera de una respuesta favorable a la presente solicitud, y
                  agradeciendo de antemano la atención brindada, me suscribo de ustedes
                  atentamente.
                </p>
              </div>

              {/* Firma */}
              <div className="pt-6 pb-2 text-[11px]">
                <div className="w-48 border-t border-slate-400 pt-2">
                  <p className="font-bold">{nombreCompleto}</p>
                  <p className="text-slate-500">{studentData.emailInstitucional}</p>
                  {studentData.celular && (
                    <p className="text-slate-500">{studentData.celular}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Pie de página */}
            <div className="border-t-2 border-[#0F2C59]/20 bg-slate-50 px-10 py-3 text-center">
              <p className="text-[9px] text-slate-400 font-sans tracking-wide">
                ESCUELA POLITÉCNICA NACIONAL · Ladrón de Guevara E11-253 · Quito,
                Ecuador · Tel: (02) 297-6300 · www.epn.edu.ec
              </p>
            </div>
          </div>
        </div>

        {/* Footer del modal */}
        <div className="shrink-0 bg-slate-50 border-t border-slate-200 px-6 py-3 flex justify-end">
          <button
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white px-5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
          >
            Cerrar vista previa
          </button>
        </div>
      </div>
    </div>
  );
}

/** Fila de campo etiqueta-valor para la carta */
function FieldRow({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex gap-1 min-w-0">
      <span className="text-slate-500 shrink-0">{label}:</span>
      <span className="font-semibold text-slate-800 truncate">
        {value?.trim() || <span className="text-slate-300 italic">—</span>}
      </span>
    </div>
  );
}

// ─── Componente Principal ───────────────────────────────────────────────────

export function InicioProcesoTab({ isActive, onTabChange }: InicioProcesoTabProps) {
  const { user, activeForm, crearNuevoInforme } = useAuth();

  const activeTipo = (activeForm?.datos as any)
    ?.fase_1_registro_estudiante?.informacion_practicas?.tipo_practica;
  const existingTipo = activeTipo;

  const [selectedTipo, setSelectedTipo] = useState<string>(
    existingTipo === "SERVICIO_COMUNITARIO" ? "SERVICIO_COMUNITARIO" : "LABORAL"
  );
  const [sending, setSending] = useState(false);
  const [sentSuccess, setSentSuccess] = useState(false);
  const [showCarta, setShowCarta] = useState(false);
  const [hasViewedCarta, setHasViewedCarta] = useState(false);

  const handleOpenCarta = () => {
    setHasViewedCarta(true);
    setShowCarta(true);
  };

  // Campos extra que no vienen de la BD
  const [semestre, setSemestre] = useState("");
  const [celular, setCelular] = useState("");
  const [emailPersonal, setEmailPersonal] = useState("");
  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaFin, setFechaFin] = useState("");

  const [razonSocial, setRazonSocial] = useState("");
  const [ruc, setRuc] = useState("");
  const [responsable, setResponsable] = useState("");
  const [cargoResponsable, setCargoResponsable] = useState("");
  const [telefonoEmpresa, setTelefonoEmpresa] = useState("");
  const [celularEmpresa, setCelularEmpresa] = useState("");
  const [correoEmpresa, setCorreoEmpresa] = useState("");
  const [direccionEmpresa, setDireccionEmpresa] = useState("");
  const [sitioWebEmpresa, setSitioWebEmpresa] = useState("");
  const [empresaStep, setEmpresaStep] = useState(0);

  const empresaFields = [
    { id: "razonSocial", label: "Razón Social", placeholder: "Ej. Empresa ABC C.A.", value: razonSocial, setter: setRazonSocial, type: "text" },
    { id: "ruc", label: "RUC", placeholder: "1790000000001", value: ruc, setter: setRuc, type: "text" },
    { id: "responsable", label: "Responsable", placeholder: "Nombre del Representante/Tutor Institucional", value: responsable, setter: setResponsable, type: "text" },
    { id: "cargoResponsable", label: "Cargo del Responsable", placeholder: "Gerente, Jefe de Área...", value: cargoResponsable, setter: setCargoResponsable, type: "text" },
    { id: "telefonoEmpresa", label: "Teléfono (Convencional)", placeholder: "02-222-2222", value: telefonoEmpresa, setter: setTelefonoEmpresa, type: "text" },
    { id: "celularEmpresa", label: "Celular Empresarial", placeholder: "0999999999", value: celularEmpresa, setter: setCelularEmpresa, type: "text" },
    { id: "correoEmpresa", label: "Correo de Contacto", placeholder: "contacto@empresa.com", value: correoEmpresa, setter: setCorreoEmpresa, type: "email" },
    { id: "sitioWebEmpresa", label: "Sitio Web", placeholder: "www.empresa.com", value: sitioWebEmpresa, setter: setSitioWebEmpresa, type: "text" },
    { id: "direccionEmpresa", label: "Dirección", placeholder: "Dirección completa de la entidad receptora", value: direccionEmpresa, setter: setDireccionEmpresa, type: "text" }
  ];

  useEffect(() => {
    if (existingTipo) {
      setSelectedTipo(
        existingTipo === "SERVICIO_COMUNITARIO" ? "SERVICIO_COMUNITARIO" : "LABORAL"
      );
    }
  }, [existingTipo]);

  // Al cambiar tipo de práctica
  const handleTipoChange = (tipo: string) => {
    setSelectedTipo(tipo);
  };

  const tutorEmail = user?.tutor_academico || "CARLOS.ANDRADE@EPN.EDU.EC";
  const studentEmail = user?.email || "estudiante@epn.edu.ec";
  const studentName =
    `${user?.nombres ?? ""} ${user?.apellidos ?? ""}`.trim() || "Estudiante EPN";
  const tipoText =
    selectedTipo === "SERVICIO_COMUNITARIO" ? "Servicio Comunitario" : "Prácticas Laborales";

  const empresaData = {
    razonSocial,
    ruc,
    responsable,
    cargo: cargoResponsable,
    telefono: telefonoEmpresa,
    celularEmpresa,
    correoEmpresa,
    direccion: direccionEmpresa,
    sitioWeb: sitioWebEmpresa,
  };

  const studentData = {
    nombres: user?.nombres || "",
    apellidos: user?.apellidos || "",
    cedula: user?.cedula || "",
    carrera: user?.carrera || "",
    emailInstitucional: studentEmail,
    emailPersonal,
    semestre,
    celular,
    fechaInicio,
    fechaFin,
  };

  const handleSendEmail = async () => {
    setSending(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 800));
      setSentSuccess(true);
      // Pasar datos de empresa y fechas para pre-poblar el formulario Excel
      const newForm = await crearNuevoInforme(selectedTipo, {
        razonSocial: empresaData.razonSocial,
        ruc: empresaData.ruc,
        responsable: empresaData.responsable,
        cargo: empresaData.cargo,
        telefono: empresaData.telefono,
        celularEmpresa: empresaData.celularEmpresa, // → campo "Celular" del Excel
        correoEmpresa: empresaData.correoEmpresa,
        direccion: empresaData.direccion,
        sitioWeb: empresaData.sitioWeb,
        fechaInicio,
        fechaFin,
      });
      setTimeout(() => {
        setSending(false);
        setSentSuccess(false);
        onTabChange?.("drafts", newForm?.id ?? undefined);
      }, 3500);
    } catch (err) {
      console.error("[InicioProcesoTab] Error:", err);
      setSending(false);
    }
  };

  return (
    <>
      {/* Modal de Carta Formal */}
      {showCarta && (
        <CartaFormalModal
          onClose={() => setShowCarta(false)}
          studentData={studentData}
          empresaData={empresaData}
          tipoText={tipoText}
          tutorEmail={tutorEmail}
        />
      )}

      <section
        id="init-process-tab"
        className={`tab-panel flex flex-col ${isActive ? "active" : ""}`}
      >
        <div className="flex-1 flex items-start justify-center py-1 overflow-hidden">
          {/* Recuadro flotante de correo con alto máximo restringido para que encaje en pantalla */}
          <div className="w-full max-w-4xl rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden flex flex-col max-h-[calc(100vh-6rem)]">
            {/* Encabezado del mensaje (Fijo) */}
            <div className="bg-[#0F2C59] px-6 py-3.5 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <Icon.Mail size={20} className="text-white" />
                <div>
                  <h3 className="text-sm font-bold tracking-wide">
                    Notificación de Inicio de Prácticas
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    Mensaje oficial para apertura de expediente
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-white/10 px-3 py-1 text-[10px] font-semibold text-slate-200">
                  Borrador de Notificación
                </span>
                {onTabChange && (
                  <button
                    type="button"
                    onClick={() => onTabChange("drafts")}
                    title="Volver a Informes en Trámite"
                    className="flex items-center justify-center w-7 h-7 rounded-full bg-white/10 hover:bg-white/25 text-slate-200 hover:text-white transition-colors cursor-pointer"
                    aria-label="Cerrar y volver a Informes en Trámite"
                  >
                    <Icon.X size={12} />
                  </button>
                )}
              </div>
            </div>

            {/* Cuerpo del formulario con Scroll interno suave */}
            <div className="p-5 space-y-3.5 text-xs text-slate-700 overflow-y-auto flex-1">
              {/* Campos De / Para / Asunto */}
              <div className="grid gap-2 bg-slate-50/80 p-3 rounded-xl border border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="w-16 font-bold text-slate-500 text-right shrink-0">De:</span>
                  <span className="font-semibold text-slate-800 truncate">
                    {studentName} &lt;{studentEmail}&gt;
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-16 font-bold text-slate-500 text-right shrink-0">Para:</span>
                  <span className="font-semibold text-[#0F2C59] truncate">
                    {tutorEmail}, practicasfis@epn.edu.ec
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-16 font-bold text-slate-500 text-right shrink-0">
                    Asunto:
                  </span>
                  <span className="font-medium text-slate-900 bg-white px-2 py-1 rounded border border-slate-200 flex-1 truncate">
                    Comienzo de prácticas preprofesionales
                  </span>
                </div>
              </div>

              {/* Selección de Tipo de Práctica */}
              <div className="space-y-1.5 pt-0.5">
                <label className="block font-bold text-slate-800">
                  Seleccione el Tipo de Práctica Preprofesional:
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleTipoChange("LABORAL")}
                    className={`p-2.5 rounded-xl border text-left flex items-center gap-3 transition cursor-pointer ${
                      selectedTipo === "LABORAL"
                        ? "border-[#0F2C59] bg-[#EEF2F8]/80 ring-2 ring-[#0F2C59]/15 font-bold text-[#0F2C59]"
                        : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                        selectedTipo === "LABORAL"
                          ? "border-[#0F2C59]/25 bg-white text-[#0F2C59]"
                          : "border-slate-200 bg-slate-50 text-slate-600"
                      }`}
                    >
                      <Icon.Briefcase size={18} strokeWidth={1.75} />
                    </span>
                    <div>
                      <div className="text-xs font-bold">Prácticas Laborales</div>
                      <div className="text-[10px] font-mono text-slate-500 font-normal">
                        Meta: 240 horas
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTipoChange("SERVICIO_COMUNITARIO")}
                    className={`p-2.5 rounded-xl border text-left flex items-center gap-3 transition cursor-pointer ${
                      selectedTipo === "SERVICIO_COMUNITARIO"
                        ? "border-[#0F766E] bg-[#F0FDFA] ring-2 ring-[#0F766E]/15 font-bold text-[#115E59]"
                        : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                        selectedTipo === "SERVICIO_COMUNITARIO"
                          ? "border-[#0F766E]/25 bg-white text-[#115E59]"
                          : "border-slate-200 bg-slate-50 text-slate-600"
                      }`}
                    >
                      <Icon.Handshake size={18} strokeWidth={1.75} />
                    </span>
                    <div>
                      <div className="text-xs font-bold">Servicio Comunitario</div>
                      <div className="text-[10px] font-mono text-slate-500 font-normal">
                        Meta: 96 horas
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Campos extra del estudiante (para la carta) */}
              <div className="space-y-1.5 pt-0.5">
                <div className="flex items-center justify-between">
                  <label className="block font-bold text-slate-800">
                    Datos adicionales del estudiante:
                  </label>
                  <span className="text-[10px] text-slate-400 italic">
                    Requeridos para la carta formal
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 bg-slate-50/80 p-3 rounded-xl border border-slate-100">
                  <div className="flex flex-col gap-0.5">
                    <label className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
                      Semestre
                    </label>
                    <input
                      type="text"
                      value={semestre}
                      onChange={(e) => setSemestre(e.target.value)}
                      placeholder="Ej: Octavo"
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F2C59]/30 focus:border-[#0F2C59] transition"
                    />
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <label className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
                      Número celular
                    </label>
                    <input
                      type="text"
                      value={celular}
                      onChange={(e) => setCelular(e.target.value)}
                      placeholder="0999 999 999"
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F2C59]/30 focus:border-[#0F2C59] transition"
                    />
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <label className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
                      Correo personal
                    </label>
                    <input
                      type="email"
                      value={emailPersonal}
                      onChange={(e) => setEmailPersonal(e.target.value)}
                      placeholder="correo@gmail.com"
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F2C59]/30 focus:border-[#0F2C59] transition"
                    />
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <label className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
                      Correo institucional
                    </label>
                    <input
                      type="text"
                      value={studentEmail}
                      readOnly
                      className="rounded-lg border border-slate-100 bg-slate-100 px-2.5 py-1 text-xs text-slate-500 cursor-not-allowed"
                    />
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <label className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
                      Fecha de inicio de prácticas
                    </label>
                    <input
                      type="date"
                      value={fechaInicio}
                      onChange={(e) => setFechaInicio(e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F2C59]/30 focus:border-[#0F2C59] transition"
                    />
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <label className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
                      Fecha de fin de prácticas
                    </label>
                    <input
                      type="date"
                      value={fechaFin}
                      onChange={(e) => setFechaFin(e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F2C59]/30 focus:border-[#0F2C59] transition"
                    />
                  </div>
                </div>
              </div>

              {/* Datos de la empresa editables (Paso a paso) */}
              <div className="space-y-4 pt-2">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <label className="block font-bold text-slate-800">
                    Datos de la Empresa o Institución:
                  </label>
                  <span className="text-[10px] text-slate-400 italic font-medium bg-slate-100 px-2 py-0.5 rounded-full">
                    Paso {empresaStep + 1} de {empresaFields.length}
                  </span>
                </div>
                
                {/* Barra de progreso minimalista */}
                <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                  <div 
                    className="bg-[#0F2C59] h-full transition-all duration-300 ease-out" 
                    style={{ width: `${((empresaStep + 1) / empresaFields.length) * 100}%` }}
                  />
                </div>
                
                {/* Contenedor del campo activo */}
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm min-h-[100px] flex flex-col justify-center animate-in fade-in zoom-in-95 duration-200">
                  <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center justify-between">
                    {empresaFields[empresaStep].label}
                  </label>
                  <input 
                    type={empresaFields[empresaStep].type} 
                    value={empresaFields[empresaStep].value} 
                    onChange={(e) => empresaFields[empresaStep].setter(e.target.value)} 
                    className="w-full rounded-lg border-b-2 border-transparent bg-slate-50/50 px-3 py-2.5 text-sm text-slate-800 focus:outline-none focus:border-[#0F2C59] focus:bg-white transition-colors" 
                    placeholder={empresaFields[empresaStep].placeholder}
                  />
                </div>
                
                {/* Navegación */}
                <div className="flex items-center justify-between pt-1">
                  <button 
                    type="button" 
                    onClick={() => setEmpresaStep(Math.max(0, empresaStep - 1))}
                    disabled={empresaStep === 0}
                    className={`text-xs px-4 py-1.5 rounded-lg font-medium transition ${empresaStep === 0 ? "text-slate-300 cursor-not-allowed" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"}`}
                  >
                    Anterior
                  </button>
                  
                  {empresaStep < empresaFields.length - 1 ? (
                    <button 
                      type="button" 
                      onClick={() => setEmpresaStep(Math.min(empresaFields.length - 1, empresaStep + 1))}
                      className="text-xs px-4 py-1.5 rounded-lg bg-slate-100 text-[#0F2C59] font-bold hover:bg-[#0F2C59]/10 transition flex items-center gap-1.5"
                    >
                      Siguiente <Icon.ChevronRight size={14} />
                    </button>
                  ) : (
                    <div className="text-[10px] text-emerald-600 font-bold bg-emerald-50 px-3 py-1.5 rounded-lg flex items-center gap-1.5 shadow-sm">
                      <Icon.Check size={14} strokeWidth={3} /> Completado
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Footer Fijo con Botones siempre visibles */}
            <div className="bg-slate-50/90 border-t border-slate-200 px-6 py-3 shrink-0 flex items-center justify-between gap-3">
              {sentSuccess ? (
                <div className="w-full p-2.5 rounded-xl border border-emerald-300 bg-emerald-100 text-emerald-900 text-center font-bold text-xs flex items-center justify-center gap-2 animate-in fade-in">
                  <Icon.Check size={14} strokeWidth={2.5} /> Correo notificado con éxito a las autoridades.
                  Su tutor puede revisar los cambios en su trámite. 
                  Redirigiendo al informe…
                </div>
              ) : (
                <>
                  {!hasViewedCarta ? (
                    <span className="text-[11px] text-amber-700 font-medium flex items-center gap-1.5 bg-amber-50 px-3 py-1.5 rounded-lg border border-amber-200">
                      <Icon.AlertTriangle size={13} /> Debe generar y revisar la <strong>Carta de solicitud</strong> antes de enviar.
                    </span>
                  ) : (
                    <span className="text-[11px] text-emerald-700 font-medium flex items-center gap-1.5 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200">
                      <Icon.Check size={13} strokeWidth={2.5} /> Carta revisada. Listo para notificar a las autoridades.
                    </span>
                  )}

                  <div className="flex items-center gap-3 shrink-0">
                    {/* Botón Carta de Solicitud */}
                    <button
                      type="button"
                      onClick={handleOpenCarta}
                      className="rounded-xl border border-[#0F2C59] bg-white px-4 py-2.5 text-xs font-bold text-[#0F2C59] shadow-sm hover:bg-[#0F2C59]/5 transition flex items-center gap-2 cursor-pointer shrink-0"
                    >
                      <Icon.FileText size={14} /> Carta de solicitud
                    </button>

                    {/* Botón Enviar correo */}
                    <button
                      type="button"
                      disabled={sending || !hasViewedCarta}
                      onClick={handleSendEmail}
                      title={!hasViewedCarta ? "Primero debe revisar la Carta de solicitud" : ""}
                      className="rounded-xl bg-[#0F2C59] px-5 py-2.5 text-xs font-bold text-white shadow-md hover:bg-[#1A3E75] transition disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-[#0F2C59] flex items-center gap-2 shrink-0"
                    >
                      {sending ? (
                        <>
                          <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                          Notificando autoridades…
                        </>
                      ) : (
                        <><Icon.Mail size={14} /> Enviar correo y Continuar al Informe</>
                      )}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
