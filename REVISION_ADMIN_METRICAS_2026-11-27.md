# Revisión administrativa de métricas — 27 de noviembre de 2026

## Publicación P-10 completada — 2026-11-27

Kevin autorizó publicar backend y frontend («hazlo tu todo eso»). Código subido a main: backend `d3a9527`, frontend `3a34bff`. Render verificado antes de subir el frontend: participantes_30d=136, cuatro categorías de sentimiento y filtro sin_valoracion HTTP 200. Vercel automático READY: `dpl_AEsUgvTX88VEiXcefKnzb8uWW6n2`, dominio https://frontend-two-ecru-18.vercel.app, bundle `index-DgCkcHBj.js`.

PASS build, prueba HTTP local con JWT sintético y BD simulada, regresión Chrome en dominio público con API simulada (incluye borrado ficticio/refresco, vacíos y errores). PASS adicional con API REAL en Chrome a 1440 y 375 px: 136 participantes, 24.6 % negativas, 0 sin valoración, acceso filtrado a temas negativos, sin overflow ni errores JS. Se inspeccionó visualmente la captura móvil real. Se bloquearon POST/PUT/PATCH/DELETE en esta verificación real; no se alteraron registros. Se usó un token de verificación temporal sin persistirlo en documentación. El primer intento de prueba real falló por selector del control, se ajustó y repitió PASS.

Scripts locales: Documents/Codex/2026-11-23/busc/metrics-review.cjs y metrics-live-review.cjs; capturas live-metrics-1440.png y live-metrics-375.png en labels-release. La prueba HTTP reproducible vive en scripts/test_metricas_http.py.

Las menciones posteriores de P-10 local/no publicado/autorización pendiente son antecedentes superados por este cierre. Siguen pendientes de definición las reglas de riesgo, cobertura de ingesta, calidad y demanda de eventos; no son parte de este despliegue. Las escrituras reales de CRUD no se repitieron.


## Implementación posterior — estado vigente P-10

Kevin autorizó continuar implementando directamente el análisis. Esta sección sustituye los pendientes técnicos 2, 4 y 6 de la revisión inicial en lo descrito abajo. Las secciones anteriores de análisis se conservan como antecedente.

### Código modificado
- `backend/routers/dashboard.py`: `kpis` agrega `participantes_30d`, calculado con COUNT(DISTINCT id_usuario) en la ventana desde la fecha máxima menos 29 días hasta el día siguiente de esa fecha (extremo superior exclusivo). Sin fechas devuelve 0. La distribución agrega `sin_valoracion`; neutral solo incluye valores entre -0.15 y +0.15, ambos inclusive.
- `backend/routers/datos.py`: CASE y validación de filtros admiten `sin_valoracion` y separan NULL de neutral. Se conservan consultas parametrizadas, autenticación y permisos.
- `frontend/src/lib/api.ts`: categoría `sin_valoracion`, sentimiento nullable y campo opcional `participantes_30d` para detectar un backend anterior sin inventar 0.
- `frontend/src/App.tsx`: participantes en la tarjeta de actividad; porcentaje de negativas entre interacciones valoradas, conteo separado de no valoradas; nulos visibles en perfiles y tabla sin llamar toFixed sobre null; formulario con opción Sin valoración que envía null. Al editar mantiene el valor original si no cambia la categoría. `InteractionsSection.onChanged` refresca los agregados REST tras guardado o eliminación exitosa; las gráficas cargadas dependen también de reload. Los errores de escritura no disparan el callback de éxito.
- `frontend/src/sections/ExploreSection.tsx`: filtro Sin valoración y etiqueta legible al agrupar por sentimiento.
- `frontend/src/sections/ChartsPanel.tsx`: categoría separada con color propio y etiqueta Sin valoración.

### Contrato y publicación
Sin cambios de esquema ni migración. El nuevo porcentaje es negativas / (positivas + neutrales + negativas); NULL queda fuera. Con solo NULL o tabla vacía se muestra ausencia de valoración y no 0 %. No se alteraron los límites ±0.15.
Publicar backend y verificar las cuatro categorías ANTES del frontend. Un frontend nuevo con backend anterior no puede distinguir los nulos que la API vieja mezcla con neutrales. El campo opcional de participantes permite mostrar indisponibilidad, pero no resuelve esa diferencia semántica. Requiere autorización específica para push/despliegue. No se ha publicado P-10 ni hecho push.
El WebSocket sigue enviando KPIs acumulados; el refresco de agregados REST ocurre tras CRUD de esta interfaz o Actualizar datos. Cambios desde clientes externos requieren actualizar las vistas históricas; no prometer que todas son streaming.

