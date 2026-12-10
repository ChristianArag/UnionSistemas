import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession, homeFor } from "@/lib/auth";
import { CAREERS } from "@/lib/catalog";
import { Card } from "@/components/ui";
import { RegisterForm } from "./RegisterForm";

export const metadata = { title: "Crear cuenta" };

export default function RegisterPage() {
  const u = getSession();
  if (u) redirect(homeFor(u.role));
  return (
    <div className="mx-auto max-w-lg py-2">
      <Card className="p-7 shadow-lg md:p-9">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-theme">
          <span className="size-1.5 rounded-full bg-theme" />
          Registro en poliEmpleo
        </span>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 md:text-3xl">Crear cuenta</h1>
        <p className="mb-6 mt-1.5 text-sm text-slate-600">
          Elige si eres postulante (EPN o externo) o empresa. Las empresas nuevas quedan pendientes de verificación por la coordinación.
        </p>
        <RegisterForm careers={CAREERS} />
        <p className="mt-6 border-t border-slate-100 pt-4 text-sm text-slate-600">
          ¿Ya tienes cuenta? <Link href="/login" className="font-semibold text-theme hover:underline">Inicia sesión →</Link>
        </p>
      </Card>
    </div>
  );
}
