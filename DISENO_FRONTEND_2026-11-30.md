# Community 360 — diseño esmeralda y decisiones funcionales (30 de noviembre de 2026)

## Estado y fuente de verdad

**Estado posterior a la publicación:** el frontend oscuro esmeralda está en Vercel desde el 30 de noviembre de 2026, deployment `dpl_8yDoGhsL7tFTuQt2TfvwxHiAFhrx`, alias `https://frontend-two-ecru-18.vercel.app`. Se publicó directamente con un paquete compilado localmente. GitHub sigue en `a14ae08` y Render conserva el backend anterior; el control nuevo de rol administrador para escrituras REST aún no está publicado. El PDF `entregables/Community 360 - Reporte final actualizado V2.pdf` documenta la versión previa a esta pasada visual.

Kevin corrigió explícitamente la dirección visual: **modo oscuro con esmeralda**, no modo claro. Usar la maqueta `community360-ui.html` solo para composición y ritmo visual; no copiar sus cifras ficticias. Solo hay rol `administrador`. El CRUD de interacciones se prueba en Postman; no agregar formularios CRUD al panel. «En riesgo» procede del archivo importado y sirve para priorizar una revisión; no es una predicción de abandono. El tiempo real fue retirado y no debe reintroducirse.

## Implementación local

| Área | Cambio |
| --- | --- |
| Identidad | `frontend/src/index.css` define fondo `#0A1712`, barra lateral `#10231B`, superficies `#15271F`, acento esmeralda `#82E5B2`; ámbar `#F0C174` para aviso, coral `#F18C88` para negativos y lila `#C8A7EB` para series secundarias. Texto claro sobre superficies oscuras. `frontend/index.html` establece el color del navegador y tipografías Inter y Space Grotesk. |
| Acceso y estructura | `frontend/src/App.tsx` divide el inicio de sesión en panel descriptivo y formulario sin cifras inventadas. El tablero mantiene navegación lateral y usa una tarjeta contenida en escritorio; en móvil la navegación queda arriba. Las tarjetas de señales distinguen actividad, riesgo y clima con bordes semánticos. |
| Datos y gráficos | Las secciones en `frontend/src/sections/` toman los colores de las variables CSS, eliminando los tonos verde/azul anteriores. `shared.tsx` centraliza estados visuales de botones y etiquetas. Se conservan indicadores, filtros, API y navegación existentes. |
| Riesgo | Resumen y Retención explican en pantalla que `en_riesgo` es clasificación importada, no predicción. Las tarjetas de Retención presentan los estados con acentos distintos. |
| Movimiento | Entrada de sección de 540 ms, tarjetas de señales de 620 ms y transiciones breves de interacción; no hay decoración en movimiento continuo. `prefers-reduced-motion` desactiva las entradas. |
| Escrituras REST | `backend/security.py` aporta `require_admin`; `backend/routers/datos.py` lo aplica a POST/PUT/DELETE de interacciones. Las rutas de lectura conservan su protección JWT. No se añadieron controles CRUD al frontend. |

## Verificación realizada

- `npm run build`: PASS (TypeScript y Vite).
- `python -m py_compile backend/security.py backend/routers/datos.py`: PASS.
- `scripts/test_metricas_http.py` en entorno Python aislado: PASS. Tokens de otro rol reciben 403 en POST/PUT/DELETE antes de tocar la base; el token administrador llega al manejador. La base se simuló; no se realizaron escrituras reales.
- Navegador local con API de solo lectura y token de QA en memoria: acceso, Resumen y Eventos a 1440, 768 y 375 px; Retención y explicación de riesgo; movimiento reducido: PASS, sin desbordamiento horizontal ni errores JS. Regresión de Resumen, Participación, Retención, Conversaciones y Eventos a 1440/375: PASS. Las peticiones de escritura se bloquearon durante QA.
- Comprobación de contraste de la paleta: texto principal, secundario, acentos y fondo superan 4.5:1 en las combinaciones medidas.

## Publicación, límites y siguiente paso

Vercel: `npm run build` local PASS con `VITE_API_URL` de producción; el bundle `index-DZGzhpob.js` contiene esa URL. El build remoto inicial falló (`vite: command not found`) y el `vercel build --prod` local falló al invocar `cmd.exe`; se armó la salida estática a partir de `dist` y se publicó con `vercel deploy --prebuilt --prod --yes`. El deployment resultó READY y el dominio habitual sirvió el nuevo bundle/CSS (HTTP 200). Render `/health` respondió 200. En el dominio público, QA de solo lectura a 1440 y 375 px pasó en Resumen, Participación, Retención, Conversaciones y Eventos, sin errores JavaScript ni overflow. Se bloquearon todas las peticiones POST/PUT/PATCH/DELETE del navegador de QA; no se tocó la base.

El control de rol del backend sigue local y no se ha comprobado en Render. Antes de cualquier push o despliegue adicional se necesita el OK específico de Kevin según `AGENTS.md`. Con autorización para GitHub/Render, sincronizar los cambios trazables y desplegar backend; después verificar 403 para un token sin rol administrador y una ruta de lectura. No colocar credenciales ni tokens en la documentación.
