"""Local JSON + in-memory repositories for development without Firebase."""

from __future__ import annotations

import json
import logging
from copy import deepcopy
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from uuid import uuid4

from app.domain.models import ConfigPlantilla, FormularioHistorico, RolUsuario, Usuario
from app.domain.repositories import (
    FormularioRepository,
    PlantillaRepository,
    UsuarioRepository,
)

logger = logging.getLogger(__name__)


class LocalPlantillaRepository(PlantillaRepository):
    """Loads plantilla configs from the shared/config JSON seed file(s)."""

    def __init__(self, config_path: Path) -> None:
        self._config_path = config_path
        self._cache: dict[str, ConfigPlantilla] = {}
        self._mtime: float | None = None
        self._load()

    def _load(self) -> None:
        if not self._config_path.exists():
            logger.warning("Config local no encontrada: %s", self._config_path)
            return
        raw = json.loads(self._config_path.read_text(encoding="utf-8"))
        config = ConfigPlantilla.model_validate(raw)
        self._cache = {config.version: config}
        try:
            self._mtime = self._config_path.stat().st_mtime
        except OSError:
            self._mtime = None
        logger.info("Plantilla local cargada: %s", config.version)

    def _reload_if_changed(self) -> None:
        """Recarga el JSON si cambió en disco (p. ej. volumen Docker montado)."""
        try:
            mtime = self._config_path.stat().st_mtime
        except OSError:
            return
        if self._mtime is None or mtime != self._mtime:
            logger.info("Plantilla JSON actualizada en disco — recargando")
            self._load()

    async def get_by_version(self, version: str) -> ConfigPlantilla | None:
        self._reload_if_changed()
        if not version:
            return None
        # Try exact match first
        config = self._cache.get(version)
        if config is not None:
            return config
        # Try case-insensitive and prefix-insensitive match
        norm = version.lower().replace("template_", "")
        for k, v in self._cache.items():
            if k.lower() == norm or k.lower().replace("template_", "") == norm:
                return v
        return None

    async def get_activa(self) -> ConfigPlantilla | None:
        self._reload_if_changed()
        for cfg in self._cache.values():
            if cfg.activa:
                return cfg
        return next(iter(self._cache.values()), None)

    async def list_all(self) -> list[ConfigPlantilla]:
        self._reload_if_changed()
        return list(self._cache.values())

    async def upsert(self, config: ConfigPlantilla) -> ConfigPlantilla:
        self._cache[config.version] = config
        return config

    async def delete(self, version: str) -> bool:
        if version in self._cache:
            del self._cache[version]
            return True
        return False


class InMemoryFormularioRepository(FormularioRepository):
    """Ephemeral store for local development / tests."""

    def __init__(self) -> None:
        self._store: dict[str, FormularioHistorico] = {}

    async def create(self, formulario: FormularioHistorico) -> FormularioHistorico:
        doc_id = formulario.id or uuid4().hex
        stored = formulario.model_copy(update={"IdFormulario": doc_id})
        self._store[doc_id] = stored
        return stored

    async def get_by_id(self, formulario_id: str) -> FormularioHistorico | None:
        return self._store.get(formulario_id)

    async def update(
        self, formulario_id: str, patch: dict[str, Any]
    ) -> FormularioHistorico | None:
        current = self._store.get(formulario_id)
        if current is None:
            return None
        # Patch y persistencia en memoria usan alias API (snake_case)
        data = current.model_dump(by_alias=True)
        data.update(patch)
        if "actualizado_en" not in patch:
            data["actualizado_en"] = datetime.now(timezone.utc)
        updated = FormularioHistorico.model_validate(data)
        self._store[formulario_id] = updated
        return updated

    async def list_by_estudiante(
        self, estudiante_identificacion: str
    ) -> list[FormularioHistorico]:
        return [
            f
            for f in self._store.values()
            if f.estudiante_identificacion == estudiante_identificacion
        ]

    async def list_by_estudiante_id(self, estudiante_id: str) -> list[FormularioHistorico]:
        return [
            f for f in self._store.values() if f.estudiante_id == estudiante_id
        ]

    async def list_all(self) -> list[FormularioHistorico]:
        return list(self._store.values())

    async def list_by_tutor_email(
        self, tutor_email: str
    ) -> list[FormularioHistorico]:
        email_upper = tutor_email.upper().strip()
        return [
            f for f in self._store.values()
            if (f.tutor_academico_epn or "").upper() == email_upper
        ]

    async def delete(self, formulario_id: str) -> bool:
        if formulario_id not in self._store:
            return False
        del self._store[formulario_id]
        return True


