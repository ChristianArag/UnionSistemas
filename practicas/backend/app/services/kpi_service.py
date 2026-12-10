"""
Servicio de KPIs de la Comisión de Prácticas Preprofesionales (F_AA_119).

7 indicadores oficiales. Toda división usa `_safe_pct` / `_safe_div`
para evitar ZeroDivisionError (denominador 0 o None → 0.0).
"""

from __future__ import annotations

import logging
import re
from collections import Counter, defaultdict
from datetime import datetime, timezone
from typing import Any

from app.domain.models import FormularioHistorico
from app.services.dgip_service import DGIPService, get_dgip_service

logger = logging.getLogger(__name__)

# Tech stack / habilidades / asignaturas a rastrear (case-insensitive)
_TECH_KEYWORDS: tuple[str, ...] = (
    # Lenguajes
    "Python",
    "Java",
    "JavaScript",
    "TypeScript",
    "C#",
    "C++",
    "PHP",
    "Go",
    "Rust",
    "Kotlin",
    "Swift",
    "Dart",
    "R",
    # Frameworks / Web / Móvil
    "React",
    "Angular",
    "Vue",
    "Next.js",
    "Node",
    "Node.js",
    "Express",
    "NestJS",
    "Django",
    "FastAPI",
    "Flask",
    "Spring",
    "Spring Boot",
    ".NET",
    "Laravel",
    "Flutter",
    "React Native",
    "Android",
    "iOS",
    # Bases de Datos
    "SQL",
    "Bases de Datos",
    "Base de Datos",
    "PostgreSQL",
    "MySQL",
    "MongoDB",
    "Oracle",
    "SQL Server",
    "Redis",
    "NoSQL",
    # Cloud / DevOps / Infraestructura
    "Docker",
    "Kubernetes",
    "AWS",
    "Azure",
    "GCP",
    "Linux",
    "Git",
    "GitHub",
    "GitLab",
    "CI/CD",
    "DevOps",
    # Redes y Telecomunicaciones
    "Redes",
    "Cisco",
    "CISCO",
    "BGP",
    "OSPF",
    "Routing",
    "Switching",
    "TCP/IP",
    # IA, Datos y Analytics
    "Inteligencia Artificial",
    "Machine Learning",
    "Aprendizaje Automático",
    "IA",
    "Power BI",
    "Tableau",
    "Excel",
    "Business Intelligence",
    "Ciencia de Datos",
    "Data Science",
    "Big Data",
    # Áreas de la Carrera / Temáticas Curriculares EPN
    "Sistemas Operativos",
    "Aplicaciones Web",
    "Desarrollo Web",
    "Calidad de Software",
    "QA",
    "Testing",
    "Metodologías Ágiles",
    "Scrum",
    "Seguridad",
    "Ciberseguridad",
    "Tecnologías de Seguridad",
    "Sistemas Embebidos",
    "IoT",
    "Automatización",
    "Arquitectura de Software",
    "Ingeniería de Software",
    "Estructura de Datos",
)

_CANONICAL_LABELS: dict[str, str] = {
    "INTELIGENCIA ARTIFICIAL": "IA / ML",
    "MACHINE LEARNING": "IA / ML",
    "APRENDIZAJE AUTOMÁTICO": "IA / ML",
    "APRENDIZAJE AUTOMATICO": "IA / ML",
    "IA": "IA / ML",
    "CISCO": "Cisco",
    "NODE": "Node.js",
    "NODE.JS": "Node.js",
    "SPRING": "Spring Boot",
    "SPRING BOOT": "Spring Boot",
    "BASES DE DATOS": "Bases de Datos",
    "BASE DE DATOS": "Bases de Datos",
    "DESARROLLO WEB": "Aplicaciones Web",
    "APLICACIONES WEB": "Aplicaciones Web",
    "CALIDAD DE SOFTWARE": "QA / Testing",
    "TESTING": "QA / Testing",
    "QA": "QA",
    "METODOLOGÍAS ÁGILES": "Metodologías Ágiles",
    "METODOLOGIAS AGILES": "Metodologías Ágiles",
    "SCRUM": "Metodologías Ágiles",
    "CIBERSEGURIDAD": "Seguridad",
    "TECNOLOGÍAS DE SEGURIDAD": "Seguridad",
    "TECNOLOGIAS DE SEGURIDAD": "Seguridad",
    "BUSINESS INTELLIGENCE": "Power BI / BI",
    "SISTEMAS EMBEBIDOS": "IoT / Embebidos",
    "IOT": "IoT / Embebidos",
    "CI/CD": "DevOps / CI-CD",
    "DEVOPS": "DevOps / CI-CD",
}

_CPP_ORIGEN_VALUES = {
    "convocatoria cpp",
    "convocatoria_cpp",
    "cpp",
    "gestion cpp",
    "gestión cpp",
    "gestión institucional",
    "gestion institucional",
    "institucional",
    "facultad",
}

_REVISION_STATES = {
    "en_revision",
    "en_revision_secretaria",
    "en_revision_tutor",
}

