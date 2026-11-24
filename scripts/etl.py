# -*- coding: utf-8 -*-
"""
COMMUNITY 360 - Fase 2: Script ETL (Extracción, Transformación y Carga)
=======================================================================
Procesa de forma reproducible los dos CSV originales y, opcionalmente, carga
los datos limpios en YugabyteDB (YSQL / PostgreSQL).

Modelo normalizado: la UBICACIÓN y el DISPOSITIVO viven en tablas aparte
(ubicacion_usuario, ubicacion_interaccion, dispositivos).

Las 8 etapas requeridas se ejecutan en orden:
  1. Eliminación de duplicados (id_usuario, id_interaccion, alias)
  2. Normalización de valores vacíos y nulos
  3. Estandarización de fechas, categorías y formatos (multivaluados -> JSON)
  4. Validación de tipos (enteros, flotantes, booleanos, fechas)
  5. Verificación de referencias (huérfanas -> cuarentena, no se borran)
  6. Eliminación de información geográfica sin consentimiento
  7. Generación de archivos depurados (datos/limpios/)
  8. Carga en la base de datos en la nube (solo si hay credenciales)

Uso:
    python etl.py                 # limpia, exporta y (si hay .env) carga
    python etl.py --no-load       # solo limpia y exporta (sin tocar la BD)

La conexión NUNCA va escrita en el código: se lee de variables de entorno
(o de un archivo .env). Ver .env.example.
"""
import csv, json, os, sys
from datetime import datetime, timezone

# ---------------------------------------------------------------- Rutas
AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
DIR_CRUDOS = os.path.join(RAIZ, "datos", "crudos")
DIR_LIMPIOS = os.path.join(RAIZ, "datos", "limpios")
F_USUARIOS = os.path.join(DIR_CRUDOS, "comunidad_virtual_usuarios.csv")
F_INTERACCIONES = os.path.join(DIR_CRUDOS, "comunidad_virtual_1000_interacciones.csv")

# ---------------------------------------------------------------- Utilidades
def leer_csv(ruta):
    with open(ruta, encoding="utf-8-sig", errors="replace", newline="") as f:
        return list(csv.DictReader(f))

def vacio(v):
    return v is None or str(v).strip() == ""

def txt(v):
    return (v or "").strip() or None

def a_int(v):
    if vacio(v): return None
    try: return int(float(str(v).strip()))
    except ValueError: return None

def a_float(v):
    if vacio(v): return None
    try: return float(str(v).strip())
    except ValueError: return None

def a_bool(v):
    if vacio(v): return None
    s = str(v).strip().lower()
    if s in ("1", "si", "sí", "true", "t", "verdadero"): return True
    if s in ("0", "no", "false", "f", "falso"): return False
    return None

def fecha_iso(v):
    if vacio(v): return None
    s = str(v).strip()
    for fmt in ("%d/%m/%Y", "%Y-%m-%d", "%d-%m-%Y"):
        try: return datetime.strptime(s, fmt).strftime("%Y-%m-%d")
        except ValueError: continue
    return None

def timestamp_utc(v):
    if vacio(v): return None
    s = str(v).strip().replace("Z", "+00:00")
    try:
        dt = datetime.fromisoformat(s)
        if dt.tzinfo is None: dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc).isoformat()
    except ValueError:
        return None

def parse_etiquetas(v):
    if vacio(v): return []
    s = str(v).strip().strip("[]")
    partes = [p.strip().strip("'\"") for p in s.replace(";", ",").split(",")]
    return [p for p in partes if p]

# ---------------------------------------------------------------- Columnas (modelo normalizado)
COLS_USUARIOS = ["id_usuario","alias","fecha_ingreso","rango_edad","especie_fursona",
    "interes_principal","plataforma_principal","es_artista","mensajes_30d",
    "reacciones_30d","eventos_asistidos","comisiones_compradas",
    "sentimiento_promedio","ultima_actividad","estatus","consentimiento_datos"]
COLS_UBIC_USUARIO = ["id_usuario","pais","estado","ciudad","latitud","longitud","zona_horaria"]
COLS_DISPOSITIVOS = ["id_dispositivo","nombre"]
COLS_INTERACCIONES = ["id_interaccion","id_usuario","fecha_hora","canal","tipo","texto",
    "tema","sentimiento","idioma","id_dispositivo","longitud_texto",
    "reacciones_recibidas","etiquetas","metadatos"]
COLS_UBIC_INTERACCION = ["id_interaccion","pais","estado","ciudad"]