class FirestorePlantillaRepository(PlantillaRepository):
    """Firestore adapter for `config_plantillas` collection."""

    COLLECTION = "config_plantillas"

    def __init__(self, db: Any) -> None:
        self._db = db

    async def get_by_version(self, version: str) -> ConfigPlantilla | None:
        doc = self._db.collection(self.COLLECTION).document(version).get()
        if not doc.exists:
            return None
        payload = doc.to_dict() or {}
        payload.setdefault("id", doc.id)
        return ConfigPlantilla.model_validate(payload)

    async def get_activa(self) -> ConfigPlantilla | None:
        from google.cloud.firestore_v1.base_query import FieldFilter

        query = (
            self._db.collection(self.COLLECTION)
            .where(filter=FieldFilter("activa", "==", True))
            .limit(1)
            .stream()
        )
        for doc in query:
            payload = doc.to_dict() or {}
            payload.setdefault("id", doc.id)
            return ConfigPlantilla.model_validate(payload)
        return None

    async def list_all(self) -> list[ConfigPlantilla]:
        results: list[ConfigPlantilla] = []
        for doc in self._db.collection(self.COLLECTION).stream():
            payload = doc.to_dict() or {}
            payload.setdefault("id", doc.id)
            results.append(ConfigPlantilla.model_validate(payload))
        return results

    async def upsert(self, config: ConfigPlantilla) -> ConfigPlantilla:
        payload = config.model_dump(mode="json")
        self._db.collection(self.COLLECTION).document(config.version).set(payload)
        return config

    async def delete(self, version: str) -> bool:
        ref = self._db.collection(self.COLLECTION).document(version)
        if not ref.get().exists:
            return False
        ref.delete()
        return True


class FirestoreFormularioRepository(FormularioRepository):
    """Firestore adapter for `formularios_historico` collection."""

    COLLECTION = "formularios_historico"

    def __init__(self, db: Any) -> None:
        self._db = db

    async def create(self, formulario: FormularioHistorico) -> FormularioHistorico:
        payload = formulario.model_dump(
            mode="json", by_alias=True, exclude_none=True
        )
        payload.pop("id", None)
        _ref, doc_id = self._db.collection(self.COLLECTION).add(payload)
        return formulario.model_copy(update={"IdFormulario": doc_id})

    async def get_by_id(self, formulario_id: str) -> FormularioHistorico | None:
        doc = self._db.collection(self.COLLECTION).document(formulario_id).get()
        if not doc.exists:
            return None
        payload = doc.to_dict() or {}
        payload["id"] = doc.id
        return FormularioHistorico.model_validate(payload)

    async def update(
        self, formulario_id: str, patch: dict[str, Any]
    ) -> FormularioHistorico | None:
        ref = self._db.collection(self.COLLECTION).document(formulario_id)
        if not ref.get().exists:
            return None
        serializable = deepcopy(patch)
        for key, value in list(serializable.items()):
            if isinstance(value, datetime):
                serializable[key] = value.isoformat()
        ref.update(serializable)
        return await self.get_by_id(formulario_id)

    async def list_by_estudiante(
        self, estudiante_identificacion: str
    ) -> list[FormularioHistorico]:
        results: list[FormularioHistorico] = []
        from google.cloud.firestore_v1.base_query import FieldFilter

        query = (
            self._db.collection(self.COLLECTION)
            .where(
                filter=FieldFilter(
                    "estudiante_identificacion", "==", estudiante_identificacion
                )
            )
            .stream()
        )
        for doc in query:
            payload = doc.to_dict() or {}
            payload["id"] = doc.id
            results.append(FormularioHistorico.model_validate(payload))
        return results

    async def list_by_estudiante_id(self, estudiante_id: str) -> list[FormularioHistorico]:
        results: list[FormularioHistorico] = []
        from google.cloud.firestore_v1.base_query import FieldFilter

        query = (
            self._db.collection(self.COLLECTION)
            .where(filter=FieldFilter("estudiante_id", "==", estudiante_id))
            .stream()
        )
        for doc in query:
            payload = doc.to_dict() or {}
            payload["id"] = doc.id
            results.append(FormularioHistorico.model_validate(payload))
        return results

    async def list_all(self) -> list[FormularioHistorico]:
        results: list[FormularioHistorico] = []
        for doc in self._db.collection(self.COLLECTION).stream():
            payload = doc.to_dict() or {}
            payload["id"] = doc.id
            results.append(FormularioHistorico.model_validate(payload))
        return results

    async def list_by_tutor_email(
        self, tutor_email: str
    ) -> list[FormularioHistorico]:
        results: list[FormularioHistorico] = []
        from google.cloud.firestore_v1.base_query import FieldFilter

        email_upper = tutor_email.upper().strip()
        query = (
            self._db.collection(self.COLLECTION)
            .where(filter=FieldFilter("tutor_academico_epn", "==", email_upper))
            .stream()
        )
        for doc in query:
            payload = doc.to_dict() or {}
            payload["id"] = doc.id
            results.append(FormularioHistorico.model_validate(payload))
        return results

    async def delete(self, formulario_id: str) -> bool:
        ref = self._db.collection(self.COLLECTION).document(formulario_id)
        if not ref.get().exists:
            return False
        ref.delete()
        return True


