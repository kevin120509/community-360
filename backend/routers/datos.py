# -*- coding: utf-8 -*-
"""Fase 4 - API REST de datos. Todas las rutas exigen token (JWT)."""
from fastapi import APIRouter, Depends, Query

from .. import db, security

router = APIRouter(
    prefix="/datos",
    tags=["Datos"],
    dependencies=[Depends(security.get_current_user)],  # protege TODO el grupo
)


@router.get("/usuarios")
def listar_usuarios(
    limit: int = Query(50, ge=1, le=500, description="Cuantos traer"),
    offset: int = Query(0, ge=0, description="Desde cual empezar"),
):
    """Lista de usuarios (con su pais si dieron consentimiento), paginada."""
    total = db.fetch_one("SELECT count(*) AS total FROM usuarios")["total"]
    datos = db.fetch_all(
        """SELECT u.id_usuario, u.alias, u.rango_edad, u.interes_principal,
                  u.plataforma_principal, u.es_artista, u.estatus,
                  u.consentimiento_datos, lu.pais
           FROM usuarios u
           LEFT JOIN ubicacion_usuario lu ON lu.id_usuario = u.id_usuario
           ORDER BY u.id_usuario
           LIMIT %s OFFSET %s""",
        (limit, offset),
    )
    return {"total": total, "limit": limit, "offset": offset, "datos": datos}


@router.get("/interacciones")
def listar_interacciones(
    limit: int = Query(50, ge=1, le=500),
    offset: int = Query(0, ge=0),
):
    """Lista de interacciones con el nombre del dispositivo, paginada."""
    total = db.fetch_one("SELECT count(*) AS total FROM interacciones")["total"]
    datos = db.fetch_all(
        """SELECT i.id_interaccion, i.id_usuario, i.fecha_hora, i.canal, i.tipo,
                  i.tema, i.sentimiento, i.idioma, d.nombre AS dispositivo,
                  i.reacciones_recibidas
           FROM interacciones i
           LEFT JOIN dispositivos d ON d.id_dispositivo = i.id_dispositivo
           ORDER BY i.fecha_hora DESC NULLS LAST
           LIMIT %s OFFSET %s""",
        (limit, offset),
    )
    return {"total": total, "limit": limit, "offset": offset, "datos": datos}


@router.get("/dispositivos")
def listar_dispositivos():
    """Catalogo de dispositivos."""
    return {"datos": db.fetch_all("SELECT id_dispositivo, nombre FROM dispositivos ORDER BY nombre")}
