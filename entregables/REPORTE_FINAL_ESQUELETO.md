# Esqueleto del Reporte Final — COMMUNITY 360

> **Cómo usar este archivo (léelo primero):**
> Esto es un **andamio** con los datos técnicos ya reunidos y preguntas guía. **La redacción
> final la escribes TÚ, con tus propias palabras.** Los lineamientos penalizan el texto que
> "suene a IA" (frases genéricas, adjetivos exagerados, estructura de chat). Por eso aquí NO
> hay párrafos listos para copiar: hay hechos, listas y preguntas. Tú cuentas la historia.
> - Formato final: **PDF con normas APA 7** (portada APA, interlineado, citas y referencias si usas fuentes).
> - Nombre del archivo: **`PROY_U3_Final_Vargas_Kevin.pdf`** (ajusta a tu apellido y nombre reales).
> - El reporte NO es un manual de código; es una explicación clara y argumentada de la solución.

---

## 1. Portada Institucional (APA 7)

Datos que debe llevar la portada (formato APA 7, centrado):
- **Universidad:** Universidad Tecnológica Metropolitana (confirma el nombre oficial que usa tu escuela).
- **Carrera:** (la tuya — rellénala).
- **Asignatura:** Bases de Datos en la Nube (Unidad III).
- **Título formal del proyecto:** *COMMUNITY 360: Arquitectura de datos en la nube y dashboard analítico en tiempo real.*
- **Nombre completo del alumno:** (el tuyo).
- **Fecha de entrega:** (la fecha real).

---

## 2. Descripción General del Sistema y Solución Planteada

**Qué contar (con tus palabras):** qué problema resuelve COMMUNITY 360 — integrar y analizar la
información de una comunidad virtual (usuarios e interacciones que venían en archivos de Excel) en
un tablero único, en la nube, para poder tomar decisiones.

**Los 4 módulos integrados (descríbelos breve, con tus palabras):**
- **Autenticación (Login):** acceso con usuario y contraseña; el sistema entrega un *token* y sin
  él no se puede ver nada. Las contraseñas se guardan cifradas (hash bcrypt), nunca en texto.
- **Consulta de métricas históricas (REST):** el tablero pide los datos ya guardados mediante una
  API REST (gráficas, tabla de interacciones, explorador).
- **Actualización en vivo (WebSockets):** los indicadores se refrescan solos, sin recargar la
  página, por un canal WebSocket.
- **Cumplimiento de privacidad geográfica:** la ubicación (país) solo se conserva para los usuarios
  que dieron su consentimiento; a quienes no lo dieron se les quitó la geolocalización en el ETL.

**Resumen de la API desarrollada (dato exacto): 17 endpoints REST + 1 canal WebSocket.**
Agrupa así en el reporte y explica para qué sirve cada grupo y cómo lo usa el dashboard:

*Autenticación (2):*
- `POST /auth/login` — valida usuario/contraseña y entrega el token.
- `GET /auth/me` — dice quién es el usuario del token (ruta protegida de prueba).

*Dashboard / métricas (8, todas protegidas con token):*
- `GET /dashboard/kpis` — indicadores generales (usuarios, interacciones, dispositivos, consentimiento, sentimiento promedio).
- `GET /dashboard/interacciones-por-dispositivo`
- `GET /dashboard/usuarios-por-pais`
- `GET /dashboard/interacciones-por-fecha`
- `GET /dashboard/sentimiento-distribucion`
- `GET /dashboard/interacciones-por-tema`
- `GET /dashboard/usuarios-por-edad`
- `GET /dashboard/explorar` — consulta configurable: el usuario elige "agrupar por" (tema, canal, tipo, etc.) y filtros.

*Datos / administración (7, protegidas con token):*
- `GET /datos/usuarios`
- `GET /datos/interacciones` — con filtros (dispositivo, sentimiento, tema, rango de fechas).
- `GET /datos/usuario/{id_usuario}` — perfil de un usuario + sus últimas interacciones.
- `GET /datos/dispositivos`
- `POST /datos/interacciones` — **crear** una interacción (Fase 4).
- `PUT /datos/interacciones/{id}` — **editar** una interacción.
- `DELETE /datos/interacciones/{id}` — **borrar** una interacción.

*Tiempo real (1):*
- `WS /ws/metricas` — canal WebSocket que, tras validar el token, envía los KPIs reales de la base
  cada 5 segundos para mantener el tablero al día.