_LEGACY_EMPTY_LISTS = (
    "listEmpresas",
    "listTutores",
    "listTipos",
    "listConval",
    "listTipoConval",
    "listGestion",
    "listPagadas",
    "listCarrera",
    "listEstado",
    "listOrigen",
)


def _safe_div(num: float, den: float | None) -> float:
    if den is None or den == 0:
        return 0.0
    try:
        return float(num) / float(den)
    except (TypeError, ValueError, ZeroDivisionError):
        return 0.0


def _safe_pct(num: float, den: float | None) -> float:
    """Porcentaje 0–100 con salvaguarda de división por cero."""
    return round(_safe_div(num, den) * 100.0, 2)


def _gp(obj: Any, *path: str, default: Any = None) -> Any:
    cur = obj
    for p in path:
        if cur is None:
            return default
        if isinstance(cur, dict):
            cur = cur.get(p)
        else:
            return default
    return default if cur is None else cur


def _parse_dt(value: Any) -> datetime | None:
    if value is None:
        return None
    if isinstance(value, datetime):
        if value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value
    if isinstance(value, (int, float)):
        try:
            return datetime.fromtimestamp(float(value), tz=timezone.utc)
        except (OSError, ValueError, OverflowError):
            return None
    if isinstance(value, str):
        s = value.strip()
        if not s:
            return None
        try:
            if s.endswith("Z"):
                s = s[:-1] + "+00:00"
            dt = datetime.fromisoformat(s)
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            return dt
        except ValueError:
            for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%Y/%m/%d"):
                try:
                    return datetime.strptime(s[:10], fmt).replace(tzinfo=timezone.utc)
                except ValueError:
                    continue
    if isinstance(value, dict):
        if "seconds" in value:
            try:
                return datetime.fromtimestamp(float(value["seconds"]), tz=timezone.utc)
            except (TypeError, ValueError, OSError, OverflowError):
                return None
    return None


def _days_between(start: datetime | None, end: datetime | None) -> float | None:
    if start is None or end is None:
        return None
    delta = end - start
    return max(0.0, delta.total_seconds() / 86400.0)


def _academic_period_from_date(dt: datetime | None) -> str:
    """
    Determina el período académico de la EPN (Escuela Politécnica Nacional):
    - Meses 3 a 9 (Marzo a Septiembre) -> YYYY-A (ej. 2026A)
    - Meses 10 a 12 (Octubre a Diciembre) -> YYYY-B (ej. 2026B)
    - Meses 1 y 2 (Enero y Febrero) -> (YYYY-1)-B (ej. 2025B, cierre del período B anterior)
    """
    if dt is None:
        dt = datetime.now(timezone.utc)
    year = dt.year
    month = dt.month
    if 3 <= month <= 9:
        return f"{year}A"
    elif month >= 10:
        return f"{year}B"
    else:
        return f"{year - 1}B"


def _extract_periodo(form: FormularioHistorico) -> str:
    d = form.datos or {}
    fp = d.get("fp002") if isinstance(d, dict) else {}
    periodo = ""
    if isinstance(fp, dict):
        periodo = str(fp.get("periodo_academico") or fp.get("periodo") or "").strip()
    if not periodo and isinstance(d, dict):
        periodo = str(
            _gp(d, "metadatos_formulario", "periodo_academico")
            or _gp(d, "metadatos_formulario", "semestre")
            or _gp(d, "metadatos_formulario", "periodo")
            or ""
        ).strip()
    if not periodo and isinstance(d, dict):
        mon = d.get("monitoreo")
        if isinstance(mon, dict):
            periodo = str(mon.get("periodo") or "").strip()
    # Derivar de fechas de práctica cuando el formulario F_AA_119 no guarda semestre explícito
    if not periodo and isinstance(d, dict):
        for path in (
            (
                "fase_2_entidad_receptora",
                "actividades_realizadas",
                "periodo",
                "fecha_inicio",
            ),
            (
                "fase_1_registro_estudiante",
                "informacion_practicas",
                "fecha_inicio",
            ),
            ("fp002", "fecha_inicio"),
            ("monitoreo", "fecha_inicio"),
        ):
            raw = _gp(d, *path)
            dt = _parse_dt(raw)
            if dt is not None:
                periodo = _academic_period_from_date(dt)
                break
    if not periodo:
        created = _parse_dt(form.creado_en)
        if created is not None:
            periodo = _academic_period_from_date(created)
        else:
            periodo = _academic_period_from_date(datetime.now(timezone.utc))
    return periodo.upper().replace(" ", "").replace("-", "")


def _extract_origen_vacante(form: FormularioHistorico) -> str:
    d = form.datos or {}
    if not isinstance(d, dict):
        return ""
    candidates = [
        d.get("origen_vacante"),
        _gp(d, "fp002", "origen_vacante"),
        _gp(d, "fp002", "gestion"),
        _gp(d, "monitoreo", "gestion"),
        _gp(d, "metadatos_formulario", "origen_vacante"),
        _gp(d, "metadatos_formulario", "gestion"),
        _gp(d, "fase_1_registro_estudiante", "informacion_practicas", "origen_vacante"),
        _gp(d, "fase_1_registro_estudiante", "informacion_practicas", "gestion"),
    ]
    for c in candidates:
        if c is not None and str(c).strip():
            return str(c).strip()
    return "Autogestión"


