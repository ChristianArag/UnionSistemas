"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icons";

type MenuChildren = ReactNode | ((close: () => void) => ReactNode);

/**
 * Botón circular de usuario que despliega su menú. Se cierra al hacer clic
 * fuera, con Escape o desde el botón de cierre del panel.
 */
export function UserMenu({
  trigger,
  children,
}: {
  trigger: ReactNode;
  children: MenuChildren;
}) {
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
    <div className="user-menu-root" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Menú de usuario"
        className="user-menu-trigger"
        id="user-menu-trigger"
      >
        {trigger}
      </button>
      {open ? (
        <div role="menu" className="user-menu-dropdown" id="user-menu-dropdown">
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Cerrar menú"
            className="user-menu-close"
          >
            <Icon.X size={18} />
          </button>
          {typeof children === "function" ? children(() => setOpen(false)) : children}
        </div>
      ) : null}
    </div>
  );
}