*(Hay además 2 rutas de sistema, `GET /health` y `GET /protegido/ejemplo`, que puedes mencionar o no.)*

---

## 3. Evolución del Stack Tecnológico

**Tecnologías finales (lista para el reporte):**
- **Base de datos en la nube:** YugabyteDB Aeon (SQL distribuido, compatible con PostgreSQL).
- **Backend / API:** Python con FastAPI (REST + WebSockets nativos); conexión con psycopg2.
- **Seguridad:** bcrypt (hash de contraseñas) + JWT (tokens de sesión).
- **Frontend:** React + Vite + TypeScript + Tailwind CSS.
- **Graficación:** Recharts.
- **Tiempo real:** WebSockets (del propio FastAPI).
- **Despliegue:** Vercel (frontend) + Render (backend).

**Modificaciones respecto a la Fase 1 (esto lo rellenas TÚ):**
- ¿Qué herramientas habías propuesto al inicio en la Fase 1?
- ¿Cambiaste alguna? (por ejemplo, de base de datos, de framework, de plataforma de despliegue).
- ¿Por qué motivo técnico u operativo lo cambiaste? Explícalo honestamente.

---

## 4. Análisis de Base de Datos y Escalabilidad (ENFOQUE PRINCIPAL)

Este es el apartado que más pesa. Motor implementado: **SQL distribuido (YugabyteDB)**.

**Datos de tu sistema hoy (para dar contexto real):**
- ~1,068 usuarios y ~207 interacciones cargadas desde Excel vía un ETL de limpieza.
- Modelo **normalizado a 3FN** con tablas de catálogo (canales, temas, idiomas, tipos, dispositivos).
- En el ETL se pusieron ~793 interacciones "huérfanas" en cuarentena y se quitó la geolocalización
  a quienes no dieron consentimiento.

**a) Soporte ante grandes volúmenes (analiza, con tus palabras, qué pasaría al pasar de ~1,000 a
cientos de miles de registros en tiempo real):**
- *A favor:* YugabyteDB es SQL **distribuido** (reparte los datos en "tablets" y puede crecer
  agregando nodos), así que la base en sí escala horizontalmente mejor que un PostgreSQL en un solo servidor.
- *Cuellos de botella que surgirían (puntos para que los expliques):*
  - El WebSocket recalcula los KPIs con **consultas de agregación completas cada 5 segundos**; con
    cientos de miles de filas eso se vuelve caro y lento (recorre toda la tabla cada vez).
  - **Un solo backend** (una instancia): muchas conexiones simultáneas lo saturarían.
  - Posible falta de **índices** en columnas clave de filtrado (`fecha_hora`, `id_usuario`, `tema`).
  - Sin **caché**: cada visita recalcula todo contra la base.
  - El nivel **gratuito** de la base corta conexiones ociosas (ya lo vimos) y tiene límites.

**b) Modificaciones propuestas para escalar (desarróllalas con tus palabras; elige las que te
convenzan y justifícalas):**
- Agregar **índices** en `fecha_hora`, `id_usuario` y columnas de filtro frecuentes.
- **Caché** de los KPIs (p. ej. Redis) o **vistas materializadas**, y refrescarlas por intervalos,
  en vez de recalcular todo en cada petición/WebSocket.
- Cambiar el WebSocket de "recalcular todo cada 5 s" a enviar **solo los cambios** o leer de la caché.
- **Pool de conexiones** (p. ej. PgBouncer) y varias instancias del backend detrás de un balanceador.
- **Particionar** la tabla de interacciones por fecha y usar **réplicas de lectura**.
- Subir del nivel gratuito a uno de pago con más recursos.
- Posible **esquema híbrido:** una base tipo NoSQL / series de tiempo para el flujo masivo de
  eventos crudos, y SQL para lo relacional y los reportes. (Argumenta si en tu caso convendría.)

---

## 5. Evidencias del Sistema Desplegado (capturas + descripción)

Toma capturas **legibles** de cada vista y acompáñalas de una descripción breve. Vistas a capturar:
Login, Resumen, Gráficas, Tiempo real, Interacciones (con el panel de detalle de un usuario) y Explorar.

