# COMMUNITY 360 — Proyecto Unidad III

Sistema de análisis de datos de una comunidad virtual, con persistencia en la nube
(**YugabyteDB / YSQL**), API REST, WebSockets y un dashboard analítico.

## Estructura

```
Proyecto U3 Community 360/
├── datos/
│   ├── crudos/        CSV originales (usuarios e interacciones)
│   └── limpios/       salida del ETL (depurados, cuarentena y bitácora)
├── scripts/
│   ├── etl.py         script ETL de la Fase 2 (8 etapas)
│   ├── schema.sql     esquema de la base (5 tablas, con JSONB)
│   ├── community360.dbml   modelo para drawDB / dbdiagram.io
│   └── requirements.txt
├── .env.example       plantilla de conexión (cópiala a .env)
└── .gitignore
```

## Fase 2 — Ejecutar el ETL

1. (Opcional) Instala la dependencia para la carga:
   ```
   pip install -r scripts/requirements.txt
   ```
2. Prueba la limpieza **sin tocar la base** (genera los archivos depurados y la auditoría):
   ```
   python scripts/etl.py --no-load
   ```
3. Para cargar en la nube, copia `.env.example` a `.env`, pon tus datos de
   YugabyteDB Aeon y ejecuta:
   ```
   python scripts/etl.py
   ```

Las credenciales se leen de `.env` (o variables de entorno); **nunca** van escritas
en el código.

## Reglas clave del ETL

- Los registros **huérfanos** (interacción cuyo usuario no existe) van a
  `cuarentena_interacciones`, **no se borran**.
- A los usuarios con `consentimiento_datos = no` se les **elimina la información
  geográfica** (ciudad, estado, coordenadas), también en sus interacciones.
- Cada ejecución deja una **bitácora** (recibidos, aceptados, transformados, rechazados).
