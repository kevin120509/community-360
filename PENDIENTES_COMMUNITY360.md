# Pendientes persistentes — Community 360

> **Rendimiento publicado 2026-11-30:** Kevin autorizó GitHub y Render para el ajuste de conexiones. Commit `7ca8a15` en `main`, Render **Deploy succeeded / Live**, Vercel HTTP 200 con el frontend de precarga. QA público 1440/375 PASS para Resumen, cinco áreas, filtros y navegación temprana; sin escrituras. Resumen visible ~1.6–2.2 s en las corridas posteriores, comparado con ~2.6–2.8 s antes. La instancia gratuita de Render aún puede despertar lentamente tras inactividad. Detalles en `RENDIMIENTO_CARGA_2026-11-30.md`. La nota inferior «pendiente autorización» ya es histórica. Nuevos push/despliegues requieren OK específico.

> **Rendimiento local 2026-11-30:** se confirmó en producción que el Resumen tarda ~2.6–2.8 s y el backend abre una conexión nueva por consulta. `backend/db.py` ahora reutiliza hasta ocho conexiones seguras por proceso; pruebas de lectura, fallos de conexión y navegador local PASS. **Pendiente autorización específica para push a GitHub y despliegue en Render.** Vercel reflejará la mejora al consultar el backend actualizado. Ver `RENDIMIENTO_CARGA_2026-11-30.md`. Los bloques inferiores de publicación describen la versión previa a este ajuste.

> **Cierre de publicación 2026-11-30:** GitHub `main` recibió `5407611`; Render ya aplica rol administrador para escrituras (403 a otro rol, 404 a admin con ID inexistente, sin tocar datos); Vercel `dpl_t1Am3Y9ZbhzLQfjPQ2DA8KrUquYL` READY en el dominio habitual. QA público 1440/375 PASS para navegación, filtros, actualización y acceso temprano. Continuidad en `CLAUDE.md`, `DISENO_FRONTEND_2026-11-30.md` y `OPTIMIZACION_CARGA_SECCIONES_2026-11-30.md`. Las notas inferiores que indican GitHub o Render pendientes describen estados anteriores. Nuevos cambios requieren OK específico para cada push/despliegue.

> **Publicación Vercel 2026-11-30 (carga rápida):** `dpl_318UPxwYwtcb6yiksXuSJv3w97pg` READY en el dominio habitual. QA público 1440/375 PASS: cinco secciones usan datos precargados sin nuevas consultas, filtro y actualización consultan API, navegación temprana a Eventos funciona. **GitHub y Render siguen sin actualizar**; no asumir que el control de rol del backend esté publicado. Nuevo push/despliegue requiere otro OK. Leer `OPTIMIZACION_CARGA_SECCIONES_2026-11-30.md`. El bloque inferior «optimización local» es histórico.

> **Optimización local 2026-11-30:** las cinco secciones principales precargan código y respuestas predeterminadas tras el Resumen; caché corta en memoria, filtros/actualizar siempre consultan datos nuevos y la transición no oculta el contenido. Build y QA local 1440/375 PASS. **Pendiente OK específico para publicar esta optimización en Vercel.** GitHub y Render siguen pendientes del hito anterior. Leer `OPTIMIZACION_CARGA_SECCIONES_2026-11-30.md`. El bloque inferior sobre Vercel publicado describe la versión anterior a esta optimización.

> **Publicación 2026-11-30:** diseño oscuro esmeralda publicado directamente en Vercel (`dpl_8yDoGhsL7tFTuQt2TfvwxHiAFhrx`, alias habitual). QA en producción 1440/375 PASS en cinco áreas, sin escrituras. **Pendiente sincronizar el código con GitHub y publicar en Render el control de rol administrador;** ninguno de esos dos pasos está autorizado en esta ocasión. GitHub/Render siguen con la versión anterior. Ver `DISENO_FRONTEND_2026-11-30.md`. La nota inferior «todo local» describe el estado previo a esta publicación.

