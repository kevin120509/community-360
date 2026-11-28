"""Consultas de lectura para las vistas funcionales V2.

Las ventanas son UTC y usan [desde, hasta_exclusivo). Las métricas sin fuente
en el esquema (RSVP y actividad de eventos) se declaran no disponibles.
"""
from datetime import date, datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query

from .. import db, security
from .datos import _JOINS_INTERACCIONES, _SENTIMIENTO_SQL

router = APIRouter(prefix="/dashboard/v2", tags=["Dashboard V2"],
                   dependencies=[Depends(security.get_current_user)])


def _ventana(desde: date | None, hasta_exclusivo: date | None):
    cobertura = db.fetch_one(
        "SELECT min(fecha_hora) AS primera, max(fecha_hora) AS ultima "
        "FROM interacciones WHERE fecha_hora IS NOT NULL"
    ) or {}
    ultima = cobertura.get("ultima")
    if ultima:
        fin = hasta_exclusivo or (ultima.astimezone(timezone.utc).date() + timedelta(days=1))
    else:
        fin = hasta_exclusivo or (datetime.now(timezone.utc).date() + timedelta(days=1))
    inicio = desde or (fin - timedelta(days=30))
    if inicio >= fin or (fin - inicio).days > 366:
        raise HTTPException(status_code=400, detail="El periodo debe tener entre 1 y 366 días")
    return inicio, fin, {
        "desde": inicio.isoformat(), "hasta_exclusivo": fin.isoformat(),
        "zona_horaria": "UTC",
        "primera_interaccion": cobertura.get("primera"),
        "ultima_interaccion": ultima,
    }


def _filtros(inicio, fin, canal=None, tema=None, sentimiento=None):
    sql = "i.fecha_hora >= (%s::date::timestamp AT TIME ZONE 'UTC') AND i.fecha_hora < (%s::date::timestamp AT TIME ZONE 'UTC')"
    values = [inicio, fin]
    if canal:
        sql += " AND c.nombre = %s"
        values.append(canal)
    if tema:
        sql += " AND tm.nombre = %s"
        values.append(tema)
    if sentimiento:
        if sentimiento not in ("positivo", "neutral", "negativo", "sin_valoracion"):
            raise HTTPException(status_code=400, detail="Sentimiento no válido")
        sql += " AND (" + _SENTIMIENTO_SQL + ") = %s"
        values.append(sentimiento)
    return sql, tuple(values)


@router.get("/resumen")
def resumen(desde: date = Query(None), hasta_exclusivo: date = Query(None)):
    inicio, fin, meta = _ventana(desde, hasta_exclusivo)
    where, args = _filtros(inicio, fin)
    total = db.fetch_one(
        "SELECT count(*) AS interacciones, count(DISTINCT i.id_usuario) AS participantes, "
        "count(*) FILTER (WHERE i.sentimiento IS NOT NULL) AS valoradas, "
        "count(*) FILTER (WHERE i.sentimiento < -0.15) AS negativas, "
        "count(*) FILTER (WHERE i.sentimiento > 0.15) AS positivas, "
        "count(*) FILTER (WHERE i.sentimiento BETWEEN -0.15 AND 0.15) AS neutrales, "
        "count(*) FILTER (WHERE i.sentimiento IS NULL) AS sin_valoracion "
        "FROM interacciones i WHERE " + where, args
    )
    rows = db.fetch_all(
        "SELECT (i.fecha_hora AT TIME ZONE 'UTC')::date AS fecha, count(*) AS total "
        "FROM interacciones i WHERE " + where + " GROUP BY 1 ORDER BY 1", args
    )
    by_day = {str(row["fecha"]): row["total"] for row in rows}
    daily = [{"fecha": (inicio + timedelta(days=day)).isoformat(),
              "total": by_day.get((inicio + timedelta(days=day)).isoformat(), 0)}
             for day in range((fin - inicio).days)]
    negative_pct = round(100 * total["negativas"] / total["valoradas"], 1) if total["valoradas"] else None
    return {"meta": meta, "kpis": {**total, "porcentaje_negativas": negative_pct}, "diario": daily}


