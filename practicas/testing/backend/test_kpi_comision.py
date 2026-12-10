"""Tests básicos de KPIs Comisión (salvaguardas, modalidad y payload)."""

from __future__ import annotations

from datetime import datetime, timezone

from app.domain.models import EstadoFormulario, FormularioHistorico
from app.services.kpi_service import KpiComisionService, _safe_div, _safe_pct


def test_safe_div_zero():
    assert _safe_div(10, 0) == 0.0
    assert _safe_div(10, None) == 0.0
    assert _safe_pct(1, 0) == 0.0
    assert _safe_pct(1, 2) == 50.0


def _make_form(
    *,
    form_id: str,
    cedula: str,
    periodo: str,
    tipo_practica: str,
    empresa: str = "ACME",
    remunerada: bool = True,
    gestion: str = "Convocatoria CPP",
    codigo: str = "C-1",
) -> FormularioHistorico:
    return FormularioHistorico(
        id=form_id,
        version_plantilla="F_AA_119_v4",
        estado=EstadoFormulario.FINALIZADO,
        estudiante_id=f"est-{form_id}",
        estudiante_identificacion=cedula,
        empresa=empresa,
        horas=96,
        datos={
            "fp002": {
                "periodo_academico": periodo,
                "gestion": gestion,
                "tipo_practica": tipo_practica,
            },
            "fase_1_registro_estudiante": {
                "informacion_practicas": {
                    "tipo_practica": tipo_practica,
                    "relacion_institucional": {
                        "codigo": codigo,
                        "convenio_si": "x",
                    },
                }
            },
            "fase_2_entidad_receptora": {
                "actividades_realizadas": {
                    "practica_remunerada": remunerada,
                    "descripcion_actividades": {
                        "habilidades_adquiridas": "Python y SQL"
                    },
                }
            },
        },
        creado_en=datetime(2025, 1, 1, tzinfo=timezone.utc),
        actualizado_en=datetime(2025, 3, 1, tzinfo=timezone.utc),
    )


def test_compute_payload_shape():
    forms = [
        _make_form(
            form_id="f1",
            cedula="1723456789",
            periodo="2025B",
            tipo_practica="LABORAL",
        )
    ]
    out = KpiComisionService(dgip=None).compute(forms, "2025B")
    assert out["formalizacion"]["porcentaje"] == 100.0
    assert out["cobertura_institucional"]["porcentaje"] == 100.0
    assert out["ranking_partners"][0]["score"] == 3
    assert out["eficiencia_operativa"]["porcentaje"] > 0
    assert "tech_stack" in out["pertinencia_academica"]


def test_compute_modalidad_laborales():
    forms = [
        _make_form(
            form_id="f1",
            cedula="111",
            periodo="2025B",
            tipo_practica="LABORAL",
            empresa="Lab Corp",
        ),
        _make_form(
            form_id="f2",
            cedula="222",
            periodo="2025B",
            tipo_practica="SERVICIO COMUNITARIO",
            empresa="Comunidad X",
            remunerada=False,
            gestion="Autogestión",
            codigo="PV-9",
        ),
    ]
    svc = KpiComisionService(dgip=None)
    out = svc.compute(forms, semestre="2025B", modalidad="laborales")
    assert out["modalidad"] == "laborales"
    assert out["totales"]["formularios"] == 1
    assert out["totales"]["estudiantes_unicos"] == 1
    assert out["ranking_partners"][0]["empresa"] == "Lab Corp"
    assert out["cobertura_institucional"]["porcentaje"] == 100.0

    acta = svc.as_estadisticas_acta(out)
    assert acta["totalPracticantes"] == 1
    assert isinstance(acta["listFormalizacion"], list)
    assert isinstance(acta["listCobertura"], list)
    assert isinstance(acta["listPartners"], list)
    assert acta["listConvenio"] == acta["listPartners"][:5]
    assert acta["listEmpresas"] == []


