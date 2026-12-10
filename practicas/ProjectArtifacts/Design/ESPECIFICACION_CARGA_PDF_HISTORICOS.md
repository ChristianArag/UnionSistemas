# Especificación Funcional: Carga de Informes Históricos (PDF)

> **Estado:** Implementado y en producción.  
> **Ubicación en el sistema:** Rol Secretaría → Pestaña "Consultar Estudiantes" (`ConsultarEstudiantesTab.tsx`) → Botón "Añadir Histórico" (`HistoricoPdfModal.tsx`).  
> **Servicio Backend:** `backend/app/services/pdf_extractor.py` (`PdfExtractorService`).  
> **Endpoints:** `POST /api/v1/formularios/extraer-pdf` y `POST /api/v1/formularios/migrar-historico`.

---

## 1. Contexto y Propósito

Existen estudiantes que realizaron sus prácticas preprofesionales antes de la adopción del sistema web o por canales externos a la plataforma digital. De estos estudiantes se cuenta únicamente con el **formulario oficial F_AA_119 impreso, diligenciado y firmado físicamente/electrónicamente** por todas las partes (Estudiante, Entidad Receptora, Tutor Académico y Comisión de Prácticas).

El objetivo de esta funcionalidad es permitir que **Secretaría** ingrese estos informes históricos directamente al expediente del estudiante sin necesidad de recrear el formulario manualmente celda por celda:
1. El informe queda registrado con estado `aprobado`.
2. Se acumulan las horas en el expediente (`Servicio Comunitario`: meta 96 hrs, o `Prácticas Laborales`: meta 240 hrs).
3. Se puede visualizar en la grilla interactiva `ExcelGrid` y exportar a `.xlsx` y `.pdf`.
4. El archivo PDF firmado original queda archivado permanentemente en `storage/datafile/pdf_firmados/` y registrado en la tabla `FileStorage`.

---

## 2. Flujo Operativo Implementado

```mermaid
sequenceDiagram
    actor S as Secretaría
    participant UI as ConsultarEstudiantesTab
    participant Modal as HistoricoPdfModal
    participant API as FastAPI Backend
    participant Ext as PdfExtractorService (pdfplumber)
    participant DB as SQLite (epn_informes.db)
    participant FS as FileStorage (Disco)

    S->>UI: Clic en "Añadir Histórico"
    UI->>S: Selector de archivo (.pdf exclusivamente)
    S->>UI: Selecciona PDF firmado
    UI->>API: POST /api/v1/formularios/extraer-pdf (multipart)
    API->>Ext: Extraer texto, campos y calcular SHA-256
    Ext-->>API: Datos estructurados F_AA_119 v4 + Metadatos
    API-->>UI: Respuesta 200 con payload preliminar
    UI->>Modal: Abre modal de revisión con datos pre-poblados
    S->>Modal: Revisa / corrige campos (empresa, horas, fechas, convalidación)
    S->>Modal: Clic en "Confirmar y Guardar Histórico"
    Modal->>API: POST /api/v1/formularios/migrar-historico
    API->>FS: Guarda archivo en storage/datafile/pdf_firmados/
    API->>DB: Inserta Formulario (estado='aprobado', origen='historico_pdf')
    API->>DB: Inserta FileStorage (tipo='HISTORICO_PDF', path, hash)
    API-->>Modal: Registro confirmado (HTTP 201)
    Modal-->>UI: Cierra modal, refresca tarjetas y contadores
```

---

## 3. Reglas de Negocio Clave

1. **Validación de Formato F_AA_119:** El archivo cargado debe ser exclusivamente un PDF correspondiente a la estructura del formulario oficial `F_AA_119`. Documentos no compatibles son rechazados con mensaje informativo.
2. **Detección de Duplicados (Hash SHA-256):** El backend calcula el hash SHA-256 del contenido del archivo. Si el mismo documento ya existe en el sistema, se bloquea la carga advirtiendo la duplicidad.
3. **Múltiples Informes por Estudiante:** Un estudiante puede tener múltiples informes históricos (por ejemplo, si dividió sus horas entre varias entidades o completó tanto Servicio Comunitario como Prácticas Laborales). El total de horas acumuladas se calcula dinámicamente sumando solo informes aprobados.
4. **Revisión y Ajuste en UI:** Ningún informe se persiste de forma automática a ciegas. Secretaría revisa los datos extraídos en `HistoricoPdfModal` y puede ajustar valores antes de confirmar la persistencia.
5. **No Creación Indebida de Cuentas de Acceso:** La ingestión del expediente histórico registra los datos del estudiante para la gestión de Secretaría, sin habilitar credenciales de inicio de sesión de forma involuntaria.
6. **Conservación del Documento Original:** El PDF firmado original es la evidencia legal institucional y se custodia en disco (`storage/datafile/pdf_firmados/`), enlazado a través de la tabla `FileStorage`.

---

## 4. Estructura de Datos Extraída

El extractor mapea las secciones del PDF a las fases canónicas de la plantilla JSON `plantilla_F_AA_119_v4.json`:

| Sección PDF | Campos clave extraídos | Destino en `Formulario.Datos` |
|-------------|------------------------|-------------------------------|
| **1. Entidad Receptora** | Razón social, RUC, Dirección, Correo, Representante | `fase_1_registro_estudiante.entidad_receptora` |
| **2. Practicante** | Nombres, Apellidos, Cédula, Créditos | `fase_1_registro_estudiante.datos_practicante` |
| **3. Información Práctica** | Tipo de práctica (Laboral / Servicio Comunitario), Tutor EPN | `fase_1_registro_estudiante.informacion_practicas` |
| **4. Actividades y Horario** | Fechas inicio/fin, Horas totales declaradas, Observaciones | `fase_2_entidad_receptora.actividades_realizadas` |
| **5. Metadatos de Auditoría** | `origen_carga: "historico_pdf"`, `pdf_hash`, `archivo_nombre` | Metadatos y tabla `FileStorage` |
