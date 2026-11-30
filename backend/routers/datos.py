# -*- coding: utf-8 -*-
"""Fase 4 - API REST de datos. Todas las rutas exigen token (JWT).
Modelo normalizado (3NF): los textos viven en catalogos; aqui se hace JOIN
para devolver los NOMBRES, conservando las MISMAS claves de respuesta.
Incluye ademas la administracion de interacciones (crear / editar / borrar),
pensada para operarse desde Postman en la demostracion de la Fase 5."""
import uuid
from datetime import date, datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from .. import db, security

router = APIRouter(
    prefix="/datos",
    tags=["Datos"],
    dependencies=[Depends(security.get_current_user)],  # protege TODO el grupo
)


# Bucket de sentimiento sobre la columna numerica i.sentimiento
_SENTIMIENTO_SQL = """CASE
    WHEN i.sentimiento IS NULL THEN 'sin_valoracion'
    WHEN i.sentimiento > 0.15 THEN 'positivo'
    WHEN i.sentimiento < -0.15 THEN 'negativo'
    ELSE 'neutral'
END"""

# JOINs a los catalogos de una interaccion (para nombres y para los filtros)
_JOINS_INTERACCIONES = (
    " LEFT JOIN canales c ON c.id = i.id_canal"
    " LEFT JOIN tipos_interaccion tp ON tp.id = i.id_tipo"
    " LEFT JOIN temas tm ON tm.id = i.id_tema"
    " LEFT JOIN idiomas idm ON idm.id = i.id_idioma"
    " LEFT JOIN dispositivos d ON d.id_dispositivo = i.id_dispositivo"
)

# Columnas de salida de una interaccion (mismas claves que antes, via JOIN)
_SELECT_INTERACCION = (
    "i.id_interaccion, i.id_usuario, i.fecha_hora, c.nombre AS canal,"
    " tp.nombre AS tipo, tm.nombre AS tema, i.sentimiento, idm.nombre AS idioma,"
    " d.nombre AS dispositivo, i.reacciones_recibidas"
)

# JOINs y columnas de un usuario (con su pais si dio consentimiento)
_JOINS_USUARIO = (
    " LEFT JOIN rangos_edad re ON re.id = u.id_rango_edad"
    " LEFT JOIN intereses it ON it.id = u.id_interes"
    " LEFT JOIN plataformas pl ON pl.id = u.id_plataforma"
    " LEFT JOIN estatus_usuario est ON est.id = u.id_estatus"
    " LEFT JOIN ubicacion_usuario lu ON lu.id_usuario = u.id_usuario AND u.consentimiento_datos = TRUE"
    " LEFT JOIN paises p ON p.id = lu.id_pais"
)
_SELECT_USUARIO = (
    "u.id_usuario, u.alias, re.nombre AS rango_edad, it.nombre AS interes_principal,"
    " pl.nombre AS plataforma_principal, u.es_artista, est.nombre AS estatus,"
    " u.consentimiento_datos, u.ultima_actividad, u.fecha_ingreso, p.nombre AS pais"
)

# Lista blanca de estatus por los que se puede FILTRAR en /datos/usuarios.
# Coincide con el catalogo estatus_usuario cargado en el ETL.
_ESTATUS_PERMITIDOS = ("activo", "en_riesgo", "inactivo")

# Ordenes permitidos para /datos/usuarios (la expresion SQL sale de este
# diccionario fijo, nunca del usuario, asi que es seguro interpolarla).
_ORDENES_USUARIO = {
    "id": "u.id_usuario",
    "ultima_actividad": "u.ultima_actividad ASC NULLS LAST, u.id_usuario",
    "fecha_ingreso": "u.fecha_ingreso ASC NULLS LAST, u.id_usuario",
}

# Lista blanca de catalogos editables: campo de entrada -> (tabla, col_id, col_fk).
# Los nombres salen de ESTE diccionario fijo, nunca del usuario -> es seguro
# interpolarlos en el SQL; los VALORES siempre van como parametros (%s).
_CATALOGOS = {
    "canal": ("canales", "id", "id_canal"),
    "tipo": ("tipos_interaccion", "id", "id_tipo"),
    "tema": ("temas", "id", "id_tema"),
    "idioma": ("idiomas", "id", "id_idioma"),
    "dispositivo": ("dispositivos", "id_dispositivo", "id_dispositivo"),
}


class InteraccionIn(BaseModel):
    """Datos para CREAR una interaccion. Los catalogos se dan por NOMBRE."""
    id_usuario: str = Field(..., min_length=1, description="Debe existir en el padron")
    canal: Optional[str] = None
    tipo: Optional[str] = None
    tema: Optional[str] = None
    idioma: Optional[str] = None
    dispositivo: Optional[str] = None
    texto: Optional[str] = None
    sentimiento: Optional[float] = Field(None, ge=-1, le=1)
    reacciones_recibidas: Optional[int] = Field(None, ge=0)
    fecha_hora: Optional[datetime] = None
    id_interaccion: Optional[str] = Field(None, description="Opcional; si falta se genera uno")


