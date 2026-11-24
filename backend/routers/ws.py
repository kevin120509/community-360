# -*- coding: utf-8 -*-
"""Fase 5 - Tiempo real con WebSocket.
El canal /ws/metricas exige token (se pasa por query porque el navegador no puede
mandar encabezados en un WebSocket). Al conectar envia los KPIs REALES de la base,
y luego empuja 'eventos en vivo' SIMULADOS cada cierto intervalo para demostrar el
tiempo real (no modifican la base; sirven para que el tablero se actualice solo)."""
import asyncio
import datetime
import random

from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect
from fastapi.encoders import jsonable_encoder

from . import dashboard
from .. import security

router = APIRouter(tags=["Tiempo real"])

_DISPOSITIVOS = ["Android", "Web", "iOS", "Escritorio"]
_TEMAS = ["arte", "eventos", "comisiones", "general", "soporte", "musica"]
_CANALES = ["chat", "foro", "comentario", "mensaje_directo"]


def _ahora() -> str:
    return datetime.datetime.now(datetime.timezone.utc).isoformat()


@router.websocket("/ws/metricas")
async def ws_metricas(
    websocket: WebSocket,
    token: str = Query(default=None, description="Token JWT obtenido en /auth/login"),
    intervalo: float = Query(default=3.0, ge=0.5, le=30.0, description="Segundos entre eventos"),
):
    # 1) Autenticacion: sin token valido, se rechaza la conexion.
    usuario = security.usuario_de_token(token)
    if not usuario:
        await websocket.close(code=1008)  # 1008 = violacion de politica (no autorizado)
        return

    await websocket.accept()
    try:
        # 2) Primer mensaje: los KPIs reales de la base (sin bloquear el bucle de eventos).
        kpis = await asyncio.to_thread(dashboard.kpis)
        # send_json usa json crudo (no serializa Decimal); jsonable_encoder lo deja JSON-safe.
        await websocket.send_json(jsonable_encoder({"tipo": "kpis", "ts": _ahora(), "datos": kpis}))

        # 3) Luego, eventos de actividad en vivo (simulados) cada 'intervalo' segundos.
        contador = 0
        while True:
            await asyncio.sleep(intervalo)
            contador += 1
            await websocket.send_json(
                {
                    "tipo": "evento_vivo",
                    "simulado": True,
                    "ts": _ahora(),
                    "evento_num": contador,
                    "interaccion": {
                        "usuario": f"user_{random.randint(1, 1068):04d}",
                        "dispositivo": random.choice(_DISPOSITIVOS),
                        "canal": random.choice(_CANALES),
                        "tema": random.choice(_TEMAS),
                        "sentimiento": round(random.uniform(-1, 1), 3),
                    },
                }
            )
    except WebSocketDisconnect:
        return