> **Estado local vigente 2026-11-30:** Kevin decidió que solo hay rol `administrador`, que el CRUD se prueba con Postman sin controles de edición en el tablero, y que `en_riesgo` se explica como clasificación importada, no como predicción. La revisión visual local usa **modo oscuro esmeralda** por corrección expresa de Kevin; no convertirla a modo claro. El servidor ahora exige rol administrador para POST/PUT/DELETE. Build, HTTP aislado y QA visual/regresión local PASS. Leer `DISENO_FRONTEND_2026-11-30.md` y el código antes de continuar. **La publicación de esta pasada necesita OK específico para push y despliegues;** el PDF V2 describe la publicación previa. Los párrafos inferiores que presentan roles o presentación de riesgo como decisión abierta son históricos.

> **Revisión 2026-11-30:** V2 activa en Vercel y Render (HTTP 200; cuatro rutas V2 en OpenAPI). Hay dos cuentas `administrador`; las escrituras REST siguen protegidas solo por JWT, sin diferenciación de rol. Decisión solicitada a Kevin: política de escritura. `en_riesgo` sigue siendo clasificación importada, no predicción; decisión solicitada sobre su presentación. Existe `entregables/Community 360 - Reporte final actualizado V2.pdf` con siete páginas y solo evidencias ya disponibles. El PDF previo contiene capturas y texto de la versión con WebSocket: usar el actualizado para la entrega actual. No hay capturas de POST/PUT/DELETE en Postman; no inventarlas. Estas notas nuevas siguen locales y requieren OK específico para un push. Los estados inferiores sobre 401, publicación pendiente, WebSocket y PDF sin exportar son históricos cuando contradigan este párrafo.

> **Publicación V2, 2026-11-28:** `a14ae08` está en GitHub `main`; Vercel `dpl_4HkMyrYh9JK4bgVByckoLnwzRH7T` READY en el dominio habitual y Render sirve las rutas V2. Navegador de producción 1440/375 y API autenticada de solo lectura PASS. La nota de despliegue de este párrafo es local y aún no está sincronizada; el bloque inferior «pendiente de push/despliegue» describe el estado anterior. Sigue pendiente definir una política de roles si se quieren cambiar permisos.

> **Estado previo al despliegue V2, 2026-11-28:** implementación local verificada, sin tiempo real por instrucción expresa de Kevin. Leer `IMPLEMENTACION_V2_SIN_TIEMPO_REAL_2026-11-28.md` para código, rutas, pruebas y límites. Pendientes: OK específico para push/despliegue de este hito y política de roles antes de cambiar permisos. La actividad diaria de eventos y RSVP ya usa interacciones reales; un modelo nuevo solo haría falta para eventos individuales o asistentes confirmados. Las entradas inferiores son históricas cuando contradigan este estado.

> Estado P-10 al cierre del 2026-11-27: PUBLICADO y verificado. Backend d3a9527, frontend 3a34bff; Vercel READY y Chrome real 1440/375 PASS. Detalles y decisiones aún pendientes en REVISION_ADMIN_METRICAS_2026-11-27.md. Las referencias inferiores a autorización/publicación pendiente de P-10 quedan superadas.

Este archivo es la cola de trabajo del proyecto para Claude Code. Los estados separan lo que se puede investigar de forma autónoma de lo que requiere una decisión.

## Regla de trabajo

1. Al comenzar una sesión/tarea del proyecto, leer `CLAUDE.md`, este archivo y, para métricas, `PROPUESTA_REVISION_METRICAS_ADMIN.md`; no esperar a que Kevin lo pida.
2. Atender primero la tarea explícita del chat. Después, si es independiente y cabe en la sesión, avanzar el pendiente de mayor prioridad marcado `LISTO-ANALISIS` o `LISTO-VERIFICACION`. No interrumpir la petición actual ni duplicar trabajo ya hecho.
3. En la primera respuesta, decir brevemente que leyó el contexto y qué pendiente adicional avanzará, además de confirmar la tarea del chat. Luego trabajar; no pedir permiso para lectura, análisis o verificaciones reversibles.
4. Si el siguiente paso cambia código, interfaz, consultas, datos, API, arquitectura o reglas, comprobar que exista una petición/aprobación explícita. Una recomendación no equivale a aprobación.
5. Al terminar cada pendiente, actualizar aquí su estado, resultado, archivos revisados/cambiados y verificación. Si hay bloqueo o decisión pendiente, anotarlo y avanzar otra tarea lista.

