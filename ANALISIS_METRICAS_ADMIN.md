# Análisis de métricas para el rol administrador — Community 360 (P-01)

**Estado del análisis (2026-11-25):** análisis terminado. En ese momento era una recomendación y no autorizaba cambiar interfaz, API, consultas, esquema ni reglas. La propuesta de tablero fue aprobada e implementada posteriormente el 2026-11-26; ver el historial de `CLAUDE.md` y la reconciliación documental P-06, completada el 2026-11-27 en `PENDIENTES_COMMUNITY360.md`. Esta aprobación posterior no resuelve por sí sola las definiciones de negocio que aquí siguen marcadas como pendientes.

**Fecha:** 2026-11-25 · **Autor del análisis:** Claude (dirigido por Kevin).

## 1. Método y fuentes

- **Código revisado:** `backend/routers/dashboard.py` (endpoints y SQL), `backend/routers/datos.py` (filtros y JOINs), `frontend/src/App.tsx` (tarjetas y gráficas), `scripts/schema.sql` / `community360.dbml` (modelo).
- **Datos reales:** solo **consultas agregadas de lectura** contra YugabyteDB (conteos y promedios); no se leyeron identificadores, textos ni valores de `.env`.
- Se distingue: **[Confirmado]** (visto en código o consulta), **[Inferido]**, **[Recomendado]**, **[Pendiente de decisión]**.

## 2. Hallazgos de datos (consultas agregadas, 2026-11-25)

- **[Confirmado]** Interacciones válidas: **207**; todas con sentimiento (0 nulos).
- **[Confirmado]** Sentimiento: **156 positivas, 51 negativas, 0 neutrales**. Las negativas son **24.6 %** del total.
- **[Confirmado]** Promedio de sentimiento = **0.299** (igual ignorando nulos o tratándolos como 0, porque no hay nulos *hoy*). La diferencia de denominador entre la tarjeta (ignora nulos) y la gráfica de distribución (cuenta nulos como neutral) es un riesgo **latente**: no se nota ahora, pero reaparecería si entran interacciones sin sentimiento (los nuevos endpoints de escritura permiten `sentimiento = null`).
- **[Confirmado]** Fechas de interacción: del **2026-10-10 al 2026-11-08** (~30 días), 0 sin fecha → un KPI **por periodo (7/30 días)** es viable con los datos actuales.
- **[Confirmado]** Usuarios con ≥1 interacción: **136** de 1068 (12.7 %).
- **[Confirmado]** `estatus` de usuario poblado: **en_riesgo 421, activo 390, inactivo 257**. Mapea directo al objetivo del profe de *detectar usuarios en riesgo de abandono*.
- **[Confirmado]** `ultima_actividad` poblada (0 nulos), hasta 2026-11-09.
- **[Confirmado]** Campos pre-calculados del Excel: `mensajes_30d>0` en **787** usuarios, `reacciones_30d>0` en 787, `eventos_asistidos>0` en 249. **[Inferido]** son una foto fija del CSV, **no** se recalculan desde la tabla `interacciones`; por eso "activos por mensajes_30d" (787) y "activos por interacción real" (136) son números distintos y no deben mezclarse.

## 3. Matriz de métricas actuales

Leyenda decisión: **Conservar / Redefinir / Mover / Retirar**.