### Verificación ejecutada
- PASS compilación TypeScript y Vite después de corregir un tipado demasiado amplio detectado por el compilador.
- PASS consultas SQL actuales extraídas del código y ejecutadas en transacción readonly: 136 participantes, 156 positivas, 0 neutrales, 51 negativas, 0 sin valoración; suma 207.
- PASS CASE SQL con VALUES sintéticos NULL, -0.15, +0.15, -0.16, +0.16: sin_valoracion, neutral, neutral, negativo, positivo.
- PASS Chrome 1440/375 con API aislada: 10 negativas / 45 valoradas = 22.2 % aun con 15 sin valoración; conteo de participantes; fechas límite y comparación; vacío; error/reintento; atajo filtrado; CSV; tabla con null; borrado simulado refresca peticiones de KPIs; ausencia de errores JS en escenarios normales.
- El test de vacío inicialmente encontró el 0.0 % transitorio de la animación de consentimiento: se delimitó la comprobación a las señales del resumen y se repitió PASS.
- RESUELTO: al Python global le faltaba anyio. Se creó un entorno aislado en Documents/Codex/2026-11-23/busc/qa-community360/metrics-env con backend/requirements.txt y httpx, sin modificar Python global. PASS scripts/test_metricas_http.py: rutas locales con JWT sintético, rechazo sin token, filtro sin_valoracion, rechazo de filtro inválido, cuatro categorías y respuesta de KPIs vacíos. La BD está simulada en esta prueba; la comprobación SQL readonly real se realizó aparte. Starlette emite un aviso de deprecación de httpx en su cliente de pruebas; no impidió la ejecución.
- NOT TESTED POST/PUT/DELETE sobre producción, login real y despliegue P-10. No se escribieron datos reales.
- Script de navegador actualizado: `C:/Users/kevin/Documents/Codex/2026-11-23/busc/metrics-review.cjs`; capturas en `labels-release/metrics-1440.png` y `metrics-375.png`. Datos ficticios y token de prueba solo dentro del contexto interceptado.

### Para retomar
1. Para repetir la prueba local: ejecutar scripts/test_metricas_http.py con el Python del entorno aislado indicado arriba. En otra máquina crear un venv e instalar backend/requirements.txt y httpx. La prueba usa una clave JWT sintética únicamente en su proceso y mocks de BD. No es una prueba de credenciales reales.
2. Con autorización de publicación, backend primero y frontend después; verificar categorías, filtros y participantes en línea.
3. Pendientes que requieren definición: regla de riesgo/retención, cobertura real y última ingesta, indicador de calidad desde bitácora y validación de interés para eventos. No se inventaron reglas de negocio ni datos para cubrir estas brechas.

## Resultado y alcance (análisis inicial)
El sistema sirve para revisar participación histórica, priorizar usuarios clasificados en riesgo y explorar temas con sentimiento negativo. Aún no demuestra retención real, predicción de abandono ni demanda de eventos. Se corrigió la presentación localmente; no se cambiaron las reglas de negocio ni datos. Los ajustes P-10 requieren autorización específica de publicación. P-09 (etiquetas) sí está publicado.

## Fuentes contrastadas
- Downloads/LINEAMIENTOS DE ENTREGA FINAL DEL MINIPROYECTO.pdf: exige justificar utilidad para abandono, moderación y eventos; además distingue REST y WebSockets.
- Downloads/FASE 1 DEL MINIPROYECTO.pdf y FASE 2 DEL MINIPROYECTO.pdf: requisitos de modelo, depuración, privacidad y trazabilidad.
- entregables/PROY_U3_Fase1_Vargas_Kevin.pdf y PROY_U3_Fase2_Vargas_Kevin.pdf: origen CSV y exclusión de huérfanos. Documentos históricos, no garantía del estado presente.
- backend/routers/dashboard.py, datos.py, scripts/etl.py, frontend/src/App.tsx y sections/.
- Base actual: consultas agregadas dentro de una sesión de solo lectura; sin escrituras ni extracción de perfiles.

