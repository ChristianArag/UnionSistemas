import { NextRequest, NextResponse } from "next/server";
import { consumeSsoToken, homeFor, issueSessionToken, SESSION_COOKIE, type Role } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

function externalOrigin(req: NextRequest): string {
  const proto = req.headers.get("x-forwarded-proto") || req.nextUrl.protocol.replace(":", "") || "http";
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || req.nextUrl.host;
  return `${proto}://${host}`;
}

/** Recibe un token SSO efímero (desde la portada o desde Prácticas), inicia sesión y redirige. */
export async function GET(req: NextRequest) {
  const origin = externalOrigin(req);
  const token = (req.nextUrl.searchParams.get("token") ?? "").trim();
  const next = (req.nextUrl.searchParams.get("next") ?? "").trim();

  const email = consumeSsoToken(token, "poliempleo");
  if (!email) {
    const errRes = NextResponse.redirect(
      new URL("/login?error=" + encodeURIComponent("El enlace de acceso rápido expiró o ya fue utilizado."), origin),
    );
    errRes.headers.set("Cache-Control", "no-store");
    return errRes;
  }

  const row = getDb()
    .prepare("SELECT id, role FROM users WHERE lower(email) = lower(?) AND active = 1")
    .get(email);
  if (!row) {
    const errRes = NextResponse.redirect(
      new URL("/login?error=" + encodeURIComponent("Esta cuenta no tiene acceso activo en PoliEmpleo."), origin),
    );
    errRes.headers.set("Cache-Control", "no-store");
    return errRes;
  }

  const { token: sessionToken, expires } = issueSessionToken(Number(row.id));
  const dest = next.startsWith("/") && !next.startsWith("//") ? next : homeFor(row.role as Role);
  const res = NextResponse.redirect(new URL(dest, origin));
  res.headers.set("Cache-Control", "no-store");
  res.cookies.set(SESSION_COOKIE, sessionToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires,
    secure: process.env.COOKIE_SECURE === "true",
  });
  return res;
}
