import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession, homeFor } from "@/lib/auth";
import { loginAction, demoLoginAction } from "@/app/actions";
import { Card, Field, Input } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { listCompaniesWithLogos, listPostulantesForMarquee } from "@/lib/data";
import { MarqueeEmpresas } from "@/components/login/MarqueeEmpresas";
import { MarqueePostulantes } from "@/components/home/MarqueePostulantes";

export const metadata = { title: "Ingresar" };

const DEMO = [
  ["estudiante@demo.com", "Postulante EPN", "Camila Andrade · Ingeniería de Software"],
  ["empresa@demo.com", "Empresa Aliada", "Andes Software Lab · Publicar y seleccionar"],
  ["admin@demo.com", "Administración", "Coordinación de Vinculación y Observatorio"],
] as const;

export default function LoginPage({ searchParams }: { searchParams: { next?: string; acceso?: string; marquesina?: string } }) {
  const u = getSession();
  if (u) redirect(homeFor(u.role));
  const soloLogin = searchParams.acceso === "admin";
  const verPostulantes = searchParams.marquesina === "postulantes";

  return (
    <div className="flex flex-col gap-10 py-2">
      <div className={soloLogin ? "mx-auto w-full max-w-md" : "mx-auto grid w-full max-w-5xl items-stretch gap-6 lg:grid-cols-[1.05fr_0.95fr]"}>
        {!soloLogin && (
          <div className="relative flex flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br from-[#0b192c] via-[#102d42] to-[#0f5e68] p-7 text-white shadow-xl md:p-9">
            <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-teal-400/20 blur-3xl" />
            <div className="relative">
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/epn.png" alt="EPN" className="h-9 w-auto rounded-lg bg-white/95 p-1 object-contain" />
                <span className="text-xs font-semibold uppercase tracking-wider text-teal-200">
                  Facultad de Ingeniería de Sistemas
                </span>
              </div>
              <h2 className="mt-6 text-2xl font-extrabold leading-tight md:text-3xl">
                Acceso rápido de demostración
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-200">
                Explora cada rol en un clic. Todas las cuentas demo usan la contraseña{" "}
                <code className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-xs font-bold text-teal-200">123456</code>.
              </p>

              <div className="mt-6 flex flex-col gap-3">
                {DEMO.map(([email, role, who]) => (
                  <form key={email} action={demoLoginAction}>
                    <input type="hidden" name="email" value={email} />
                    <button className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white/10 px-4 py-3.5 text-left backdrop-blur-xs transition hover:border-teal-300/60 hover:bg-white/15">
                      <div className="min-w-0">
                        <span className="inline-block rounded-full bg-teal-400/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-teal-200">
                          {role}
                        </span>
                        <span className="mt-1 block truncate text-sm font-bold text-white">{who}</span>
                        <span className="block truncate text-xs text-slate-300">{email}</span>
                      </div>
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/10 text-sm font-bold text-teal-200 transition group-hover:bg-teal-400 group-hover:text-slate-950">
                        →
                      </span>
                    </button>
                  </form>
                ))}
              </div>
            </div>

            <div className="relative mt-6 border-t border-white/10 pt-4 text-xs text-slate-300">
              Conectado con el sistema de Prácticas Preprofesionales <strong className="text-white">F_AA_119</strong> mediante base de datos compartida.
            </div>
          </div>
        )}

        <Card className="flex flex-col justify-center p-7 shadow-lg md:p-9">
          <div>
            <span className="inline-block rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-theme">
              {soloLogin ? "Acceso Administración" : "Portal de ingreso"}
            </span>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 md:text-3xl">Iniciar sesión</h1>
            <p className="mt-1 text-sm text-slate-600">
              Ingresa como estudiante, graduado, empresa o coordinación.
            </p>
          </div>

          <form action={loginAction} className="mt-6 flex flex-col gap-4">
            <input type="hidden" name="next" value={searchParams.next ?? (soloLogin ? "/admin" : "")} />
            <Field label="Correo electrónico">
              <Input name="email" type="email" required autoComplete="email" placeholder="nombre@epn.edu.ec" />
            </Field>
            <Field label="Contraseña">
              <Input name="password" type="password" required autoComplete="current-password" placeholder="••••••••" />
            </Field>
            <SubmitButton size="lg" className="mt-1 w-full">Ingresar a mi cuenta</SubmitButton>
          </form>

          <p className="mt-5 rounded-2xl border border-slate-200/80 bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-600">
            Las cuentas institucionales <code className="font-mono font-semibold text-slate-800">@epn.edu.ec</code> del sistema de Prácticas también funcionan aquí directamente.
          </p>

          <p className="mt-5 text-sm text-slate-600">
            ¿No tienes cuenta? <Link href="/registro" className="font-semibold text-theme hover:underline">Regístrate gratis →</Link>
          </p>
        </Card>
      </div>

      {!soloLogin && (verPostulantes ? (
        <MarqueePostulantes postulantes={listPostulantesForMarquee()} />
      ) : (
        <MarqueeEmpresas empresas={listCompaniesWithLogos()} />
      ))}
    </div>
  );
}