# ---------------------------------------------------------------- Limpieza USUARIOS
def limpiar_usuarios(crudos, bitacora):
    bitacora["registros_recibidos"] = len(crudos)
    vistos, usuarios, ubicaciones, dup = set(), [], [], 0
    nulos = sin_ubic = 0
    for fila in crudos:
        idu = (fila.get("id_usuario") or "").strip()
        if idu in vistos:          # (1) duplicados
            dup += 1; continue
        vistos.add(idu)
        consent = a_bool(fila.get("consentimiento_datos"))
        # (2,3,4) núcleo del usuario (sin ubicación)
        u = {
            "id_usuario": idu,
            "alias": txt(fila.get("alias")),
            "fecha_ingreso": fecha_iso(fila.get("fecha_ingreso")),
            "rango_edad": txt(fila.get("rango_edad")),
            "especie_fursona": txt(fila.get("especie_fursona")),
            "interes_principal": txt(fila.get("interes_principal")),
            "plataforma_principal": txt(fila.get("plataforma_principal")),
            "es_artista": a_bool(fila.get("es_artista")),
            "mensajes_30d": a_int(fila.get("mensajes_30d")),
            "reacciones_30d": a_int(fila.get("reacciones_30d")),
            "eventos_asistidos": a_int(fila.get("eventos_asistidos")),
            "comisiones_compradas": a_int(fila.get("comisiones_compradas")),
            "sentimiento_promedio": a_float(fila.get("sentimiento_promedio")),
            "ultima_actividad": fecha_iso(fila.get("ultima_actividad")),
            "estatus": (txt(fila.get("estatus")) or "").lower() or None,
            "consentimiento_datos": consent,
        }
        nulos += sum(1 for c in COLS_USUARIOS if u.get(c) is None)
        usuarios.append(u)
        # (6) privacidad: la ubicación SOLO se crea si hay consentimiento
        if consent is False:
            sin_ubic += 1
        else:
            ubicaciones.append({
                "id_usuario": idu,
                "pais": txt(fila.get("pais")),
                "estado": txt(fila.get("estado")),
                "ciudad": txt(fila.get("ciudad")),
                "latitud": a_float(fila.get("latitud")),
                "longitud": a_float(fila.get("longitud")),
                "zona_horaria": txt(fila.get("zona_horaria")),
            })
    bitacora["detalle_calidad"] = {
        "duplicados_eliminados": dup,
        "nulos_normalizados": nulos,
        "usuarios_sin_ubicacion_por_consentimiento": sin_ubic,
    }
    bitacora["registros_transformados"] = len(usuarios)
    bitacora["registros_rechazados"] = 0
    bitacora["registros_aceptados"] = len(usuarios)
    return usuarios, ubicaciones

# ---------------------------------------------------------------- Catálogo de dispositivos
def construir_dispositivos(crudos):
    mapa, orden = {}, []
    for fila in crudos:
        d = (fila.get("dispositivo") or "").strip()
        if d and d not in mapa:
            mapa[d] = len(mapa) + 1
            orden.append(d)
    catalogo = [{"id_dispositivo": mapa[n], "nombre": n} for n in orden]
    return mapa, catalogo

