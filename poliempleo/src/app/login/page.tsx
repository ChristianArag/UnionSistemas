import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession, homeFor } from "@/lib/auth";
import { loginAction, demoLoginAction } from "@/app/actions";
import { SubmitButton } from "@/components/SubmitButton";
import { listCompaniesWithLogos, listPostulantesForMarquee } from "@/lib/data";
import { MarqueeEmpresas } from "@/components/login/MarqueeEmpresas";
import { MarqueePostulantes } from "@/components/home/MarqueePostulantes";

export const metadata = { title: "Ingresar" };

const DEMO = [
  ["estudiante@demo.com", "Postulante", "Camila · Estudiante EPN"],
  ["empresa@demo.com", "Empresa", "Andes Software Lab"],
  ["admin@demo.com", "Administración", "Coordinación de Vinculación"],
];

export default function LoginPage({ searchParams }: { searchParams: { next?: string; acceso?: string; marquesina?: string } }) {
  const u = getSession();
  if (u) redirect(homeFor(u.role));
  // Acceso de administración: solo el formulario, sin demos ni marquesina.
  const soloLogin = searchParams.acceso === "admin";
  // Marquesina al pie: empresas (por defecto) o postulantes, según el enlace del dial.
  const verPostulantes = searchParams.marquesina === "postulantes";
  return (
    <>
      <section className="epn-login-stage relative left-1/2 -mt-8 mb-8 w-screen -translate-x-1/2 px-4 py-12 md:py-16">
        <div className={`relative z-10 mx-auto ${soloLogin ? "max-w-[440px]" : "grid max-w-4xl items-stretch gap-6 md:grid-cols-2"}`}>
          <div className="epn-login-card flex flex-col justify-between p-8 text-center md:p-9">
            <div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/epn.png" alt="Escuela Politécnica Nacional" className="mx-auto max-h-[72px] w-auto drop-shadow" />
              <hr className="epn-login-divider my-5" />
              <h1 className="text-[1.15rem] font-medium uppercase tracking-[1.5px] text-white">Iniciar sesión</h1>
              <p className="mt-1.5 text-xs text-white/75">Accede como estudiante, empresa o administración.</p>

              <form action={loginAction} className="mt-6 flex flex-col gap-4 text-left">
                <input type="hidden" name="next" value={searchParams.next ?? (soloLogin ? "/admin" : "")} />
                <label className="flex flex-col gap-1.5">
                  <span className="text-[0.65rem] font-bold uppercase tracking-[0.5px] text-white/90">Correo electrónico</span>
                  <input name="email" type="email" required autoComplete="email" placeholder="Correo electrónico" className="epn-login-input" />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-[0.65rem] font-bold uppercase tracking-[0.5px] text-white/90">Contraseña</span>
                  <input name="password" type="password" required autoComplete="current-password" placeholder="Contraseña" className="epn-login-input" />
                </label>
                <div className="mt-2 flex justify-center">
                  <SubmitButton variant="ghost" className="epn-login-btn h-auto w-full justify-center py-2.5 text-white hover:text-white">
                    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3.003-3h-12.75m12.75 0l-3-3m3 3l-3 3" />
                    </svg>
                    Iniciar sesión
                  </SubmitButton>
                </div>
              </form>

              <p className="mt-5 text-xs text-white/80">
                ¿No tienes cuenta? <Link href="/registro" className="font-semibold text-[#DAC0A3] underline-offset-4 hover:text-white hover:underline">Regístrate</Link>
              </p>
            </div>

            <div>
              <hr className="epn-login-divider my-5" />
              <div className="epn-login-cursive">PoliEmpleo</div>
              <div className="epn-login-cursive-sub mt-1">Escuela Politécnica Nacional · FIS</div>
            </div>
          </div>

          {!soloLogin && (
            <div className="epn-login-card flex flex-col justify-between p-8 text-left md:p-9">
              <div>
                <span className="inline-block rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] text-[#DAC0A3]">
                  Entorno de pruebas
                </span>
                <h2 className="mt-3 text-[1.05rem] font-semibold uppercase tracking-[1px] text-white">Acceso rápido de demostración</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-white/80">
                  Todas las cuentas de prueba usan la contraseña <code className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-white">123456</code>.
                </p>
                <div className="mt-6 flex flex-col gap-3">
                  {DEMO.map(([email, role, who]) => (
                    <form key={email} action={demoLoginAction}>
                      <input type="hidden" name="email" value={email} />
                      <button className="flex w-full items-center justify-between rounded-[6px] border border-white/15 bg-white/10 px-4 py-3 text-left text-white transition hover:border-[#DAC0A3]/70 hover:bg-white/20">
                        <span>
                          <span className="block text-sm font-semibold text-white">{role}</span>
                          <span className="block text-xs text-white/75">{who} · <span className="font-mono">{email}</span></span>
                        </span>
                        <span className="font-semibold text-[#DAC0A3]">→</span>
                      </button>
                    </form>
                  ))}
                </div>
              </div>
              <div className="mt-6 border-t border-white/20 pt-4 text-[0.72rem] text-white/70">
                Sistema unificado de la Facultad de Ingeniería de Sistemas — EPN.
              </div>
            </div>
          )}
        </div>
      </section>

      {!soloLogin && (verPostulantes ? (
        <div className="mt-4">
          <MarqueePostulantes postulantes={listPostulantesForMarquee()} />
        </div>
      ) : (
        <MarqueeEmpresas empresas={listCompaniesWithLogos()} />
      ))}
    </>
  );
}
