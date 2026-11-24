# -*- coding: utf-8 -*-
"""Crea o actualiza el usuario administrador del dashboard en la tabla usuarios_sistema.
Lee ADMIN_USER y ADMIN_PASSWORD del .env. NO imprime la contrasena.
Uso:  python -m backend.seed_admin   (desde la raiz del proyecto)"""
import os

from backend import db, security


def main():
    usuario = os.environ.get("ADMIN_USER", "admin")
    password = os.environ.get("ADMIN_PASSWORD")
    if not password:
        raise SystemExit("Falta ADMIN_PASSWORD en el .env")

    hash_guardado = security.hash_password(password)

    with db.connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """INSERT INTO usuarios_sistema (usuario, password_hash, rol)
                   VALUES (%s, %s, 'administrador')
                   ON CONFLICT (usuario)
                   DO UPDATE SET password_hash = EXCLUDED.password_hash""",
                (usuario, hash_guardado),
            )
        conn.commit()

    print(f"Usuario '{usuario}' listo en usuarios_sistema (contrasena tomada del .env, no se muestra).")


if __name__ == "__main__":
    main()