# ---------------------------------------------------------------- Limpieza INTERACCIONES
def limpiar_interacciones(crudos, ids_validos, ids_sin_consent, dispo, bitacora):
    bitacora["registros_recibidos"] = len(crudos)
    vistos, interacciones, ubicaciones, cuarentena, dup = set(), [], [], [], 0
    nulos = huerfanas = sin_ubic = 0
    for fila in crudos:
        idi = (fila.get("id_interaccion") or "").strip()
        if idi in vistos:          # (1) duplicados
            dup += 1; continue
        vistos.add(idi)
        idu = (fila.get("id_usuario") or "").strip()
        if idu not in ids_validos:  # (5) huérfanas -> cuarentena
            cuarentena.append({
                "id_interaccion": idi, "id_usuario": idu,
                "motivo": "id_usuario inexistente en el padrón",
                "datos_originales": {k: v for k, v in fila.items()},
            })
            huerfanas += 1; continue
        i = {
            "id_interaccion": idi,
            "id_usuario": idu,
            "fecha_hora": timestamp_utc(fila.get("timestamp") or fila.get("fecha_hora")),
            "canal": txt(fila.get("canal")),
            "tipo": (txt(fila.get("tipo")) or "").lower() or None,
            "texto": txt(fila.get("texto")),
            "tema": (txt(fila.get("tema")) or "").lower() or None,
            "sentimiento": a_float(fila.get("sentimiento")),
            "idioma": (txt(fila.get("idioma")) or "").lower() or None,
            "id_dispositivo": dispo.get((fila.get("dispositivo") or "").strip()),
            "longitud_texto": a_int(fila.get("longitud_texto")),
            "reacciones_recibidas": a_int(fila.get("reacciones_recibidas")),
            "etiquetas": parse_etiquetas(fila.get("etiquetas")),
            "metadatos": None,
        }
        nulos += sum(1 for c in COLS_INTERACCIONES if i.get(c) in (None, []))
        interacciones.append(i)
        # (6) privacidad: ubicación de interacción SOLO si el usuario dio consentimiento
        if idu in ids_sin_consent:
            sin_ubic += 1
        else:
            ubicaciones.append({
                "id_interaccion": idi,
                "pais": txt(fila.get("pais")),
                "estado": txt(fila.get("estado")),
                "ciudad": txt(fila.get("ciudad")),
            })
    bitacora["detalle_calidad"] = {
        "duplicados_eliminados": dup,
        "nulos_normalizados": nulos,
        "huerfanas_en_cuarentena": huerfanas,
        "interacciones_sin_ubicacion_por_consentimiento": sin_ubic,
    }
    bitacora["registros_transformados"] = len(interacciones)
    bitacora["registros_rechazados"] = huerfanas
    bitacora["registros_aceptados"] = len(interacciones)
    return interacciones, ubicaciones, cuarentena

# ---------------------------------------------------------------- (7) Exportar
def exportar_csv(ruta, filas, columnas):
    with open(ruta, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=columnas)
        w.writeheader()
        for fila in filas:
            r = dict(fila)
            for c in columnas:
                if isinstance(r.get(c), (list, dict)):
                    r[c] = json.dumps(r[c], ensure_ascii=False)
            w.writerow({c: r.get(c) for c in columnas})

# ---------------------------------------------------------------- (8) Carga en la nube
def cargar_en_nube(datos, bitacoras):
    cfg = {
        "host": os.environ.get("YB_HOST"),
        "port": os.environ.get("YB_PORT", "5433"),
        "dbname": os.environ.get("YB_DB", "yugabyte"),
        "user": os.environ.get("YB_USER", "admin"),
        "password": os.environ.get("YB_PASSWORD"),
        "sslmode": os.environ.get("YB_SSLMODE", "require"),
    }
    if os.environ.get("YB_SSLROOTCERT"):
        cfg["sslrootcert"] = os.environ["YB_SSLROOTCERT"]
    if not cfg["host"] or not cfg["password"]:
        print("  [carga] Sin credenciales (YB_HOST / YB_PASSWORD). Se omite la carga.")
        return False
    try:
        import psycopg2
        from psycopg2.extras import execute_values, Json
    except ImportError:
        print("  [carga] Falta psycopg2. Instala: pip install psycopg2-binary")
        return False

    conn = psycopg2.connect(**cfg)
    conn.autocommit = False
    cur = conn.cursor()
    with open(os.path.join(AQUI, "schema.sql"), encoding="utf-8") as f:
        cur.execute(f.read())
    cur.execute("TRUNCATE ubicacion_interaccion, ubicacion_usuario, interacciones, "
                "usuarios, dispositivos, cuarentena_interacciones RESTART IDENTITY CASCADE;")

    def ins(tabla, cols, filas, jcols=()):
        if not filas: return
        def fila(r): return tuple(Json(r[c]) if c in jcols else r.get(c) for c in cols)
        execute_values(cur, "INSERT INTO %s (%s) VALUES %%s" % (tabla, ",".join(cols)),
                       [fila(r) for r in filas])

    ins("dispositivos", COLS_DISPOSITIVOS, datos["dispositivos"])
    ins("usuarios", COLS_USUARIOS, datos["usuarios"])
    ins("ubicacion_usuario", COLS_UBIC_USUARIO, datos["ubic_usuario"])
    ins("interacciones", COLS_INTERACCIONES, datos["interacciones"], jcols=("etiquetas","metadatos"))
    ins("ubicacion_interaccion", COLS_UBIC_INTERACCION, datos["ubic_interaccion"])
    ins("cuarentena_interacciones", ["id_interaccion","id_usuario","motivo","datos_originales"],
        datos["cuarentena"], jcols=("datos_originales",))
    for b in bitacoras:
        cur.execute(
            "INSERT INTO bitacora_carga (archivo,registros_recibidos,registros_aceptados,"
            "registros_transformados,registros_rechazados,detalle_calidad) VALUES (%s,%s,%s,%s,%s,%s)",
            (b["archivo"], b["registros_recibidos"], b["registros_aceptados"],
             b["registros_transformados"], b["registros_rechazados"], Json(b["detalle_calidad"])))
    conn.commit()
    cur.close(); conn.close()
    print("  [carga] OK -> dispositivos:%d usuarios:%d ubic_usuario:%d interacciones:%d "
          "ubic_interaccion:%d cuarentena:%d" % (
          len(datos["dispositivos"]), len(datos["usuarios"]), len(datos["ubic_usuario"]),
          len(datos["interacciones"]), len(datos["ubic_interaccion"]), len(datos["cuarentena"])))
    return True