## Cola priorizada

### P-01 — Revisión profunda de métricas para el rol administrador
**Estado: ANÁLISIS COMPLETADO; propuesta de tablero implementada después (2026-11-26); reconciliación documental completada (P-06, 2026-11-27).**

Leer `PROPUESTA_REVISION_METRICAS_ADMIN.md`; contrastar cada KPI con frontend, endpoints, SQL, esquema, ETL, datos locales y definiciones existentes. Si hay acceso autorizado a la base, limitarse a consultas de solo lectura y resultados agregados; no leer ni revelar secretos de `.env`. Entregar matriz de utilidad, fórmula, denominador, periodo, fuente, accionabilidad, calidad, privacidad y recomendación. Separar confirmado/inferido/recomendado/pendiente. No implementar cambios sin aprobación posterior.

**Resultado inicial (2026-11-25):** entregado en `ANALISIS_METRICAS_ADMIN.md` (matriz completa + jerarquía de resumen propuesta + brechas). Basado en código y consultas agregadas de solo lectura. Hallazgos: 24.6 % de interacciones negativas que el promedio (0.299) oculta; hay fechas (~30 días) para KPIs por periodo; `estatus=en_riesgo` (421) mapea al objetivo de detectar abandono; "activos" tiene dos definiciones distintas (136 por interacción vs 787 por `mensajes_30d`). En esa fecha, implementar requería aprobación.

**Actualización posterior (2026-11-26):** el historial de `CLAUDE.md` registra que Kevin aprobó e implementó el tablero orientado al administrador: Resumen con Actividad, Retención y Clima; periodo de 30 días; variación frente al periodo previo cuando hay datos; y sección Retención. El código actual confirma esas señales y seis secciones de navegación. Por tanto, la frase anterior "implementación pendiente de aprobación" ya no describe el estado vigente; se conserva solo como estado histórico. No asumir que las reglas de negocio pendientes (por ejemplo, definición de `en_riesgo`) quedaron resueltas por el cambio visual.

### P-06 — Reconciliar documentación de métricas y jerarquía antes del próximo rediseño
**Estado: COMPLETADO DOCUMENTALMENTE (2026-11-27, Codex).** Se contrastaron navegación, cálculos y Retención contra el código; se añadió estado vigente al inicio de `CLAUDE.md` y se etiquetaron las propuestas como antecedentes. Las definiciones de negocio pendientes siguen abiertas y no se cambió la interfaz.

Comparar el estado actual de `frontend/src/App.tsx` y los componentes relacionados con `CLAUDE.md`, `PENDIENTES_COMMUNITY360.md`, `ANALISIS_METRICAS_ADMIN.md` y `PROPUESTA_REVISION_METRICAS_ADMIN.md`. Mantener la propuesta del 24–25 de noviembre como antecedente, pero actualizar cualquier descripción que presente como actual la versión de cinco secciones o afirme que P-01 sigue sin aprobación. Registrar claramente qué se implementó, qué sigue vigente, qué cambió y qué reglas de negocio continúan pendientes. No reorganizar código ni alterar datos/API en esta tarea. Después, continuar con la solicitud vigente de Kevin sobre el orden y la presentación de información; no inventar preferencias de diseño que aún no haya indicado.

