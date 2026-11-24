# -*- coding: utf-8 -*-
"""Fase 5 - Tiempo real con WebSocket.
El canal /ws/metricas exige token (se pasa por query porque el navegador no puede
mandar encabezados en un WebSocket). Envia SOLO datos REALES: los KPIs de la base,
y los vuelve a enviar cada 'intervalo' segundos para que el tablero se mantenga
actualizado en vivo. No hay nada simulado."""
import asyncio

from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect
from fastapi.encoders import jsonable_encoder

from . import dashboard
from .. import security

router = APIRouter(tags=["Tiempo real"])


@router.websocket("/ws/metricas")
async def ws_metricas(
    websocket: WebSocket,
    token: str = Query(default=None, description="Token JWT obtenido en /auth/login"),
    intervalo: float = Query(default=5.0, ge=1.0, le=60.0, description="Segundos entre actualizaciones"),
):
    # 1) Autenticacion: sin token valido, se rechaza la conexion.
    usuario = security.usuario_de_token(token)
    if not usuario:
        await websocket.close(code=1008)  # 1008 = violacion de politica (no autorizado)
        return

    await websocket.accept()
    try:
        # 2) KPIs REALES de la base, repetidos cada 'intervalo' segundos (datos en vivo).
        while True:
            kpis = await asyncio.to_thread(dashboard.kpis)
            # jsonable_encoder deja los Decimal en formato JSON-safe.
            await websocket.send_json(jsonable_encoder({"tipo": "kpis", "datos": kpis}))
            await asyncio.sleep(intervalo)
    except WebSocketDisconnect:
        return
