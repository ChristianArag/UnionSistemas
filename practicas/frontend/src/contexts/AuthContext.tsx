"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Usuario } from "@/types/user";
import type { FormularioHistorico } from "@/types/formulario";
import { esRevisor } from "@/types/user";
import {
  login as apiLogin,
  exchangeSsoToken,
  listFormularios,
  saveFormulario,
  deleteFormulario,
  fetchPlantillaActiva,
} from "@/lib/api";
import { createEmptyInforme } from "@/types/informe";
import { calcularPeriodoAcademico } from "@/lib/academicPeriod";
import { mergeProfileIntoInforme } from "@/lib/formAutocomplete";
import { toUpperCaseSafe } from "@/lib/textFormat";
import { normalizeTutorEmail } from "@/types/formDocument";

interface AuthContextValue {
  user: Usuario | null;
  activeForm: FormularioHistorico | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  setActiveFormId: (id: string | null) => void;
  /** Refresca los datos del formulario activo desde el backend (sin cambiar el id). */
  refreshActiveForm: () => Promise<void>;
  crearNuevoInforme: (
    tipoPracticaChoice?: string,
    datosExtra?: {
      razonSocial?: string;
      ruc?: string;
      responsable?: string;
      cargo?: string;
      correoEmpresa?: string;
      direccion?: string;
      sitioWeb?: string;
      telefono?: string;
      celularEmpresa?: string;
      fechaInicio?: string;
      fechaFin?: string;
    },
  ) => Promise<FormularioHistorico | null>;
  eliminarInforme: (id: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// Evita doble intercambio del token SSO de un solo uso bajo React StrictMode.
let inflightSsoExchange: Promise<Usuario> | null = null;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Usuario | null>(null);
  const [activeFormId, setActiveFormId] = useState<string | null>(null);
  const [activeForm, setActiveForm] = useState<FormularioHistorico | null>(null);
  const [loading, setLoading] = useState(true);

  // Load session: prioritize incoming ?sso=<token> from Portal/PoliEmpleo, fallback to sessionStorage
  useEffect(() => {
    let cancelled = false;

    const loadStudentForms = async (u: Usuario) => {
      if (esRevisor(u.rol)) {
        if (!cancelled) setActiveFormId(null);
        return;
      }
      try {
        const forms = await listFormularios({ estudianteId: u.uid });
        if (cancelled) return;
        if (forms.length > 0) {
          forms.sort((a, b) => {
            const tA = a.actualizado_en ? new Date(a.actualizado_en).getTime() : 0;
            const tB = b.actualizado_en ? new Date(b.actualizado_en).getTime() : 0;
            return tB - tA;
          });
          setActiveFormId(forms[0].id || null);
        } else {
          setActiveFormId(null);
        }
      } catch (err) {
        console.error("Error cargando formularios del estudiante:", err);
      }
    };

    const restoreFromSessionStorage = () => {
      const storedUser = sessionStorage.getItem("user");
      if (!storedUser) return;
      try {
        const parsedUser = JSON.parse(storedUser) as Usuario;
        if (!cancelled) setUser(parsedUser);
        void loadStudentForms(parsedUser);
      } catch (err) {
        console.error("Error al cargar la sesión local:", err);
      }
    };

    const initSession = async () => {
      const params = new URLSearchParams(window.location.search);
      const ssoToken = params.get("sso")?.trim() || null;

      if (ssoToken) {
        // Limpiar ?sso= inmediatamente para evitar reintentos al refrescar
        params.delete("sso");
        const nextSearch = params.toString();
        const cleanUrl =
          window.location.pathname +
          (nextSearch ? `?${nextSearch}` : "") +
          window.location.hash;
        window.history.replaceState(window.history.state, "", cleanUrl);
        inflightSsoExchange = exchangeSsoToken(ssoToken);
      }

      if (inflightSsoExchange) {
        try {
          const ssoUser = await inflightSsoExchange;
          inflightSsoExchange = null;
          if (!cancelled) {
            sessionStorage.setItem("user", JSON.stringify(ssoUser));
            setUser(ssoUser);
            await loadStudentForms(ssoUser);
          }
        } catch (err) {
          inflightSsoExchange = null;
          console.warn("[AuthContext] Token SSO no válido o expirado:", err);
          restoreFromSessionStorage();
        } finally {
          if (!cancelled) setLoading(false);
        }
        return;
      }

      restoreFromSessionStorage();
      if (!cancelled) setLoading(false);
    };

    void initSession();

    return () => {
      cancelled = true;
    };
  }, []);

  // Sync activeForm details when activeFormId changes
  useEffect(() => {
    if (!activeFormId || !user) {
      setActiveForm(null);
      return;
    }

    let isMounted = true;
    listFormularios({ estudianteId: user.uid })
      .then((forms) => {
        if (!isMounted) return;
        const form = forms.find((f) => f.id === activeFormId);
        setActiveForm(form || null);
      })
      .catch((err) => console.error("Error cargando formulario activo:", err));

    return () => {
      isMounted = false;
    };
  }, [activeFormId, user]);

  const login = useCallback(async (email: string, password: string) => {
    try {
      const loggedInUser = await apiLogin(email, password);
      setUser(loggedInUser);
      sessionStorage.setItem("user", JSON.stringify(loggedInUser));

      if (!esRevisor(loggedInUser.rol)) {
        const forms = await listFormularios({ estudianteId: loggedInUser.uid });
        if (forms.length > 0) {
          forms.sort((a, b) => {
            const tA = a.actualizado_en ? new Date(a.actualizado_en).getTime() : 0;
            const tB = b.actualizado_en ? new Date(b.actualizado_en).getTime() : 0;
            return tB - tA;
          });
          setActiveFormId(forms[0].id || null);
        } else {
          setActiveFormId(null);
        }
      } else {
        setActiveFormId(null);
      }
    } catch (err) {
      // Re-throw so LoginScreen can catch it
      throw err;
    }
  }, []);

  const logout = useCallback(() => {
    sessionStorage.removeItem("user");
    setUser(null);
    setActiveFormId(null);
  }, []);

  /**
   * Recarga el formulario activo desde el backend.
   * Útil cuando el componente editor se activa tras una navegación
   * y necesita datos frescos (en caso de remount o recarga).
   */
  const refreshActiveForm = useCallback(async () => {
    if (!activeFormId || !user) return;
    try {
      const forms = await listFormularios({ estudianteId: user.uid });
      const form = forms.find((f) => f.id === activeFormId);
      setActiveForm(form ?? null);
    } catch (err) {
      console.error("[AuthContext] refreshActiveForm error:", err);
    }
  }, [activeFormId, user]);

  const crearNuevoInforme = useCallback(
    async (
      tipoPracticaChoice?: string,
      datosExtra?: {
        razonSocial?: string;
        ruc?: string;
        responsable?: string;
        cargo?: string;
        correoEmpresa?: string;
        direccion?: string;
        sitioWeb?: string;
        telefono?: string;
        celularEmpresa?: string;
        fechaInicio?: string;
        fechaFin?: string;
      },
    ) => {
      if (!user || user.rol !== "estudiante") return null;
      try {
        const activePlantilla = await fetchPlantillaActiva();
        const version = activePlantilla?.version || "F_AA_119_v4";

        const currentPeriod = calcularPeriodoAcademico();
        const baseDatos = createEmptyInforme(version);
        let datosConPerfil = mergeProfileIntoInforme(baseDatos, user);

        // Garantizar periodo académico activo en el JSON
        (datosConPerfil as any).metadatos_formulario = {
          ...(datosConPerfil as any).metadatos_formulario,
          periodo_academico: currentPeriod,
          semestre: currentPeriod,
        };
        (datosConPerfil as any).fp002 = {
          ...((datosConPerfil as any).fp002 || {}),
          periodo_academico: currentPeriod,
        };
        (datosConPerfil as any).monitoreo = {
          ...((datosConPerfil as any).monitoreo || {}),
          periodo: currentPeriod,
        };

        if (tipoPracticaChoice) {
          datosConPerfil.fase_1_registro_estudiante.informacion_practicas.tipo_practica =
            tipoPracticaChoice as any;
        }

        // Inyectar datos de empresa si el estudiante los proporcionó
        if (datosExtra) {
          datosConPerfil = {
            ...datosConPerfil,
            fase_1_registro_estudiante: {
              ...datosConPerfil.fase_1_registro_estudiante,
              entidad_receptora: {
                ...datosConPerfil.fase_1_registro_estudiante.entidad_receptora,
                razon_social: toUpperCaseSafe(datosExtra.razonSocial) ||
                  datosConPerfil.fase_1_registro_estudiante.entidad_receptora.razon_social,
                ruc: datosExtra.ruc?.trim() ||
                  datosConPerfil.fase_1_registro_estudiante.entidad_receptora.ruc,
                responsable_nombre: toUpperCaseSafe(datosExtra.responsable) ||
                  datosConPerfil.fase_1_registro_estudiante.entidad_receptora.responsable_nombre,
                correo_electronico: datosExtra.correoEmpresa?.trim() ||
                  datosConPerfil.fase_1_registro_estudiante.entidad_receptora.correo_electronico,
                direccion: toUpperCaseSafe(datosExtra.direccion) ||
                  datosConPerfil.fase_1_registro_estudiante.entidad_receptora.direccion,
                telefono: datosExtra.telefono?.trim() ||
                  datosConPerfil.fase_1_registro_estudiante.entidad_receptora.telefono,
                celular: datosExtra.celularEmpresa?.trim() ||
                  datosConPerfil.fase_1_registro_estudiante.entidad_receptora.celular,
              },
            },
            fase_2_entidad_receptora: {
              ...datosConPerfil.fase_2_entidad_receptora,
              actividades_realizadas: {
                ...datosConPerfil.fase_2_entidad_receptora.actividades_realizadas,
                periodo: {
                  fecha_inicio: datosExtra.fechaInicio ||
                    datosConPerfil.fase_2_entidad_receptora.actividades_realizadas.periodo.fecha_inicio,
                  fecha_terminacion: datosExtra.fechaFin ||
                    datosConPerfil.fase_2_entidad_receptora.actividades_realizadas.periodo.fecha_terminacion,
                },
              },
            },
          };

          // Propagar razón social también al campo de firma de entidad receptora
          if (datosExtra.razonSocial) {
            datosConPerfil = {
              ...datosConPerfil,
              trazabilidad_firmas_y_aprobaciones: {
                ...datosConPerfil.trazabilidad_firmas_y_aprobaciones,
                entidad_receptora: {
                  ...datosConPerfil.trazabilidad_firmas_y_aprobaciones.entidad_receptora,
                  nombre: toUpperCaseSafe(datosExtra.razonSocial) ||
                    datosConPerfil.trazabilidad_firmas_y_aprobaciones.entidad_receptora.nombre,
                },
              },
            };
          }
        }

        const tutorEmail = normalizeTutorEmail(user.tutor_academico) || "";

        const newForm = await saveFormulario({
          version_plantilla: version,
          estudiante_id: user.uid,
          estudiante_identificacion: toUpperCaseSafe(user.cedula) || undefined,
          tutor_academico_epn: tutorEmail,
          empresa: datosExtra?.razonSocial ? toUpperCaseSafe(datosExtra.razonSocial) : undefined,
          horas: undefined,
          datos_estudiante: {
            nombres: toUpperCaseSafe(user.nombres) || "",
            apellidos: toUpperCaseSafe(user.apellidos) || "",
            cedula: toUpperCaseSafe(user.cedula) || "",
            carrera: toUpperCaseSafe(user.carrera) || "",
          },
          datos: datosConPerfil,
          estado: "borrador",
          creado_por: user.uid,
        } as any);

        if (newForm && newForm.id) {
          setActiveFormId(newForm.id);
          return newForm;
        }
        return null;
      } catch (err) {
        console.error("[AuthContext] Error en crearNuevoInforme:", err);
        return null;
      }
    },
    [user],
  );

  const eliminarInforme = useCallback(
    async (id: string) => {
      try {
        await deleteFormulario(id);
        if (activeFormId === id && user) {
          const forms = await listFormularios({ estudianteId: user.uid });
          if (forms.length > 0) {
            forms.sort((a, b) => {
              const tA = a.actualizado_en ? new Date(a.actualizado_en).getTime() : 0;
              const tB = b.actualizado_en ? new Date(b.actualizado_en).getTime() : 0;
              return tB - tA;
            });
            setActiveFormId(forms[0].id || null);
          } else {
            setActiveFormId(null);
          }
        }
      } catch (err) {
        console.error("[AuthContext] Error en eliminarInforme:", err);
      }
    },
    [activeFormId, user],
  );

  const value = useMemo(
    () => ({
      user,
      activeForm,
      loading,
      login,
      logout,
      setActiveFormId,
      refreshActiveForm,
      crearNuevoInforme,
      eliminarInforme,
    }),
    [
      user,
      activeForm,
      loading,
      login,
      logout,
      refreshActiveForm,
      crearNuevoInforme,
      eliminarInforme,
    ],
  );

  return (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de AuthProvider");
  return ctx;
}
