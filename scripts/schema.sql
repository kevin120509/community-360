-- COMMUNITY 360 - Esquema de base de datos (YugabyteDB / YSQL - compatible PostgreSQL)
-- Modelo normalizado: la ubicación y el dispositivo viven en tablas aparte.
-- Ejecutado por el ETL antes de la carga. Idempotente.

-- 1) Padrón de usuarios (sin datos de ubicación)
CREATE TABLE IF NOT EXISTS intereses (id SERIAL PRIMARY KEY, nombre VARCHAR UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS plataformas (id SERIAL PRIMARY KEY, nombre VARCHAR UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS especies (id SERIAL PRIMARY KEY, nombre VARCHAR UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS rangos_edad (id SERIAL PRIMARY KEY, nombre VARCHAR UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS estatus_usuario (id SERIAL PRIMARY KEY, nombre VARCHAR UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS canales (id SERIAL PRIMARY KEY, nombre VARCHAR UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS tipos_interaccion (id SERIAL PRIMARY KEY, nombre VARCHAR UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS temas (id SERIAL PRIMARY KEY, nombre VARCHAR UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS idiomas (id SERIAL PRIMARY KEY, nombre VARCHAR UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS paises (id SERIAL PRIMARY KEY, nombre VARCHAR UNIQUE NOT NULL);

CREATE TABLE IF NOT EXISTS usuarios (
    id_usuario            VARCHAR PRIMARY KEY,
    alias                 VARCHAR NOT NULL,
    fecha_ingreso         DATE,
    id_rango_edad         INTEGER REFERENCES rangos_edad(id),
    id_especie            INTEGER REFERENCES especies(id),
    id_interes            INTEGER REFERENCES intereses(id),
    id_plataforma         INTEGER REFERENCES plataformas(id),
    es_artista            BOOLEAN,
    mensajes_30d          INTEGER,
    reacciones_30d        INTEGER,
    eventos_asistidos     INTEGER,
    comisiones_compradas  INTEGER,
    sentimiento_promedio  NUMERIC,
    ultima_actividad      DATE,
    id_estatus            INTEGER REFERENCES estatus_usuario(id),
    consentimiento_datos  BOOLEAN
);

-- 2) Catálogo de dispositivos
CREATE TABLE IF NOT EXISTS dispositivos (
    id_dispositivo  BIGSERIAL PRIMARY KEY,
    nombre          VARCHAR UNIQUE NOT NULL
);

-- 3) Ubicación del usuario (1 a 1). Solo existe para quien dio consentimiento.
CREATE TABLE IF NOT EXISTS ubicacion_usuario (
    id_usuario    VARCHAR PRIMARY KEY REFERENCES usuarios(id_usuario),
    id_pais       INTEGER REFERENCES paises(id),
    estado        VARCHAR,
    ciudad        VARCHAR,
    latitud       NUMERIC,
    longitud      NUMERIC,
    zona_horaria  VARCHAR
);

-- 4) Interacciones (sin ubicación; el dispositivo es una referencia)
CREATE TABLE IF NOT EXISTS interacciones (
    id_interaccion        VARCHAR PRIMARY KEY,
    id_usuario            VARCHAR REFERENCES usuarios(id_usuario),
    fecha_hora            TIMESTAMPTZ,
    id_canal              INTEGER REFERENCES canales(id),
    id_tipo               INTEGER REFERENCES tipos_interaccion(id),
    texto                 TEXT,
    id_tema               INTEGER REFERENCES temas(id),
    sentimiento           NUMERIC,
    id_idioma             INTEGER REFERENCES idiomas(id),
    id_dispositivo        BIGINT REFERENCES dispositivos(id_dispositivo),
    longitud_texto        INTEGER,
    reacciones_recibidas  INTEGER,
    etiquetas             JSONB,
    metadatos             JSONB
);

-- 5) Ubicación de la interacción (1 a 1). Solo para interacciones de usuarios con consentimiento.
CREATE TABLE IF NOT EXISTS ubicacion_interaccion (
    id_interaccion  VARCHAR PRIMARY KEY REFERENCES interacciones(id_interaccion),
    id_pais         INTEGER REFERENCES paises(id),
    estado          VARCHAR,
    ciudad          VARCHAR
);

-- 6) Cuarentena de interacciones huérfanas o rechazadas
CREATE TABLE IF NOT EXISTS cuarentena_interacciones (
    id_cuarentena     BIGSERIAL PRIMARY KEY,
    id_interaccion    VARCHAR,
    id_usuario        VARCHAR,
    motivo            VARCHAR,
    datos_originales  JSONB,
    fecha_rechazo     TIMESTAMPTZ DEFAULT now()
);

-- 7) Bitácora reproducible de cada carga
CREATE TABLE IF NOT EXISTS bitacora_carga (
    id_bitacora             BIGSERIAL PRIMARY KEY,
    archivo                 VARCHAR,
    registros_recibidos     INTEGER,
    registros_aceptados     INTEGER,
    registros_transformados INTEGER,
    registros_rechazados    INTEGER,
    detalle_calidad         JSONB,
    fecha_proceso           TIMESTAMPTZ DEFAULT now()
);

-- 8) Usuarios del sistema (login del dashboard)
CREATE TABLE IF NOT EXISTS usuarios_sistema (
    id             BIGSERIAL PRIMARY KEY,
    usuario        VARCHAR UNIQUE NOT NULL,
    password_hash  VARCHAR NOT NULL,
    rol            VARCHAR DEFAULT 'moderador',
    creado_en      TIMESTAMPTZ DEFAULT now()
);
