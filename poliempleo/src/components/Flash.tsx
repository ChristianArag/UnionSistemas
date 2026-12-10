"use client";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { useEffect, useState } from "react";

/** Muestra mensajes ?ok= / ?error= que dejan las acciones del servidor. */
export function Flash() {
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const ok = sp.get("ok");
  const error = sp.get("error");
  const [visible, setVisible] = useState(true);
  useEffect(() => setVisible(true), [ok, error]);
  if ((!ok && !error) || !visible) return null;
  const close = () => {
    setVisible(false);
    const next = new URLSearchParams(sp.toString());
    next.delete("ok"); next.delete("error");
    router.replace(pathname + (next.toString() ? `?${next}` : ""), { scroll: false });
  };
  return (
    <div
      role="status"
      className={`mx-auto mb-6 flex max-w-6xl items-center justify-between gap-4 rounded-xl border px-4 py-3 text-sm font-medium shadow-xs ${
        error ? "border-rose-200 bg-rose-50 text-rose-800" : "border-emerald-200 bg-emerald-50 text-emerald-900"
      }`}
    >
      <div className="flex items-center gap-2.5">
        {error ? (
          <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-rose-600" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <circle cx="12" cy="12" r="9" /><path d="M12 8v4M12 16h.01" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-emerald-600" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <circle cx="12" cy="12" r="9" /><path d="M8.5 12.5l2.5 2.5 4.5-5" />
          </svg>
        )}
        <span>{error ?? ok}</span>
      </div>
      <button onClick={close} aria-label="Cerrar" className="rounded-lg px-2 py-0.5 text-lg leading-none opacity-70 transition hover:bg-black/5 hover:opacity-100">×</button>
    </div>
  );
}