**Evidencia ya confirmada por Codex (2026-11-26):** navegación en `App.tsx` con Resumen, Gráficas, Tiempo real, Interacciones, Explorar y Retención; Resumen con señales Actividad, Retención y Clima; historial de implementación del 2026-11-26 en `CLAUDE.md`. `git status` mostró cambios existentes en `CLAUDE.md` y archivos no rastreados (`entregables/REPORTE_FINAL_COMMUNITY360.docx`, `frontend/.gitignore`); se conservaron sin tocar. La reconciliación del resto de las notas antiguas queda asignada a Claude.

### P-02 — Verificar significado del badge “Simulado”
**Estado: RESUELTO (2026-11-25).**

Rastrear etiqueta, datos que representa y lógica frontend/API/backend. Recomendar si la etiqueta es correcta o confusa; no cambiarla hasta confirmar el significado esperado con Kevin/profesor.

**Resultado:** ya no existe. `grep` de "Simulad" en `frontend/src` no da coincidencias; el badge desapareció cuando se quitó el feed simulado (commit 4e033e9). La única mención de "maqueta" vive en `community360-ui.html`, que es una maqueta aparte y no la app React activa. No hay nada que cambiar.

### P-03 — Comprobar experiencia con movimiento reducido
**Estado: VERIFICADO por código — PASS (2026-11-25).**

La regla `prefers-reduced-motion` existe, pero no se emuló en navegador durante la revisión anterior. Verificar si las animaciones del dashboard, gráficas, splash y navegación se reducen correctamente. No cambiar animaciones salvo que se encuentre un defecto reproducible; registrar el resultado.

**Resultado:** cobertura sólida. Hay un hook `useReducedMotion()` (`window.matchMedia`) que: salta el splash (no se monta), pone los KPIs en su valor final sin count-up y desactiva los skeletons. El CSS `@media (prefers-reduced-motion: reduce)` usa selector universal (`*`) con `animation-duration/transition-duration: .01ms !important`, más overrides para splash, reveal, live-indicator y section-panel. **NOT TESTED:** no se pudo emular `prefers-reduced-motion` en el navegador con las herramientas actuales (igual que antes). **Recomendación menor (no aplicada):** pasar `isAnimationActive={!reducedMotion}` a las gráficas Recharts como refuerzo; hoy el override CSS universal ya neutraliza sus transiciones. No se encontró defecto reproducible, así que no se cambió nada.

### P-04 — Revisar tamaño de bundle
**Estado: IMPLEMENTADO (2026-11-25).** Kevin aprobó el code-split.

El build anterior reportó un bundle JavaScript minificado de 657.89 kB, sobre el umbral de aviso de Vite de 500 kB. Identificar módulos que contribuyen y recomendar opciones de división/carga diferida con costo y riesgo. No implementar ni añadir dependencias sin aprobación.

**Resultado:** `npm run build` PASS (14.4 s). Bundle actual **684.86 kB** (gzip **193.95 kB**) + CSS 55.93 kB; sigue el aviso de >500 kB. Contribuyente dominante: **Recharts + sus dependencias d3** (usado en todas las gráficas); `react-dom` es base necesaria; `lucide-react` se importa con nombres (tree-shaking OK). **No hay code-splitting** (sin `React.lazy`/`import()`), así que login y Resumen cargan también todas las gráficas. **Recomendaciones (no implementadas, sin dependencias nuevas):** (1) la de mayor impacto — cargar en diferido las secciones con gráficas (Gráficas, Explorar) con `React.lazy` + `Suspense` (ya hay skeletons de fallback), sacando Recharts del chunk inicial; (2) `manualChunks` para separar el vendor (react/recharts) y mejorar caché + silenciar el aviso; (3) subir `chunkSizeWarningLimit` (solo cosmético). Gzip 194 kB es aceptable para un panel interno; la mejora es opcional. Requiere tu aprobación.

