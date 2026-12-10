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
  return <div className="overflow-x-auto rounded-xl border border-slate-200/80 bg-white"><table className="w-full text-sm">{children}</table></div>;
}

export const TH = "border-b border-slate-200 bg-slate-50/90 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500";
export const TD = "border-b border-slate-100 px-4 py-3 align-middle text-slate-700 last:border-0";
export const CAJA = "h-9 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-theme";
