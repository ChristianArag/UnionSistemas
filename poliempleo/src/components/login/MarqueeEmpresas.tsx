"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import type { CompanyLogo } from "@/lib/data";

/** Carrusel continuo de empresas con logos grandes, movimiento ininterrumpido y botones de control sobre el carrusel. */
export function MarqueeEmpresas({ empresas }: { empresas: CompanyLogo[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const offsetRef = useRef<number>(0);
  const impulseRef = useRef<number>(0);

  useEffect(() => {
    const el = trackRef.current;
    if (!el || !empresas.length) return;

    let rafId = 0;
    let lastTime = performance.now();
    const baseSpeed = 58; // px/s continuo sin detenerse

    // Posición inicial en el bloque central para permitir movimiento fluido en ambos sentidos.
    const initOffset = () => {
      const singleSetWidth = el.scrollWidth / 3;
      if (singleSetWidth > 0 && offsetRef.current === 0) {
        offsetRef.current = singleSetWidth;
        el.scrollLeft = singleSetWidth;
      }
    };
    initOffset();

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const singleSetWidth = el.scrollWidth / 3;
      if (singleSetWidth > 0) {
        if (offsetRef.current === 0) {
          offsetRef.current = singleSetWidth;
        }

        // Velocidad constante + impulso suave de los botones atrás/adelante
        const velocity = baseSpeed + impulseRef.current;
        offsetRef.current += velocity * dt;

        // Decaimiento suave del impulso sin frenar el flujo continuo
        impulseRef.current *= Math.pow(0.05, dt);
        if (Math.abs(impulseRef.current) < 1) {
          impulseRef.current = 0;
        }

        // Envoltura infinita sin saltos en ambos sentidos
        if (offsetRef.current >= singleSetWidth * 2) {
          offsetRef.current -= singleSetWidth;
        } else if (offsetRef.current < singleSetWidth * 0.5) {
          offsetRef.current += singleSetWidth;
        }

        el.scrollLeft = offsetRef.current;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [empresas.length]);

  if (!empresas.length) return null;

  // Tres copias para permitir bucle continuo hacia adelante y hacia atrás sin cortes.
  const pista = [...empresas, ...empresas, ...empresas];

  const nudge = (dir: -1 | 1) => {
    impulseRef.current += dir * 950;
  };

  return (
    <section className="mx-auto mt-10 w-full max-w-6xl px-2">
      <div className="mb-5 text-center">
        <h2 className="text-[1.35rem] font-bold tracking-tight text-theme">
          Estas empresas necesitan tu talento
        </h2>
        <p className="mt-1 text-[0.83rem] text-slate-500">
          Organizaciones activas conectando con estudiantes y profesionales
        </p>
      </div>

      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-slate-50/80 via-white to-slate-50/80 py-5 ring-1 ring-slate-200/80">
        {/* Degradados laterales para efecto más vistoso */}
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-white via-white/80 to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-white via-white/80 to-transparent" />

        {/* Botón Atrás sobre el carrusel */}
        <button
          type="button"
          onClick={() => nudge(-1)}
          aria-label="Mover empresas hacia atrás"
          className="absolute left-3 top-1/2 z-20 grid size-11 -translate-y-1/2 place-items-center rounded-full border border-slate-200 bg-white/95 text-slate-700 shadow-lg backdrop-blur-sm transition-all hover:scale-105 hover:border-theme hover:bg-theme hover:text-white active:scale-95"
        >
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>

        {/* Pista en movimiento continuo */}
        <div
          ref={trackRef}
          className="flex gap-5 overflow-x-hidden px-4 py-1 select-none"
        >
          {pista.map((e, i) => (
            <Link
              key={`${e.id}-${i}`}
              href={`/empresas/${e.id}`}
              className="group/card flex w-64 shrink-0 flex-col items-center rounded-2xl border border-slate-200/90 bg-white p-4 text-center shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-theme/50 hover:shadow-lg"
            >
              <div className="grid h-24 w-full place-items-center overflow-hidden rounded-xl bg-gradient-to-br from-slate-50 to-slate-100/70 p-3 ring-1 ring-slate-200/60">
                {e.logo ? (
                  <img
                    src={e.logo}
                    alt={`Logo de ${e.name}`}
                    className="h-full max-h-20 w-full object-contain transition-transform duration-300 group-hover/card:scale-105"
                    draggable={false}
                  />
                ) : (
                  <span className="grid size-16 place-items-center rounded-2xl bg-theme/10 text-2xl font-bold text-theme transition-transform duration-300 group-hover/card:scale-105">
                    {e.name.charAt(0).toUpperCase()}
                  </span>
                )}
              </div>

              <span className="mt-3.5 block w-full truncate text-base font-semibold text-slate-900 group-hover/card:text-theme">
                {e.name}
              </span>

              <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-theme/10 px-3 py-1 text-xs font-medium text-theme">
                <span className="font-bold">{e.vacantes}</span>
                <span>vacante{e.vacantes === 1 ? "" : "s"} activa{e.vacantes === 1 ? "" : "s"}</span>
              </span>
            </Link>
          ))}
        </div>

        {/* Botón Adelante sobre el carrusel */}
        <button
          type="button"
          onClick={() => nudge(1)}
          aria-label="Mover empresas hacia adelante"
          className="absolute right-3 top-1/2 z-20 grid size-11 -translate-y-1/2 place-items-center rounded-full border border-slate-200 bg-white/95 text-slate-700 shadow-lg backdrop-blur-sm transition-all hover:scale-105 hover:border-theme hover:bg-theme hover:text-white active:scale-95"
        >
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 18l6-6-6-6" />
          </svg>
        </button>
      </div>
    </section>
  );
}