| Métrica actual (dónde) | Pregunta del admin | Fórmula / denominador hoy | Fuente | Periodo | Calidad / cobertura | Privacidad | Decisión | Prioridad |
|---|---|---|---|---|---|---|---|---|
| **Usuarios registrados** (Resumen) | ¿Qué tan grande es la comunidad? | `count(*) usuarios` | `usuarios` | Acumulado | OK (1068) | Agregado, sin riesgo | **Conservar** como contexto secundario | Media |
| **Interacciones** (Resumen y Tiempo real) | ¿Cuánta actividad hay? | `count(*) interacciones` | `interacciones` | Acumulado | OK (207) | Agregado | **Redefinir** a "interacciones del periodo" + tendencia; no duplicar entre Resumen y Tiempo real | Alta |
| **Dispositivos** (Resumen) | — | `count(*) dispositivos` (catálogo) | `dispositivos` | — | Engañosa: cuenta **opciones del catálogo** (4), no dispositivos activos | Agregado | **Mover/Retirar** de tarjetas; conservar solo el desglose "interacciones por dispositivo" | Alta |
| **Consentimiento %** (Resumen) | ¿Gobernamos bien los datos? | `usuarios con consentimiento / total usuarios` | `usuarios` | Acumulado | OK (84 %) | **Indicador de gobernanza**, no de engagement | **Mover** a panel de privacidad/calidad | Media |
| **Sentimiento promedio** (Resumen y Tiempo real) | ¿Cómo se siente la comunidad? | `avg(sentimiento)` (ignora nulos) | `interacciones` | Acumulado | 0.299; **esconde** 24.6 % negativas | Agregado | **Redefinir**: acompañar siempre de la distribución y unificar trato de nulos | Alta |
| **Interacciones por dispositivo** (Gráficas) | ¿Desde dónde participan? | `count(*) GROUP BY dispositivo` | `interacciones` | Acumulado | OK | Agregado | **Conservar** (segmentación) | Media |
| **Usuarios por país** (Gráficas) | ¿De dónde son? | `count(*) GROUP BY país` | `usuarios`+ubicación | Acumulado | Solo países con consentimiento; resto "(sin dato)" | Agregado, respeta consentimiento | **Conservar** | Baja |
| **Interacciones por fecha** (Gráficas) | ¿Sube o baja la actividad? | `count(*) GROUP BY día` | `interacciones` | Diario (~30 d) | OK | Agregado | **Conservar**; es la base de la tendencia del Resumen | Alta |
| **Distribución de sentimiento** (Gráficas) | ¿Cuántas negativas? | `FILTER` por buckets ±0.15 | `interacciones` | Acumulado | Neutral incluye nulos (hoy 0) | Agregado | **Conservar** y **subir** como señal de atención | Alta |
| **Interacciones por tema top 10** (Gráficas) | ¿Qué temas importan / preocupan? | `count(*) GROUP BY tema LIMIT 10` | `interacciones` | Acumulado | OK | Agregado | **Conservar**; cruzar con negativas | Media |
| **Usuarios por edad** (Gráficas) | ¿Quiénes son? | `count(*) GROUP BY rango_edad` | `usuarios` | Acumulado | OK | Agregado | **Conservar** | Baja |
| **Conexión / última actualización** (Tiempo real) | ¿El panel está vivo? | estado WebSocket | técnico | — | OK | — | **Conservar** como estado técnico, **no** como KPI | Baja |

### No presentes hoy, recomendadas (requieren decisión/implementación)
| Métrica recomendada | Pregunta del admin | Fórmula propuesta | Fuente | Estado |
|---|---|---|---|---|
| **Usuarios activos del periodo** | ¿Participa la gente? | `count(distinct id_usuario)` con interacción en el intervalo | `interacciones` | [Recomendado] viable (hay fechas) |
| **Usuarios en riesgo** | ¿Quiénes se van a ir? | `count(*) usuarios WHERE estatus='en_riesgo'` (hoy 421) | `usuarios.estatus` | [Recomendado] mapea al objetivo del profe; **[Pendiente]** confirmar cómo se define `estatus` |
| **% negativas del periodo** | ¿Hay problemas ahora? | `negativas / interacciones con sentimiento` en el intervalo | `interacciones` | [Recomendado] |

## 4. Resumen de administrador propuesto (jerarquía)

**[Recomendado]** Tres señales principales arriba, en vez de cinco conteos acumulados:

1. **Actividad del periodo** — interacciones de los últimos 7/30 días + variación vs. periodo anterior (usa `interacciones-por-fecha`, ya existente).
2. **Usuarios activos del periodo** — usuarios distintos con interacción en el intervalo (hoy 136 en ~30 d), con **usuarios en riesgo** (421) como señal de abandono al lado.
3. **Clima / atención** — % de negativas (hoy 24.6 %) con su distribución; evita quedarse solo con el promedio 0.299.

- **Contexto secundario:** usuarios registrados (1068), edad, país.
- **Panel aparte de Privacidad/Calidad:** consentimiento (84 %) y cobertura de datos.
- **Tiempo real:** no repetir los conteos del Resumen; dejar indicadores que de verdad cambian en vivo + estado de conexión.

## 5. Brechas de datos/API y decisiones para el profesor

**Brechas técnicas (si se aprueba):**
- `GET /dashboard/kpis` **no acepta periodo**; habría que añadir `desde/hasta` de forma coherente en endpoint, gráficas y resumen.
- Unificar el trato de sentimiento nulo entre tarjeta y distribución (hoy latente porque no hay nulos, pero los endpoints de escritura pueden introducirlos).
- Decidir la fuente de "actividad": tabla `interacciones` (reciente, 136) vs. `mensajes_30d` del Excel (787, estático). No mezclar.

**Decisiones de negocio (Kevin/profesor):**
- ¿Qué decide realmente el administrador? ¿Qué periodo por defecto (7 o 30 días)?
- Definición formal de "usuario activo" y de cómo se calcula `estatus` (¿regla del sistema o dato del CSV?).
- ¿El administrador debe vigilar consentimiento y con qué denominador?
- Umbrales de alerta para % negativas (no fijar colores/metas sin fundamento).

## 6. Límites

Al redactar este análisis el 2026-11-25 no se cambió interfaz, API, SQL, esquema, ETL, dependencias ni datos; implementar requería aprobación posterior. El historial de Claude registra la implementación del tablero el 2026-11-26. Consultar el estado vigente al inicio de `CLAUDE.md`; las reglas y propuestas no incluidas en esa implementación siguen pendientes y no quedan aprobadas por este documento.