## Datos confirmados en esta revisión
207 interacciones; 136 usuarios distintos con interacción; fechas del 2026-10-10 al 2026-11-08; 51 negativas; 0 sin sentimiento. 1068 usuarios, 897 con consentimiento; estados: 390 activos, 421 en riesgo, 257 inactivos. Negativas: 51/207 = 24.6 %. Participantes registrados: 136/1068 = 12.7 % en todo el historial disponible, no actividad de los últimos 30 días respecto a hoy. La diferencia de 171 corresponde a usuarios sin consentimiento; no permite clasificar todos los futuros valores de país ausente como falta de permiso.

## Evaluación por indicador
| Indicador | Decisión administrativa | Evaluación / acción |
|---|---|---|
| Actividad | Revisar cambios en participación | Alta prioridad. Mostrar fechas exactas: ventana de 30 días anclada al último registro. La variación describe conteos; falta cobertura de ingesta para afirmar caída o crecimiento real. |
| Estados de usuario | Priorizar revisión y posible reactivación | Alta prioridad. Son etiquetas importadas del CSV. No son tasa de retención ni predicción. Revisar última actividad antes de actuar. |
| Negativas | Examinar temas y contenido para moderación | Alta prioridad. 24.6 % del historial completo. Una interacción negativa no prueba una queja o infracción. Atajo corregido a consulta negativa por tema. |
| Temas | Identificar asuntos de interés o atención | Conservar y cruzar con sentimiento. Cantidad no equivale a gravedad. |
| Fechas | Encontrar días con distinta actividad | Conservar; los días ausentes pueden ser falta de registros. No asumir cobertura continua. |
| Usuarios | Dimensionar el padrón | Contexto secundario, no participantes activos. |
| Total de interacciones | Dimensionar la evidencia disponible | Contexto secundario. No sumar las 793 huérfanas históricas a datos válidos. |
| Consentimiento | Comprender cobertura geográfica | Contexto secundario. Aclarado que autoriza ubicación; no evaluar compromiso del usuario por ese permiso. |
| País | Orientar exploración geográfica | Baja prioridad. Útil para iniciar una evaluación regional; insuficiente para decidir ciudad, asistencia o demanda de un evento. Sin dato puede ser falta de permiso o ausencia. |
| Dispositivo | Priorizar pruebas de acceso | Secundario. Conteo de interacciones por dispositivo, no dispositivos activos. El catálogo no es un KPI. |
| Edad | Ajustar comunicación | Secundario y agregado; no inferir necesidades individuales. |
| Tiempo real | Vigilar cambios acumulados y conexión | Estado operativo. El WebSocket actualiza KPIs; fechas, sentimiento y estados se consultan por REST. No prometer actualización automática de todas las gráficas. |

## Cambios locales P-10
- App.tsx: fechas explícitas de la ventana y cálculo UTC para evitar desplazamiento horario; descripción del periodo; estados descritos como datos de origen; alcance histórico y denominador del clima; vacío como ausencia y no 0 %; botón de temas negativos pasa el filtro; permiso geográfico aclarado; promedio nulo no aparece como Neutral; descripción de actualización REST/en vivo.
- ExploreSection.tsx: parámetro initialSentiment y texto del atajo que describe interacciones negativas sin afirmar que son quejas.
- ChartsPanel.tsx: cobertura de país, dispositivo y tratamiento de neutrales/sin valoración explícitos.
- lib/api.ts: sentimiento_promedio acepta null, acorde con AVG SQL sobre datos vacíos.
- No se modificaron endpoints, autenticación, esquema, datos, dependencias ni umbrales.

