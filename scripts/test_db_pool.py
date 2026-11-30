"""Comprueba reutilización y recuperación de conexiones sin tocar la BD real."""
import sys
from pathlib import Path
from queue import LifoQueue
from time import monotonic
from unittest.mock import patch

import psycopg2

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from backend import db


class Cursor:
    description = [("total",)]

    def __init__(self, connection):
        self.connection = connection

    def __enter__(self):
        return self

    def __exit__(self, *_):
        return False

    def execute(self, sql, params=()):
        if sql == "SELECT 1" and self.connection.fail_ping:
            raise psycopg2.OperationalError("conexión inactiva cerrada")
        self.connection.queries.append(sql)

    def fetchone(self):
        return (207,)


class Connection:
    def __init__(self):
        self.closed = 0
        self.queries = []
        self.rollbacks = 0
        self.fail_ping = False

    def cursor(self):
        return Cursor(self)

    def rollback(self):
        self.rollbacks += 1

    def close(self):
        self.closed = 1


created = []


def new_connection(**_):
    conn = Connection()
    created.append(conn)
    return conn


with patch.object(db, "_idle_connections", LifoQueue(maxsize=8)), patch.object(db.psycopg2, "connect", side_effect=new_connection):
    assert db.fetch_one("SELECT count(*) AS total FROM interacciones") == {"total": 207}
    assert db.fetch_one("SELECT count(*) AS total FROM interacciones") == {"total": 207}
    assert len(created) == 1, "La segunda lectura debe reutilizar la conexión"
    assert created[0].rollbacks == 2, "Cada uso debe devolver una transacción limpia"

    created[0].close()
    assert db.fetch_one("SELECT count(*) AS total FROM interacciones") == {"total": 207}
    assert len(created) == 2, "Una conexión cerrada debe reemplazarse"

    db._idle_connections.get_nowait()
    db._idle_connections.put_nowait((created[1], monotonic() - 31))
    assert db.fetch_one("SELECT count(*) AS total FROM interacciones") == {"total": 207}
    assert "SELECT 1" in created[1].queries, "Una conexión ociosa debe validarse"

    db._idle_connections.get_nowait()
    created[1].fail_ping = True
    db._idle_connections.put_nowait((created[1], monotonic() - 31))
    assert db.fetch_one("SELECT count(*) AS total FROM interacciones") == {"total": 207}
    assert created[1].closed and len(created) == 3, "Una validación fallida debe reemplazar la conexión"

print("PASS db pool: reuse, rollback, closed connection, idle validation and recovery")
