"""Servicios de reportería para Secretaría / Comisión de Prácticas."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any
from app.domain.models import FormularioHistorico
from app.services.kpi_service import _extract_periodo


def _as_dict(datos: Any) -> dict[str, Any]:
    return datos if isinstance(datos, dict) else {}


def _student_name(f: FormularioHistorico) -> str:
    datos = _as_dict(f.datos)
    fp = datos.get("fp002") or {}
    pract = (datos.get("fase_1_registro_estudiante") or {}).get("datos_practicante") or {}
    if f.datos_estudiante:
        if isinstance(f.datos_estudiante, dict):
            n = f"{f.datos_estudiante.get('nombres') or ''} {f.datos_estudiante.get('apellidos') or ''}".strip()
        else:
            n = f"{getattr(f.datos_estudiante, 'nombres', '') or ''} {getattr(f.datos_estudiante, 'apellidos', '') or ''}".strip()
        if n:
            return n
    return (
        fp.get("nombre_estudiante")
        or pract.get("nombres_apellidos")
        or f.estudiante_identificacion
        or "S/D"
    )


def _cedula(f: FormularioHistorico) -> str:
    datos = _as_dict(f.datos)
    pract = (datos.get("fase_1_registro_estudiante") or {}).get("datos_practicante") or {}
    if f.datos_estudiante:
        if isinstance(f.datos_estudiante, dict):
            c = f.datos_estudiante.get("cedula")
        else:
            c = getattr(f.datos_estudiante, "cedula", None)
        if c:
            return str(c)
    return str(
        pract.get("numero_identificacion")
        or f.estudiante_identificacion
        or "S/D"
    )


def _empresa(f: FormularioHistorico) -> str:
    datos = _as_dict(f.datos)
    fp = datos.get("fp002") or {}
    ent = (datos.get("fase_1_registro_estudiante") or {}).get("entidad_receptora") or {}
    return str(
        fp.get("entidad_receptora")
        or f.empresa
        or ent.get("razon_social")
        or "S/D"
    )


def _tipo_practica(f: FormularioHistorico) -> str:
    datos = _as_dict(f.datos)
    fp = datos.get("fp002") or {}
    info = (datos.get("fase_1_registro_estudiante") or {}).get("informacion_practicas") or {}
    return str(fp.get("tipo_practica") or info.get("tipo_practica") or "S/D")


def _week_key(dt: datetime) -> tuple[int, int, str]:
    """Retorna (año_iso, semana_iso, etiqueta legible)."""
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    iso = dt.isocalendar()
    # Lunes de esa semana
    monday = dt - timedelta(days=dt.weekday())
    sunday = monday + timedelta(days=6)
    label = f"Semana {iso.week}/{iso.year} ({monday.strftime('%d/%m')}–{sunday.strftime('%d/%m/%Y')})"
    return iso.year, iso.week, label


def build_solicitudes_semanales(
    forms: list[FormularioHistorico],
    semestre: str | None = None,
) -> dict[str, Any]:
    """
    Agrupa solicitudes por semana académica para actas de comisión.
    Estructura plana: Nombre, Cédula, Empresa, Tipo de Práctica.
    """
    grupos: dict[tuple[int, int], dict[str, Any]] = {}

    for f in forms:
        periodo = _extract_periodo(f)
        if semestre and semestre.strip().upper() not in ("", "TODOS"):
            if periodo != semestre.strip().upper():
                continue

        created = f.creado_en or f.actualizado_en or datetime.now(timezone.utc)
        if isinstance(created, str):
            try:
                created = datetime.fromisoformat(created.replace("Z", "+00:00"))
            except ValueError:
                created = datetime.now(timezone.utc)

        year, week, label = _week_key(created)
        key = (year, week)
        if key not in grupos:
            grupos[key] = {
                "anio": year,
                "semana": week,
                "etiqueta": label,
                "solicitudes": [],
            }

        grupos[key]["solicitudes"].append(
            {
                "nombre": _student_name(f),
                "cedula": _cedula(f),
                "empresa": _empresa(f),
                "tipo_practica": _tipo_practica(f),
                "formulario_id": f.id,
                "estado": f.estado.value if hasattr(f.estado, "value") else str(f.estado),
                "creado_en": created.isoformat(),
            }
        )

    semanas = sorted(grupos.values(), key=lambda g: (g["anio"], g["semana"]), reverse=True)
    for g in semanas:
        g["total"] = len(g["solicitudes"])
        g["solicitudes"].sort(key=lambda s: s["nombre"])

    # Lista plana para copiar/pegar en actas
    plana: list[dict[str, str]] = []
    for g in semanas:
        for s in g["solicitudes"]:
            plana.append(
                {
                    "semana": g["etiqueta"],
                    "nombre": s["nombre"],
                    "cedula": s["cedula"],
                    "empresa": s["empresa"],
                    "tipo_practica": s["tipo_practica"],
                }
            )

    return {
        "semestre": semestre or "TODOS",
        "total_solicitudes": len(plana),
        "semanas": semanas,
        "listado_actas": plana,
    }
