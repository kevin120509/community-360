# -*- coding: utf-8 -*-
"""Seguridad de la Fase 3: hash de contrasenas (bcrypt) y tokens de sesion (JWT).
La contrasena nunca se guarda en texto plano: se guarda su hash.
El JWT_SECRET se lee del .env; si falta, el arranque falla a proposito."""
import datetime
import os

import bcrypt
import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from . import db  # al importar, carga el .env (incluye JWT_SECRET)

ALGORITMO = "HS256"
HORAS_VALIDEZ = 8


def _secreto() -> str:
    valor = os.environ.get("JWT_SECRET")
    if not valor:
        raise RuntimeError("Falta JWT_SECRET en el .env")
    return valor


# ---------- Contrasenas ----------
def hash_password(texto: str) -> str:
    """Convierte la contrasena en un hash bcrypt (lo que se guarda en la BD)."""
    return bcrypt.hashpw(texto.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(texto: str, hash_guardado: str) -> bool:
    """Compara la contrasena escrita contra el hash guardado."""
    try:
        return bcrypt.checkpw(texto.encode("utf-8"), hash_guardado.encode("utf-8"))
    except (ValueError, TypeError):
        return False


# ---------- Tokens JWT ----------
def create_token(usuario: str, rol: str) -> str:
    ahora = datetime.datetime.now(datetime.timezone.utc)
    carga = {
        "sub": usuario,
        "rol": rol,
        "iat": ahora,
        "exp": ahora + datetime.timedelta(hours=HORAS_VALIDEZ),
    }
    return jwt.encode(carga, _secreto(), algorithm=ALGORITMO)


_bearer = HTTPBearer(auto_error=True)


def get_current_user(cred: HTTPAuthorizationCredentials = Depends(_bearer)) -> dict:
    """Dependencia que protege rutas: exige un token valido en el encabezado."""
    try:
        carga = jwt.decode(cred.credentials, _secreto(), algorithms=[ALGORITMO])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Sesion expirada, inicia de nuevo")
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Token invalido")
    return {"usuario": carga.get("sub"), "rol": carga.get("rol")}


def require_admin(usuario: dict = Depends(get_current_user)) -> dict:
    """Restringe las escrituras REST al único rol operativo del proyecto."""
    if usuario.get("rol") != "administrador":
        raise HTTPException(status_code=403, detail="No tienes permiso para modificar interacciones")
    return usuario


def usuario_de_token(token: str):
    """Valida un token suelto (usado por el WebSocket, que recibe el token por query).
    Devuelve el usuario o None si es invalido/expirado."""
    if not token:
        return None
    try:
        carga = jwt.decode(token, _secreto(), algorithms=[ALGORITMO])
    except jwt.PyJWTError:
        return None
    return {"usuario": carga.get("sub"), "rol": carga.get("rol")}