class InteraccionUpdate(BaseModel):
    """Campos a MODIFICAR. Solo se tocan los que se envian."""
    canal: Optional[str] = None
    tipo: Optional[str] = None
    tema: Optional[str] = None
    idioma: Optional[str] = None
    dispositivo: Optional[str] = None
    texto: Optional[str] = None
    sentimiento: Optional[float] = Field(None, ge=-1, le=1)
    reacciones_recibidas: Optional[int] = Field(None, ge=0)
    fecha_hora: Optional[datetime] = None


def _resolver_catalogo(cur, tabla, col_id, valor):
    """Devuelve el id del valor en el catalogo; si no existe, lo crea.
    Cadena vacia o None -> None. tabla/col_id vienen de _CATALOGOS (fijos)."""
    valor = (valor or "").strip()
    if not valor:
        return None
    cur.execute("SELECT " + col_id + " FROM " + tabla + " WHERE nombre = %s", (valor,))
    fila = cur.fetchone()
    if fila is not None:
        return fila[0]
    # Los catalogos se cargaron en el ETL con IDs explicitos, asi que la secuencia
    # SERIAL quedo sin avanzar; calculamos el id con MAX+1 para no chocar con el PK.
    cur.execute(
        "INSERT INTO " + tabla + " (" + col_id + ", nombre)"
        " VALUES ((SELECT COALESCE(MAX(" + col_id + "), 0) + 1 FROM " + tabla + "), %s)"
        " RETURNING " + col_id,
        (valor,),
    )
    return cur.fetchone()[0]


def _leer_interaccion(id_interaccion):
    """Relee una interaccion con los NOMBRES de catalogo (mismas claves que el GET)."""
    return db.fetch_one(
        "SELECT " + _SELECT_INTERACCION + " FROM interacciones i" + _JOINS_INTERACCIONES +
        " WHERE i.id_interaccion = %s",
        (id_interaccion,),
    )


def _armar_filtros_interacciones(
    dispositivo=None, sentimiento=None, tema=None, desde=None, hasta=None
):
    """Devuelve filtros SQL fijos y valores para enlazar como parametros.
    Usa los alias de _JOINS_INTERACCIONES (d, tm, ...), asi que las consultas
    que apliquen estos filtros deben incluir esos JOINs."""
    condiciones = []
    params = []
    if dispositivo is not None:
        condiciones.append("d.nombre = %s")
        params.append(dispositivo)
    if sentimiento is not None:
        if sentimiento not in ("positivo", "neutral", "negativo", "sin_valoracion"):
            raise HTTPException(
                status_code=400,
                detail="sentimiento debe ser positivo, neutral, negativo o sin_valoracion",
            )
        condiciones.append("(" + _SENTIMIENTO_SQL + ") = %s")
        params.append(sentimiento)
    if tema is not None:
        condiciones.append("tm.nombre ILIKE %s")
        params.append("%" + tema + "%")
    if desde is not None:
        condiciones.append("i.fecha_hora >= (%s::date::timestamp AT TIME ZONE 'UTC')")
        params.append(desde)
    if hasta is not None:
        condiciones.append("i.fecha_hora < ((%s::date + INTERVAL '1 day') AT TIME ZONE 'UTC')")
        params.append(hasta)
    return (" WHERE " + " AND ".join(condiciones) if condiciones else "", tuple(params))


