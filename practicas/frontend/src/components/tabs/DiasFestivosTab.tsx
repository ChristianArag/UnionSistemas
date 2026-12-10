"use client";

import { useEffect, useState, useMemo } from "react";
import { recalculateAllFormularios } from "@/lib/syncHolidays";
import { getFirestore_ } from "@/lib/firebase";
import {
  collection,
  onSnapshot,
  doc,
  setDoc,
  deleteDoc,
} from "firebase/firestore";
import { Icon } from "@/components/ui/Icons";

interface DiasFestivosTabProps {
  isActive: boolean;
}

export interface HolidayRecord {
  id: string; // ISO date string "YYYY-MM-DD"
  dateStr: string; // "YYYY-MM-DD"
  title: string; // Description e.g. "Navidad", "Viernes Santo"
  isHoliday: boolean;
  createdAt?: string;
}

const DEFAULT_EPN_HOLIDAYS: HolidayRecord[] = [
  { id: "2026-01-01", dateStr: "2026-01-01", title: "Año Nuevo", isHoliday: true },
  { id: "2026-02-16", dateStr: "2026-02-16", title: "Carnaval", isHoliday: true },
  { id: "2026-02-17", dateStr: "2026-02-17", title: "Carnaval", isHoliday: true },
  { id: "2026-04-03", dateStr: "2026-04-03", title: "Viernes Santo", isHoliday: true },
  { id: "2026-05-01", dateStr: "2026-05-01", title: "Día del Trabajo", isHoliday: true },
  { id: "2026-05-24", dateStr: "2026-05-24", title: "Batalla de Pichincha", isHoliday: true },
  { id: "2026-08-10", dateStr: "2026-08-10", title: "Primer Grito de Independencia", isHoliday: true },
  { id: "2026-10-09", dateStr: "2026-10-09", title: "Independencia de Guayaquil", isHoliday: true },
  { id: "2026-11-02", dateStr: "2026-11-02", title: "Día de los Difuntos", isHoliday: true },
  { id: "2026-11-03", dateStr: "2026-11-03", title: "Independencia de Cuenca", isHoliday: true },
  { id: "2026-12-06", dateStr: "2026-12-06", title: "Fundación de Quito", isHoliday: true },
  { id: "2026-12-25", dateStr: "2026-12-25", title: "Navidad", isHoliday: true },
];

const MONTH_NAMES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const DAY_NAMES = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

