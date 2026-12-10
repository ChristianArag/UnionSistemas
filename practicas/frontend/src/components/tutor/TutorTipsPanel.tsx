"use client";

/**
 * Panel lateral con directrices institucionales para el tutor.
 */

import { useState } from "react";

const TIPS = [
  {
    title: "Tip 1 — Horas",
    body: "Verifica que el Total de Horas Semanales concuerde con el Número total de horas requeridas.",
  },
  {
    title: "Tip 2 — Evaluación cualitativa",
    body: "Asegúrate de llenar la Evaluación Cualitativa (Asistencia, Desempeño, Motivación).",
  },
  {
    title: "Tip 3 — Observaciones",
    body: 'Al recomendar la aprobación o planes de mejora, sé específico en la sección de "Observaciones" para la retroalimentación del estudiante.',
  },
] as const;

export function TutorTipsPanel() {
  const [open, setOpen] = useState(true);

  return (
    <aside className="shrink-0 rounded-xl border border-sky-200 bg-sky-50/90 p-3 text-sky-950 shadow-sm lg:w-64">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 text-left"
      >
        <span className="text-xs font-bold uppercase tracking-wide text-sky-800">
          Guía del tutor
        </span>
        <span className="text-[10px] font-semibold text-sky-600">
          {open ? "Ocultar" : "Mostrar"}
        </span>
      </button>

      {open && (
        <ul className="mt-3 space-y-3">
          {TIPS.map((tip) => (
            <li
              key={tip.title}
              className="rounded-lg border border-sky-100 bg-white/80 px-3 py-2"
            >
              <p className="text-[11px] font-bold text-sky-900">{tip.title}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-sky-800/90">
                {tip.body}
              </p>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
