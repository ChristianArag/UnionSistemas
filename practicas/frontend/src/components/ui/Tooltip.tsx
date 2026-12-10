"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

const SHOW_DELAY_MS = 160;

function TooltipBubble({
  id,
  content,
  top,
  left,
}: {
  id: string;
  content: string;
  top: number;
  left: number;
}) {
  return (
    <div
      id={id}
      role="tooltip"
      style={{ top, left }}
      className="pointer-events-none fixed z-[300] max-w-[min(90vw,22rem)] -translate-x-1/2 rounded-md bg-[#0F2C59] px-2.5 py-1.5 text-center text-[11px] font-semibold leading-snug tracking-wide text-white shadow-lg"
    >
      {content}
      <span
        aria-hidden
        className="absolute left-1/2 top-0 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-[#0F2C59]"
      />
    </div>
  );
}

function Tooltip({
  content,
  children,
  className = "",
}: {
  content: string;
  children: React.ReactNode;
  className?: string;
}) {
  const id = useId();
  const triggerRef = useRef<HTMLSpanElement>(null);
  const delayRef = useRef<number | null>(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });

  const clearDelay = () => {
    if (delayRef.current != null) {
      window.clearTimeout(delayRef.current);
      delayRef.current = null;
    }
  };

  const place = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const margin = 12;
    const left = Math.min(
      Math.max(rect.left + rect.width / 2, margin),
      window.innerWidth - margin,
    );
    setCoords({ top: rect.bottom + 8, left });
  }, []);

  const show = () => {
    clearDelay();
    delayRef.current = window.setTimeout(() => {
      place();
      setOpen(true);
    }, SHOW_DELAY_MS);
  };

  const hide = () => {
    clearDelay();
    setOpen(false);
  };

  useEffect(() => () => clearDelay(), []);

  useEffect(() => {
    if (!open) return;
    const onMove = () => hide();
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [open]);

  return (
    <>
      <span
        ref={triggerRef}
        className={`inline-flex max-w-full items-center ${className}`}
        aria-describedby={open ? id : undefined}
        onMouseEnter={show}
        onMouseLeave={hide}
      >
        {children}
      </span>
      {open &&
        createPortal(
          <TooltipBubble id={id} content={content} top={coords.top} left={coords.left} />,
          document.body,
        )}
    </>
  );
}

/** Etiqueta de columna de grilla: al pasar el mouse muestra el nombre completo. */
export function ColumnLabel({
  name,
  fullName,
}: {
  name: string;
  fullName?: string;
}) {
  return (
    <Tooltip content={fullName ?? name}>
      <span className="max-w-full truncate">{name}</span>
    </Tooltip>
  );
}
