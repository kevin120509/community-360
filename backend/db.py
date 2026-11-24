# -*- coding: utf-8 -*-
"""Conexion a YugabyteDB (nube). Lee las credenciales del .env del proyecto.
NUNCA imprime la contrasena ni la expone."""
import os
from contextlib import contextmanager
from pathlib import Path

import psycopg2


def _cargar_env() -> None:
    """Carga el .env de la raiz del proyecto en os.environ (sin sobrescribir)."""
    ruta = Path(__file__).resolve().parent.parent / ".env"
    if ruta.exists():
        for linea in ruta.read_text(encoding="utf-8").splitlines():
            linea = linea.strip()
            if linea and not linea.startswith("#") and "=" in linea:
                clave, valor = linea.split("=", 1)
                os.environ.setdefault(clave.strip(), valor.strip())


# Se carga al importar el modulo, de modo que cualquier parte que use db ya tenga el entorno.
_cargar_env()


def get_connection():
    """Devuelve una conexion psycopg2 nueva a la base en la nube.
    El nivel gratuito de YugabyteDB a veces corta conexiones ociosas
    ('SSL error: unexpected eof'); por eso reintenta un par de veces."""
    import time

    ultimo_error = None
    for intento in range(3):
        try:
            return psycopg2.connect(
                host=os.environ["YB_HOST"],
                port=os.environ.get("YB_PORT", "5433"),
                dbname=os.environ.get("YB_DB", "yugabyte"),
                user=os.environ.get("YB_USER", "admin"),
                password=os.environ["YB_PASSWORD"],
                sslmode=os.environ.get("YB_SSLMODE", "require"),
                connect_timeout=10,
            )
        except psycopg2.OperationalError as e:
            ultimo_error = e
            if intento < 2:
                time.sleep(0.8)
    raise ultimo_error


@contextmanager
def connection():
    """Context manager que abre y SIEMPRE cierra la conexion."""
    conn = get_connection()
    try:
        yield conn
    finally:
        conn.close()


def fetch_all(sql: str, params=()):
    """Ejecuta una consulta y devuelve una lista de diccionarios (columna -> valor)."""
    with connection() as conn:
        with conn.cursor() as cur:
            cur.execute(sql, params)
            columnas = [c[0] for c in cur.description]
            return [dict(zip(columnas, fila)) for fila in cur.fetchall()]


def fetch_one(sql: str, params=()):
    """Ejecuta una consulta y devuelve un solo diccionario (o None)."""
    with connection() as conn:
        with conn.cursor() as cur:
            cur.execute(sql, params)
            fila = cur.fetchone()
            if fila is None:
                return None
            columnas = [c[0] for c in cur.description]
            return dict(zip(columnas, fila))
