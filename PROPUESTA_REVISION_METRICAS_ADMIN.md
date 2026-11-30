# Propuesta para revisar las métricas de Community 360 desde el rol administrador

**Estado:** antecedente del 2026-11-24. El análisis se entregó después en `ANALISIS_METRICAS_ADMIN.md` y la propuesta de tablero se implementó el 2026-11-26 según el historial de Claude. Los apartados siguientes conservan la propuesta original, no describen todos los cambios posteriores. Para el estado vigente, leer el inicio de `CLAUDE.md` (actualización 2026-11-27). Esta nota no aprueba nuevos cambios de producto ni resuelve las definiciones de negocio aún pendientes.

## 1. Pregunta que debe responder el análisis

¿Las métricas actuales ayudan a una persona administradora de una comunidad virtual a entender qué está pasando y decidir qué revisar o hacer? Identificar cuáles conservar, redefinir, mover a otra sección o retirar del resumen. La persona administradora es una hipótesis de trabajo; validar su responsabilidad real con el profesor/usuario.

## 2. Contexto confirmado del sistema

- Community 360 es un sistema de análisis de una comunidad virtual. La estructura documentada usa frontend React/Vite/Tailwind/Recharts, API FastAPI, WebSockets y YugabyteDB/YSQL.
- La interfaz actual tiene secciones Resumen, Gráficas, Tiempo real, Interacciones y Explorar, con navegación lateral. La auditoría inicial describía una versión anterior sin esa navegación; tomar siempre el código actual como fuente.
- El endpoint `GET /dashboard/kpis` devuelve usuarios registrados, interacciones acumuladas, registros del catálogo de dispositivos, usuarios con consentimiento, porcentaje de consentimiento y promedio de sentimiento. No acepta fechas.
- El resumen muestra como tarjetas usuarios, interacciones, dispositivos, consentimiento y sentimiento promedio. Tiempo real también repite algunos conteos y muestra conexión/hora de actualización.
- La API tiene distribuciones por fecha, dispositivo, país, edad, tema y sentimiento. Explorar acepta filtros de interacción por fecha, dispositivo, sentimiento y tema. Confirmar alcance real de cada endpoint en el código antes de proponer reutilizarlo.
- El modelo incluye fechas de interacción, última actividad, estado de usuario, consentimiento, tema y otros campos. Ver `README.md`, `community360.dbml`, `scripts/schema.sql`, `scripts/etl.py`, `backend/` y `frontend/` para la fuente exacta de los datos y reglas.

## 3. Observaciones técnicas que requieren considerar

- Los conteos actuales son acumulados; por sí solos no distinguen crecimiento reciente de actividad histórica. El endpoint de KPIs no permite elegir un periodo.
- `total_dispositivos` cuenta entradas del catálogo `dispositivos`; no representa dispositivos activos ni usuarios que los usaron.
- El promedio SQL de sentimiento ignora valores nulos. La distribución de sentimiento clasifica los nulos como neutrales y usa los límites `+0.15/-0.15`. Así, tarjeta y gráfica tienen denominadores/semánticas distintas.
- No asumir que campos como `mensajes_30d`, `ultima_actividad` o `estatus` se calculan de la misma forma que las interacciones; rastrear su origen y reglas en ETL/código.
- No inventar cifras, tendencias, umbrales de alerta ni metas. No consultar ni imprimir secretos de `.env`.

## 4. Escenario administrativo a evaluar

Tomar como hipótesis que la persona quiere:

1. Ver si la comunidad participa y si la actividad crece o cae.
2. Detectar señales de experiencias negativas y saber qué temas requieren atención.
3. Entender de dónde viene la actividad para enfocar gestión de canales/dispositivos.
4. Vigilar privacidad y calidad de los datos sin exponer información individual innecesaria.

Verificar con documentación, datos y el planteamiento del profesor si esas decisiones corresponden realmente al administrador. No añadir acciones de moderación, asignación o alertas como si ya existieran.

## 5. Candidatas iniciales (recomendaciones, no decisiones)

| Indicador | Uso potencial | Definición que debe validarse |
|---|---|---|
| Usuarios activos del periodo | Participación real | Usuarios distintos con al menos una interacción en el intervalo; indicar 7/30 días y comparar con periodo anterior si hay historia suficiente. |
| Interacciones del periodo | Volumen de actividad | Conteo de interacciones por intervalo, con comparación temporal y zona horaria explícita. |
| Interacciones negativas | Señal de atención | Volumen y porcentaje entre las interacciones con sentimiento evaluable. Mostrar cuántas no tienen sentimiento para no ocultar cobertura. |
| Consentimiento/cobertura | Gobernanza de datos | Conteo consentido y denominador claramente definido; en panel de privacidad/calidad, separado de engagement. Solo agregado. |
| Usuarios registrados | Tamaño acumulado | Contexto secundario; no sustituye actividad actual. |
| Catálogo de dispositivos | Configuración/segmentación | No usar como KPI principal; conservar uso por dispositivo como desglose si ayuda a decidir. |
| Sentimiento promedio | Síntesis aproximada | Mantener solo si se unifica tratamiento de nulos y se acompaña con distribución; no usarlo como único indicador de salud. |
| Conexión/última actualización | Operación técnica | Badge/estado de actualización, no KPI de comunidad. |

La primera hipótesis para el resumen es 3 señales principales: usuarios activos, interacciones del periodo/tendencia y volumen/porcentaje negativo. Consentimiento puede mostrarse aparte si el profesor confirma que la administración debe vigilarlo. No fijar metas, colores de alerta o umbrales sin fundamento.

## 6. Estructura de análisis solicitada a Claude

Antes de recomendar cambios:

1. Leer este documento, el `CLAUDE.md`, las skills pertinentes y revisar el código actual.
2. Rastrear cada métrica desde la tarjeta/gráfica hasta API, consultas, esquema, ETL y datos de origen. Revisar datos locales limpios solo de forma agregada y sin exponer identificadores/textos personales.
3. Si el entorno tiene acceso autorizado a la base, usar únicamente consultas de lectura y resultados agregados. No revelar credenciales ni modificar datos. Indicar si el análisis usó código, archivos locales o datos conectados; si no hay conexión, dejarlo como pendiente.
4. Entregar una matriz por métrica: nombre actual, pregunta administrativa, fórmula/denominador, fuente, periodo/filtros, acción posible, calidad/cobertura, consideración de privacidad, decisión recomendada (conservar/redefinir/mover/retirar) y prioridad.
5. Proponer una jerarquía de resumen y secciones, evitando duplicar conteos entre Resumen y Tiempo real. Distinguir KPI de negocio de estado técnico.
6. Enumerar brechas de datos/API necesarias, decisiones pendientes para el profesor y criterios verificables para evaluar la propuesta.

## 7. Límites y definición de terminado

- Solo análisis/propuesta hasta que el usuario apruebe implementación. No cambiar métricas, UI, API, SQL, esquema, ETL, dependencias ni datos en esta fase.
- No presentar como funcional una alerta, tendencia, filtro o clasificación que no exista.
- Terminar cuando el informe distinga evidencia confirmada, inferencias, recomendaciones y decisiones pendientes; incluya evaluación de todas las métricas actuales; y proponga un resumen de administrador con fórmulas y fuentes verificables.
