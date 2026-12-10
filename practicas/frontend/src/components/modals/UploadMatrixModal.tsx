"use client";

import { useState, useRef } from "react";

interface UploadMatrixModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export function UploadMatrixModal({ isOpen, onClose, onSuccess }: UploadMatrixModalProps) {
  const [uploading, setUploading] = useState<boolean>(false);
  const [uploadResult, setUploadResult] = useState<any | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleUploadMatrix = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";
    const formData = new FormData();
    formData.append("file", file);

    setUploading(true);
    setUploadError(null);
    setUploadResult(null);

    try {
      const res = await fetch(`${API_URL}/formularios/matriz-excel/subir`, {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || "Error al procesar el archivo Excel Matriz.");
      }

      const data = await res.json();
      setUploadResult(data);
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setUploadError(err.message || "Error al subir el archivo.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 font-sans">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">Subir Archivo Excel Matriz</h3>
            <p className="text-xs text-slate-500">Mapeo dinámico e importación de libro de prácticas (.xlsx / .xlsm)</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 text-lg font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="space-y-3">
          <div className="p-4 border-2 border-dashed border-slate-300 rounded-xl bg-slate-50 text-center hover:bg-slate-100 transition-colors cursor-pointer">
            <input
              type="file"
              accept=".xlsx, .xlsm"
              ref={fileInputRef}
              onChange={handleUploadMatrix}
              className="hidden"
              id="excel-matriz-modal-input"
              disabled={uploading}
            />
            <label htmlFor="excel-matriz-modal-input" className="cursor-pointer space-y-2 block">
              <div className="w-12 h-12 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center mx-auto text-xl font-bold">
                📊
              </div>
              <span className="text-xs font-bold text-indigo-700 block">
                {uploading ? "Procesando archivo e interpretando estructura..." : "Haz clic para seleccionar o arrastra el archivo Excel"}
              </span>
              <span className="text-[11px] text-slate-400 block">
                Soporta PRÁCTICAS BASE DE DATOS 2025B.xlsx y plantillas afines
              </span>
            </label>
          </div>

          {/* Mensaje de Error */}
          {uploadError && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl">
              ⚠️ {uploadError}
            </div>
          )}

          {/* Resultado del Mapeo */}
          {uploadResult && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs rounded-xl space-y-2">
              <div className="font-bold flex items-center gap-1.5">
                <span>✅ Archivo procesado exitosamente:</span>
                <span className="font-mono text-emerald-800">{uploadResult.archivo}</span>
              </div>
              <div className="text-[11px] space-y-1 text-slate-700">
                <p>• <strong>Registros importados/actualizados:</strong> {uploadResult.registros_importados}</p>
                <p>• <strong>Hoja FP002 usada:</strong> {uploadResult.hoja_principal_usada} (31 columnas mapeadas con fallback a S/D)</p>
                <p>• <strong>Hoja Monitoreo usada:</strong> {uploadResult.hoja_monitoreo_usada || "No presente"} (17 columnas mapeadas)</p>
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
