"use client";

import { useState, type FormEvent } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Icon } from "@/components/ui/Icons";
import { returnToPortal } from "@/lib/portal";

export function LoginScreen() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Correo o contraseña incorrectos. Intente de nuevo.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-screen">
      <div className="login-card">
        <div className="login-header">
          <img
            src="/epn-logo.svg"
            className="epn-logo-img"
            alt="ESCUELA POLITÉCNICA NACIONAL"
          />
        </div>

        <hr className="login-divider" />

        <h2 className="login-title">INICIAR SESIÓN</h2>

        {error && <div className="login-error">⚠ {error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="login-form-grid">
            <label className="login-form-label" htmlFor="login-email">
              Correo
              <br />
              Electrónico
            </label>
            <div className="login-form-input-container">
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                placeholder="Correo electrónico"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={busy}
                className="login-form-input"
              />
            </div>

            <label className="login-form-label" htmlFor="login-password">
              Contraseña
            </label>
            <div className="login-form-input-container">
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                placeholder="Contraseña"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={busy}
                className="login-form-input"
              />
            </div>
          </div>

          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              alert(
                "Por favor, contacte a la Dirección de Gestión de la Información y Procesos (DGIP) o al administrador para restablecer su contraseña institucional.",
              );
            }}
            className="login-forgot-link"
          >
            Olvidé mi contraseña
          </a>

          <div className="login-btn-container">
            <button
              type="submit"
              className="login-btn-blue"
              disabled={busy}
              id="login-submit-btn"
            >
              {busy ? (
                <>
                  <span
                    style={{
                      display: "inline-block",
                      width: 14,
                      height: 14,
                      border: "2px solid rgba(255,255,255,0.4)",
                      borderTop: "2px solid white",
                      borderRadius: "50%",
                      animation: "spin 0.7s linear infinite",
                    }}
                  />
                  Ingresando…
                </>
              ) : (
                <>
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={2.5}
                    stroke="currentColor"
                    style={{ width: "16px", height: "16px" }}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3.003-3h-12.75m12.75 0l-3-3m3 3l-3 3"
                    />
                  </svg>
                  <span>INICIAR SESIÓN</span>
                </>
              )}
            </button>
          </div>
        </form>

        <div className="login-portal-row">
          <button
            type="button"
            className="login-portal-btn"
            data-portal-return="true"
            onClick={() => returnToPortal()}
            title="Regresar al portal inicial para elegir otro perfil"
          >
            <Icon.ArrowLeft size={14} strokeWidth={2.2} />
            <span>Volver al portal inicial</span>
          </button>
        </div>

        <hr className="login-divider" />

        <div className="login-cursive-logo">Polihibou!</div>
        <div className="login-cursive-sub">INCLUSIÓN POLITÉCNICA</div>
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
