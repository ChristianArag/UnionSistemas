import Link from "next/link";

/** Pie de página del sitio: logos institucionales, accesos rápidos y autoría formal. */
function Logo({ src, alt, className }: { src: string; alt: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} className={`h-10 w-auto shrink-0 object-contain ${className ?? ""}`} />;
}

const Divisor = () => <span aria-hidden className="hidden h-10 w-px bg-slate-200 md:block" />;

export function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white text-slate-900">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-8 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-6">
          <div className="flex items-center gap-3">
            <Logo src="/epn.png" alt="Escuela Politécnica Nacional" />
            <p className="text-sm font-semibold leading-snug text-slate-800">Escuela Politécnica<br />Nacional</p>
          </div>
          <Divisor />
          <div className="flex items-center gap-3">
            <Logo src="/fis.png" alt="Facultad de Ingeniería de Sistemas" />
            <p className="text-sm font-semibold leading-snug text-slate-800">Facultad de Ingeniería<br />de Sistemas</p>
          </div>
        </div>

        <div className="flex flex-col gap-2 text-xs text-slate-500 md:items-end">
          <div className="flex flex-wrap items-center gap-4 text-sm font-medium text-slate-600">
            <Link href="/empleos" className="transition hover:text-theme">Explorar vacantes</Link>
            <Link href="/login" className="transition hover:text-theme">Ingresar</Link>
            <Link href="/registro" className="transition hover:text-theme">Crear cuenta</Link>
          </div>
          <p>© Escuela Politécnica Nacional · Bolsa de Empleo y Pasantías poliEmpleo</p>
        </div>
      </div>
    </footer>
  );
}
