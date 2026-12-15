import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { randomBytes } from "node:crypto";
import { getDb } from "./db";

export type Role = "student" | "company" | "admin";
export type AdminScope = "general" | "perfiles" | "observatorio";
export interface SessionUser { id: number; email: string; name: string; role: Role; admin_scope: AdminScope }

export const SESSION_COOKIE = "talento_session";
const SESSION_DAYS = 7;

export function createSession(userId: number) {
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + SESSION_DAYS * 86400000);
  const db = getDb();
  db.prepare("DELETE FROM sessions WHERE expires_at < datetime('now')").run();
  db.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)").run(
    token, userId, expires.toISOString().slice(0, 19).replace("T", " "),
  );
  db.prepare("UPDATE users SET last_login = datetime('now') WHERE id = ?").run(userId);
  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true, sameSite: "lax", path: "/", expires,
    secure: process.env.COOKIE_SECURE === "true",
  });
}

export function destroySession() {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (token) getDb().prepare("DELETE FROM sessions WHERE token = ?").run(token);
  cookies().delete(SESSION_COOKIE);
}

export function getSession(): SessionUser | null {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const row = getDb()
    .prepare(`SELECT u.id, u.email, u.name, u.role, COALESCE(u.admin_scope, 'general') AS admin_scope FROM sessions s JOIN users u ON u.id = s.user_id
              WHERE s.token = ? AND s.expires_at > datetime('now') AND u.active = 1`)
    .get(token);
  if (!row) return null;
  const rawScope = String(row.admin_scope ?? "general");
  const admin_scope: AdminScope = rawScope === "perfiles" || rawScope === "observatorio" ? rawScope : "general";
  return { id: Number(row.id), email: String(row.email), name: String(row.name), role: row.role as Role, admin_scope };
}

/** Exige sesión (y opcionalmente un rol). Si no cumple, redirige. */
export function requireUser(...roles: Role[]): SessionUser {
  const u = getSession();
  if (!u) redirect("/login");
  if (roles.length && !roles.includes(u.role)) redirect(homeFor(u.role, u.admin_scope));
  return u;
}

/** Exige rol administrativo con alcance específico (ej. 'perfiles', 'observatorio' o 'general'). */
export function requireAdminScope(...scopes: AdminScope[]): SessionUser {
  const u = requireUser("admin");
  if (!scopes.includes(u.admin_scope)) redirect(homeFor(u.role, u.admin_scope));
  return u;
}

export function homeFor(role: Role, scope: AdminScope = "general"): string {
  if (role === "student") return "/empleos";
  if (role === "company") return "/empresa";
  if (scope === "perfiles") return "/secretaria-perfiles";
  if (scope === "observatorio") return "/observatorio";
  return "/admin";
}
