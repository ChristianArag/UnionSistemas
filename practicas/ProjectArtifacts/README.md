# ProjectArtifacts — Artefactos del Proyecto

Este directorio consolida los artefactos auxiliares del ciclo de vida del software: requerimientos formales, especificaciones de diseño, diagramas de arquitectura, bitácoras técnicas y recursos de prueba (muestras y fixtures).

---

## Estructura y Navegación

```text
ProjectArtifacts/
├── README.md                                         # Este índice general
│
├── Requirements/                                     # Especificación de Requerimientos
│   ├── README.md                                     # Guía del módulo de requisitos
│   └── REQUERIMIENTOS_SISTEMA.md                     # Requisitos Funcionales (RF-01 a RF-14) y No Funcionales (RNF-01 a RNF-07)
│
├── Design/                                           # Especificaciones de Diseño y UX
│   ├── README.md                                     # Guía de patrones de diseño UI/UX
│   └── ESPECIFICACION_CARGA_PDF_HISTORICOS.md        # Especificación funcional del módulo de ingestión de PDFs históricos
│
├── Diagrams/                                         # Diagramas de Arquitectura y Flujos
│   ├── README.md                                     # Diagramas Mermaid renderizables (Infraestructura, Ciclo de Vida, Pipeline)
│   └── arquitectura_sistema.dio                      # Diagrama multi-página Draw.io (Infraestructura, Arquitectura, Modelo Relacional)
│
├── Reports/                                          # Bitácoras y Reportes Técnicos
│   ├── README.md                                     # Guía de reportes disponibles
│   └── BITACORA_REORGANIZACION_ARTEFACTOS.md         # Historial de la reestructuración inicial del repositorio
│
└── TestCases/                                        # Recursos y Casos de Prueba
    ├── README.md                                     # Guía de casos de prueba y matriz de verificación
    ├── fixtures/                                     # Esquemas de validación JSON de referencia
    │   └── esquema_formulario.json                   # Esquema estructural del formulario F_AA_119_v4
    └── samples/                                      # Formularios reales F_AA_119 (PDFs firmados y plantillas XLSX)
        ├── F_AA_119_SC ALAVA GOMEZ...pdf             # Fixture activo para la suite de pruebas del backend
        ├── 1.-F_AA_119_DORIAN JOEL...pdf             # Caso laboral (240 hrs) para validación de extracción
        ├── F_AA_119_... Completo.xlsx                # Plantilla diligenciada para comparación visual de celdas
        └── F_AA_119_... Vacio.xlsx                   # Plantilla en blanco para pruebas de generación desde cero
```

---

## Guía rápida por necesidad

| Si necesitas... | Lee este documento |
| :--- | :--- |
| Consultar los requisitos funcionales y no funcionales vigentes | [`Requirements/REQUERIMIENTOS_SISTEMA.md`](./Requirements/REQUERIMIENTOS_SISTEMA.md) |
| Entender el diseño y flujo de carga de PDFs históricos | [`Design/ESPECIFICACION_CARGA_PDF_HISTORICOS.md`](./Design/ESPECIFICACION_CARGA_PDF_HISTORICOS.md) |
| Ver diagramas de infraestructura, arquitectura y BD relacional | [`Diagrams/README.md`](./Diagrams/README.md) |
| Revisar el historial de reorganización inicial del repositorio | [`Reports/BITACORA_REORGANIZACION_ARTEFACTOS.md`](./Reports/BITACORA_REORGANIZACION_ARTEFACTOS.md) |
| Encontrar los archivos de muestra y fixtures de prueba | [`TestCases/README.md`](./TestCases/README.md) |

---

## Relación con el Resto del Repositorio

- **Documentación Técnica Oficial (`docs/`):** La arquitectura general, diccionarios de datos, manuales de plantillas y guías de mantenimiento residen en [`docs/`](../docs/README.md). `ProjectArtifacts/` complementa con los requerimientos formales, especificaciones de diseño y fixtures de prueba.
- **Código Fuente (`backend/`, `frontend/`):** Implementan los requerimientos descritos en `Requirements/REQUERIMIENTOS_SISTEMA.md` y las especificaciones de diseño en `Design/`.
- **Almacenamiento Centralizado (`storage/`):** Custodia los datos transaccionales SQLite, plantillas oficiales XLSX y archivos PDF subidos en producción.