@router.get("/usuarios")
def listar_usuarios(
    limit: int = Query(50, ge=1, le=500, description="Cuantos traer"),
    offset: int = Query(0, ge=0, description="Desde cual empezar"),
    estatus: str = Query(
        None, description="Filtra por estatus: activo, en_riesgo o inactivo"
    ),
    orden: str = Query(
        None, description="Orden opcional: ultima_actividad (ausentes primero)"
    ),
    q: str = Query(None, max_length=100, description="Alias o ID"),
    interes: str = Query(None, max_length=100),
):
    """Lista de usuarios (con su pais si dieron consentimiento), paginada.

    Admite filtrar por `estatus` (para la vista de Retencion: usuarios en riesgo)
    y ordenar por `ultima_actividad`, dejando primero a quienes llevan mas tiempo
    ausentes, para poder reengancharlos."""
    if estatus is not None and estatus not in _ESTATUS_PERMITIDOS:
        raise HTTPException(
            status_code=400,
            detail="estatus debe ser uno de: " + ", ".join(_ESTATUS_PERMITIDOS),
        )
    orden_sql = _ORDENES_USUARIO.get(orden or "id")
    if orden_sql is None:
        raise HTTPException(
            status_code=400,
            detail="orden debe ser uno de: " + ", ".join(_ORDENES_USUARIO),
        )

    conditions, params = [], []
    if estatus is not None:
        conditions.append("est.nombre = %s")
        params.append(estatus)
    if q:
        conditions.append("(u.alias ILIKE %s OR u.id_usuario ILIKE %s)")
        escaped = q.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        params.extend((f"%{escaped}%", f"%{escaped}%"))
    if interes:
        conditions.append("it.nombre = %s")
        params.append(interes)
    where_sql = " WHERE " + " AND ".join(conditions) if conditions else ""
    params_filtro = tuple(params)
    total = db.fetch_one(
        "SELECT count(*) AS total FROM usuarios u" + _JOINS_USUARIO + where_sql,
        params_filtro,
    )["total"]

    datos = db.fetch_all(
        "SELECT " + _SELECT_USUARIO + " FROM usuarios u" + _JOINS_USUARIO + where_sql +
        " ORDER BY " + orden_sql + " LIMIT %s OFFSET %s",
        params_filtro + (limit, offset),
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
    hasta_exclusivo: date = Query(None),
    canal: str = Query(None, max_length=100),
    tipo: str = Query(None, max_length=100),
    usuario: str = Query(None, max_length=100),
    tema_exacto: str = Query(None, max_length=100),
):
    """Lista de interacciones con el nombre de cada catalogo, paginada."""
    if desde and hasta_exclusivo and desde >= hasta_exclusivo:
        raise HTTPException(status_code=400, detail="hasta_exclusivo debe ser posterior a desde")
    if hasta and hasta_exclusivo:
        raise HTTPException(status_code=400, detail="Usa hasta o hasta_exclusivo, no ambos")
    where_sql, filtro_params = _armar_filtros_interacciones(
        dispositivo, sentimiento, tema, desde, hasta
    )
    extra, extra_params = [], []
    if canal:
        extra.append("c.nombre = %s")
        extra_params.append(canal)
    if tipo:
        extra.append("tp.nombre = %s")
        extra_params.append(tipo)
    if usuario:
        extra.append("(i.id_usuario ILIKE %s OR u.alias ILIKE %s)")
        escaped = usuario.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        extra_params.extend((f"%{escaped}%", f"%{escaped}%"))
    if tema_exacto:
        extra.append("tm.nombre = %s")
        extra_params.append(tema_exacto)
    if hasta_exclusivo:
        extra.append("i.fecha_hora < (%s::date::timestamp AT TIME ZONE 'UTC')")
        extra_params.append(hasta_exclusivo)
    if extra:
        where_sql += (" AND " if where_sql else " WHERE ") + " AND ".join(extra)
        filtro_params += tuple(extra_params)
    user_join = " LEFT JOIN usuarios u ON u.id_usuario = i.id_usuario"
    total = db.fetch_one(
        "SELECT count(*) AS total FROM interacciones i" + _JOINS_INTERACCIONES + user_join + where_sql,
        filtro_params,
    )["total"]
    datos = db.fetch_all(
        "SELECT " + _SELECT_INTERACCION + ", u.alias AS alias_usuario FROM interacciones i" + _JOINS_INTERACCIONES + user_join +
        where_sql + " ORDER BY i.fecha_hora DESC NULLS LAST, i.id_interaccion LIMIT %s OFFSET %s",
        filtro_params + (limit, offset),
    )
    return {"total": total, "limit": limit, "offset": offset, "datos": datos}


@router.get("/interaccion/{id_interaccion}")
def obtener_interaccion(id_interaccion: str):
    """Detalle de una interacción sin datos geográficos ni cuarentena."""
    detalle = db.fetch_one(
        "SELECT " + _SELECT_INTERACCION + ", i.texto, u.alias AS alias_usuario "
        "FROM interacciones i" + _JOINS_INTERACCIONES +
        " LEFT JOIN usuarios u ON u.id_usuario = i.id_usuario "
        "WHERE i.id_interaccion = %s",
        (id_interaccion,),
    )
    if detalle is None:
        raise HTTPException(status_code=404, detail="Interacción no encontrada")
    return {"detalle": detalle}


@router.get("/usuario/{id_usuario}")
def obtener_usuario(id_usuario: str):
    """Devuelve el perfil y las 20 interacciones mas recientes del usuario."""
    perfil = db.fetch_one(
        "SELECT " + _SELECT_USUARIO + " FROM usuarios u" + _JOINS_USUARIO +
        " WHERE u.id_usuario = %s",
        (id_usuario,),
    )
    if perfil is None:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    interacciones = db.fetch_all(
        "SELECT " + _SELECT_INTERACCION + " FROM interacciones i" + _JOINS_INTERACCIONES +
        " WHERE i.id_usuario = %s ORDER BY i.fecha_hora DESC NULLS LAST LIMIT %s",
        (id_usuario, 20),
    )
    return {"perfil": perfil, "interacciones": interacciones}


