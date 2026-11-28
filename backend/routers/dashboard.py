# -*- coding: utf-8 -*-
"""Fase 4 - Consultas agregadas para el dashboard. Todas exigen token (JWT).
Modelo normalizado (3NF): se hace JOIN a los catalogos para agrupar por nombre."""
import json
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query

from .. import db, security
from .datos import _SENTIMIENTO_SQL, _JOINS_INTERACCIONES, _armar_filtros_interacciones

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
             (SELECT count(DISTINCT id_usuario) FROM interacciones
              WHERE fecha_hora >= (SELECT max(fecha_hora)::date - 29 FROM interacciones)
                AND fecha_hora < (SELECT max(fecha_hora)::date + 1 FROM interacciones)) AS participantes_30d,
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
            """SELECT COALESCE(p.nombre, '(sin dato)') AS pais, count(*) AS total
               FROM usuarios u
               LEFT JOIN ubicacion_usuario lu ON lu.id_usuario = u.id_usuario AND u.consentimiento_datos = TRUE
               LEFT JOIN paises p ON p.id = lu.id_pais
               GROUP BY COALESCE(p.nombre, '(sin dato)')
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


@router.get("/sentimiento-distribucion")
def sentimiento_distribucion():
    """Distribucion de interacciones en los tres buckets de sentimiento."""
    conteos = db.fetch_one(
        """SELECT
             count(*) FILTER (WHERE sentimiento > 0.15) AS positivo,
             count(*) FILTER (
                 WHERE sentimiento BETWEEN -0.15 AND 0.15
             ) AS neutral,
             count(*) FILTER (WHERE sentimiento < -0.15) AS negativo,
             count(*) FILTER (WHERE sentimiento IS NULL) AS sin_valoracion
           FROM interacciones"""
    )
    return {
        "datos": [
            {"categoria": categoria, "total": conteos[categoria] or 0}
            for categoria in ("positivo", "neutral", "negativo", "sin_valoracion")
        ]
    }


@router.get("/interacciones-por-tema")
def interacciones_por_tema():
    """Top 10 temas por cantidad de interacciones."""
    return {
        "datos": db.fetch_all(
            """SELECT tm.nombre AS tema, count(*) AS total
               FROM interacciones i
               JOIN temas tm ON tm.id = i.id_tema
               GROUP BY tm.nombre
               ORDER BY total DESC
               LIMIT %s""",
            (10,),
        )
    }


@router.get("/usuarios-por-edad")
def usuarios_por_edad():
    """Cantidad de usuarios por rango de edad, incluidos los no especificados."""
    return {
        "datos": db.fetch_all(
            """SELECT COALESCE(re.nombre, '(sin dato)') AS rango_edad,
                      count(*) AS total
               FROM usuarios u
               LEFT JOIN rangos_edad re ON re.id = u.id_rango_edad
               GROUP BY COALESCE(re.nombre, '(sin dato)')
               ORDER BY total DESC"""
        )
    }


@router.get("/usuarios-por-estatus")
def usuarios_por_estatus():
    """Cantidad de usuarios por estatus (activo / en_riesgo / inactivo).

    Señal de retención: cuantos usuarios estan activos, en riesgo de abandono
    o inactivos. Usa el estatus que ya traen los usuarios desde el ETL."""
    return {
        "datos": db.fetch_all(
            """SELECT COALESCE(est.nombre, '(sin dato)') AS estatus,
                      count(*) AS total
               FROM usuarios u
               LEFT JOIN estatus_usuario est ON est.id = u.id_estatus
               GROUP BY COALESCE(est.nombre, '(sin dato)')
               ORDER BY total DESC"""
        )
    }


@router.get("/eventos")
def eventos():
    """Vista de Eventos: interes principal, plataforma principal y asistencia a
    eventos de los usuarios. Datos reales de la tabla usuarios y sus catalogos
    (ya cargados por el ETL). Solo lectura: no toca el modelo ni los datos."""
    por_interes = db.fetch_all(
        """SELECT COALESCE(it.nombre, '(sin dato)') AS interes, count(*) AS total
           FROM usuarios u
           LEFT JOIN intereses it ON it.id = u.id_interes
           GROUP BY COALESCE(it.nombre, '(sin dato)')
           ORDER BY total DESC"""
    )
    por_plataforma = db.fetch_all(
        """SELECT COALESCE(pl.nombre, '(sin dato)') AS plataforma, count(*) AS total
           FROM usuarios u
           LEFT JOIN plataformas pl ON pl.id = u.id_plataforma
           GROUP BY COALESCE(pl.nombre, '(sin dato)')
           ORDER BY total DESC"""
    )
    asistencia = db.fetch_one(
        """SELECT
             count(*) FILTER (WHERE COALESCE(eventos_asistidos, 0) = 0) AS ninguno,
             count(*) FILTER (WHERE eventos_asistidos BETWEEN 1 AND 2)  AS pocos,
             count(*) FILTER (WHERE eventos_asistidos BETWEEN 3 AND 5)  AS varios,
             count(*) FILTER (WHERE eventos_asistidos >= 6)             AS muchos,
             COALESCE(sum(eventos_asistidos), 0)                        AS total_asistencias,
             round(COALESCE(avg(eventos_asistidos), 0)::numeric, 2)     AS promedio
           FROM usuarios"""
    )
    return {
        "por_interes": por_interes,
        "por_plataforma": por_plataforma,
        "asistencia": asistencia,
    }


@router.get("/calidad")
def calidad():
    """Calidad de la carga (ETL): cuantos registros se recibieron, aceptaron y
    rechazaron, que se limpio y por que se rechazaron. Datos reales de
    bitacora_carga y cuarentena_interacciones. Solo lectura.

    bitacora_carga ACUMULA todas las corridas del ETL (no se trunca), asi que se
    toma solo la ultima corrida de cada archivo (usuarios e interacciones) para
    que los numeros cuadren con los datos cargados y con la cuarentena."""
    filas = db.fetch_all(
        """SELECT DISTINCT ON (archivo)
                  archivo, registros_recibidos, registros_aceptados,
                  registros_rechazados, detalle_calidad
           FROM bitacora_carga
           ORDER BY archivo, fecha_proceso DESC NULLS LAST"""
    )
    recibidos = sum((f["registros_recibidos"] or 0) for f in filas)
    aceptados = sum((f["registros_aceptados"] or 0) for f in filas)
    rechazados = sum((f["registros_rechazados"] or 0) for f in filas)

    # Detalle de limpieza agregado desde detalle_calidad (jsonb) de la ultima corrida.
    duplicados = nulos = sin_ubicacion = 0
    for f in filas:
        detalle = f.get("detalle_calidad") or {}
        if isinstance(detalle, str):
            try:
                detalle = json.loads(detalle)
            except (ValueError, TypeError):
                detalle = {}
        duplicados += detalle.get("duplicados_eliminados", 0) or 0
        nulos += detalle.get("nulos_normalizados", 0) or 0
        sin_ubicacion += detalle.get("usuarios_sin_ubicacion_por_consentimiento", 0) or 0
        sin_ubicacion += detalle.get("interacciones_sin_ubicacion_por_consentimiento", 0) or 0

    rechazos = db.fetch_all(
        """SELECT COALESCE(motivo, '(sin motivo)') AS motivo, count(*) AS total
           FROM cuarentena_interacciones
           GROUP BY COALESCE(motivo, '(sin motivo)')
           ORDER BY total DESC"""
    )
    return {
        "totales": {
            "recibidos": recibidos,
            "aceptados": aceptados,
            "rechazados": rechazados,
            "porcentaje_aceptacion": round(100 * aceptados / recibidos, 1) if recibidos else 0,
        },
        "limpieza": {
            "duplicados_eliminados": duplicados,
            "nulos_normalizados": nulos,
            "sin_ubicacion_por_consentimiento": sin_ubicacion,
        },
        "rechazos_por_motivo": rechazos,
    }


@router.get("/explorar")
def explorar(
    agrupar_por: str,
    dispositivo: str = Query(None),
    sentimiento: str = Query(None),
    tema: str = Query(None),
    desde: date = Query(None),
    hasta: date = Query(None),
):
    """Explora interacciones por una categoria permitida y filtros opcionales."""
    expresiones = {
        "tema": "tm.nombre",
        "canal": "c.nombre",
        "tipo": "tp.nombre",
        "idioma": "idm.nombre",
        "dispositivo": "d.nombre",
        "sentimiento": _SENTIMIENTO_SQL,
    }
    expresion = expresiones.get(agrupar_por)
    if expresion is None:
        permitidas = ", ".join(expresiones)
        raise HTTPException(
            status_code=400,
            detail="agrupar_por debe ser uno de: " + permitidas,
        )

    where_sql, params = _armar_filtros_interacciones(
        dispositivo, sentimiento, tema, desde, hasta
    )
    datos = db.fetch_all(
        "SELECT " + expresion + " AS categoria, count(*) AS total"
        " FROM interacciones i" + _JOINS_INTERACCIONES + where_sql +
        " GROUP BY categoria HAVING " + expresion + " IS NOT NULL ORDER BY total DESC",
        params,
    )
    return {"agrupar_por": agrupar_por, "datos": datos}
