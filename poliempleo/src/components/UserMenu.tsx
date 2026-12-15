"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** Botón con foto/iniciales que despliega el menú de usuario. Se cierra al hacer clic fuera o con Escape. */
export function UserMenu({ trigger, children }: { trigger: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Menú de usuario"
        className="flex items-center rounded-full ring-2 ring-white/25 transition hover:ring-[#DAC0A3] focus:outline-none focus-visible:ring-[#DAC0A3]"
      >
        {trigger}
      </button>
      {open ? (
        <div role="menu" className="absolute right-0 top-full z-50 mt-3 max-h-[80vh] w-[320px] overflow-y-auto rounded-[16px] border border-[#E2E8F0] bg-white p-5 text-[#1F2937] shadow-[0_25px_50px_-12px_rgba(0,0,0,0.25)]">
          <button type="button" onClick={() => setOpen(false)} aria-label="Cerrar menú" className="absolute right-4 top-4 rounded-full p-1 text-[#6B7280] transition hover:bg-[#F3F4F6] hover:text-[#1F2937]">
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
          {children}
        </div>
      ) : null}
    </div>
  );
}
