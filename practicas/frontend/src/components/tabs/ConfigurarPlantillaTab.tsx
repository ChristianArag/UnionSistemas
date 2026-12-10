"use client";

import { useEffect, useState, useMemo } from "react";
import type { ConfigPlantilla } from "@/types/plantilla";
import {
  fetchPlantillaActiva,
  savePlantilla,
  listPlantillas,
  fetchPlantilla,
  deletePlantilla,
  importPlantilla,
} from "@/lib/api";
import { buildCellMap, buildMergeMaps, maxColIndex } from "@/lib/excelGridHelpers";
import { indexToColLetters } from "@/lib/utils";
import { UploadMatrixModal } from "@/components/modals/UploadMatrixModal";

interface ConfigurarPlantillaTabProps {
  isActive: boolean;
}

export function ConfigurarPlantillaTab({ isActive }: ConfigurarPlantillaTabProps) {
  const [config, setConfig] = useState<ConfigPlantilla | null>(null);
  const [templatesList, setTemplatesList] = useState<ConfigPlantilla[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isMatrixModalOpen, setIsMatrixModalOpen] = useState(false);

  // Estado del Zoom - Por defecto en 0.8 (80%)
  const [zoomLevel, setZoomLevel] = useState(0.8);

  // Cargar plantilla activa y listado de plantillas
  const loadTemplatesData = async () => {
    try {
      setLoading(true);
      setError(null);

      const list = await listPlantillas();
      setTemplatesList(list);

      // Cargar por defecto la plantilla activa
      const activeConfig = await fetchPlantillaActiva();
      setConfig(activeConfig);
    } catch (err) {
      console.error("Error al cargar plantillas:", err);
      setError("No se pudo cargar la configuración de las plantillas desde el servidor.");
    } finally {
      setLoading(false);
    }
  };

  // Subir y procesar plantilla física XLSX
  const handleXlsxUploadChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    e.target.value = "";

    const versionPrompt = window.prompt(
      "Ingrese el nombre de la versión para esta plantilla XLSX (ej: F_AA_119_V5):",
      config ? `${config.version}_NEW` : "F_AA_119_V5"
    );
    if (!versionPrompt) return;

    const cleanVer = versionPrompt.trim().toUpperCase().replace(/\s+/g, "_");
    if (!cleanVer) {
      setError("El nombre de la versión no puede estar vacío.");
      return;
    }

    try {
      setLoading(true);
      setError(null);
      setSuccessMsg(null);

      const newConfig = await importPlantilla(file, cleanVer);
      setSuccessMsg(`¡Plantilla física "${cleanVer}" importada con éxito en el servidor!`);

      const list = await listPlantillas();
      setTemplatesList(list);
      setConfig(newConfig);
    } catch (err: any) {
      console.error("Error al importar plantilla XLSX:", err);
      setError(err instanceof Error ? err.message : "Error al importar el archivo XLSX: " + String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isActive) {
      loadTemplatesData();
    }
  }, [isActive]);

  const { masterByCovered } = useMemo(() => {
    if (!config) return { masterOf: new Map(), covered: new Set(), masterByCovered: new Map() };
    return buildMergeMaps(config.merges);
  }, [config?.merges]);

  const cellMap = useMemo(() => {
    if (!config) return new Map();
    return buildCellMap(config, masterByCovered);
  }, [config, masterByCovered]);

  const columns = useMemo(() => {
    if (!config) return [];
    const maxCol = maxColIndex(config);
    return Array.from({ length: maxCol }, (_, i) => indexToColLetters(i + 1));
  }, [config]);

  const handleSelectVersion = async (version: string) => {
    try {
      setLoading(true);
      setError(null);
      setSuccessMsg(null);
      const data = await fetchPlantilla(version);
      setConfig(data);
    } catch (err) {
      console.error("Error al cambiar versión de plantilla:", err);
      setError(`No se pudo cargar la plantilla versión ${version}.`);
    } finally {
      setLoading(false);
    }
  };

  const handleActivateVersion = async () => {
    if (!config) return;
    try {
      setSaving(true);
      setError(null);
      setSuccessMsg(null);

      for (const t of templatesList) {
        if (t.version !== config.version && t.activa) {
          const deactivated = { ...t, activa: false };
          await savePlantilla(deactivated);
        }
      }

      const activated = { ...config, activa: true };
      await savePlantilla(activated);
      setConfig(activated);

      const list = await listPlantillas();
      setTemplatesList(list);

      setSuccessMsg(`¡La versión ${config.version} ha sido establecida como la plantilla ACTIVA en el sistema!`);
    } catch (err) {
      console.error("Error al activar versión:", err);
      setError("No se pudo activar la plantilla en el servidor.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteVersion = async () => {
    if (!config) return;
    if (config.activa) {
      setError("No se puede eliminar la plantilla activa del sistema.");
      return;
    }
    const confirm = window.confirm(
      `¿Está seguro de que desea eliminar permanentemente la versión "${config.version}"? Esta acción no se puede deshacer.`
    );
    if (!confirm) return;

    try {
      setSaving(true);
      setError(null);
      setSuccessMsg(null);
      await deletePlantilla(config.version);
      setSuccessMsg(`¡Plantilla versión "${config.version}" eliminada correctamente!`);

      const list = await listPlantillas();
      setTemplatesList(list);
      const active = list.find((t) => t.activa) || list[0] || null;
      setConfig(active);
    } catch (err) {
      console.error("Error al eliminar versión:", err);
      setError("No se pudo eliminar la versión de la plantilla en el servidor.");
    } finally {
      setSaving(false);
    }
  };

  const getLabelCellStyle = (estilo?: string): React.CSSProperties => {
    switch (estilo) {
      case "titulo_institucion":
        return {
          backgroundColor: "#003366",
          color: "#ffffff",
          fontWeight: "bold",
          textTransform: "uppercase",
          textAlign: "center",
          fontSize: `${13 * zoomLevel}px`,
          padding: `${8 * zoomLevel}px ${8 * zoomLevel}px`,
        };
      case "titulo":
        return {
          backgroundColor: "#1f4e79",
          color: "#ffffff",
          fontWeight: "bold",
          textTransform: "uppercase",
          textAlign: "center",
          fontSize: `${12 * zoomLevel}px`,
          padding: `${12 * zoomLevel}px ${8 * zoomLevel}px`,
          lineHeight: "snug",
        };
      case "seccion":
        return {
          backgroundColor: "#bcd6ee",
          color: "#1f4e79",
          fontWeight: "bold",
          textAlign: "left",
          fontSize: `${11 * zoomLevel}px`,
          padding: `${6 * zoomLevel}px ${8 * zoomLevel}px`,
        };
      case "subtitulo":
        return {
          backgroundColor: "#d6e3f0",
          color: "#1f4e79",
          fontWeight: "bold",
          textAlign: "left",
          fontSize: `${10 * zoomLevel}px`,
          padding: `${4 * zoomLevel}px ${8 * zoomLevel}px`,
        };
      case "aviso":
        return {
          backgroundColor: "#fff2cc",
          color: "#7f6000",
          fontStyle: "italic",
          textAlign: "center",
          fontSize: `${9 * zoomLevel}px`,
          padding: `${4 * zoomLevel}px ${8 * zoomLevel}px`,
        };
      case "label":
      default:
        return {
          backgroundColor: "#f2f2f2",
          color: "#1f2937",
          fontWeight: "600",
          textAlign: "left",
          fontSize: `${10 * zoomLevel}px`,
          padding: `${4 * zoomLevel}px ${8 * zoomLevel}px`,
          whiteSpace: "pre-wrap",
        };
    }
  };

  if (!isActive) return null;

  return (
    <section id="template-tab" className="tab-panel active">
      {/* Input oculto para carga de archivos Excel */}
      <input
        type="file"
        id="xlsx-upload-input"
        accept=".xlsx"
        onChange={handleXlsxUploadChange}
        style={{ display: "none" }}
      />

      {/* Cabecera Principal */}
      <div className="tab-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
        <div>
          <h2 style={{ fontSize: "1.5rem", fontWeight: 600, color: "var(--primary)", margin: 0 }}>Subir Excel</h2>
          <p style={{ fontSize: "0.88rem", color: "var(--text-muted)", margin: "4px 0 0 0" }}>
            Administre las versiones del formulario e importe archivos de plantilla Excel (.xlsx) para actualizar la estructura oficial.
          </p>
        </div>
      </div>

      {/* Banners de Mensajes */}
      {successMsg && (
        <div style={{ padding: "12px 16px", backgroundColor: "#DEF7EC", color: "#03543F", borderRadius: 6, marginBottom: 16, fontSize: "0.88rem", fontWeight: 500 }}>
          {successMsg}
        </div>
      )}

      {error && (
        <div style={{ padding: "12px 16px", backgroundColor: "#FDE8E8", color: "#9B1C1C", borderRadius: 6, marginBottom: 16, fontSize: "0.88rem", fontWeight: 500 }}>
          {error}
        </div>
      )}

      {loading ? (
        <div className="empty-state" style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "60px 0" }}>
          <div className="empty-icon" style={{ fontSize: "2rem", marginBottom: 10 }}>⏳</div>
          <span>Cargando plantillas del sistema...</span>
        </div>
      ) : !config ? (
        <div className="empty-state" style={{ padding: "60px 0", textAlign: "center" }}>
          <div className="empty-icon">📂</div>
          <span>No se encontró ninguna plantilla cargada.</span>
        </div>
      ) : (
        <div 
          className="template-editor-container" 
          style={{ display: "flex", gap: 20, height: "calc(100vh - 200px)", minHeight: 520, width: "100%", maxWidth: "100%", minWidth: 0 }}
        >
          {/* Panel Izquierdo: Gestión de Plantilla y Subida de Excel */}
          <div
            style={{
              width: 300,
              flexShrink: 0,
              backgroundColor: "white",
              borderRadius: 8,
              border: "1px solid #E2E8F0",
              padding: 16,
              display: "flex",
              flexDirection: "column",
              gap: 20,
              boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
              overflowY: "auto"
            }}
          >
            {/* Sección: Gestor de Versiones */}
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <h4 style={{ fontSize: "0.95rem", fontWeight: 700, color: "#1E293B", margin: 0 }}>🗂️ Versiones de Plantilla</h4>
              
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label htmlFor="version-select" style={{ fontSize: "0.75rem", fontWeight: 600, color: "#64748B" }}>Seleccionar Versión:</label>
                <select
                  id="version-select"
                  value={config.version}
                  onChange={(e) => handleSelectVersion(e.target.value)}
                  style={{ padding: "8px 12px", borderRadius: 6, border: "1px solid #CBD5E1", fontSize: "0.85rem", outline: "none", backgroundColor: "white" }}
                >
                  {templatesList.map((t) => (
                    <option key={t.version} value={t.version}>
                      {t.version} {t.activa ? "⭐️ (Activa)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                <button
                  onClick={handleActivateVersion}
                  disabled={config.activa || saving}
                  style={{
                    flex: 1,
                    padding: "8px 10px",
                    borderRadius: 6,
                    border: "none",
                    backgroundColor: config.activa ? "#E2E8F0" : "#0F2C59",
                    color: config.activa ? "#94A3B8" : "white",
                    fontSize: "0.8rem",
                    fontWeight: 600,
                    cursor: config.activa ? "default" : "pointer"
                  }}
                >
                  {config.activa ? "✓ Versión Activa" : "Activar esta versión"}
                </button>
                {!config.activa && (
                  <button
                    onClick={handleDeleteVersion}
                    disabled={saving}
                    style={{
                      padding: "8px 12px",
                      borderRadius: 6,
                      border: "1px solid #EF4444",
                      backgroundColor: "white",
                      color: "#EF4444",
                      fontSize: "0.8rem",
                      fontWeight: 600,
                      cursor: "pointer"
                    }}
                    title="Eliminar esta versión"
                  >
                    🗑️
                  </button>
                )}
              </div>

              {/* Botón destacado para Subir Excel */}
              <div style={{ marginTop: 12, borderTop: "1px solid #F1F5F9", paddingTop: 16 }}>
                <button
                  type="button"
                  onClick={() => document.getElementById("xlsx-upload-input")?.click()}
                  style={{
                    width: "100%",
                    padding: "10px 14px",
                    borderRadius: 8,
                    border: "1px solid #107C41",
                    backgroundColor: "#107C41",
                    color: "white",
                    fontSize: "0.85rem",
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    boxShadow: "0 2px 4px rgba(16, 124, 65, 0.2)",
                    transition: "all 0.2s ease"
                  }}
                >
                  <span>📥</span> Subir Excel (.xlsx)
                </button>
                <p style={{ fontSize: "0.72rem", color: "#64748B", marginTop: 6, textAlign: "center", lineHeight: "1.3" }}>
                  Sube una plantilla en formato <code>.xlsx</code> para actualizar o registrar la estructura oficial.
                </p>

                {/* Botón para Subir Excel Matriz */}
                <button
                  type="button"
                  onClick={() => setIsMatrixModalOpen(true)}
                  style={{
                    width: "100%",
                    padding: "10px 14px",
                    borderRadius: 8,
                    border: "1px solid #4F46E5",
                    backgroundColor: "#4F46E5",
                    color: "white",
                    fontSize: "0.85rem",
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    boxShadow: "0 2px 4px rgba(79, 70, 229, 0.2)",
                    transition: "all 0.2s ease",
                    marginTop: 12,
                  }}
                >
                  <span>📊</span> Subir Excel Matriz
                </button>
                <p style={{ fontSize: "0.72rem", color: "#64748B", marginTop: 6, textAlign: "center", lineHeight: "1.3" }}>
                  Carga la matriz masiva <code>PRÁCTICAS BASE DE DATOS 2025B.xlsx</code> para importar registros.
                </p>
              </div>
            </div>
          </div>

          <UploadMatrixModal
            isOpen={isMatrixModalOpen}
            onClose={() => setIsMatrixModalOpen(false)}
          />

          {/* Panel Derecho: Previsualizador de Grilla Excel */}
          <div
            className="flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden rounded border border-[#7f7f7f] bg-white shadow-sheet"
            style={{ flex: 1, minWidth: 0 }}
          >
            {/* Barra de Herramientas del Previsualizador */}
            <div
              className="flex shrink-0 items-center justify-between border-b border-[#b0b0b0] bg-[#e6e6e6] px-3 py-1.5"
              style={{ userSelect: "none" }}
            >
              <div style={{ fontSize: "0.78rem", fontWeight: 700, color: "#1E293B" }}>
                Previsualización de la Plantilla ({config.version})
              </div>

              {/* Selector de Zoom */}
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: "10px", fontWeight: 600, color: "#64748B" }}>Zoom:</span>
                <select
                  value={zoomLevel}
                  onChange={(e) => setZoomLevel(parseFloat(e.target.value))}
                  style={{ padding: "2px 8px", fontSize: "10px", borderRadius: 4, border: "1px solid #CBD5E1", outline: "none", backgroundColor: "white", cursor: "pointer" }}
                >
                  <option value="0.8">80%</option>
                  <option value="1.0">100%</option>
                  <option value="1.2">120%</option>
                  <option value="1.4">140%</option>
                </select>
              </div>
            </div>

            {/* Contenedor del Viewport */}
            <div
              className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain bg-[#cfcfcf]"
              style={{ padding: 16, overflowX: "hidden" }}
            >
              <table
                style={{
                  borderCollapse: "collapse",
                  backgroundColor: "white",
                  fontFamily: "Inter, sans-serif",
                  fontSize: `${10 * zoomLevel}px`,
                  userSelect: "none",
                  tableLayout: "fixed",
                  width: "100%"
                }}
              >
                <tbody>
                  {Array.from({ length: maxColIndex(config) > 0 ? 80 : 0 }).map((_, rIdx) => {
                    const row = rIdx + 1;
                    return (
                      <tr key={row}>
                        {columns.map((col) => {
                          const addr = `${col}${row}`;
                          if (masterByCovered.has(addr)) return null;

                          const entry = cellMap.get(addr);
                          const merge = (config.merges || []).find((m) =>
                            m.toUpperCase().startsWith(`${addr.toUpperCase()}:`)
                          );

                          let colSpan = 1;
                          let rowSpan = 1;
                          if (merge) {
                            const [start, end] = merge.split(":");
                            const startC = columns.indexOf(start.replace(/[0-9]/g, ""));
                            const endC = columns.indexOf(end.replace(/[0-9]/g, ""));
                            const startR = parseInt(start.replace(/\D/g, ""), 10);
                            const endR = parseInt(end.replace(/\D/g, ""), 10);
                            if (startC !== -1 && endC !== -1) colSpan = endC - startC + 1;
                            if (startR && endR) rowSpan = endR - startR + 1;
                          }

                          let cellContent = "";
                          let cellStyle: React.CSSProperties = {
                            border: "1px solid #d4d4d4",
                            padding: `${4 * zoomLevel}px ${8 * zoomLevel}px`,
                            fontSize: `${10 * zoomLevel}px`,
                          };

                          if (entry?.kind === "etiqueta") {
                            cellContent = entry.etiqueta.texto;
                            cellStyle = { ...cellStyle, ...getLabelCellStyle(entry.etiqueta.estilo) };
                          } else if (entry?.kind === "campo") {
                            cellContent = `[${entry.campo.label || entry.campo.path}]`;
                            cellStyle = {
                              ...cellStyle,
                              backgroundColor: "#e0f2fe",
                              color: "#0369a1",
                              fontWeight: "600",
                              textAlign: "center",
                            };
                          }

                          return (
                            <td
                              key={addr}
                              colSpan={colSpan}
                              rowSpan={rowSpan}
                              style={cellStyle}
                            >
                              {cellContent}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
