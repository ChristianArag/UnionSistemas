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
      className={`mx-auto mb-5 flex max-w-6xl items-center justify-between gap-4 rounded-[8px] border border-l-4 px-4 py-3 text-[0.85rem] font-medium shadow-[0_4px_12px_rgba(0,0,0,0.08)] [animation:slideUp_0.3s_ease-out] ${
        error
          ? "border-[#FECACA] border-l-[#EF4444] bg-[#FEF2F2] text-[#991B1B]"
          : "border-[#A7F3D0] border-l-[#10B981] bg-[#ECFDF5] text-[#065F46]"
      }`}
    >
      <span className="flex items-center gap-2.5">
        {error ? (
          <svg viewBox="0 0 24 24" className="size-4 shrink-0 text-[#EF4444]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="size-4 shrink-0 text-[#10B981]" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M20 6 9 17l-5-5" />
          </svg>
        )}
        <span>{error ?? ok}</span>
      </span>
      <button onClick={close} aria-label="Cerrar" className="rounded-full p-1 text-base leading-none opacity-70 transition hover:opacity-100">×</button>
    </div>
  );
}