**Implementación (commit a4… código en `frontend/src`):** se extrajo recharts a `sections/ChartsPanel.tsx` y `sections/ExploreSection.tsx`, y los primitivos UI a `shared.tsx`; `App.tsx` las carga con `React.lazy` + `Suspense`. Resultado: bundle inicial **684.86 kB → 261.97 kB** (gzip 193.95 → 80.36); recharts queda en un chunk aparte (~396 kB) que solo se baja al abrir Gráficas/Explorar; desapareció el aviso de >500 kB. Verificado: `tsc`/`vite` OK y navegador (login, Resumen, Gráficas, Explorar sin errores de consola).

### P-05 — Interfaz más limpia (comentario del profesor)
**Estado: TERCERA PASADA — LIMPIEZA VISUAL HECHA (2026-11-25); abierto a más indicaciones.**

El profesor pidió una interfaz más limpia; ejemplo citado: textos técnicos como "Datos conectados a la API". Primera pasada (solo texto, sin tocar lógica ni layout): footer "Datos conectados a la API" → "Panel de gestión de comunidad"; "Última actualización desde la base de datos" → "en tiempo real"; "Datos reales de la base…" → "Indicadores actualizados en tiempo real"; login "Conexión protegida por autenticación" → "Acceso seguro". Segunda pasada (2026-11-25): errores de inicio de sesión sin mencionar "API"/"servidor"; `api.ts` ya no muestra el código HTTP crudo en pantalla (p. ej. "(500)"); encabezados del CSV exportado en español legible ("ID interacción", "Usuario", "Fecha y hora"…) en Interacciones y Explorar; sidebar "Canal conectado" → "Conexión activa"; contador "N registros" → "N interacciones"; detalle de la tarjeta Interacciones "Registros en la plataforma" → "Interacciones registradas". Verificado en build (chunk inicial 261.92 kB, sin errores) y en navegador (sin errores de consola). Tercera pasada — limpieza visual (2026-11-25, aprobada por Kevin): se unificó el ritmo de espaciado de las tarjetas de métricas (gap 12 → 16 px, igual que las gráficas) y se rehízo la tarjeta "Datos en vivo" del Resumen, que tenía un hueco vacío grande (reloj a la izquierda, icono suelto a la derecha); ahora muestra el reloj en vivo + tres indicadores (Usuarios, Interacciones, Sentimiento) que se actualizan solos, sin datos ni endpoints nuevos. Cambios solo en `App.tsx` e `index.css`. Verificado en build (262.18 kB) y en navegador a 1440 px y 375 px: sin desbordamiento horizontal y sin errores de consola. **Pendiente:** confirmar con Kevin/profesor si quiere más ajustes visuales concretos.

## Decisiones que requieren a Kevin/profesor

### P-07 — Completar evidencias CRUD en Postman y entrega final

**Cierre documental (2026-11-27):** se exportó `entregables/Community 360 - Reporte final.pdf`, con 16 páginas, campo de contraseña rellenable y vacío, y dos capturas históricas de Postman (login y usuarios, HTTP 200). Se conservó el Word base. Por instrucción de Kevin se usaron únicamente evidencias existentes. El PDF documenta las tres operaciones previas desde el tablero; quedan pendientes las capturas simultáneas de POST/PUT/DELETE en Postman y el cambio de KPIs, si se requieren para la demostración.

**Actualización posterior (2026-11-27):** login y consulta de usuarios con `limit=5` respondieron HTTP 200 en Postman. P-07 queda **EN CURSO**. Faltan las evidencias del CRUD en Postman, la revisión visual y la exportación del PDF final. La prueba anterior de CRUD corresponde a la interfaz.

**Estado: BLOQUEADO EN AUTENTICACIÓN DE POSTMAN; trabajo independiente documentado (2026-11-27).** Kevin confirma que Login sigue devolviendo 401. Revisar variables efectivas `base_url`, `usuario`, `password` y el Body JSON; el usuario de acceso es un nombre de `usuarios_sistema`, no el correo. No registrar secretos ni alterar credenciales. El CRUD desde la interfaz ya se probó con el registro temporal `IAPI-850acafbcf`, eliminado al finalizar; ver límites de verificación en `CLAUDE.md`.

