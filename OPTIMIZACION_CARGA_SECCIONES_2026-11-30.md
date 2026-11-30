# Community 360 — carga de secciones (30 de noviembre de 2026)

## Problema confirmado

Al entrar a una sección, React descargaba su módulo diferido y después iniciaba su consulta de datos. Al salir y volver, la vista desmontada repetía la consulta. La transición de sección empezaba con opacidad cero, así que el contenido tardaba en aparecer incluso cuando la respuesta estaba disponible. Render puede tardar más al despertar; el frontend no puede garantizar respuesta instantánea durante ese arranque.

## Cambio local

- `frontend/src/lib/api.ts`: caché de solo lectura en memoria para rutas predeterminadas de Participación, Conversaciones, Eventos, Calidad, catálogo de Retención y primera página de usuarios en riesgo. Separa sesiones por token, comparte solicitudes en curso sin persistir datos y caduca a los 60 segundos. Los filtros y detalles no usan esa caché. Al actualizar o cerrar sesión se vacía; una escritura mediante `apiSend` también la invalida. Peticiones fallidas no quedan guardadas.
- `frontend/src/App.tsx`: el Resumen inicia sus solicitudes primero y 300 ms después se precargan en paralelo módulos y respuestas de las cinco secciones. La primera página de Retención y el catálogo pueden mostrarse desde la respuesta ya preparada. El botón «Actualizar datos» invalida la caché.
- `frontend/src/sections/{ParticipationSection,ConversationsSection,EventsSection,QualitySection}.tsx`: usan la respuesta predeterminada ya preparada como estado inicial. Cambios de filtro y actualización siguen haciendo solicitudes reales.
- `frontend/src/index.css`: entrada de sección de 400 ms con desplazamiento sutil, visible desde el primer cuadro; conserva `prefers-reduced-motion`.

## Verificación

- `npm run build` (TypeScript y Vite): PASS.
- Navegador local con API de solo lectura, 1440 y 375 px: después de terminar el precargado, Participación, Retención, Conversaciones, Eventos y Calidad mostraron datos sin nuevas peticiones. Tiempos observados al hacer clic: aproximadamente 0.1–0.7 s, incluida la interacción/representación del navegador; no son garantía de red. El Resumen tardó unos 2.5 s desde la apertura y la precarga terminó unos 2 s después, en estas mediciones contra Render. La navegación temprana a Eventos también terminó de cargar correctamente.
- Al filtrar Participación por canal se hizo una solicitud nueva. Al pulsar «Actualizar datos» en Resumen se hizo una solicitud nueva. Sin errores JavaScript; peticiones de escritura bloqueadas durante QA.

## Estado de publicación

**Publicado en Vercel con autorización de Kevin.** Deployment `dpl_318UPxwYwtcb6yiksXuSJv3w97pg` READY, alias `https://frontend-two-ecru-18.vercel.app`. Paquete local compilado con `VITE_API_URL` de producción y desplegado como prebuilt; el HTML público HTTP 200 referencia `index-JaR40Ihy.js` y `index-Duta_6_B.css`. Render `/health` HTTP 200. QA en el dominio público a 1440/375 px: cinco secciones sin solicitudes nuevas después del precargado (clics ~0.1–0.42 s), filtro y actualización sí consultaron la API, y navegación a Eventos antes de terminar el precargado PASS. Escrituras bloqueadas en el navegador de QA. El Resumen tardó ~2.6–2.7 s desde abrir y la precarga ~1.8–2.1 s adicionales en esta medición; no prometer carga instantánea durante un arranque en frío de Render.

**Actualización posterior:** Kevin autorizó la sincronización completa. El commit `5407611` llevó el código a GitHub `main`; Render ya exige rol administrador en escrituras (403 para token de otro rol, 404 para administrador con ID inexistente; sin alterar datos). Vercel auto-desplegó `dpl_t1Am3Y9ZbhzLQfjPQ2DA8KrUquYL` READY. La regresión pública a 1440/375 px volvió a pasar: cinco secciones precargadas sin peticiones nuevas al navegar, filtros y actualización con consultas nuevas, y navegación temprana a Eventos. La regla del proyecto exige nuevo OK específico para un próximo push/despliegue.
