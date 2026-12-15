import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { randomBytes } from "node:crypto";
import { getDb } from "./db";

export type Role = "student" | "company" | "admin";
export interface SessionUser { id: number; email: string; name: string; role: Role }

export const SESSION_COOKIE = "talento_session";
const SESSION_DAYS = 7;

export function issueSessionToken(userId: number): { token: string; expires: Date } {
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + SESSION_DAYS * 86400000);
  const db = getDb();
  db.prepare("DELETE FROM sessions WHERE expires_at < datetime('now')").run();
  db.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)").run(
    token, userId, expires.toISOString().slice(0, 19).replace("T", " "),
  );
  db.prepare("UPDATE users SET last_login = datetime('now') WHERE id = ?").run(userId);
  return { token, expires };
}

export function createSession(userId: number) {
  const { token, expires } = issueSessionToken(userId);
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
    .prepare(`SELECT u.id, u.email, u.name, u.role FROM sessions s JOIN users u ON u.id = s.user_id
              WHERE s.token = ? AND s.expires_at > datetime('now') AND u.active = 1`)
    .get(token);
  if (!row) return null;
  return { id: Number(row.id), email: String(row.email), name: String(row.name), role: row.role as Role };
}

/** Exige sesión (y opcionalmente un rol). Si no cumple, redirige. */
export function requireUser(...roles: Role[]): SessionUser {
  const u = getSession();
  if (!u) redirect("/login");
  if (roles.length && !roles.includes(u.role)) redirect(homeFor(u.role));
  return u;
}

export function homeFor(role: Role): string {
  return role === "student" ? "/empleos" : role === "company" ? "/empresa" : "/admin";
}

function ensureSsoTokensTable() {
  getDb().exec(`
    CREATE TABLE IF NOT EXISTS sso_tokens (
      token TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      target TEXT NOT NULL DEFAULT 'any',
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

/** Emite un token SSO efímero de un solo uso (60s) en la BD compartida. */
export function createSsoToken(email: string, target: "poliempleo" | "practicas" | "any", ttlSeconds = 60): string {
  ensureSsoTokensTable();
  const db = getDb();
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + ttlSeconds * 1000).toISOString().slice(0, 19).replace("T", " ");
  db.prepare("DELETE FROM sso_tokens WHERE used = 1 OR expires_at < datetime('now')").run();
  db.prepare("INSERT INTO sso_tokens (token, email, target, expires_at, used) VALUES (?, ?, ?, ?, 0)").run(
    token,
    email.trim().toLowerCase(),
    target,
    expires,
  );
  return token;
}

/** Valida y consume atómicamente un token SSO efímero; devuelve el correo o null. */
export function consumeSsoToken(token: string, expectedTarget: "poliempleo" | "practicas"): string | null {
  if (!token || token.length < 16) return null;
  ensureSsoTokensTable();
  const db = getDb();
  const row = db
    .prepare(
      `SELECT email FROM sso_tokens
       WHERE token = ? AND used = 0 AND expires_at > datetime('now') AND target IN (?, 'any')`,
    )
    .get(token, expectedTarget);
  if (!row) return null;
  const upd = db
    .prepare(
      `UPDATE sso_tokens SET used = 1
       WHERE token = ? AND used = 0 AND expires_at > datetime('now') AND target IN (?, 'any')`,
    )
    .run(token, expectedTarget);
  if (Number(upd.changes) !== 1) return null;
  return String(row.email).trim().toLowerCase();
}