def _is_cpp_origen(origen: str) -> bool:
    o = origen.lower().strip()
    if o in _CPP_ORIGEN_VALUES:
        return True
    if "autogest" in o:
        return False
    if "cpp" in o:
        return True
    if "convocatoria" in o:
        return True
    return False


def _extract_relacion_codes(form: FormularioHistorico) -> list[str]:
    d = form.datos or {}
    if not isinstance(d, dict):
        return []
    rel = _gp(d, "fase_1_registro_estudiante", "informacion_practicas", "relacion_institucional") or {}
    if not isinstance(rel, dict):
        rel = {}
    codes: list[str] = []
    for key in (
        "codigo",
        "proyecto_investigacion_codigo",
        "proyecto_vinculacion_codigo",
    ):
        val = rel.get(key)
        if val is not None and str(val).strip():
            codes.append(str(val).strip().upper())
    for path in (
        ("fp002", "convenio"),
        ("fp002", "convenio_proyecto"),
    ):
        val = _gp(d, *path)
        if val is not None and str(val).strip() and str(val).strip().upper() not in ("S/D", "N/A"):
            codes.append(str(val).strip().upper())
    seen: set[str] = set()
    out: list[str] = []
    for c in codes:
        if c not in seen:
            seen.add(c)
            out.append(c)
    return out


def _extract_empresa(form: FormularioHistorico) -> str:
    # 1. Campo directo en el modelo
    if form.empresa and str(form.empresa).strip():
        name = str(form.empresa).strip()
        low = name.lower()
        if low not in {"sin entidad", "s/d", "n/a", "none", "null", "ruc:", "ruc"} and not (low.startswith("ruc:") and len(name) <= 12):
            return name

    # 2. Búsqueda en el JSON del formulario
    d = form.datos or {}
    if not isinstance(d, dict):
        return "Sin entidad"

    candidates = [
        _gp(d, "fase_1_registro_estudiante", "entidad_receptora", "razon_social"),
        _gp(d, "fase_2_entidad_receptora", "datos_generales", "nombre_entidad_receptora"),
        _gp(d, "fase_2_entidad_receptora", "datos_generales", "razon_social"),
        _gp(d, "fase_2_entidad_receptora", "entidad_receptora", "razon_social"),
        _gp(d, "fp002", "entidad_receptora"),
        _gp(d, "fp002", "empresa"),
        _gp(d, "monitoreo", "entidad_receptora"),
        _gp(d, "monitoreo", "empresa"),
        _gp(d, "fase_1_registro_estudiante", "entidad_receptora", "nombre"),
        _gp(d, "fase_1_registro_estudiante", "entidad_receptora", "empresa"),
        _gp(d, "empresa"),
        _gp(d, "entidad_receptora"),
        _gp(d, "C10"),
    ]

    for c in candidates:
        if c is not None and str(c).strip():
            name = str(c).strip()
            low = name.lower()
            if low in {"sin entidad", "s/d", "n/a", "none", "null", "ruc:", "ruc"}:
                continue
            if low.startswith("ruc:") and len(name) <= 12:
                continue
            return name

    return "Sin entidad"


def _is_remunerada(form: FormularioHistorico) -> bool:
    d = form.datos or {}
    if not isinstance(d, dict):
        return False
    act = _gp(d, "fase_2_entidad_receptora", "actividades_realizadas") or {}
    if not isinstance(act, dict):
        return False
    rem = act.get("practica_remunerada")
    if rem is True:
        return True
    if isinstance(rem, str) and rem.strip().lower() in ("sí", "si", "true", "1", "yes", "x"):
        return True
    pagada = act.get("pasantia_pagada")
    if isinstance(pagada, dict):
        if pagada.get("es_pagada") is True:
            return True
        if str(pagada.get("es_pagada_si") or "").strip().lower() in ("x", "si", "sí", "1"):
            return True
    fp = d.get("fp002") if isinstance(d.get("fp002"), dict) else {}
    pag = str(fp.get("pagadas") or "").strip().lower()
    return pag in ("sí", "si", "true", "1", "yes")


