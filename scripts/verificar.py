# -*- coding: utf-8 -*-
"""Verifica la carga en YugabyteDB (nube): tablas, conteos y prueba de privacidad.
Lee la conexion del archivo .env; no pide contrasena en pantalla."""
import os, psycopg2

def cargar_env():
    ruta = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env")
    if os.path.exists(ruta):
        for l in open(ruta, encoding="utf-8"):
            l = l.strip()
            if l and not l.startswith("#") and "=" in l:
                k, v = l.split("=", 1); os.environ.setdefault(k.strip(), v.strip())

cargar_env()
cfg = {"host": os.environ["YB_HOST"], "port": os.environ.get("YB_PORT", "5433"),
       "dbname": os.environ.get("YB_DB", "yugabyte"), "user": os.environ.get("YB_USER", "admin"),
       "password": os.environ["YB_PASSWORD"], "sslmode": os.environ.get("YB_SSLMODE", "require")}
conn = psycopg2.connect(**cfg); cur = conn.cursor()

print("Conectado a YugabyteDB (NUBE):", cfg["host"])
print("Base de datos:", cfg["dbname"], "| usuario:", cfg["user"])
print()
print("== TABLAS Y CONTEO DE REGISTROS ==")
cur.execute("SELECT table_name FROM information_schema.tables "
            "WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY table_name")
for (t,) in cur.fetchall():
    cur.execute("SELECT count(*) FROM " + t)
    print("  %-26s %6d filas" % (t, cur.fetchone()[0]))

print()
print("== PRUEBA DE PRIVACIDAD (usuarios sin consentimiento con ubicacion) ==")
cur.execute("""SELECT count(*) FROM usuarios u
               LEFT JOIN ubicacion_usuario lu ON lu.id_usuario = u.id_usuario
               WHERE u.consentimiento_datos = false AND lu.id_usuario IS NOT NULL;""")
print("  Fugas de geografia:", cur.fetchone()[0], " (esperado: 0  -> CORRECTO)")

cur.close(); conn.close()
print()
print("Verificacion completa contra la base en la nube.")
