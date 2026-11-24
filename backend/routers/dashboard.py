# -*- coding: utf-8 -*-
"""Fase 4 - Consultas agregadas para el dashboard. Todas exigen token (JWT)."""
from fastapi import APIRouter, Depends

from .. import db, security

router = APIRouter(
    prefix="/dashboard",
    tags=["Dashboard"],
    dependencies=[Depends(security.get_current_user)],
)


@router.get("/kpis")
def kpis():
    """Totales principales del sistema (tarjetas del tablero)."""
    k = db.fetch_one(
        """SELECT
             (SELECT count(*) FROM usuarios)                              AS total_usuarios,
             (SELECT count(*) FROM interacciones)                         AS total_interacciones,
             (SELECT count(*) FROM dispositivos)                          AS total_dispositivos,
             (SELECT count(*) FROM usuarios WHERE consentimiento_datos)   AS usuarios_con_consentimiento,
             (SELECT round(avg(sentimiento)::numeric, 3) FROM interacciones) AS sentimiento_promedio"""
    )
    total = k["total_usuarios"] or 0
    con = k["usuarios_con_consentimiento"] or 0
    k["porcentaje_consentimiento"] = round(100 * con / total, 1) if total else 0
    return k


@router.get("/interacciones-por-dispositivo")
def interacciones_por_dispositivo():
    """Cuantas interacciones hubo por cada dispositivo (grafica de barras)."""
    return {
        "datos": db.fetch_all(
            """SELECT d.nombre, count(*) AS total
               FROM interacciones i
               JOIN dispositivos d ON d.id_dispositivo = i.id_dispositivo
               GROUP BY d.nombre
               ORDER BY total DESC"""
        )
    }


@router.get("/usuarios-por-pais")
def usuarios_por_pais():
    """Cuantos usuarios hay por pais (grafica de barras)."""
    return {
        "datos": db.fetch_all(
            """SELECT COALESCE(lu.pais, '(sin dato)') AS pais, count(*) AS total
               FROM usuarios u
               LEFT JOIN ubicacion_usuario lu ON lu.id_usuario = u.id_usuario
               GROUP BY lu.pais
               ORDER BY total DESC"""
        )
    }


@router.get("/interacciones-por-fecha")
def interacciones_por_fecha():
    """Interacciones agrupadas por dia (grafica de linea)."""
    return {
        "datos": db.fetch_all(
            """SELECT to_char(date_trunc('day', fecha_hora), 'YYYY-MM-DD') AS fecha,
                      count(*) AS total
               FROM interacciones
               WHERE fecha_hora IS NOT NULL
               GROUP BY 1
               ORDER BY 1"""
        )
    }
