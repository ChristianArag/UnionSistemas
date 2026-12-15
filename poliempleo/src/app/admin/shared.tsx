import type { ReactNode } from "react";
import { Alert } from "@/components/ui";

/** Opciones de un <select> a partir de una lista constante. */
export function Opts({ lista, vacio }: { lista: readonly string[]; vacio?: string }) {
  return (
    <>
      {vacio !== undefined ? <option value="">{vacio}</option> : null}
      {lista.map((o) => <option key={o} value={o}>{o}</option>)}
    </>
  );
}

/** Mensaje de confirmación que la acción deja en la URL (?ok=...). */
export function Aviso({ ok }: { ok?: string }) {
  return ok ? <div className="mb-6"><Alert variant="theme" title={ok} /></div> : null;
}

export function Tabla({ children }: { children: ReactNode }) {
  return (
    <div className="custom-scrollbar overflow-x-auto rounded-[8px] border border-[#CBD5E1] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
      <table className="w-full border-collapse text-[0.82rem] [&_tbody_tr]:transition-colors [&_tbody_tr]:duration-150 [&_tbody_tr:nth-child(even)]:bg-[#F8FAFC] [&_tbody_tr:hover]:bg-[#EFF6FF]/60">
        {children}
      </table>
    </div>
  );
}

export const TH =
  "sticky top-0 z-10 border-b border-slate-400/30 bg-[#0F2C59] px-3.5 py-2.5 text-left text-[0.75rem] font-bold uppercase tracking-[0.04em] text-white whitespace-nowrap";
export const TD = "border-b border-[#E5E7EB] px-3.5 py-2.5 align-top text-[#1F2937]";
export const CAJA = "h-9 rounded-[6px] border border-[#CBD5E1] bg-white px-2.5 text-sm outline-none focus:border-[#0F2C59] focus:shadow-[0_0_0_3px_rgba(15,44,89,0.10)]";