def _extract_habilidades(form: FormularioHistorico) -> str:
    d = form.datos or {}
    if not isinstance(d, dict):
        return ""
    chunks: list[str] = []

    def _add_val(val: Any) -> None:
        if val is None:
            return
        if isinstance(val, str):
            s = val.strip()
            if s and s.lower() not in ("s/d", "n/a", "none", "null", "sin observaciones", "ninguna"):
                chunks.append(s)
        elif isinstance(val, (list, tuple, set)):
            for item in val:
                _add_val(item)
        elif isinstance(val, dict):
            for v in val.values():
                _add_val(v)

    # 1. Fase 1: Asignaturas y temáticas de mayor utilidad (Sección 4 F_AA_119)
    for path in (
        ("fase_1_registro_estudiante", "informacion_practicas", "asignaturas_mayor_utilidad"),
        ("fase_1_registro_estudiante", "informacion_practicas", "asignaturas"),
        ("fase_1_registro_estudiante", "informacion_practicas", "tematicas"),
        ("fase_1_registro_estudiante", "asignaturas_mayor_utilidad"),
        ("asignaturas_mayor_utilidad",),
        ("A43",),
        ("A42",),
    ):
        _add_val(_gp(d, *path))

    # 2. Fase 2: Actividades y habilidades adquiridas en entidad receptora (Sección 5 F_AA_119)
    for path in (
        ("fase_2_entidad_receptora", "actividades_realizadas", "descripcion_actividades", "habilidades_adquiridas"),
        ("fase_2_entidad_receptora", "actividades_realizadas", "descripcion_actividades", "principales_desarrolladas"),
        ("fase_2_entidad_receptora", "actividades_realizadas", "descripcion_actividades"),
        ("fase_2_entidad_receptora", "actividades_realizadas", "habilidades_adquiridas"),
        ("fase_2_entidad_receptora", "actividades_realizadas", "actividades_desarrolladas"),
        ("fase_2_entidad_receptora", "actividades_realizadas", "principales_desarrolladas"),
    ):
        _add_val(_gp(d, *path))

    # 3. Matriz Excel importada (FP002 y Monitoreo)
    for path in (
        ("fp002", "actividades"),
        ("fp002", "observacion"),
        ("fp002", "habilidades"),
        ("fp002", "asignaturas"),
        ("fp002", "tematicas"),
        ("monitoreo", "actividades"),
        ("monitoreo", "observacion"),
        ("monitoreo", "habilidades"),
    ):
        _add_val(_gp(d, *path))

    return "\n".join(chunks)


def _normalize_tipo_practica(raw: Any) -> str:
    return (
        str(raw or "")
        .strip()
        .upper()
        .replace("_", " ")
        .replace("-", " ")
    )


def _is_tipo_comunitario(tipo: Any) -> bool:
    """
    True para variantes equivalentes:
    - SERVICIO_COMUNITARIO / SERVICIO COMUNITARIO
    - Servicio a la Comunidad / Comunitarias
    """
    t = _normalize_tipo_practica(tipo)
    if not t:
        return False
    if "LABORAL" in t and "COMUN" not in t:
        return False
    return (
        "COMUNITAR" in t  # COMUNITARIO / SERVICIO_COMUNITARIO
        or "COMUNIDAD" in t  # Servicio a la Comunidad (matriz Excel)
        or t in {"COMUNITARIA", "COMUNITARIAS", "SC", "SAC"}
    )


def _extract_tipo_practica(form: FormularioHistorico) -> str:
    d = form.datos or {}
    if not isinstance(d, dict):
        return ""
    for candidate in (
        _gp(d, "fp002", "tipo_practica"),
        _gp(d, "fase_1_registro_estudiante", "informacion_practicas", "tipo_practica"),
        _gp(d, "monitoreo", "tipo_practica"),
        getattr(form, "tipo_practica", None),
    ):
        if candidate is not None and str(candidate).strip():
            return str(candidate).strip()
    return ""


def _is_comunitario(form: FormularioHistorico) -> bool:
    """True si tipo_practica indica servicio comunitario / a la comunidad."""
    return _is_tipo_comunitario(_extract_tipo_practica(form))


def _filter_by_semestre(
    forms: list[FormularioHistorico], semestre: str | None
) -> list[FormularioHistorico]:
    if not semestre or semestre.strip().upper() in ("", "TODOS"):
        return forms
    target = semestre.strip().upper().replace(" ", "")
    return [f for f in forms if _extract_periodo(f) == target]


def _filter_by_modalidad(
    forms: list[FormularioHistorico], modalidad: str | None
) -> list[FormularioHistorico]:
    mod = (modalidad or "todos").strip().lower()
    if mod in ("", "todos"):
        return forms
    if mod in ("comunitario", "comunitaria", "comunitarias", "servicio_comunitario"):
        return [f for f in forms if _is_comunitario(f)]
    if mod in ("laborales", "laboral"):
        return [f for f in forms if not _is_comunitario(f)]
    return forms


def _unique_students(forms: list[FormularioHistorico]) -> set[str]:
    keys: set[str] = set()
    for f in forms:
        ced = (f.estudiante_identificacion or "").strip()
        if not ced and f.datos_estudiante:
            ced = (f.datos_estudiante.cedula or "").strip()
        uid = (f.estudiante_id or "").strip()
        key = (ced or uid).lower()
        if key:
            keys.add(key)
    return keys


def _dgip_strategic_codes(dgip: DGIPService | None) -> set[str]:
    codes: set[str] = set()
    if dgip is None:
        return codes
    try:
        for c in dgip.get_convenios():
            num = str(c.get("numero_convenio") or "").strip().upper()
            if num:
                codes.add(num)
        for p in dgip.get_proyectos_investigacion():
            num = str(p.get("codigo_proyecto") or "").strip().upper()
            if num:
                codes.add(num)
        for p in dgip.get_proyectos_vinculacion():
            num = str(p.get("codigo_proyecto") or "").strip().upper()
            if num:
                codes.add(num)
    except Exception as exc:  # noqa: BLE001
        logger.warning("[KPI] Error cargando códigos DGIP: %s", exc)
    return codes


