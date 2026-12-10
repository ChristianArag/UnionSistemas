"""Utilidades de hash de contraseñas compatibles entre Node.js (PoliEmpleo) y Python (Prácticas)."""

from __future__ import annotations

import hashlib
import hmac
import secrets


def hash_password(password: str) -> str:
    """Genera hash scrypt$<salt>$<hash> compatible con crypto.scryptSync de Node.js."""
    salt = secrets.token_hex(16)
    dk = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt.encode("utf-8"),
        n=16384,
        r=8,
        p=1,
        dklen=64,
    ).hex()
    return f"scrypt${salt}${dk}"


def verify_password(password: str, stored: str) -> bool:
    """Verifica formato scrypt$<salt>$<hash> y mantiene fallback seguro para texto plano legacy."""
    if not stored:
        return False
    if not stored.startswith("scrypt$"):
        return hmac.compare_digest(password, stored)
    parts = stored.split("$")
    if len(parts) != 3:
        return False
    scheme, salt, ref_hex = parts
    if scheme != "scrypt" or not salt or not ref_hex:
        return False
    try:
        dk_hex = hashlib.scrypt(
            password.encode("utf-8"),
            salt=salt.encode("utf-8"),
            n=16384,
            r=8,
            p=1,
            dklen=64,
        ).hex()
    except (ValueError, TypeError):
        return False
    return hmac.compare_digest(dk_hex, ref_hex)