class LocalUsuarioRepository(UsuarioRepository):
    """Mock users for local development."""

    def __init__(self) -> None:
        self._users: list[dict[str, Any]] = [
            {
                "uid": "tut-001",
                "email": "carlos.andrade@epn.edu.ec",
                "password": "epn2026",
                "nombres": "Carlos Eduardo",
                "apellidos": "Andrade Morales",
                "rol": RolUsuario.TUTOR.value,
                "cedula": "1712345678",
                "facultad": "Facultad de Ingenieria de Sistemas",
            },
            {
                "uid": "sec-001",
                "email": "secretaria@epn.edu.ec",
                "password": "epn2026",
                "nombres": "Maria Elena",
                "apellidos": "Salazar Ortiz",
                "rol": RolUsuario.SECRETARIA.value,
                "cedula": "1709876543",
                "facultad": "Facultad de Ingenieria de Sistemas",
            },
            {
                "uid": "est-001",
                "email": "genesis.vasconez@epn.edu.ec",
                "password": "epn2026",
                "nombres": "Genesis Daena",
                "apellidos": "Vasconez Rios",
                "rol": RolUsuario.ESTUDIANTE.value,
                "cedula": "1723456789",
                "carrera": "(RRA20) Software",
                "creditos_aprobados": 180,
                "tutor_academico": "carlos.andrade@epn.edu.ec",
            },
            {
                "uid": "est-002",
                "email": "miguel.torres@epn.edu.ec",
                "password": "epn2026",
                "nombres": "Miguel Angel",
                "apellidos": "Torres Salazar",
                "rol": RolUsuario.ESTUDIANTE.value,
                "cedula": "1734567890",
                "carrera": "(RRA20) Software",
                "creditos_aprobados": 165,
                "tutor_academico": "carlos.andrade@epn.edu.ec",
            },
            {
                "uid": "est-003",
                "email": "valeria.mora@epn.edu.ec",
                "password": "epn2026",
                "nombres": "Valeria Alejandra",
                "apellidos": "Mora Cifuentes",
                "rol": RolUsuario.ESTUDIANTE.value,
                "cedula": "1745678901",
                "carrera": "(RRA20) Computacion",
                "creditos_aprobados": 172,
                "tutor_academico": "carlos.andrade@epn.edu.ec",
            },
            {
                "uid": "est-004",
                "email": "diana.mora@epn.edu.ec",
                "password": "epn2026",
                "nombres": "Diana Estefanía",
                "apellidos": "Mora Cifuentes",
                "rol": RolUsuario.ESTUDIANTE.value,
                "cedula": "1799999999",
                "carrera": "(RRA20) Electricidad",
                "creditos_aprobados": 105,
                "tutor_academico": "carlos.andrade@epn.edu.ec",
            },
        ]


    def _to_user(self, raw: dict[str, Any]) -> Usuario:
        data = {k: v for k, v in raw.items() if k != "password"}
        return Usuario.model_validate(data)

    async def get_by_email(self, email: str) -> Usuario | None:
        for raw in self._users:
            if raw["email"] == email:
                return self._to_user(raw)
        return None

    async def get_by_uid(self, uid: str) -> Usuario | None:
        for raw in self._users:
            if raw["uid"] == uid:
                return self._to_user(raw)
        return None

    async def verify_credentials(self, email: str, password: str) -> Usuario | None:
        for raw in self._users:
            if raw["email"] == email and raw.get("password") == password:
                return self._to_user(raw)
        return None

    async def list_all(self) -> list[Usuario]:
        return [self._to_user(raw) for raw in self._users]


class FirestoreUsuarioRepository(UsuarioRepository):
    COLLECTION = "usuarios"

    def __init__(self, db: Any) -> None:
        self._db = db

    def _to_user(self, doc_id: str, payload: dict[str, Any]) -> Usuario:
        data = dict(payload)
        data["uid"] = doc_id
        if "rol" in data and isinstance(data["rol"], str):
            data["rol"] = data["rol"]
        return Usuario.model_validate(data)

    async def get_by_email(self, email: str) -> Usuario | None:
        from google.cloud.firestore_v1.base_query import FieldFilter

        query = (
            self._db.collection(self.COLLECTION)
            .where(filter=FieldFilter("email", "==", email))
            .limit(1)
            .stream()
        )
        for doc in query:
            return self._to_user(doc.id, doc.to_dict() or {})
        return None

    async def get_by_uid(self, uid: str) -> Usuario | None:
        doc = self._db.collection(self.COLLECTION).document(uid).get()
        if not doc.exists:
            return None
        return self._to_user(doc.id, doc.to_dict() or {})

    async def verify_credentials(self, email: str, password: str) -> Usuario | None:
        from google.cloud.firestore_v1.base_query import FieldFilter

        query = (
            self._db.collection(self.COLLECTION)
            .where(filter=FieldFilter("email", "==", email))
            .limit(1)
            .stream()
        )
        for doc in query:
            payload = doc.to_dict() or {}
            if payload.get("password") == password:
                return self._to_user(doc.id, payload)
        return None

    async def list_all(self) -> list[Usuario]:
        results = []
        for doc in self._db.collection(self.COLLECTION).stream():
            results.append(self._to_user(doc.id, doc.to_dict() or {}))
        return results