def _count_matriculados_practicas(dgip: DGIPService | None) -> int:
    """
    Alumnos Activos cuya carrera tiene asignaturas de prácticas (vw*).
    Fallback: total de alumnos Activos si el cruce no devuelve filas.
    """
    if dgip is None:
        return 0
    try:
        rows = dgip._execute(
            """
            SELECT COUNT(DISTINCT a.Cedula) AS Total
            FROM dbo.vwAlumno a
            INNER JOIN dbo.vwCarrera c
                ON c.NombreCarrera = a.Carrera AND c.Estado = %s
            INNER JOIN dbo.vwCarreraAsignatura ca
                ON ca.idCarrera = c.idCarrera AND ca.Estado = %s
            INNER JOIN dbo.vwAsignatura asig
                ON asig.idAsignatura = ca.idAsignatura AND asig.Estado = %s
            WHERE a.Estado = %s
              AND (
                asig.NombreAsignatura LIKE %s
                OR asig.NombreAsignatura LIKE %s
                OR asig.NombreAsignatura LIKE %s
              )
            """,
            (
                "Activo",
                "Activo",
                "Activo",
                "Activo",
                "%Práctica%",
                "%Practica%",
                "%Pasant%",
            ),
        )
        if rows:
            total = int(DGIPService._row_get(rows[0], "Total", default=0) or 0)
            if total > 0:
                return total
        rows2 = dgip._execute(
            "SELECT COUNT(*) AS Total FROM dbo.vwAlumno WHERE Estado = %s",
            ("Activo",),
        )
        if rows2:
            return int(DGIPService._row_get(rows2[0], "Total", default=0) or 0)
    except Exception as exc:  # noqa: BLE001
        logger.warning("[KPI] Error contando matriculados DGIP: %s", exc)
    return 0


def _parse_tech_frequency(texts: list[str]) -> list[dict[str, Any]]:
    counter: Counter[str] = Counter()
    ordered = sorted(_TECH_KEYWORDS, key=len, reverse=True)
    for text in texts:
        if not text:
            continue
        matched_spans: list[tuple[int, int]] = []
        for kw in ordered:
            escaped = re.escape(kw)
            if re.match(r"^\w+$", kw):
                pattern = re.compile(r"\b" + escaped + r"\b", re.IGNORECASE)
            elif kw.startswith("."):
                pattern = re.compile(r"(?<!\w)" + escaped + r"(?:\b|\Z)", re.IGNORECASE)
            elif kw.endswith(("#", "+")):
                pattern = re.compile(r"(?:\b|\A)" + escaped + r"(?!\w)", re.IGNORECASE)
            else:
                pattern = re.compile(escaped, re.IGNORECASE)

            for m in pattern.finditer(text):
                start, end = m.span()
                # Evitar doble conteo de solapes (p.ej. Git dentro de GitHub)
                if any(start < e and end > s for s, e in matched_spans):
                    continue
                matched_spans.append((start, end))
                norm_key = kw.upper()
                label = _CANONICAL_LABELS.get(norm_key, kw)
                counter[label] += 1
    total_hits = sum(counter.values())
    ranked = sorted(counter.items(), key=lambda x: (-x[1], x[0]))
    return [
        {
            "tecnologia": name,
            "frecuencia": count,
            "porcentaje": _safe_pct(count, total_hits),
        }
        for name, count in ranked[:12]
    ]


def _commission_and_process_days(
    form: FormularioHistorico,
) -> tuple[float | None, float | None]:
    """
    Returns (dias_revision_comision, dias_proceso_total).
    """
    created = _parse_dt(form.creado_en)
    updated = _parse_dt(form.actualizado_en)
    total = _days_between(created, updated)

    historial = form.historial_comentarios or []
    revision_start: datetime | None = None
    commission_end: datetime | None = None

    for entry in historial:
        if not isinstance(entry, dict):
            continue
        estado = str(entry.get("estado") or entry.get("Estado") or "").strip().lower()
        fecha = _parse_dt(
            entry.get("fecha")
            or entry.get("Fecha")
            or entry.get("timestamp")
            or entry.get("creado_en")
        )
        if fecha is None:
            continue
        if estado in _REVISION_STATES or "revision" in estado or "secretar" in estado:
            if revision_start is None or fecha < revision_start:
                revision_start = fecha
        if estado in {"aprobado", "aprobado_para_firmar", "finalizado"}:
            if commission_end is None or fecha > commission_end:
                commission_end = fecha

    estado_actual = str(
        form.estado.value if hasattr(form.estado, "value") else form.estado
    ).lower()
    advanced = estado_actual in {
        "finalizado",
        "aprobado",
        "aprobado_para_firmar",
        "en_revision",
        "en_revision_secretaria",
        "en_revision_tutor",
    }

    # Heurística sin historial tipado:
    # inicio de revisión ≈ 60% del lapso total; fin = actualización final.
    if (
        revision_start is None
        and created is not None
        and updated is not None
        and advanced
        and total is not None
        and total > 0
    ):
        span = max(0.0, (updated - created).total_seconds())
        revision_start = datetime.fromtimestamp(
            created.timestamp() + span * 0.6, tz=timezone.utc
        )

    if commission_end is None and advanced:
        commission_end = updated

    comision = _days_between(revision_start, commission_end)
    # Si hay proceso real pero no se pudo acotar comisión, usar el proceso completo
    if comision is None and total is not None and total > 0 and advanced:
        comision = total
    return comision, total


