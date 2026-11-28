# Handoff para Codex — Tablero V2 Community 360

**Fecha:** 2026-11-28 · **Autor:** Claude (director) · **Para:** Codex (constructor)

Este documento deja TODO documentado para que Codex termine lo que falta del
tablero V2, siguiendo el PDF `Community360_Plan_Funcional_y_Tecnico_V2.pdf` (el
plan que entregó Kevin). Regla de oro de este proyecto: **datos reales de la base
de datos, nunca inventados** (es un proyecto académico de Bases de Datos). No se
modifica el esquema ni los datos de la BD. Backend primero, frontend después.
Claude verifica cada fase (las 5 compuertas de `CLAUDE.md`). Push/despliegue solo
con el OK de Kevin.

---

## 1. Qué ya está hecho (no rehacer)

- **"Tiempo real" eliminado** del tablero. Commit local `306cfbb`. Se borró el
  componente `RealtimePanel`, su entrada de menú, su ruta de render y el icono
  `Radio`. Build (`npm run build`) PASS. Es solo interfaz; no tocó backend.
- El resto del rediseño V2 ya está en producción (rama `main`, Vercel).

## 2. Qué falta (el encargo)

El usuario pidió, textual: quitar Tiempo real (hecho); que **"Calidad de datos" se
entienda bien en la interfaz**; que **"Eventos" muestre información verdadera de la
base de datos y no se repita con ninguna otra sección**; y revisar si al **Resumen
le falta alguna gráfica** del documento. Condición de Kevin: **si para agregar
Eventos o Calidad hubiera que MODIFICAR la base de datos, NO se agregan.**

**Conclusión ya verificada por Claude (leyendo el esquema y el backend):
NO hace falta modificar la base de datos.** Todos los datos que necesitan Eventos
y Calidad ya están cargados por el ETL. Solo faltan **consultas de SOLO LECTURA**
(SELECT) nuevas y su pintado en el frontend. Por lo tanto, Eventos y Calidad SÍ se
pueden agregar.

---

## 3. RESUMEN — falta la gráfica de línea diaria

**Hallazgo:** el PDF establece que el Resumen lleve, además de las 3 señales
(Actividad / Retención / Clima), una **gráfica de línea de interacciones por día**.
Hoy el Resumen no la tiene.

- **NO requiere backend nuevo.** Ya existe el endpoint:
  `GET /dashboard/interacciones-por-fecha` → `backend/routers/dashboard.py:67`.
  Devuelve `{ "datos": [ { "fecha": "YYYY-MM-DD", "total": n }, ... ] }` ordenado
  por fecha. Son las ~207 interacciones de la ventana real (~2026-10-10 a 11-08).
- **Frontend:** en `frontend/src/App.tsx`, sección Resumen, agregar un
  `LineChart` de Recharts (ya se usa Recharts en el proyecto) con esos datos.
  Reutilizar el helper de llamada de `frontend/src/lib/api.ts`. Etiquetas en
  español desde `frontend/src/lib/labels.ts` (catálogo de etiquetas ya existente).
  Respetar el tema (variables CSS de `index.css`) y `prefers-reduced-motion`.

---

## 4. EVENTOS — datos reales, sin tocar la BD, sin duplicar otras secciones

**Qué datos usar (todos ya existen en la tabla `usuarios`, cargados por el ETL):**

- `usuarios.id_interes` → catálogo `intereses` (interés principal de cada usuario).
- `usuarios.id_plataforma` → catálogo `plataformas` (plataforma principal).
- `usuarios.eventos_asistidos` (int) → cuántos eventos asistió cada usuario.

**Por qué NO se repite con nada** (revisado contra el código actual): las demás
secciones muestran atributos de las *interacciones* (canal, tipo, tema, idioma,
dispositivo) y, de los *usuarios*, solo edad, estatus y país. **Interés principal,
plataforma principal y asistencia a eventos NO se muestran en ninguna parte.** Son
genuinamente nuevos.

**Backend — nuevo endpoint de solo lectura** (copiar el patrón exacto de
`usuarios-por-estatus`, `backend/routers/dashboard.py:134`: `LEFT JOIN` al catálogo
+ `COALESCE(..., '(sin dato)')` + `GROUP BY` + `db.fetch_all`; token ya lo exige el
`router` del archivo). Nombre propuesto: `GET /dashboard/eventos`:

```sql
-- 1) Usuarios por interés principal
SELECT COALESCE(it.nombre, '(sin dato)') AS interes, count(*) AS total
FROM usuarios u
LEFT JOIN intereses it ON it.id = u.id_interes
GROUP BY COALESCE(it.nombre, '(sin dato)')
ORDER BY total DESC;

-- 2) Usuarios por plataforma principal
SELECT COALESCE(pl.nombre, '(sin dato)') AS plataforma, count(*) AS total
FROM usuarios u
LEFT JOIN plataformas pl ON pl.id = u.id_plataforma
GROUP BY COALESCE(pl.nombre, '(sin dato)')
ORDER BY total DESC;

-- 3) Asistencia a eventos (en tramos) + resumen
SELECT
  count(*) FILTER (WHERE COALESCE(eventos_asistidos,0) = 0)            AS ninguno,
  count(*) FILTER (WHERE eventos_asistidos BETWEEN 1 AND 2)           AS pocos,
  count(*) FILTER (WHERE eventos_asistidos BETWEEN 3 AND 5)           AS varios,
  count(*) FILTER (WHERE eventos_asistidos >= 6)                      AS muchos,
  COALESCE(sum(eventos_asistidos),0)                                  AS total_asistencias,
  round(avg(eventos_asistidos)::numeric, 2)                           AS promedio
FROM usuarios;
```