Tras resolver el login: ejecutar y capturar POST/PUT/DELETE sobre un único registro temporal, verificar lectura y limpieza, y comprobar el indicador en vivo. Actualizar la colección importada si difiere del JSON local. Usar `REPORTE_FINAL_COMMUNITY360_ENTREGAR.docx` como base, conservarlo y crear una nueva versión al incorporar evidencias. PDF final y revisión de todas sus páginas pendientes: el renderer empaquetado no encontró `soffice.exe`. No marcar completo el reporte solo por quitar un espacio reservado.

Colección local corregida: parámetro `limit`, reutilización de tema existente, limpieza de variables de colección obsoletas y aserciones de respuesta/ID en login y CRUD. JSON válido y secretos vacíos. Estas aserciones están NOT TESTED en Postman hasta resolver el login; reimportar el JSON local y comprobar ámbitos de variables antes de ejecutarlo.

- Qué tareas reales debe resolver el rol de administrador y qué métricas le sirven.
- Definición de usuario activo, periodo por defecto y comparación temporal.
- Tratamiento de sentimiento sin puntuación; umbrales de negativo/neutro/positivo.
- Si el administrador debe supervisar consentimiento y qué denominador se debe presentar.
- Significado de “Simulado” si el código/datos no lo resuelven.
- Aprobación para cambiar UI, endpoints/SQL, modelo de datos o reglas de negocio como resultado del análisis.

### P-08 — Arranque del panel en Vercel

**Estado: corregido y desplegado en frontend (2026-11-27).** Se eliminó la pantalla que bloqueaba todo el tablero. Resumen solicita cuatro endpoints y Gráficas difiere cuatro consultas adicionales. El login inicia el calentamiento mediante `GET /health`. Build y pruebas de navegador PASS con API simulada lenta, 503, 401 y móvil a 375 px. Dominio público verificado con el bundle `index-ChhDrWqg.js`. El plan gratuito de Render mantiene el riesgo de arranque en frío y el historial del ping programado de GitHub mostró brechas de horas. El backend y su plan no se cambiaron. Pendiente sincronizar los cambios de código con GitHub para que un futuro despliegue desde el repositorio los incluya.

### P-09 — Etiquetas legibles en Explorar y Gráficas

**Actualización (2026-11-27): implementado localmente.** Catálogo compartido en frontend/src/lib/labels.ts para los ocho temas; aplicado al eje, tooltip y tabla de Explorar y al eje/tooltip de Gráficas. Encabezados más descriptivos. Se amplió el eje a 150 px y se muestran nombres completos. TypeScript y Vite PASS. Revisión visual móvil y publicación pendientes. Los códigos originales siguen disponibles para consultas y CSV.

**Estado: PROPUESTA (2026-11-27, Codex).** En Explorar se comprobó que la gráfica, la tabla y la exportación CSV consumen el valor técnico de categoría. La gráfica también abrevia los nombres largos.

- Reutilizar un formateador de presentación con un catálogo explícito para los ocho temas. Ejemplos: `arte_comisiones` → «Arte y comisiones», `reglas_moderacion` → «Reglas de moderación», `eventos_convenciones` → «Eventos y convenciones», `seguridad_privacidad` → «Seguridad y privacidad», `memes_humor` → «Memes y humor», `musica` → «Música». Mantener «Videojuegos» y «Fursuits» como nombres de tema.
- En la agrupación por tema, usar «Interacciones por tema» y columnas «Tema» e «Interacciones». Aplicar la etiqueta visible en el eje, los detalles emergentes y la tabla. En etiquetas largas, permitir dos líneas y ampliar el eje cuando haya espacio. En móvil, asegurar el nombre completo en la tabla sin depender del puntero.
- Usar el mismo catálogo en la gráfica de temas de Gráficas. Mantener los códigos originales para API, filtros, edición y el CSV actual. Si se necesita un CSV legible, definirlo expresamente.
- En una implementación, validar los ocho textos, tildes, cantidades, agrupaciones alternas, filtros, CSV actual y legibilidad en escritorio y 375 px.

