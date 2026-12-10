"use client";

import { useCallback } from "react";
import type { AuditAction } from "@/types/audit";
import type { Usuario } from "@/types/user";

export type { AuditAction };

export const AUDIT_ACTIONS = {
  FORM_SAVED:        "FORM_SAVED",
  FORM_VALIDATED:    "FORM_VALIDATED",
  FORM_STATE_CHANGE: "FORM_STATE_CHANGE",
  DOCS_GENERATED:    "DOCS_GENERATED",
  LOGIN:             "LOGIN",
  LOGOUT:            "LOGOUT",
} as const satisfies Record<string, AuditAction>;

export function useAuditLog(user: Usuario | null) {
  const log = useCallback(
    async (action: AuditAction, details: Record<string, unknown> = {}) => {
      if (!user?.uid) return;

      try {
        // En la versión SQLite, los logs se podrían enviar a un endpoint
        // Por ahora, solo lo logeamos en la consola para remover la dependencia de Firebase
        console.info("[AuditLog]", {
          action,
          uid: user.uid,
          email: user.email ?? "",
          nombre: `${user.nombres ?? ""} ${user.apellidos ?? ""}`.trim(),
          ts: new Date().toISOString(),
          ...details,
        });
      } catch (err) {
        console.warn("[AuditLog] Error escribiendo log:", err);
      }
    },
    [user],
  );

  return { log };
}