_DEFAULT_DGIP = object()


class KpiComisionService:
    """Calcula los 7 KPIs oficiales de la Comisión."""

    def __init__(self, dgip: Any = _DEFAULT_DGIP) -> None:
        self._dgip = get_dgip_service() if dgip is _DEFAULT_DGIP else dgip

    def list_semestres(self, forms: list[FormularioHistorico]) -> list[str]:
        current_period = _academic_period_from_date(datetime.now(timezone.utc))
        extracted = {p for f in forms if (p := _extract_periodo(f))}
        extracted.add(current_period)
        periods = sorted(
            extracted,
            reverse=True,
        )
        return ["TODOS", *periods]

    def compute(
        self,
        forms: list[FormularioHistorico],
        semestre: str | None = None,
        modalidad: str | None = None,
    ) -> dict[str, Any]:
        scoped = _filter_by_semestre(forms, semestre)
        scoped = _filter_by_modalidad(scoped, modalidad)
        strategic_codes = _dgip_strategic_codes(self._dgip)
        matriculados = _count_matriculados_practicas(self._dgip)
        dgip_ok = False
        if self._dgip is not None:
            try:
                dgip_ok = bool(self._dgip.ping(timeout_s=2.0))
            except Exception:  # noqa: BLE001
                dgip_ok = False

        # ── 1. Formalización ──────────────────────────────────────────────
        students_all = _unique_students(scoped)
        students_formal: set[str] = set()
        formal_forms = 0
        autogestion_forms = 0
        for f in scoped:
            codes = _extract_relacion_codes(f)
            matched = bool(codes) and (
                not strategic_codes  # sin DGIP: cualquier código registrado cuenta
                or any(c in strategic_codes for c in codes)
            )
            d = f.datos if isinstance(f.datos, dict) else {}
            rel = (
                _gp(
                    d,
                    "fase_1_registro_estudiante",
                    "informacion_practicas",
                    "relacion_institucional",
                )
                or {}
            )
            marked_si = False
            if isinstance(rel, dict):
                for k in (
                    "convenio_si",
                    "proyecto_investigacion_si",
                    "proyecto_vinculacion_si",
                ):
                    v = str(rel.get(k) or "").strip().lower()
                    if v in ("x", "si", "sí", "true", "1"):
                        marked_si = True
            is_formal = matched or marked_si
            if is_formal:
                formal_forms += 1
                ced = (f.estudiante_identificacion or f.estudiante_id or "").strip().lower()
                if ced:
                    students_formal.add(ced)
            else:
                autogestion_forms += 1

        formalizacion_pct = _safe_pct(len(students_formal), len(students_all))

        # ── 2. Cobertura CPP vs Autogestión ───────────────────────────────
        cpp_count = sum(1 for f in scoped if _is_cpp_origen(_extract_origen_vacante(f)))
        total_practicas = len(scoped)
        cobertura_cpp_pct = _safe_pct(cpp_count, total_practicas)

        # ── 3. Sostenibilidad (proyectos multiuso, últimos 5 períodos) ────
        all_periods = sorted({p for f in forms if (p := _extract_periodo(f))})
        last5 = set(all_periods[-5:]) if all_periods else set()
        window_forms = [
            f for f in forms if (not last5 or _extract_periodo(f) in last5)
        ]
        # Aplicar mismo filtro de modalidad a la ventana histórica
        window_forms = _filter_by_modalidad(window_forms, modalidad)

        by_code_students: dict[str, set[str]] = defaultdict(set)
        for f in window_forms:
            stu = (f.estudiante_identificacion or f.estudiante_id or "").strip().lower()
            if not stu:
                continue
            for code in _extract_relacion_codes(f):
                by_code_students[code].add(stu)

        total_proyectos = len(by_code_students)
        multi_proyectos = sum(
            1 for students in by_code_students.values() if len(students) > 1
        )
        sostenibilidad_pct = _safe_pct(multi_proyectos, total_proyectos)

        # ── 4. Pertinencia académica (tech stack) ─────────────────────────
        tech_ranking = _parse_tech_frequency([_extract_habilidades(f) for f in scoped])

        # ── 5. Eficacia de culminación ────────────────────────────────────
        finalizados = [
            f
            for f in scoped
            if str(f.estado.value if hasattr(f.estado, "value") else f.estado).lower()
            == "finalizado"
        ]
        finalizados_students = _unique_students(finalizados)
        den_matricula = matriculados if matriculados > 0 else len(students_all)
        eficacia_pct = _safe_pct(len(finalizados_students), den_matricula)

        # ── 6. Eficiencia operativa ───────────────────────────────────────
        comision_days: list[float] = []
        proceso_days: list[float] = []
        for f in scoped:
            com, tot = _commission_and_process_days(f)
            if com is None or tot is None or tot <= 0:
                continue
            comision_days.append(com)
            proceso_days.append(tot)

        avg_comision = (
            _safe_div(sum(comision_days), len(comision_days)) if comision_days else 0.0
        )
        avg_proceso = (
            _safe_div(sum(proceso_days), len(proceso_days)) if proceso_days else 0.0
        )
        eficiencia_pct = round(
            (1.0 - _safe_div(avg_comision, avg_proceso)) * 100.0
            if avg_proceso > 0
            else 0.0,
            2,
        )
        eficiencia_pct = max(0.0, min(100.0, eficiencia_pct))

        # ── 7. Ranking partners ───────────────────────────────────────────
        partner_stats: dict[str, dict[str, int]] = defaultdict(
            lambda: {"remuneradas": 0, "no_remuneradas": 0}
        )
        for f in scoped:
            empresa = _extract_empresa(f)
            if _is_remunerada(f):
                partner_stats[empresa]["remuneradas"] += 1
            else:
                partner_stats[empresa]["no_remuneradas"] += 1

        ranking: list[dict[str, Any]] = []
        for empresa, st in partner_stats.items():
            score = st["remuneradas"] * 3 + st["no_remuneradas"] * 1
            ranking.append(
                {
                    "empresa": empresa,
                    "pasantias_remuneradas": st["remuneradas"],
                    "practicas_no_remuneradas": st["no_remuneradas"],
                    "score": score,
                    "alta_prioridad": score >= 6,
                }
            )
        ranking.sort(key=lambda r: (-r["score"], r["empresa"].lower()))

        mod_norm = (modalidad or "todos").strip().lower() or "todos"
        if mod_norm in ("comunitaria", "comunitarias", "servicio_comunitario"):
            mod_norm = "comunitario"
        elif mod_norm == "laboral":
            mod_norm = "laborales"
        if mod_norm not in ("laborales", "comunitario", "todos"):
            mod_norm = "todos"

        return {
            "semestre": (semestre or "TODOS").strip() or "TODOS",
            "modalidad": mod_norm,
            "semestres_disponibles": self.list_semestres(forms),
            "dgip_disponible": dgip_ok,
            "dgip_convenios": self._dgip.get_convenios() if dgip_ok and self._dgip else [],
            "totales": {
                "formularios": total_practicas,
                "estudiantes_unicos": len(students_all),
                "matriculados_asignatura": den_matricula,
            },
            "formalizacion": {
                "porcentaje": formalizacion_pct,
                "estudiantes_con_convenio_proyecto": len(students_formal),
                "total_estudiantes": len(students_all),
                "formularios_formalizados": formal_forms,
                "formularios_autogestion": autogestion_forms,
                "donut": [
                    {"label": "Con Convenio/Proyecto", "value": formal_forms},
                    {"label": "Autogestión sin convenio", "value": autogestion_forms},
                ],
            },
            "cobertura_institucional": {
                "porcentaje": cobertura_cpp_pct,
                "gestionadas_cpp": cpp_count,
                "total_practicas": total_practicas,
            },
            "sostenibilidad_red": {
                "porcentaje": sostenibilidad_pct,
                "proyectos_multiuso": multi_proyectos,
                "total_proyectos_activos": total_proyectos,
                "periodos_ventana": sorted(last5),
            },
            "pertinencia_academica": {
                "tech_stack": tech_ranking,
            },
            "eficacia_culminacion": {
                "porcentaje": eficacia_pct,
                "estudiantes_finalizados": len(finalizados_students),
                "alumnos_matriculados": den_matricula,
            },
            "eficiencia_operativa": {
                "porcentaje": eficiencia_pct,
                "dias_promedio_comision": round(avg_comision, 2),
                "dias_promedio_proceso": round(avg_proceso, 2),
                "muestras": len(proceso_days),
            },
            "ranking_partners": ranking,
        }

    @staticmethod
    def as_estadisticas_acta(result: dict[str, Any]) -> dict[str, Any]:
        """
        Mapea el payload de compute() a listas DeepSeek-friendly
        `{nombre, count, pct}` + resúmenes anidados para UI.
        """
        formal = result.get("formalizacion") or {}
        donut = formal.get("donut") or []
        total_donut = sum(int(d.get("value") or 0) for d in donut)
        list_formalizacion = [
            {
                "nombre": str(d.get("label") or "S/D"),
                "count": int(d.get("value") or 0),
                "pct": _safe_pct(int(d.get("value") or 0), total_donut),
            }
            for d in donut
        ]

        cob = result.get("cobertura_institucional") or {}
        cpp = int(cob.get("gestionadas_cpp") or 0)
        total_p = int(cob.get("total_practicas") or 0)
        no_cpp = max(0, total_p - cpp)
        list_cobertura = [
            {
                "nombre": "Convocatoria CPP",
                "count": cpp,
                "pct": _safe_pct(cpp, total_p),
            },
            {
                "nombre": "No CPP / Autogestión",
                "count": no_cpp,
                "pct": _safe_pct(no_cpp, total_p),
            },
        ]

        sost = result.get("sostenibilidad_red") or {}
        multi = int(sost.get("proyectos_multiuso") or 0)
        total_proy = int(sost.get("total_proyectos_activos") or 0)
        resto_proy = max(0, total_proy - multi)
        list_sostenibilidad = [
            {
                "nombre": "Proyectos multiuso",
                "count": multi,
                "pct": _safe_pct(multi, total_proy),
            },
            {
                "nombre": "Resto de proyectos",
                "count": resto_proy,
                "pct": _safe_pct(resto_proy, total_proy),
            },
        ]

        tech = (result.get("pertinencia_academica") or {}).get("tech_stack") or []
        list_tech = [
            {
                "nombre": str(t.get("tecnologia") or "S/D"),
                "count": int(t.get("frecuencia") or 0),
                "pct": float(t.get("porcentaje") or 0.0),
            }
            for t in tech
        ]

        efic = result.get("eficacia_culminacion") or {}
        fin = int(efic.get("estudiantes_finalizados") or 0)
        mat = int(efic.get("alumnos_matriculados") or 0)
        no_fin = max(0, mat - fin)
        list_eficacia = [
            {"nombre": "Finalizados", "count": fin, "pct": _safe_pct(fin, mat)},
            {"nombre": "No finalizados", "count": no_fin, "pct": _safe_pct(no_fin, mat)},
        ]

        efi = result.get("eficiencia_operativa") or {}
        avg_c = float(efi.get("dias_promedio_comision") or 0.0)
        avg_p = float(efi.get("dias_promedio_proceso") or 0.0)
        if avg_p > 0:
            resto_days = max(0.0, avg_p - avg_c)
            list_eficiencia = [
                {
                    "nombre": "Días comisión",
                    "count": round(avg_c, 1),
                    "pct": _safe_pct(avg_c, avg_p),
                },
                {
                    "nombre": "Resto del proceso",
                    "count": round(resto_days, 1),
                    "pct": _safe_pct(resto_days, avg_p),
                },
            ]
        else:
            list_eficiencia = [
                {
                    "nombre": "Eficiencia operativa",
                    "count": int(efi.get("muestras") or 0),
                    "pct": float(efi.get("porcentaje") or 0.0),
                }
            ]

        ranking = result.get("ranking_partners") or []
        max_score = max((int(r.get("score") or 0) for r in ranking), default=0) or 1
        list_partners = [
            {
                "nombre": str(r.get("empresa") or "S/D"),
                "count": int(r.get("score") or 0),
                "pct": _safe_pct(int(r.get("score") or 0), max_score),
            }
            for r in ranking
        ]
        # Sección 3 docx — Top 5 convenios / partners
        dgip_convs = result.get("dgip_convenios")
        if dgip_convs:
            partner_counts = {str(p["nombre"]).lower(): int(p["count"]) for p in list_partners}
            list_convenio = []
            for c in dgip_convs:
                empresa = str(c.get("empresa") or "S/D")
                list_convenio.append({
                    "nombre": empresa,
                    "count": partner_counts.get(empresa.lower(), 0),
                    "pct": 100,
                    "numero_convenio": c.get("numero_convenio"),
                    "fecha_inicio": c.get("fecha_inicio"),
                    "fecha_fin": c.get("fecha_fin"),
                })
            # Ordenar por count descendente, y luego alfabético
            list_convenio.sort(key=lambda x: (-int(x["count"]), str(x["nombre"]).lower()))
            list_convenio = list_convenio[:5]
        else:
            list_convenio = list_partners[:5]

        totales = result.get("totales") or {}
        total_practicantes = int(
            totales.get("estudiantes_unicos") or totales.get("formularios") or 0
        )

        out: dict[str, Any] = {
            "totalPracticantes": total_practicantes,
            "listFormalizacion": list_formalizacion,
            "listCobertura": list_cobertura,
            "listSostenibilidad": list_sostenibilidad,
            "listTechStack": list_tech,
            "listEficacia": list_eficacia,
            "listEficiencia": list_eficiencia,
            "listPartners": list_partners,
            "listConvenio": list_convenio,
            # Resúmenes anidados (UI / depuración)
            "formalizacion": formal,
            "cobertura_institucional": cob,
            "sostenibilidad_red": sost,
            "pertinencia_academica": result.get("pertinencia_academica") or {},
            "eficacia_culminacion": efic,
            "eficiencia_operativa": efi,
            "ranking_partners": ranking,
            "totales": totales,
            "semestres_disponibles": result.get("semestres_disponibles") or [],
            "semestre": result.get("semestre") or "TODOS",
        }
        for key in _LEGACY_EMPTY_LISTS:
            out[key] = []
        return out
