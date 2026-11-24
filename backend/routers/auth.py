# -*- coding: utf-8 -*-
"""Rutas de autenticacion (Fase 3): login y perfil del usuario conectado."""
from fastapi import APIRouter, Depends, HTTPException

from .. import db, security
from ..models import LoginRequest, TokenResponse, UserInfo

router = APIRouter(prefix="/auth", tags=["Autenticacion"])


@router.post("/login", response_model=TokenResponse)
def login(datos: LoginRequest):
    """Verifica usuario y contrasena contra usuarios_sistema y entrega un token."""
    with db.connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT usuario, password_hash, rol FROM usuarios_sistema WHERE usuario = %s",
                (datos.usuario,),
            )
            fila = cur.fetchone()

    # Mismo mensaje para usuario inexistente o contrasena mala (no filtrar cual fallo).
    if not fila or not security.verify_password(datos.password, fila[1]):
        raise HTTPException(status_code=401, detail="Usuario o contrasena incorrectos")

    token = security.create_token(fila[0], fila[2])
    return TokenResponse(access_token=token, rol=fila[2])


@router.get("/me", response_model=UserInfo)
def me(usuario=Depends(security.get_current_user)):
    """Devuelve quien es el usuario del token (ruta protegida de prueba)."""
    return UserInfo(usuario=usuario["usuario"], rol=usuario["rol"])