## Reglas de seguridad y alcance

- No mostrar, copiar, registrar ni enviar secretos, credenciales o valores de `.env`.
- Si se inspecciona información real, usar agregados y evitar identificadores, texto personal y ubicaciones precisas.
- No modificar datos conectados ni ejecutar operaciones destructivas.
- Mantener la navegación, API, autenticación, modelo y decisiones documentadas hasta que el usuario apruebe cambios.
- No declarar una tarea verificada si no se ejecutó esa verificación; usar PASS, FAIL, BLOCKED o NOT TESTED cuando corresponda.

## Historial

- 2026-11-24: creado por solicitud de Kevin para que Claude Code conozca y avance los pendientes del proyecto junto con las nuevas tareas del chat. Los análisis y verificaciones listados no autorizan implementación.
- 2026-11-25 (tarde): Kevin aprobó e implementé el code-split de P-04 (commits de `frontend/src`), verificado en build y navegador. Surgió P-05 (interfaz más limpia, comentario del profesor): primera pasada de limpieza de textos técnicos hecha; abierta a más indicaciones.
- 2026-11-25 (noche): Kevin pidió hacer la propuesta de P-05. Segunda pasada de limpieza de textos técnicos (9 cambios en `App.tsx`, `lib/api.ts` y `sections/ExploreSection.tsx`): errores de login más humanos, sin código HTTP crudo en pantalla, encabezados de CSV legibles, "Canal conectado" → "Conexión activa", "N registros" → "N interacciones", "Registros en la plataforma" → "Interacciones registradas". Build PASS y verificado en navegador sin errores. Nada subido a GitHub.
- 2026-11-25 (noche, 2): Kevin aprobó la limpieza visual a fondo de P-05. Cambios en `App.tsx` e `index.css`: ritmo de espaciado de tarjetas unificado a 16 px y tarjeta "Datos en vivo" del Resumen rehecha (reloj + 3 indicadores en vivo) para quitar el espacio muerto. Build PASS (262.18 kB); verificado a 1440 px y 375 px sin desbordamiento horizontal ni errores de consola. Nada subido a GitHub.
- 2026-11-25: Kevin pidió "hacer todo lo pendiente". Se avanzaron los cuatro ítems en modo análisis/verificación (sin cambios de producto): P-01 ANALIZADO (ver `ANALISIS_METRICAS_ADMIN.md`), P-02 RESUELTO (el badge ya no existe), P-03 VERIFICADO PASS por código (emulación en navegador NOT TESTED), P-04 ANALIZADO (bundle 684.86 kB; recomendado code-split de las gráficas). Implementación de P-01 y P-04 queda pendiente de tu aprobación. Además se cerró un leftover de la sesión previa: endpoints de escritura de interacciones (Fase 4/5, commits d57f899/dc7bce5) y regeneración del PDF de resumen (f8eb7d2).


## P-10 — Métricas útiles para administración (2026-11-27)
Implementación local y QA PASS. Leer REVISION_ADMIN_METRICAS_2026-11-27.md. Pendientes: autorización de publicación P-10; definición formal de estatus; separar nulos de neutrales en backend; cobertura temporal; participantes por periodo; sincronización REST tras CRUD. No inventar reglas ni fijar cifras de hoy en interfaz. P-09 etiquetas ya publicado y verificado en dpl_CbJvLGQMWse6TyfwmwX4Cm47f9sE.


### Actualización P-10: implementación posterior
Separación de nulos, participantes de periodo y refresco tras CRUD implementados localmente. Estado y límites actualizados en REVISION_ADMIN_METRICAS_2026-11-27.md. Prueba HTTP local completada PASS en entorno aislado. Quedan autorización y publicación coordinada backend/frontend, y decisiones de riesgo/cobertura/calidad/eventos. No tratar los tres cambios implementados como tareas todavía delegadas a Claude.
