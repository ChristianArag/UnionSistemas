"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Job } from "@/lib/data";
import { JobCard } from "@/components/JobCard";

interface Props {
  jobs: Job[];
}

/** Carrusel automático y movible para "Vacantes recientes" con controles atrás/adelante. */
export function VacantesCarousel({ jobs }: Props) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(false);
  const dragRef = useRef({ active: false, startX: 0, scrollLeft: 0, moved: false });
  const [activeIndex, setActiveIndex] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const getStep = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return 360;
    const first = el.firstElementChild as HTMLElement | null;
    if (!first) return el.clientWidth * 0.85;
    const style = window.getComputedStyle(el);
    const gap = parseFloat(style.columnGap || style.gap || "16") || 16;
    return first.offsetWidth + gap;
  }, []);

  const slideBy = useCallback(
    (dir: 1 | -1) => {
      const el = scrollerRef.current;
      if (!el) return;
      const step = getStep();
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll <= 4) return;

      if (dir === 1 && el.scrollLeft >= maxScroll - 8) {
        el.scrollTo({ left: 0, behavior: "smooth" });
      } else if (dir === -1 && el.scrollLeft <= 8) {
        el.scrollTo({ left: maxScroll, behavior: "smooth" });
      } else {
        el.scrollBy({ left: dir * step, behavior: "smooth" });
      }
    },
    [getStep],
  );

  // Avance automático cada 4 segundos (se pausa solo mientras el usuario interactúa o arrastra).
  useEffect(() => {
    if (jobs.length <= 1) return;
    const id = window.setInterval(() => {
      if (!pausedRef.current && !dragRef.current.active) {
        slideBy(1);
      }
    }, 4000);
    return () => window.clearInterval(id);
  }, [jobs.length, slideBy]);

  const handleScroll = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const step = getStep();
    if (step > 0) {
      const idx = Math.round(el.scrollLeft / step);
      setActiveIndex(Math.max(0, Math.min(jobs.length - 1, idx)));
    }
  }, [getStep, jobs.length]);

  const onMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = scrollerRef.current;
    if (!el) return;
    dragRef.current = {
      active: true,
      startX: e.pageX - el.offsetLeft,
      scrollLeft: el.scrollLeft,
      moved: false,
    };
    setIsDragging(true);
  };

  const onMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const el = scrollerRef.current;
    if (!el) return;
    const x = e.pageX - el.offsetLeft;
    const walk = x - dragRef.current.startX;
    if (Math.abs(walk) > 6) {
      dragRef.current.moved = true;
      e.preventDefault();
      el.scrollLeft = dragRef.current.scrollLeft - walk;
    }
  };

  const endDrag = () => {
    dragRef.current.active = false;
    setIsDragging(false);
  };

  const onClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragRef.current.moved) {
      e.preventDefault();
      e.stopPropagation();
      dragRef.current.moved = false;
    }
  };

  if (!jobs.length) return null;

  return (
    <div
      className="group relative"
      onMouseEnter={() => {
        pausedRef.current = true;
      }}
      onMouseLeave={() => {
        pausedRef.current = false;
        endDrag();
      }}
    >
      {/* Botón Atrás */}
      <button
        type="button"
        onClick={() => slideBy(-1)}
        aria-label="Vacantes anteriores"
        className="absolute -left-3 top-1/2 z-20 grid size-10 -translate-y-1/2 place-items-center rounded-full border border-slate-200 bg-white/95 text-slate-700 shadow-md backdrop-blur-sm transition-all hover:scale-105 hover:border-theme hover:bg-theme hover:text-white focus-visible:ring-2 focus-visible:ring-theme md:-left-5"
      >
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M15 18l-6-6 6-6" />
        </svg>
      </button>

      {/* Pista deslizable / arrastrable */}
      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={endDrag}
        onClickCapture={onClickCapture}
        className={`flex gap-4 overflow-x-auto scroll-smooth px-1 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
          isDragging ? "cursor-grabbing select-none" : "cursor-grab snap-x snap-mandatory"
        }`}
      >
        {jobs.map((j) => (
          <div
            key={j.id}
            className="w-[88%] shrink-0 snap-start sm:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.667rem)]"
          >
            <JobCard job={j} />
          </div>
        ))}
      </div>

      {/* Botón Adelante */}
      <button
        type="button"
        onClick={() => slideBy(1)}
        aria-label="Siguientes vacantes"
        className="absolute -right-3 top-1/2 z-20 grid size-10 -translate-y-1/2 place-items-center rounded-full border border-slate-200 bg-white/95 text-slate-700 shadow-md backdrop-blur-sm transition-all hover:scale-105 hover:border-theme hover:bg-theme hover:text-white focus-visible:ring-2 focus-visible:ring-theme md:-right-5"
      >
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 18l6-6-6-6" />
        </svg>
      </button>

      {/* Indicadores */}
      {jobs.length > 1 ? (
        <div className="mt-3 flex items-center justify-center gap-1.5">
          {jobs.map((j, idx) => (
            <button
              key={j.id}
              type="button"
              aria-label={`Ir a vacante ${idx + 1}`}
              onClick={() => {
                const el = scrollerRef.current;
                if (!el) return;
                el.scrollTo({ left: idx * getStep(), behavior: "smooth" });
              }}
              className={`h-2 rounded-full transition-all ${
                idx === activeIndex ? "w-6 bg-theme" : "w-2 bg-slate-300 hover:bg-slate-400"
              }`}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