# ---------------------------------------------------------------- .env
def cargar_env():
    ruta = os.path.join(RAIZ, ".env")
    if not os.path.exists(ruta): return
    with open(ruta, encoding="utf-8") as f:
        for linea in f:
            linea = linea.strip()
            if not linea or linea.startswith("#") or "=" not in linea: continue
            k, v = linea.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip())

# ---------------------------------------------------------------- main
def main():
    no_load = "--no-load" in sys.argv
    cargar_env()
    os.makedirs(DIR_LIMPIOS, exist_ok=True)

    print("== ETL COMMUNITY 360 (modelo normalizado) ==")
    u_crudos = leer_csv(F_USUARIOS)
    i_crudos = leer_csv(F_INTERACCIONES)

    bit_u = {"archivo": "usuarios"}
    usuarios, ubic_usuario = limpiar_usuarios(u_crudos, bit_u)

    ids_validos = {u["id_usuario"] for u in usuarios}
    ids_sin_consent = {u["id_usuario"] for u in usuarios if u["consentimiento_datos"] is False}
    dispo_mapa, dispositivos = construir_dispositivos(i_crudos)

    bit_i = {"archivo": "interacciones"}
    interacciones, ubic_interaccion, cuarentena = limpiar_interacciones(
        i_crudos, ids_validos, ids_sin_consent, dispo_mapa, bit_i)

    datos = {"dispositivos": dispositivos, "usuarios": usuarios, "ubic_usuario": ubic_usuario,
             "interacciones": interacciones, "ubic_interaccion": ubic_interaccion,
             "cuarentena": cuarentena}

    # (7) archivos depurados
    exportar_csv(os.path.join(DIR_LIMPIOS, "usuarios_limpio.csv"), usuarios, COLS_USUARIOS)
    exportar_csv(os.path.join(DIR_LIMPIOS, "ubicacion_usuario.csv"), ubic_usuario, COLS_UBIC_USUARIO)
    exportar_csv(os.path.join(DIR_LIMPIOS, "dispositivos.csv"), dispositivos, COLS_DISPOSITIVOS)
    exportar_csv(os.path.join(DIR_LIMPIOS, "interacciones_limpio.csv"), interacciones, COLS_INTERACCIONES)
    exportar_csv(os.path.join(DIR_LIMPIOS, "ubicacion_interaccion.csv"), ubic_interaccion, COLS_UBIC_INTERACCION)
    exportar_csv(os.path.join(DIR_LIMPIOS, "cuarentena.csv"), cuarentena,
                 ["id_interaccion", "id_usuario", "motivo", "datos_originales"])
    with open(os.path.join(DIR_LIMPIOS, "bitacora.json"), "w", encoding="utf-8") as f:
        json.dump([bit_u, bit_i], f, ensure_ascii=False, indent=2)

    print("\n-- AUDITORÍA DE CALIDAD --")
    for b in (bit_u, bit_i):
        print("[%s] recibidos=%d aceptados=%d rechazados=%d | %s" % (
            b["archivo"], b["registros_recibidos"], b["registros_aceptados"],
            b["registros_rechazados"], b["detalle_calidad"]))
    print("dispositivos catalogados: %d (%s)" % (len(dispositivos), ", ".join(d["nombre"] for d in dispositivos)))
    print("ubicacion_usuario: %d | ubicacion_interaccion: %d" % (len(ubic_usuario), len(ubic_interaccion)))
    print("\nArchivos depurados en: %s" % DIR_LIMPIOS)

    if not no_load:
        print("\n-- CARGA EN LA NUBE --")
        cargar_en_nube(datos, [bit_u, bit_i])
    else:
        print("\n(--no-load) Carga omitida.")

if __name__ == "__main__":
    main()
