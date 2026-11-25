# -*- coding: utf-8 -*-
"""Crea (o actualiza) un usuario en la tabla usuarios_sistema.

La contrasena NUNCA se escribe en el codigo, en git, ni se imprime en pantalla:
se lee del archivo cuya ruta se pasa en la variable de entorno DOCENTE_PASS_FILE.
Se guarda SOLO su hash bcrypt (igual que el resto de usuarios del sistema).

Uso (desde la raiz del proyecto):
    # 1) Guarda la contrasena en un archivo temporal (una sola linea).
    # 2) Ejecuta, indicando la ruta de ese archivo:
    DOCENTE_PASS_FILE=ruta/clave.txt python scripts/crear_usuario_docente.py lizandro.reyes administrador
    # 3) Borra el archivo temporal.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from backend import db, security  # noqa: E402


def main() -> None:
    usuario = sys.argv[1] if len(sys.argv) > 1 else "lizandro.reyes"
    rol = sys.argv[2] if len(sys.argv) > 2 else "administrador"

    ruta = os.environ.get("DOCENTE_PASS_FILE")
    if not ruta or not os.path.isfile(ruta):
        raise SystemExit("Falta DOCENTE_PASS_FILE con la ruta del archivo de la contrasena.")
    with open(ruta, encoding="utf-8") as archivo:
        password = archivo.read().strip()
    if not password:
        raise SystemExit("El archivo de contrasena esta vacio.")

    hashed = security.hash_password(password)
    with db.connection() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT id FROM usuarios_sistema WHERE usuario = %s", (usuario,))
            existe = cur.fetchone()
            if existe:
                cur.execute(
                    "UPDATE usuarios_sistema SET password_hash = %s, rol = %s WHERE usuario = %s",
                    (hashed, rol, usuario),
                )
                accion = "actualizado"
            else:
                # id explicito (MAX+1) por si la secuencia no esta avanzada.
                cur.execute(
                    "INSERT INTO usuarios_sistema (id, usuario, password_hash, rol) "
                    "VALUES ((SELECT COALESCE(MAX(id), 0) + 1 FROM usuarios_sistema), %s, %s, %s)",
                    (usuario, hashed, rol),
                )
                accion = "creado"
            cur.execute("SELECT password_hash FROM usuarios_sistema WHERE usuario = %s", (usuario,))
            almacenado = cur.fetchone()[0]
        conn.commit()

    verificado = security.verify_password(password, almacenado)
    print(f"OK: usuario '{usuario}' (rol {rol}) {accion}. Login verificado: {verificado}")


if __name__ == "__main__":
    main()