@router.get("/participacion")
def participacion(desde: date = Query(None), hasta_exclusivo: date = Query(None),
                  canal: str = Query(None, max_length=100)):
    inicio, fin, meta = _ventana(desde, hasta_exclusivo)
    where, args = _filtros(inicio, fin, canal)
    joins = _JOINS_INTERACCIONES
    stats = db.fetch_one("SELECT count(*) AS interacciones, count(DISTINCT i.id_usuario) AS participantes "
                         "FROM interacciones i" + joins + " WHERE " + where, args)
    daily = db.fetch_all("SELECT (i.fecha_hora AT TIME ZONE 'UTC')::date AS fecha, count(*) AS total "
                         "FROM interacciones i" + joins + " WHERE " + where + " GROUP BY 1 ORDER BY 1", args)
    channels = db.fetch_all("SELECT COALESCE(c.nombre, '(sin dato)') AS categoria, count(*) AS total "
                            "FROM interacciones i" + joins + " WHERE " + where + " GROUP BY 1 ORDER BY total DESC, categoria", args)
    kinds = db.fetch_all("SELECT COALESCE(tp.nombre, '(sin dato)') AS categoria, count(*) AS total "
                         "FROM interacciones i" + joins + " WHERE " + where + " GROUP BY 1 ORDER BY total DESC, categoria", args)
    hours = db.fetch_all("SELECT EXTRACT(ISODOW FROM i.fecha_hora AT TIME ZONE 'UTC')::int AS dia, "
                         "EXTRACT(HOUR FROM i.fecha_hora AT TIME ZONE 'UTC')::int AS hora, count(*) AS total "
                         "FROM interacciones i" + joins + " WHERE " + where + " GROUP BY 1, 2", args)
    daily_map = {str(row["fecha"]): row["total"] for row in daily}
    days = [{"fecha": (inicio + timedelta(days=d)).isoformat(),
             "total": daily_map.get((inicio + timedelta(days=d)).isoformat(), 0)}
            for d in range((fin - inicio).days)]
    weeks = {}
    for row in days:
        day = date.fromisoformat(row["fecha"])
        key = (day - timedelta(days=day.weekday())).isoformat()
        weeks[key] = weeks.get(key, 0) + row["total"]
    hour_map = {(row["dia"], row["hora"]): row["total"] for row in hours}
    heatmap = [{"dia": d, "hora": h, "total": hour_map.get((d, h), 0)}
               for d in range(1, 8) for h in range(24)]
    for groups in (channels, kinds):
        for row in groups:
            row["porcentaje"] = round(100 * row["total"] / stats["interacciones"], 1) if stats["interacciones"] else 0
    return {"meta": meta, "kpis": stats, "diario": days,
            "semanal": [{"semana": key, "total": value} for key, value in sorted(weeks.items())],
            "canales": channels, "tipos": kinds, "horarios": heatmap}


@router.get("/conversaciones")
def conversaciones(desde: date = Query(None), hasta_exclusivo: date = Query(None),
                   canal: str = Query(None, max_length=100),
                   tema: str = Query(None, max_length=100),
                   sentimiento: str = Query(None)):
    inicio, fin, meta = _ventana(desde, hasta_exclusivo)
    where, args = _filtros(inicio, fin, canal, tema, sentimiento)
    source = " FROM interacciones i" + _JOINS_INTERACCIONES + " WHERE " + where
    topics = db.fetch_all("SELECT COALESCE(tm.nombre, '(sin dato)') AS tema, count(*) AS total, "
                          "count(*) FILTER (WHERE i.sentimiento < -0.15) AS negativas" + source +
                          " GROUP BY 1 ORDER BY total DESC, tema", args)
    counts = db.fetch_all("SELECT " + _SENTIMIENTO_SQL + " AS categoria, count(*) AS total" + source +
                          " GROUP BY 1 ORDER BY categoria", args)
    by_category = {row["categoria"]: row["total"] for row in counts}
    sentiments = [{"categoria": category, "total": by_category.get(category, 0)}
                  for category in ("positivo", "neutral", "negativo", "sin_valoracion")]
    return {"meta": meta, "temas": topics, "sentimientos": sentiments,
            "total": sum(row["total"] for row in sentiments)}