def test_modalidad_servicio_a_la_comunidad_equals_comunitario():
    """Matriz Excel usa 'Servicio a la Comunidad' (= servicio comunitario)."""
    from app.services.kpi_service import _is_comunitario, _is_tipo_comunitario

    assert _is_tipo_comunitario("Servicio a la Comunidad")
    assert _is_tipo_comunitario("SERVICIO_COMUNITARIO")
    assert _is_tipo_comunitario("SERVICIO COMUNITARIO")
    assert _is_tipo_comunitario("Prácticas Comunitarias")
    assert not _is_tipo_comunitario("Laboral")
    assert not _is_tipo_comunitario("LABORAL")

    forms = [
        _make_form(
            form_id="lab",
            cedula="1",
            periodo="2025B",
            tipo_practica="Laboral",
            empresa="Empresa A",
        ),
        FormularioHistorico(
            id="com",
            version_plantilla="F_AA_119_v4",
            estado=EstadoFormulario.FINALIZADO,
            estudiante_id="est-com",
            estudiante_identificacion="2",
            empresa="ONG Y",
            horas=96,
            datos={"fp002": {"periodo_academico": "2025B", "tipo_practica": "Servicio a la Comunidad", "gestion": "Autogestión"}},
            creado_en=datetime(2025, 1, 1, tzinfo=timezone.utc),
            actualizado_en=datetime(2025, 3, 1, tzinfo=timezone.utc),
        ),
    ]
    assert _is_comunitario(forms[1]) is True
    assert _is_comunitario(forms[0]) is False

    svc = KpiComisionService(dgip=None)
    lab = svc.compute(forms, "2025B", "laborales")
    com = svc.compute(forms, "2025B", "comunitario")
    assert lab["totales"]["formularios"] == 1
    assert lab["ranking_partners"][0]["empresa"] == "Empresa A"
    assert com["totales"]["formularios"] == 1
    assert com["ranking_partners"][0]["empresa"] == "ONG Y"
    assert lab["totales"]["formularios"] + com["totales"]["formularios"] == 2


def test_asignaturas_fase_1_tech_stack_and_acta():
    """Verifica que el campo asignaturas_mayor_utilidad de fase 1 se procese en Tech Stack y Acta."""
    form = FormularioHistorico(
        id="f-tech",
        version_plantilla="F_AA_119_v4",
        estado=EstadoFormulario.FINALIZADO,
        estudiante_id="est-tech",
        estudiante_identificacion="1750000000",
        empresa="",  # Se debe extraer de fase 1 o datos
        horas=96,
        datos={
            "fase_1_registro_estudiante": {
                "entidad_receptora": {
                    "razon_social": "TechCorp EPN",
                },
                "informacion_practicas": {
                    "tipo_practica": "LABORAL",
                    "asignaturas_mayor_utilidad": "Programación en Python, Fundamentos de Bases de Datos SQL, Redes y Docker",
                    "relacion_institucional": {
                        "convenio_si": "x",
                        "codigo": "CONV-001",
                    },
                },
            },
            "fase_2_entidad_receptora": {
                "actividades_realizadas": {
                    "practica_remunerada": True,
                }
            },
        },
        creado_en=datetime(2025, 1, 15, tzinfo=timezone.utc),
        actualizado_en=datetime(2025, 2, 20, tzinfo=timezone.utc),
    )

    svc = KpiComisionService(dgip=None)
    out = svc.compute([form], semestre="TODOS", modalidad="todos")
    tech_stack = out["pertinencia_academica"]["tech_stack"]
    tech_names = [t["tecnologia"] for t in tech_stack]

    assert "Python" in tech_names
    assert "Bases de Datos" in tech_names or "SQL" in tech_names
    assert "Redes" in tech_names
    assert "Docker" in tech_names

    ranking = out["ranking_partners"]
    assert len(ranking) == 1
    assert ranking[0]["empresa"] == "TechCorp EPN"
    assert ranking[0]["score"] == 3

    # Validar que as_estadisticas_acta devuelve listas no vacías para listTechStack y listPartners
    acta = svc.as_estadisticas_acta(out)
    assert len(acta["listTechStack"]) >= 3
    assert len(acta["listPartners"]) == 1
    assert acta["listPartners"][0]["nombre"] == "TechCorp EPN"