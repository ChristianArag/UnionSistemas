"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

/** Muestra el logo de la empresa y permite subir uno nuevo. */
export function LogoEditor({ logo, nombre }: { logo: string; nombre: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState("");

  async function subir(archivo: File) {
    setError("");
    setSubiendo(true);
    try {
      const body = new FormData();
      body.append("logo", archivo);
      const r = await fetch("/api/logo", { method: "POST", body });
      const datos = await r.json().catch(() => ({}));
      if (!r.ok) { setError(datos.error ?? "No se pudo subir el logo."); return; }
      router.refresh();
    } catch {
      setError("Sin conexión con el servidor. Intenta de nuevo.");
    } finally {
      setSubiendo(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-5 rounded-[10px] border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
      <div className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC]">
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt={`Logo de ${nombre}`} className="size-full object-contain p-1" />
        ) : (
          <span className="text-2xl font-bold text-[#0F2C59]">{nombre.charAt(0).toUpperCase()}</span>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <div className="font-bold text-[#0F2C59]">Logo de la empresa</div>
        <p className="text-[0.83rem] text-[#6B7280]">Se muestra en tus vacantes. JPG, PNG o WEBP, máximo 2 MB.</p>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) subir(f); }} />
        <button type="button" disabled={subiendo} onClick={() => input.current?.click()}
          className="w-fit rounded-[6px] bg-[#0F2C59] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#1A3E75] disabled:opacity-50">
          {subiendo ? "Subiendo…" : logo ? "Cambiar logo" : "Subir logo"}
        </button>
        {error ? <p className="text-sm text-[#991B1B]">{error}</p> : null}
      </div>
    </div>
  );
}
