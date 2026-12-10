import type { Metadata } from "next";
import { Suspense } from "react";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { Flash } from "@/components/Flash";
import { NotificationPrompt } from "@/components/NotificationPrompt";
import { Footer } from "@/components/Footer";

export const metadata: Metadata = {
  title: { default: "poliEmpleo · Bolsa de empleo y pasantías", template: "%s · poliEmpleo" },
  description: "Plataforma que conecta a estudiantes y graduados con empresas: vacantes, pasantías, CV Harvard y seguimiento de postulaciones.",
};

export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Google+Sans:wght@400;500;600;700&family=Geist+Mono:wght@400;500&family=EB+Garamond:ital,wght@0,400;0,500;0,700;1,400;1,500&display=swap"
        />
      </head>
      <body className="flex min-h-screen flex-col bg-[#f4f7f9] text-slate-900 antialiased">
        <Navbar />
        <NotificationPrompt />
        <main className="flex-1 px-4 py-8 md:px-6">
          <Suspense fallback={null}><Flash /></Suspense>
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
        <Footer />
      </body>
    </html>
  );
}
