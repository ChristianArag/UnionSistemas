"""Authentication and user profile services."""

from __future__ import annotations

from app.domain.models import LoginRequest, LoginResponse, Usuario
from app.domain.repositories import UsuarioRepository


class AuthService:
    def __init__(self, usuario_repo: UsuarioRepository) -> None:
        self._usuarios = usuario_repo

    async def login(self, payload: LoginRequest) -> LoginResponse:
        user = await self._usuarios.verify_credentials(payload.email, payload.password)
        if user is None:
            return LoginResponse(success=False, message="Credenciales incorrectas")
        return LoginResponse(success=True, user=user)

    async def get_profile(self, uid: str) -> Usuario | None:
        return await self._usuarios.get_by_uid(uid)

    async def get_profile_by_email(self, email: str) -> Usuario | None:
        return await self._usuarios.get_by_email(email)

    async def list_all(self) -> list[Usuario]:
        return await self._usuarios.list_all()
