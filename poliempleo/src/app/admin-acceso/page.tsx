import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";

export const metadata = { title: "Administración" };

// Enlace "Administración" del dial: con sesión va al sitio de administración;
// sin sesión, al mismo login (campus + marquesina) que Postulante y Empresas.
export default function AdminAccesoPage() {
  redirect(getSession() ? "/admin" : "/login?marquesina=empresas");
}