export function DiasFestivosTab({ isActive }: DiasFestivosTabProps) {
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [holidaysMap, setHolidaysMap] = useState<Map<string, HolidayRecord>>(
    new Map()
  );
  const [loading, setLoading] = useState(true);

  // Estado del Modal de Edición de Día Festivo
  const [selectedDateStr, setSelectedDateStr] = useState<string | null>(null);
  const [modalTitle, setModalTitle] = useState("");
  const [modalIsHoliday, setModalIsHoliday] = useState(true);
  const [saving, setSaving] = useState(false);

  // Cargar días festivos prioritariamente desde localStorage
  useEffect(() => {
    if (!isActive) return;

    try {
      const localSaved = localStorage.getItem("epn_holidays_data");
      let listToUse: HolidayRecord[] = DEFAULT_EPN_HOLIDAYS;

      if (localSaved) {
        try {
          const parsed: HolidayRecord[] = JSON.parse(localSaved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            listToUse = parsed;
          }
        } catch {
          // fallback a predeterminados
        }
      }

      const map = new Map<string, HolidayRecord>();
      listToUse.forEach((h) => map.set(h.dateStr, h));
      setHolidaysMap(map);
      localStorage.setItem("epn_holidays_data", JSON.stringify(listToUse));
    } finally {
      setLoading(false);
    }

    // Opcional: intento seguro con Firestore sin relanzar errores de permisos
    try {
      const db = getFirestore_();
      if (db) {
        const unsub = onSnapshot(
          collection(db, "holidays"),
          (snap) => {
            if (!snap.empty) {
              const map = new Map<string, HolidayRecord>();
              const list: HolidayRecord[] = [];
              snap.docs.forEach((docSnap) => {
                const data = docSnap.data() as HolidayRecord;
                if (data.dateStr) {
                  map.set(data.dateStr, data);
                  list.push(data);
                }
              });
              setHolidaysMap(map);
              localStorage.setItem("epn_holidays_data", JSON.stringify(list));
            }
          },
          (_err) => {
            // Silencioso: si no hay permisos en Firestore, opera 100% en localStorage sin mostrar error en UI
          }
        );
        return () => unsub();
      }
    } catch {
      // Ignorar errores de conexión Firestore
    }
  }, [isActive]);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  // Matriz de días del mes para la grilla del calendario
  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(year, month, 1);
    const lastDayOfMonth = new Date(year, month + 1, 0);

    let startDayOfWeek = firstDayOfMonth.getDay() - 1;
    if (startDayOfWeek < 0) startDayOfWeek = 6; // Domingo pasa a ser 6

    const totalDays = lastDayOfMonth.getDate();

    const days: Array<{
      dateStr: string;
      dayNumber: number;
      isCurrentMonth: boolean;
      isToday: boolean;
    }> = [];

    // Días del mes anterior para completar la primera semana
    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      const dNum = prevMonthLastDay - i;
      const prevDate = new Date(year, month - 1, dNum);
      const iso = prevDate.toISOString().split("T")[0];
      days.push({
        dateStr: iso,
        dayNumber: dNum,
        isCurrentMonth: false,
        isToday: false,
      });
    }

    const todayIso = new Date().toISOString().split("T")[0];

    // Días del mes actual
    for (let d = 1; d <= totalDays; d++) {
      const monthStr = String(month + 1).padStart(2, "0");
      const dayStr = String(d).padStart(2, "0");
      const iso = `${year}-${monthStr}-${dayStr}`;
      days.push({
        dateStr: iso,
        dayNumber: d,
        isCurrentMonth: true,
        isToday: iso === todayIso,
      });
    }

    // Días del mes siguiente para completar la matriz
    const remainingCells = (7 - (days.length % 7)) % 7;
    for (let d = 1; d <= remainingCells; d++) {
      const nextDate = new Date(year, month + 1, d);
      const iso = nextDate.toISOString().split("T")[0];
      days.push({
        dateStr: iso,
        dayNumber: d,
        isCurrentMonth: false,
        isToday: false,
      });
    }

    return days;
  }, [year, month]);

  // Cambios de mes
  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const handleToday = () => {
    setCurrentDate(new Date());
  };

  // Abrir modal al seleccionar un día
  const handleOpenDayModal = (dateStr: string) => {
    const existing = holidaysMap.get(dateStr);
    setSelectedDateStr(dateStr);
    setModalTitle(existing ? existing.title : "");
    setModalIsHoliday(existing ? existing.isHoliday : true);
  };

  // Guardar festivo
  const handleSaveHoliday = async () => {
    if (!selectedDateStr) return;

    setSaving(true);
    const dateStr = selectedDateStr;
    const title = modalTitle.trim() || "Día Festivo Institucional";

    const record: HolidayRecord = {
      id: dateStr,
      dateStr,
      title,
      isHoliday: modalIsHoliday,
      createdAt: new Date().toISOString(),
    };

    // 1. Guardar localmente inmediatamente (seguro y rápido)
    const nextMap = new Map(holidaysMap);
    if (modalIsHoliday) {
      nextMap.set(dateStr, record);
    } else {
      nextMap.delete(dateStr);
    }
    setHolidaysMap(nextMap);
    const arr = Array.from(nextMap.values());
    localStorage.setItem("epn_holidays_data", JSON.stringify(arr));

    // 2. Intentar guardar en Firestore de forma silenciosa si hay permisos
    try {
      const db = getFirestore_();
      if (db) {
        const ref = doc(db, "holidays", dateStr);
        if (modalIsHoliday) {
          await setDoc(ref, record);
        } else {
          await deleteDoc(ref);
        }
      }
    } catch {
      // Ignorar de forma transparente
    }

    // 3. Recalcular horas y descuentos en todos los trámites existentes en tiempo real
    try {
      await recalculateAllFormularios();
    } catch {
      // Ignorar errores de red en la sincronización
    } finally {
      setSaving(false);
      setSelectedDateStr(null);
    }
  };

  // Eliminar festivo
  const handleDeleteHoliday = async (dateStr: string) => {
    setSaving(true);
    const nextMap = new Map(holidaysMap);
    nextMap.delete(dateStr);
    setHolidaysMap(nextMap);
    localStorage.setItem(
      "epn_holidays_data",
      JSON.stringify(Array.from(nextMap.values()))
    );

    try {
      const db = getFirestore_();
      if (db) {
        await deleteDoc(doc(db, "holidays", dateStr));
      }
    } catch {
      // Ignorar
    }

    try {
      await recalculateAllFormularios();
    } catch {
      // Ignorar
    } finally {
      setSaving(false);
      if (selectedDateStr === dateStr) setSelectedDateStr(null);
    }
  };

  // Lista de festivos registrados en el año actual
  const yearlyHolidays = useMemo(() => {
    return Array.from(holidaysMap.values())
      .filter((h) => h.dateStr.startsWith(String(year)) && h.isHoliday)
      .sort((a, b) => a.dateStr.localeCompare(b.dateStr));
  }, [holidaysMap, year]);

  if (!isActive) return null;

  return (
    <section id="holidays-tab" className="tab-panel active flex flex-col space-y-6">
      {/* Encabezado Principal */}
      <div className="border-b border-slate-200 pb-3">
        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          📅 Días Festivos
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Gestione y marque los días feriados o inactivos institucionalmente.
        </p>
      </div>

      {/* Grid Principal: Calendario (Izquierda) + Resumen de Festivos (Derecha) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Grilla del Calendario (2 Columnas) */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-300 bg-white p-4 shadow-sm space-y-3">
          {/* Controles de Selección de Fecha (Mes y Año) ubicados DIRECTAMENTE encima del calendario */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2">
              <span className="text-base font-extrabold text-[#0F2C59]">
                {MONTH_NAMES[month]} {year}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleToday}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition shadow-xs cursor-pointer"
              >
                Hoy
              </button>
              <div className="flex items-center rounded-lg border border-slate-300 bg-white shadow-xs overflow-hidden">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  className="px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer border-r border-slate-200 flex items-center justify-center"
                  title="Mes Anterior"
                >
                  <Icon.ChevronLeft size={13} />
                </button>
                <span className="px-3 py-1.5 text-xs font-bold text-[#0F2C59] bg-slate-50 min-w-[100px] text-center">
                  {MONTH_NAMES[month]}
                </span>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  className="px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer border-l border-slate-200 flex items-center justify-center"
                  title="Siguiente Mes"
                >
                  <Icon.ChevronRight size={13} />
                </button>
              </div>

              {/* Selector Rápido de Año */}
              <select
                value={year}
                onChange={(e) => setCurrentDate(new Date(parseInt(e.target.value), month, 1))}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-[#0F2C59] outline-none cursor-pointer shadow-xs"
              >
                {Array.from({ length: 7 }, (_, i) => 2024 + i).map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Días de la Semana */}
          <div className="grid grid-cols-7 gap-1 text-center border-b border-slate-200 pb-2">
            {DAY_NAMES.map((dayName) => (
              <div
                key={dayName}
                className="text-xs font-extrabold uppercase tracking-wider text-slate-500"
              >
                {dayName}
              </div>
            ))}
          </div>

          {/* Celdas del Calendario */}
          {loading ? (
            <div className="p-16 text-center text-xs text-slate-500 font-medium flex flex-col items-center gap-2">
              <span className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-slate-200 border-t-[#0F2C59]" />
              <span>Cargando calendario...</span>
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-1.5">
              {calendarDays.map(({ dateStr, dayNumber, isCurrentMonth, isToday }) => {
                const holiday = holidaysMap.get(dateStr);
                const isHoliday = holiday?.isHoliday;

                return (
                  <button
                    key={dateStr}
                    type="button"
                    onClick={() => handleOpenDayModal(dateStr)}
                    className={`group relative flex min-h-[78px] flex-col justify-between rounded-xl border p-2 text-left transition cursor-pointer ${
                      !isCurrentMonth
                        ? "border-slate-100 bg-slate-50/60 opacity-40 hover:opacity-100"
                        : isHoliday
                        ? "border-amber-300 bg-amber-50/80 hover:bg-amber-100/90 shadow-sm"
                        : isToday
                        ? "border-blue-400 bg-blue-50/70 hover:bg-blue-100/80"
                        : "border-slate-200 bg-white hover:border-[#0F2C59] hover:bg-sky-50/50"
                    }`}
                  >
                    {/* Encabezado Celda (Número de Día) */}
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-xs font-bold ${
                          isToday
                            ? "flex h-5 w-5 items-center justify-center rounded-full bg-[#0F2C59] text-white"
                            : isHoliday
                            ? "text-amber-900"
                            : "text-slate-700"
                        }`}
                      >
                        {dayNumber}
                      </span>
                      {isToday && (
                        <span className="text-[9px] font-extrabold uppercase text-blue-700">
                          Hoy
                        </span>
                      )}
                    </div>

                    {/* Indicador de Festivo */}
                    {isHoliday ? (
                      <div className="mt-1 overflow-hidden">
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-200/90 px-1.5 py-0.5 text-[10px] font-bold text-amber-900 truncate w-full border border-amber-300">
                          🎉 {holiday.title}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[10px] text-slate-400 opacity-0 group-hover:opacity-100 transition">
                        + Añadir
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Resumen de Días Festivos del Año (Derecha) */}
        <div className="rounded-2xl border border-slate-300 bg-white p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Festivos Registrados ({year})
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Listado oficial de feriados en {year}.
              </p>
            </div>
            <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-extrabold text-amber-800 border border-amber-200">
              {yearlyHolidays.length} días
            </span>
          </div>

          {yearlyHolidays.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl bg-slate-50">
              No hay días festivos configurados para el año {year}. Haz clic en cualquier día del calendario para agregar uno.
            </div>
          ) : (
            <div className="max-h-[460px] overflow-y-auto space-y-2.5 pr-1 custom-scrollbar">
              {yearlyHolidays.map((h) => {
                const parts = h.dateStr.split("-");
                const dObj = new Date(
                  parseInt(parts[0]),
                  parseInt(parts[1]) - 1,
                  parseInt(parts[2])
                );
                const formattedDate = dObj.toLocaleDateString("es-EC", {
                  weekday: "short",
                  day: "2-digit",
                  month: "short",
                });

                return (
                  <div
                    key={h.dateStr}
                    className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-slate-100 transition"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        🎉 {h.title}
                      </div>
                      <div className="text-[11px] font-medium text-slate-500 capitalize mt-0.5">
                        {formattedDate} ({h.dateStr})
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteHoliday(h.dateStr)}
                      className="ml-2 px-2 py-1 rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 text-xs font-bold transition cursor-pointer"
                      title="Eliminar día festivo"
                    >
                      🗑️
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Modal / Diálogo de Configuración de Día Festivo */}
      {selectedDateStr && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Configurar Día Festivo
                </h3>
                <p className="text-xs text-slate-500 font-mono mt-0.5">
                  Fecha: {selectedDateStr}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDateStr(null)}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              {/* Checkbox / Toggle */}
              <div className="flex items-center gap-3 p-3 rounded-xl bg-amber-50 border border-amber-200">
                <input
                  type="checkbox"
                  id="holiday-checkbox"
                  checked={modalIsHoliday}
                  onChange={(e) => setModalIsHoliday(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500 cursor-pointer"
                />
                <label
                  htmlFor="holiday-checkbox"
                  className="text-xs font-bold text-amber-900 cursor-pointer"
                >
                  DÍA FESTIVO / INACTIVIDAD
                </label>
              </div>

              {/* Nombre / Descripción */}
              {modalIsHoliday && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="holiday-title-input"
                    className="text-xs font-semibold text-slate-700"
                  >
                    Descripción del Feriado:
                  </label>
                  <input
                    id="holiday-title-input"
                    type="text"
                    value={modalTitle}
                    onChange={(e) => setModalTitle(e.target.value)}
                    placeholder="Ej. Año Nuevo, Viernes Santo, Fundación de Quito..."
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs text-slate-900 shadow-sm focus:border-[#0F2C59] focus:outline-none focus:ring-1 focus:ring-[#0F2C59]"
                  />
                </div>
              )}
            </div>

            {/* Acciones */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              {holidaysMap.has(selectedDateStr) && (
                <button
                  type="button"
                  onClick={() => handleDeleteHoliday(selectedDateStr)}
                  disabled={saving}
                  className="mr-auto px-3.5 py-2 rounded-xl bg-red-50 text-red-700 hover:bg-red-100 text-xs font-semibold border border-red-200 transition cursor-pointer"
                >
                  Eliminar Festivo
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedDateStr(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveHoliday}
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#1A3E75] text-white text-xs font-semibold transition shadow-sm cursor-pointer"
              >
                {saving ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
