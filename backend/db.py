# -*- coding: utf-8 -*-
"""Conexion a YugabyteDB (nube). Lee las credenciales del .env del proyecto.
NUNCA imprime la contrasena ni la expone."""
import os
from contextlib import contextmanager
from pathlib import Path
from queue import Empty, Full, LifoQueue
from threading import BoundedSemaphore
from time import monotonic, sleep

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


_POOL_SIZE = 8
_pool_slots = BoundedSemaphore(_POOL_SIZE)
_idle_connections = LifoQueue(maxsize=_POOL_SIZE)


def _connection_options() -> dict:
    return {
        "host": os.environ["YB_HOST"],
        "port": os.environ.get("YB_PORT", "5433"),
        "dbname": os.environ.get("YB_DB", "yugabyte"),
        "user": os.environ.get("YB_USER", "admin"),
        "password": os.environ["YB_PASSWORD"],
        "sslmode": os.environ.get("YB_SSLMODE", "require"),
        "connect_timeout": 10,
    }


def _new_connection():
    ultimo_error = None
    for intento in range(3):
        try:
            return psycopg2.connect(**_connection_options())
        except psycopg2.OperationalError as error:
            ultimo_error = error
            if intento < 2:
                sleep(0.8)
    raise ultimo_error


def get_connection():
    """Reutiliza una conexión o abre una nueva; valida las que llevan tiempo ociosas."""
    for _ in range(_POOL_SIZE):
        try:
            conn, released_at = _idle_connections.get_nowait()
        except Empty:
            return _new_connection()
        if conn.closed:
            continue
        if monotonic() - released_at < 30:
            return conn
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT 1")
            conn.rollback()
            return conn
        except (psycopg2.OperationalError, psycopg2.InterfaceError):
            conn.close()
    return _new_connection()


@contextmanager
def connection():
    """Presta una conexión por operación y la devuelve limpia a la reserva."""
    with _pool_slots:
        conn = get_connection()
        try:
            yield conn
        finally:
            if not conn.closed:
                try:
                    conn.rollback()
                except (psycopg2.OperationalError, psycopg2.InterfaceError):
                    conn.close()
            if not conn.closed:
                try:
                    _idle_connections.put_nowait((conn, monotonic()))
                except Full:
                    conn.close()


def fetch_all(sql: str, params=()):
    """Ejecuta una consulta y devuelve una lista de diccionarios (columna -> valor)."""
    for intento in range(2):
        try:
            with connection() as conn:
                with conn.cursor() as cur:
                    cur.execute(sql, params)
                    columnas = [c[0] for c in cur.description]
                    return [dict(zip(columnas, fila)) for fila in cur.fetchall()]
        except (psycopg2.OperationalError, psycopg2.InterfaceError):
            if intento:
                raise


def fetch_one(sql: str, params=()):
    """Ejecuta una consulta y devuelve un solo diccionario (o None)."""
    for intento in range(2):
        try:
            with connection() as conn:
                with conn.cursor() as cur:
                    cur.execute(sql, params)
                    fila = cur.fetchone()
                    if fila is None:
                        return None
                    columnas = [c[0] for c in cur.description]
                    return dict(zip(columnas, fila))
        except (psycopg2.OperationalError, psycopg2.InterfaceError):
            if intento:
                raise
