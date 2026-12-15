"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { ALL_TAGS, CAREERS, JOB_TYPES, MODALITIES } from "@/lib/catalog";

interface Props { open: boolean; initial: string[]; onClose: () => void; onApply: (selected: string[]) => void }

const SELECTS: { label: string; options: readonly string[] }[] = [
  { label: "Tipo de empleo", options: JOB_TYPES },
  { label: "Modalidad", options: MODALITIES },
  { label: "Carrera", options: CAREERS },
];

/** Ventana "Filtros y etiquetas": desplegables de tipo, modalidad y carrera, etiquetas y un solo modo de coincidencia (alguna). */
export function FilterModal({ open, initial, onClose, onApply }: Props) {
  const [draft, setDraft] = useState<string[]>(initial);
  const [tagQuery, setTagQuery] = useState("");

  useEffect(() => {
    if (open) { setDraft(initial); setTagQuery(""); }
  }, [open, initial]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const toggle = (o: string) => setDraft((d) => (d.includes(o) ? d.filter((x) => x !== o) : [...d, o]));
  const add = (o: string) => setDraft((d) => (d.includes(o) ? d : [...d, o]));
  const visibleTags = useMemo(
    () => ALL_TAGS.filter((t) => t.toLowerCase().includes(tagQuery.trim().toLowerCase())),
    [tagQuery],
  );

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="filter-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
          className="fixed inset-0 z-50 grid place-items-center bg-[rgba(15,23,42,0.50)] p-4 backdrop-blur-[4px]"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Filtros y etiquetas"
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-[16px] border border-[#E2E8F0] bg-white shadow-[0_25px_50px_-12px_rgba(0,0,0,0.25)]"
          >
            <div className="flex items-center justify-between border-b border-[#F1F5F9] bg-[#0F2C59] px-6 py-4 text-white">
              <h2 className="text-[1.05rem] font-bold">Filtros y etiquetas</h2>
              <button onClick={onClose} aria-label="Cerrar" className="grid size-8 place-items-center rounded-full text-white/80 transition hover:bg-white/15 hover:text-[#DAC0A3]">×</button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              <div className="grid gap-4 sm:grid-cols-3">
                {SELECTS.map((s) => (
                  <label key={s.label} className="flex flex-col gap-1.5 text-[0.8rem] font-semibold text-[#1F2937]">
                    {s.label}
                    <select
                      value=""
                      onChange={(e) => { if (e.target.value) add(e.target.value); }}
                      className="h-9 rounded-[6px] border border-[#CBD5E1] bg-white px-3 text-sm font-normal text-[#1F2937] outline-none transition focus:border-[#0F2C59] focus:shadow-[0_0_0_3px_rgba(15,44,89,0.10)]"
                    >
                      <option value="">Cualquiera</option>
                      {s.options.map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </label>
                ))}
              </div>

              {draft.length ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {draft.map((o) => (
                    <button key={o} onClick={() => toggle(o)} className="rounded-full bg-[#0F2C59] px-3 py-1 text-xs font-semibold text-white transition hover:bg-[#1A3E75]">
                      {o} ×
                    </button>
                  ))}
                </div>
              ) : null}

              <div className="mt-6">
                <p className="mb-2 text-[0.8rem] font-semibold text-[#1F2937]">Etiquetas</p>
                <input
                  value={tagQuery}
                  onChange={(e) => setTagQuery(e.target.value)}
                  placeholder="Filtrar etiquetas…"
                  className="mb-3 h-9 w-full rounded-[6px] border border-[#CBD5E1] bg-white px-3 text-sm text-[#1F2937] placeholder:text-[#94A3B8] outline-none transition focus:border-[#0F2C59] focus:shadow-[0_0_0_3px_rgba(15,44,89,0.10)]"
                />
                <div className="flex flex-wrap gap-2">
                  {visibleTags.map((t) => {
                    const on = draft.includes(t);
                    return (
                      <button
                        key={t}
                        aria-pressed={on}
                        onClick={() => toggle(t)}
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                          on ? "border-[#0F2C59] bg-[#0F2C59] text-white" : "border-[#CBD5E1] bg-white text-[#334155] hover:border-[#0F2C59] hover:bg-[#EEF2F8]"
                        }`}
                      >
                        {t}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-[#E5E7EB] bg-[#F8FAFC] px-6 py-4">
              <button onClick={() => setDraft([])} className="rounded-[6px] px-3 py-2 text-sm font-medium text-[#475569] transition hover:bg-[#EEF2F6] hover:text-[#1F2937]">Limpiar</button>
              <button onClick={() => onApply(draft)} className="rounded-[6px] bg-[#0F2C59] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#1A3E75]">
                Aplicar y buscar
              </button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