## Pendientes concretos para Claude
1. Alta: definir con Kevin/profesor la regla y vigencia de estatus; conservar etiquetas importadas hasta entonces. Una tasa de retención requiere cohortes y observaciones de varios periodos.
2. Alta: separar sentimiento nulo de neutral en API, filtros, gráficas y formulario. Actualmente la API los agrupa; la interfaz ahora lo declara. No calcular porcentaje entre valoradas hasta que exista un denominador verificable.
3. Alta: añadir metadatos de cobertura/última ingesta antes de interpretar variaciones como tendencia real. No reemplazar la referencia por hoy silenciosamente: el dataset es histórico.
4. Media: participantes distintos por periodo (interacciones.id_usuario) mediante agregado de servidor; no usar mensajes_30d importados como equivalente. No se añadió una cifra fija al frontend.
5. Media: indicador de calidad basado en bitácora/cuarentena actual, sin fijar conteos históricos en la UI.
6. Media: sincronizar agregados REST después de CRUD y aclarar evidencia de los tres cambios en vivo. Pruebas de escritura en producción no autorizadas en esta revisión.
7. Baja: para eventos, validar interés y capacidad regional con datos consentidos; no derivar asistencia de países.

## Verificaciones
PASS: TypeScript + Vite; Chrome a 1440 y 375 px; inspección visual de capturas del Resumen; fechas límite (10 oct/8 nov dentro, 9 oct periodo previo), 30 vs 15 = +100 %, 10/45 = 22.2 %; acceso a Retención; botón desde Resumen envía sentimiento=negativo antes de tocar filtros; exportación conserva códigos; etiquetas legibles; sin overflow de página; escenario vacío sin 0 % falso; error con botón Reintentar; sin errores JS en escenarios normales.
Los casos de navegador usan API simulada en contexto aislado. Los conteos reales se verificaron aparte en BD con solo lectura. No se hizo ciclo CRUD real ni prueba completa de autenticación. P-10 no está publicado.
El primer ensayo automatizado falló por nombre antiguo/codificación del selector del botón de prueba; se corrigió el selector y se repitió satisfactoriamente. No fue un fallo de la aplicación.
Scripts y capturas: Documents/Codex/2026-11-23/busc/metrics-review.cjs y labels-release/metrics-{1440,375}.png. No contienen credenciales reales.

## Publicación anterior P-09
Etiquetas y altura de gráficas publicadas: dpl_CbJvLGQMWse6TyfwmwX4Cm47f9sE, https://frontend-two-ecru-18.vercel.app. Verificación en dominio público con API simulada: escritorio/móvil, etiquetas, filtro, CSV y ausencia de errores JS PASS. Primer intento con --cwd devolvió Not authorized; desde el directorio vinculado fue READY. Sin push a GitHub.


## P-11 — Login local (2026-11-28)
Kevin reportó Failed to fetch en la interfaz verde y pidió revisión/corrección local. Confirmado: sin .env local y sin backend escuchando en 8000, api.ts usaba localhost:8000. El proxy /api hacia Render ya existía como cambio local en vite.config.ts, pero no era el destino por defecto. No se puede confirmar retrospectivamente qué bundle mostraba la captura. App.tsx ya tenía un cambio local que traduce TypeError a español; se conservó, junto con el rediseño verde.
Cambios de esta revisión: api.ts usa /api por defecto en Vite DEV, mantiene prioridad de URLs explícitas y deriva WebSocket de la URL HTTP si no se especifica; las variables vacías se tratan como no configuradas. App.tsx limita el POST de login a 15 segundos y explica el timeout, conservando entradas. .env.example describe el proxy y la URL actual de Render. No se cambiaron credenciales ni autenticación del backend. No se hizo push ni despliegue.
PASS: build TypeScript/Vite y diff --check; /api/health real desde localhost:5173 devolvió 200. Chrome con respuestas interceptadas: fallo de red, 401, 503, timeout y acceso satisfactorio; mensajes legibles sin Failed to fetch, campos conservados, botón rehabilitado y una sola petición por envío. El acceso satisfactorio usa token ficticio y no demuestra validez de las credenciales de Kevin. Script: C:/Users/kevin/Documents/Codex/2026-11-23/busc/login-review.cjs. NOT TESTED login real con contraseña del usuario.
Servidor de revisión iniciado con npm run dev -- --port 5173 --strictPort; dirección http://localhost:5173. El backend de desarrollo por defecto es Render a través del proxy; para backend propio configurar VITE_API_URL=http://localhost:8000. Para publicación conservar las variables HTTPS/WSS de producción; el proxy Vite solo opera en dev/preview.
