# -*- coding: utf-8 -*-
"""Modelos de datos (entrada/salida) que valida la API con Pydantic."""
from pydantic import BaseModel


class LoginRequest(BaseModel):
    usuario: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    rol: str


class UserInfo(BaseModel):
    usuario: str
    rol: str
