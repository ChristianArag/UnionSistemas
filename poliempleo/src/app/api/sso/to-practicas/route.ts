import { NextRequest, NextResponse } from "next/server";
import { createSsoToken, getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

function resolvePracticasBaseUrl(req: NextRequest): string {
  const configured = process.env.PRACTICAS_URL || process.env.NEXT_PUBLIC_PRACTICAS_URL || "http://localhost:3002";
  try {
    const target = new URL(configured);
    const reqHost = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "").split(":")[0];
    if (reqHost && reqHost !== "0.0.0.0" && (target.hostname === "localhost" || target.hostname === "127.0.0.1")) {
      target.hostname = reqHost;
    }
    return target.toString().replace(/\/$/, "");
  } catch {
    return "http://localhost:3002";
  }
}

/** Emite un token SSO si el usuario actual de PoliEmpleo existe en Prácticas y redirige autenticado. */
export async function GET(req: NextRequest) {
  const practicasBase = resolvePracticasBaseUrl(req);
  const user = getSession();
  if (!user) {
    return NextResponse.redirect(practicasBase);
  }

  try {
    const db = getDb();
    const hasUsuario = db
      .prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='Usuario'")
      .get();
    if (hasUsuario) {
      const existsInPracticas = db
        .prepare("SELECT 1 FROM Usuario WHERE lower(Email) = lower(?) AND Estado = 'Activo' AND EsEliminado = 0")
        .get(user.email);
      if (existsInPracticas) {
        const token = createSsoToken(user.email, "practicas", 60);
        return NextResponse.redirect(`${practicasBase}/?sso=${encodeURIComponent(token)}`);
      }
    }
  } catch {
    // Si falla la emisión de token, abre Prácticas normalmente sin interrumpir al usuario.
  }

  return NextResponse.redirect(practicasBase);
}
