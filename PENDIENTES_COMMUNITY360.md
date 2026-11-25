# Pendientes persistentes — Community 360

Este archivo es la cola de trabajo del proyecto para Claude Code. Los estados separan lo que se puede investigar de forma autónoma de lo que requiere una decisión.

## Regla de trabajo

1. Al comenzar una sesión/tarea del proyecto, leer `CLAUDE.md`, este archivo y, para métricas, `PROPUESTA_REVISION_METRICAS_ADMIN.md`; no esperar a que Kevin lo pida.
2. Atender primero la tarea explícita del chat. Después, si es independiente y cabe en la sesión, avanzar el pendiente de mayor prioridad marcado `LISTO-ANALISIS` o `LISTO-VERIFICACION`. No interrumpir la petición actual ni duplicar trabajo ya hecho.
3. En la primera respuesta, decir brevemente que leyó el contexto y qué pendiente adicional avanzará, además de confirmar la tarea del chat. Luego trabajar; no pedir permiso para lectura, análisis o verificaciones reversibles.
4. Si el siguiente paso cambia código, interfaz, consultas, datos, API, arquitectura o reglas, comprobar que exista una petición/aprobación explícita. Una recomendación no equivale a aprobación.
5. Al terminar cada pendiente, actualizar aquí su estado, resultado, archivos revisados/cambiados y verificación. Si hay bloqueo o decisión pendiente, anotarlo y avanzar otra tarea lista.

## Cola priorizada

### P-01 — Revisión profunda de métricas para el rol administrador
**Estado: ANALIZADO (2026-11-25); implementación pendiente de aprobación.**

Leer `PROPUESTA_REVISION_METRICAS_ADMIN.md`; contrastar cada KPI con frontend, endpoints, SQL, esquema, ETL, datos locales y definiciones existentes. Si hay acceso autorizado a la base, limitarse a consultas de solo lectura y resultados agregados; no leer ni revelar secretos de `.env`. Entregar matriz de utilidad, fórmula, denominador, periodo, fuente, accionabilidad, calidad, privacidad y recomendación. Separar confirmado/inferido/recomendado/pendiente. No implementar cambios sin aprobación posterior.

**Resultado:** entregado en `ANALISIS_METRICAS_ADMIN.md` (matriz completa + jerarquía de resumen propuesta + brechas). Basado en código y consultas agregadas de solo lectura. Hallazgos: 24.6 % de interacciones negativas que el promedio (0.299) oculta; hay fechas (~30 días) para KPIs por periodo; `estatus=en_riesgo` (421) mapea al objetivo de detectar abandono; "activos" tiene dos definiciones distintas (136 por interacción vs 787 por `mensajes_30d`). Implementar la nueva jerarquía/periodo requiere tu aprobación.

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

- Qué tareas reales debe resolver el rol de administrador y qué métricas le sirven.
- Definición de usuario activo, periodo por defecto y comparación temporal.
- Tratamiento de sentimiento sin puntuación; umbrales de negativo/neutro/positivo.
- Si el administrador debe supervisar consentimiento y qué denominador se debe presentar.
- Significado de “Simulado” si el código/datos no lo resuelven.
- Aprobación para cambiar UI, endpoints/SQL, modelo de datos o reglas de negocio como resultado del análisis.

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