@router.get("/eventos")
def eventos(interes: str = Query(None, max_length=100),
            plataforma: str = Query(None, max_length=100),
            asistencia: str = Query(None),
            desde: date = Query(None), hasta_exclusivo: date = Query(None)):
    if asistencia and asistencia not in ("ninguno", "pocos", "varios", "muchos"):
        raise HTTPException(status_code=400, detail="Tramo de asistencia no válido")
    joins = " LEFT JOIN intereses it ON it.id = u.id_interes LEFT JOIN plataformas pl ON pl.id = u.id_plataforma"
    filters, args = [], []
    if interes:
        filters.append("it.nombre = %s")
        args.append(interes)
    if plataforma:
        filters.append("pl.nombre = %s")
        args.append(plataforma)
    tramos = {"ninguno": "u.eventos_asistidos = 0",
              "pocos": "u.eventos_asistidos BETWEEN 1 AND 2",
              "varios": "u.eventos_asistidos BETWEEN 3 AND 5",
              "muchos": "u.eventos_asistidos >= 6"}
    if asistencia:
        filters.append(tramos[asistencia])
    where = " WHERE " + " AND ".join(filters) if filters else ""
    source = " FROM usuarios u" + joins + where
    args = tuple(args)
    by_interest = db.fetch_all("SELECT COALESCE(it.nombre, '(sin dato)') AS interes, count(*) AS usuarios, "
                               "count(*) FILTER (WHERE u.eventos_asistidos > 0) AS con_asistencia, "
                               "COALESCE(sum(u.eventos_asistidos), 0) AS asistencias" + source +
                               " GROUP BY 1 ORDER BY usuarios DESC, interes", args)
    for row in by_interest:
        row["porcentaje_con_asistencia"] = round(100 * row["con_asistencia"] / row["usuarios"], 1) if row["usuarios"] else 0
    by_platform = db.fetch_all("SELECT COALESCE(pl.nombre, '(sin dato)') AS plataforma, count(*) AS usuarios" +
                               source + " GROUP BY 1 ORDER BY usuarios DESC, plataforma", args)
    attendance = db.fetch_one("SELECT count(*) AS usuarios, COALESCE(sum(u.eventos_asistidos), 0) AS asistencias, "
                              "count(*) FILTER (WHERE u.eventos_asistidos > 0) AS con_asistencia, "
                              "count(*) FILTER (WHERE u.consentimiento_datos IS NOT TRUE) AS sin_consentimiento, "
                              "count(*) FILTER (WHERE " + tramos["ninguno"] + ") AS ninguno, "
                              "count(*) FILTER (WHERE " + tramos["pocos"] + ") AS pocos, "
                              "count(*) FILTER (WHERE " + tramos["varios"] + ") AS varios, "
                              "count(*) FILTER (WHERE " + tramos["muchos"] + ") AS muchos, "
                              "count(*) FILTER (WHERE u.eventos_asistidos IS NULL) AS sin_dato" + source, args)
    region = db.fetch_all("SELECT COALESCE(p.nombre, '(sin dato)') AS pais, count(*) AS usuarios "
                          "FROM usuarios u JOIN ubicacion_usuario lu ON lu.id_usuario = u.id_usuario "
                          "LEFT JOIN paises p ON p.id = lu.id_pais" + joins +
                          (where + " AND " if where else " WHERE ") + "u.consentimiento_datos = TRUE "
                          "GROUP BY 1 ORDER BY usuarios DESC, pais", args)
    inicio, fin, meta = _ventana(desde, hasta_exclusivo)
    activity_source = (" FROM interacciones i LEFT JOIN usuarios u ON u.id_usuario = i.id_usuario" +
                       joins + " LEFT JOIN temas tm ON tm.id = i.id_tema" +
                       " LEFT JOIN tipos_interaccion tp ON tp.id = i.id_tipo")
    activity_where = (" WHERE i.fecha_hora >= (%s::date::timestamp AT TIME ZONE 'UTC') "
                      "AND i.fecha_hora < (%s::date::timestamp AT TIME ZONE 'UTC') "
                      "AND (tm.nombre = 'eventos_convenciones' OR tp.nombre = 'rsvp_evento')")
    if filters:
        activity_where += " AND " + " AND ".join(filters)
    activity = db.fetch_all(
        "SELECT (i.fecha_hora AT TIME ZONE 'UTC')::date AS fecha, "
        "count(*) FILTER (WHERE tm.nombre = 'eventos_convenciones') AS conversaciones, "
        "count(*) FILTER (WHERE tp.nombre = 'rsvp_evento') AS rsvp" +
        activity_source + activity_where + " GROUP BY 1 ORDER BY 1",
        (inicio, fin) + args,
    )
    by_day = {str(row["fecha"]): row for row in activity}
    activity_daily = [{"fecha": (inicio + timedelta(days=day)).isoformat(),
                       "conversaciones": by_day.get((inicio + timedelta(days=day)).isoformat(), {}).get("conversaciones", 0),
                       "rsvp": by_day.get((inicio + timedelta(days=day)).isoformat(), {}).get("rsvp", 0)}
                      for day in range((fin - inicio).days)]
    return {"por_interes": by_interest, "por_plataforma": by_platform,
            "asistencia": attendance, "region_autorizada": region,
            "actividad_eventos": {"meta": meta, "diario": activity_daily,
                                  "nota": "RSVP es un tipo de interacción; no confirma asistencia."}}
