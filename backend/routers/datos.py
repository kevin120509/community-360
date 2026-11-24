# -*- coding: utf-8 -*-
"""Fase 4 - API REST de datos. Todas las rutas exigen token (JWT)."""
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query

from .. import db, security

router = APIRouter(
    prefix="/datos",
    tags=["Datos"],
    dependencies=[Depends(security.get_current_user)],  # protege TODO el grupo
)


_SENTIMIENTO_SQL = """CASE
    WHEN i.sentimiento > 0.15 THEN 'positivo'
    WHEN i.sentimiento < -0.15 THEN 'negativo'
    ELSE 'neutral'
END"""


def _armar_filtros_interacciones(
    dispositivo=None, sentimiento=None, tema=None, desde=None, hasta=None
):
    """Devuelve filtros SQL fijos y valores para enlazar como parametros."""
    condiciones = []
    params = []
    if dispositivo is not None:
        condiciones.append("d.nombre = %s")
        params.append(dispositivo)
    if sentimiento is not None:
        if sentimiento not in ("positivo", "neutral", "negativo"):
            raise HTTPException(
                status_code=400,
                detail="sentimiento debe ser positivo, neutral o negativo",
            )
        condiciones.append("(" + _SENTIMIENTO_SQL + ") = %s")
        params.append(sentimiento)
    if tema is not None:
        condiciones.append("i.tema ILIKE %s")
        params.append("%" + tema + "%")
    if desde is not None:
        condiciones.append("i.fecha_hora >= %s")
        params.append(desde)
    if hasta is not None:
        condiciones.append("i.fecha_hora < (%s::date + INTERVAL '1 day')")
        params.append(hasta)
    return (" WHERE " + " AND ".join(condiciones) if condiciones else "", tuple(params))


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
    dispositivo: str = Query(None),
    sentimiento: str = Query(None),
    tema: str = Query(None),
    desde: date = Query(None),
    hasta: date = Query(None),
):
    """Lista de interacciones con el nombre del dispositivo, paginada."""
    where_sql, filtro_params = _armar_filtros_interacciones(
        dispositivo, sentimiento, tema, desde, hasta
    )
    join_sql = " LEFT JOIN dispositivos d ON d.id_dispositivo = i.id_dispositivo"
    total = db.fetch_one(
        "SELECT count(*) AS total FROM interacciones i" + join_sql + where_sql,
        filtro_params,
    )["total"]
    datos = db.fetch_all(
        """SELECT i.id_interaccion, i.id_usuario, i.fecha_hora, i.canal, i.tipo,
                  i.tema, i.sentimiento, i.idioma, d.nombre AS dispositivo,
                  i.reacciones_recibidas
           FROM interacciones i
           LEFT JOIN dispositivos d ON d.id_dispositivo = i.id_dispositivo
        """ + where_sql + " ORDER BY i.fecha_hora DESC NULLS LAST LIMIT %s OFFSET %s",
        filtro_params + (limit, offset),
    )
    return {"total": total, "limit": limit, "offset": offset, "datos": datos}


@router.get("/usuario/{id_usuario}")
def obtener_usuario(id_usuario: str):
    """Devuelve el perfil y las 20 interacciones mas recientes del usuario."""
    perfil = db.fetch_one(
        """SELECT u.id_usuario, u.alias, u.rango_edad, u.interes_principal,
                  u.plataforma_principal, u.es_artista, u.estatus,
                  u.consentimiento_datos, lu.pais
           FROM usuarios u
           LEFT JOIN ubicacion_usuario lu ON lu.id_usuario = u.id_usuario
           WHERE u.id_usuario = %s""",
        (id_usuario,),
    )
    if perfil is None:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    interacciones = db.fetch_all(
        """SELECT id_interaccion, id_usuario, fecha_hora, canal, tipo, tema,
                  sentimiento, idioma, id_dispositivo, reacciones_recibidas
           FROM interacciones
           WHERE id_usuario = %s
           ORDER BY fecha_hora DESC NULLS LAST
           LIMIT %s""",
        (id_usuario, 20),
    )
    return {"perfil": perfil, "interacciones": interacciones}


@router.get("/dispositivos")
def listar_dispositivos():
    """Catalogo de dispositivos."""
    return {"datos": db.fetch_all("SELECT id_dispositivo, nombre FROM dispositivos ORDER BY nombre")}