@router.get("/dispositivos")
def listar_dispositivos():
    """Catalogo de dispositivos."""
    return {"datos": db.fetch_all("SELECT id_dispositivo, nombre FROM dispositivos ORDER BY nombre")}


# ---------------------------------------------------------------------------
# Administracion de interacciones (Fase 4 "administrar" + demo de la Fase 5).
# Pensado para probarse desde Postman; el tablero no incluye formularios CRUD.
# Solo el rol administrador puede modificar registros.
# ---------------------------------------------------------------------------
@router.post("/interacciones", status_code=201, dependencies=[Depends(security.require_admin)])
def crear_interaccion(payload: InteraccionIn):
    """Crea una interaccion. Valida que el usuario exista; resuelve los
    catalogos por nombre (los crea si son nuevos). Devuelve la interaccion creada."""
    with db.connection() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT 1 FROM usuarios WHERE id_usuario = %s", (payload.id_usuario,))
            if cur.fetchone() is None:
                raise HTTPException(
                    status_code=400,
                    detail="id_usuario '%s' no existe en el padron" % payload.id_usuario,
                )

            id_int = (payload.id_interaccion or "").strip() or ("IAPI-" + uuid.uuid4().hex[:10])
            cur.execute("SELECT 1 FROM interacciones WHERE id_interaccion = %s", (id_int,))
            if cur.fetchone() is not None:
                raise HTTPException(
                    status_code=409, detail="id_interaccion '%s' ya existe" % id_int
                )

            ids = {}
            for campo, (tabla, col_id, _col_fk) in _CATALOGOS.items():
                ids[campo] = _resolver_catalogo(cur, tabla, col_id, getattr(payload, campo))

            fecha = payload.fecha_hora or datetime.now(timezone.utc)
            cur.execute(
                "INSERT INTO interacciones (id_interaccion, id_usuario, fecha_hora, id_canal,"
                " id_tipo, texto, id_tema, sentimiento, id_idioma, id_dispositivo,"
                " reacciones_recibidas) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)",
                (id_int, payload.id_usuario, fecha, ids["canal"], ids["tipo"], payload.texto,
                 ids["tema"], payload.sentimiento, ids["idioma"], ids["dispositivo"],
                 payload.reacciones_recibidas),
            )
        conn.commit()
    return _leer_interaccion(id_int)


@router.put("/interacciones/{id_interaccion}", dependencies=[Depends(security.require_admin)])
def actualizar_interaccion(id_interaccion: str, payload: InteraccionUpdate):
    """Modifica solo los campos enviados. 404 si la interaccion no existe."""
    campos = payload.model_dump(exclude_unset=True)
    if not campos:
        raise HTTPException(status_code=400, detail="No se envio ningun campo para actualizar")

    with db.connection() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT 1 FROM interacciones WHERE id_interaccion = %s", (id_interaccion,))
            if cur.fetchone() is None:
                raise HTTPException(status_code=404, detail="Interaccion no encontrada")

            sets, valores = [], []
            for campo, valor in campos.items():
                if campo in _CATALOGOS:
                    tabla, col_id, col_fk = _CATALOGOS[campo]
                    sets.append(col_fk + " = %s")
                    valores.append(_resolver_catalogo(cur, tabla, col_id, valor))
                else:  # texto, sentimiento, reacciones_recibidas, fecha_hora (nombres fijos del modelo)
                    sets.append(campo + " = %s")
                    valores.append(valor)
            valores.append(id_interaccion)
            cur.execute(
                "UPDATE interacciones SET " + ", ".join(sets) + " WHERE id_interaccion = %s",
                valores,
            )
        conn.commit()
    return _leer_interaccion(id_interaccion)


@router.delete("/interacciones/{id_interaccion}", dependencies=[Depends(security.require_admin)])
def eliminar_interaccion(id_interaccion: str):
    """Borra una interaccion (y su ubicacion asociada). 404 si no existe."""
    with db.connection() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT 1 FROM interacciones WHERE id_interaccion = %s", (id_interaccion,))
            if cur.fetchone() is None:
                raise HTTPException(status_code=404, detail="Interaccion no encontrada")
            cur.execute("DELETE FROM ubicacion_interaccion WHERE id_interaccion = %s", (id_interaccion,))
            cur.execute("DELETE FROM interacciones WHERE id_interaccion = %s", (id_interaccion,))
        conn.commit()
    return {"eliminado": id_interaccion}