Devolver un JSON tipo
`{ "por_interes": [...], "por_plataforma": [...], "asistencia": {...} }`.

**Frontend:** la sección `eventos` en `App.tsx` hoy es un `SectionPlaceholder`
("requiere endpoint"); reemplazarlo por: una barra de "usuarios por interés", una
barra/dona de "plataforma principal" y una tarjeta de asistencia a eventos
(ninguno/pocos/varios/muchos + promedio). Etiquetas en español desde `labels.ts`.
Nada de formularios de escritura (regla del PDF: el CRUD va por Postman).

---

## 5. CALIDAD DE DATOS — que se entienda en la interfaz, con datos reales

**Qué cuenta la sección:** la calidad/cobertura de la carga ETL — cuántos registros
llegaron, cuántos se aceptaron y cuántos se rechazaron y por qué. Es lo que el PDF
llama la cobertura (explica el 207 de ~1000 y los registros huérfanos).

**Qué datos usar (ya existen, cargados por el ETL):**

- Tabla `bitacora_carga`: `registros_recibidos`, `registros_aceptados`,
  `registros_transformados`, `registros_rechazados`, `detalle_calidad` (jsonb),
  `fecha_proceso`. (Esquema: `scripts/community360.dbml:119`.)
- Tabla `cuarentena_interacciones`: `motivo`, `fecha_rechazo` (una fila por registro
  rechazado). (Esquema: `scripts/community360.dbml:110`.)

**Backend — nuevo endpoint de solo lectura** `GET /dashboard/calidad` (mismo patrón
con token):

```sql
-- 1) Totales de la última carga (o suma de todas)
SELECT
  COALESCE(sum(registros_recibidos),0)   AS recibidos,
  COALESCE(sum(registros_aceptados),0)   AS aceptados,
  COALESCE(sum(registros_transformados),0) AS transformados,
  COALESCE(sum(registros_rechazados),0)  AS rechazados
FROM bitacora_carga;

-- 2) Rechazos agrupados por motivo (para explicar POR QUÉ se rechazaron)
SELECT COALESCE(motivo, '(sin motivo)') AS motivo, count(*) AS total
FROM cuarentena_interacciones
GROUP BY COALESCE(motivo, '(sin motivo)')
ORDER BY total DESC;
```

Devolver `{ "totales": {...}, "rechazos_por_motivo": [...] }`.

**Frontend:** la sección `calidad` hoy es `SectionPlaceholder`; reemplazarlo por un
panel claro, en lenguaje simple: tarjetas con recibidos / aceptados / rechazados y
el **% de aceptación**, una barra de rechazos por motivo, y una frase explicativa
("De N registros recibidos, se aceptaron M; los demás se rechazaron por…"). Que un
no-técnico lo entienda (es el requisito textual de Kevin).

---

## 6. Resto del PDF (solo si Kevin lo aprueba — NO arrancar sin OK)

El PDF propone además una reestructura mayor a **5 secciones** (Resumen,
Participación, Miembros/retención, Conversaciones = Moderación+Explorador, Eventos),
un **mapa de calor 7×24** (Participación › Horarios) y endpoints `v2` con un
protocolo de invalidación por WebSocket. Eso es un rediseño grande de arquitectura;
requiere aprobación explícita de Kevin y se decide aparte. Los puntos 3-5 de arriba
(gráfica del Resumen, Eventos, Calidad) se pueden hacer YA sin esa reestructura.

---

## 7. Archivos a tocar

- **Backend:** `backend/routers/dashboard.py` (2 endpoints nuevos: `/dashboard/eventos`
  y `/dashboard/calidad`). Nada más. No tocar `datos.py`, modelo ni datos.
- **Frontend:** `frontend/src/App.tsx` (Resumen: gráfica de línea; secciones Eventos
  y Calidad reales), `frontend/src/lib/api.ts` (tipos + llamadas nuevas),
  `frontend/src/lib/labels.ts` (etiquetas nuevas en español),
  `frontend/src/index.css` si hace falta estilo.

## 8. Cómo verificar (lo hace Claude entre fases)

- **Backend:** con token válido, `GET /dashboard/eventos` y `/dashboard/calidad`
  responden 200 con los datos reales; sin token → 401. Comparar los conteos contra
  un `SELECT` directo de solo lectura sobre la BD.
- **Frontend:** `npm run build` sin errores; abrir el tablero (Claude in Chrome) y
  ver Resumen con la línea diaria, Eventos con interés/plataforma/asistencia reales,
  Calidad entendible; 375 px sin desbordamiento; consola sin errores; que Eventos
  NO repita datos de otras secciones.
- **Cierre:** gobuster local sobre las rutas nuevas; commit local. Push/despliegue
  solo con OK de Kevin.

## 9. Reporte final de Codex (≤10 líneas)

Qué archivos cambió, qué endpoints agregó, qué pruebas corrió, riesgos. No afirmar
pruebas no ejecutadas. No borrar/desactivar pruebas. Nada de llaves ni datos
sensibles en el código.
