# -*- coding: utf-8 -*-
"""API de COMMUNITY 360 (Unidad III).
Arranque:  uvicorn backend.main:app --reload   (desde la raiz del proyecto)
Documentacion automatica:  http://127.0.0.1:8000/docs"""
import os

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import security
from .routers import auth, dashboard, dashboard_v2, datos

app = FastAPI(
    title="COMMUNITY 360 API",
    version="0.3.0",
    description="API del proyecto COMMUNITY 360. Fase 3: autenticacion segura (bcrypt + JWT).",
)

# Permite que el frontend de React (Vite) consuma la API.
# En desarrollo usa localhost; en producción se agrega el dominio público del
# frontend desplegado mediante la variable de entorno FRONTEND_ORIGIN
# (puede llevar varias direcciones separadas por comas).
_origenes = ["http://localhost:5173", "http://127.0.0.1:5173"]
_frontend = os.environ.get("FRONTEND_ORIGIN")
if _frontend:
    _origenes += [o.strip() for o in _frontend.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_origenes,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(datos.router)
app.include_router(dashboard.router)
app.include_router(dashboard_v2.router)


@app.get("/health", tags=["Sistema"])
def health():
    """Chequeo simple de que la API esta viva."""
    return {"status": "ok", "servicio": "community360-api"}


@app.get("/protegido/ejemplo", tags=["Sistema"])
def ejemplo(usuario=Depends(security.get_current_user)):
    """Ruta de ejemplo que SOLO responde con un token valido."""
    return {
        "mensaje": f"Hola {usuario['usuario']}, tu rol es {usuario['rol']}.",
        "nota": "Esta ruta exige token: sin el devuelve 401/403.",
    }