**a) Arquitectura de consumo (qué usa WebSockets y qué usa REST, y por qué):**
- **Por WebSockets:** la sección **"Tiempo real"** y los indicadores "en vivo" del Resumen
  (la tarjeta "Datos en vivo" con el reloj y los KPIs). *Por qué:* son datos que cambian seguido y
  deben reflejarse al instante sin recargar (sobre todo después de un cambio hecho desde Postman).
- **Por REST:** el resto — los KPIs al cargar, todas las **Gráficas**, la tabla de **Interacciones**
  con sus filtros, el **perfil** de usuario y el **Explorador**. *Por qué:* son consultas históricas
  o bajo demanda; no necesitan un canal permanente, se piden cuando se abren.
- *Idea para justificar:* se eligió cada mecanismo según **la frecuencia de cambio** del dato y su
  impacto: lo que debe verse "al momento" va por WebSocket; lo que se consulta puntualmente, por REST.

**b) Justificación y utilidad de las métricas (describe cada una y para qué sirve a la comunidad):**
- *Interacciones por dispositivo:* en qué plataformas participa más la gente.
- *Usuarios por país:* dónde está tu comunidad (útil para decidir dónde organizar eventos presenciales).
- *Interacciones por fecha:* actividad en el tiempo (detectar picos y caídas).
- *Distribución de sentimiento (positivo/neutral/negativo):* el ánimo de la comunidad; el promedio
  solo puede engañar, por eso se muestra la distribución (detectar temas de molestia).
- *Interacciones por tema (top 10):* qué temas dominan (identificar temas críticos de moderación).
- *Usuarios por rango de edad:* a quién le hablas.
- *KPIs (usuarios, interacciones, consentimiento, sentimiento):* salud general de la comunidad.
- *Explorador:* permite al administrador "preguntarle" a los datos lo que quiera (agrupar y filtrar).
- (Conecta cada una con una decisión real: usuarios en riesgo de abandono, temas a moderar, dónde hacer eventos.)

**c) Pruebas de actualización en vivo (mínimo 3, en captura de pantalla dividida):**
Haz la petición desde **Postman** y, al lado, muestra el **dashboard** (sección Resumen o Tiempo real)
y cómo el número de interacciones cambia **solo, sin recargar**:
1. **POST** `/datos/interacciones` (crear) → el total de interacciones **sube**.
2. **PUT** `/datos/interacciones/{id}` (editar) → cambia el dato de esa interacción.
3. **DELETE** `/datos/interacciones/{id}` (borrar) → el total **baja**.
*(Recuerda: estas rutas piden token; primero haz login en Postman y usa el token en el encabezado
`Authorization: Bearer <token>`.)*

---

## 6. Enlaces de Despliegue y Credenciales de Evaluación (OBLIGATORIO)

- **Liga pública del frontend (Vercel):** https://frontend-two-ecru-18.vercel.app
- **Liga pública del backend (Render):** https://community360-api-t2c9.onrender.com
  - Documentación interactiva de la API (REST): https://community360-api-t2c9.onrender.com/docs
  - Nota: el backend está en el plan gratuito de Render; si lleva ~15 min sin uso, la **primera** visita puede tardar ~50 s en "despertar". Conviene abrirlo un minuto antes de la evaluación.
- **Usuario docente (ya creado y activo en el sistema):**
  - Usuario: `lizandro.reyes`
  - Correo (si aplica): `lizandro.reyes@utmetropolitana.edu.mx`
  - Contraseña: *(escribe en tu PDF la contraseña que viene en los lineamientos; NO la ponemos aquí
    en el repositorio por seguridad).*
  - Rol: administrador (ve todo el dashboard).

---

## 7. Conclusiones y Referencias Bibliográficas (APA 7)

**Conclusiones (con tus palabras):** reflexión personal — qué fue lo más difícil de llevar el
sistema a la nube, qué aprendiste (ETL, normalizar, API con token, WebSockets, desplegar), qué
harías distinto. Honesto y concreto, sin frases de relleno.

**Referencias (APA 7, solo si citaste fuentes):** documentación de FastAPI, YugabyteDB, React,
Recharts, etc. Formato APA 7 (autor/organización, año, título, URL).

---

### Recordatorio final
Escríbelo **con tu voz**, revisa que todo lo que digas coincida con tu proyecto real, cuida el
formato APA 7, pon las capturas legibles y respeta la fecha límite (no se aceptan entregas tardías).
