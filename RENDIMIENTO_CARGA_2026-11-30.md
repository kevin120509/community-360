# Community 360 — demora inicial de datos (30 de noviembre de 2026)

## Diagnóstico

En Vercel, antes de este cambio, el Resumen mostró sus cifras a los ~2.6–2.8 segundos. La consulta `/dashboard/v2/resumen` tardó ~1.8–2.0 segundos. El frontend ya precargaba las secciones y no hacía nuevas peticiones al navegar una vez listas; el cuello de botella restante estaba en el backend: `db.fetch_one` y `db.fetch_all` abrían y cerraban una conexión TLS a YugabyteDB por cada sentencia. En una prueba de solo lectura, tres consultas simples tardaron 2.1 s así y 0.8 s usando una sola conexión.

## Cambio local

`backend/db.py` conserva hasta ocho conexiones por proceso, con límite de concurrencia y cola segura entre hilos. Devuelve cada conexión con transacción limpia, descarta las cerradas, valida las que llevan más de 30 segundos sin usarse y reintenta una lectura si hubo desconexión. No cambia el esquema, las consultas SQL ni las credenciales. Las escrituras conservan su `commit` explícito y no se reintentan automáticamente.

`scripts/test_db_pool.py` comprueba reutilización, limpieza de transacción, reemplazo de conexión cerrada y validación tras inactividad sin tocar la base real.

## Verificación

- `py_compile`, `scripts/test_db_pool.py` y `scripts/test_metricas_http.py`: PASS.
- Base real en solo lectura: tres consultas con la reserva caliente tardaron ~0.75 s frente a ~2.1 s con conexiones nuevas; diez lecturas simultáneas conservaron el mismo resultado y una conexión cerrada se reemplazó.
- API local con base real: Resumen pasó de 1.46 s (primer acceso) a 0.71 s (segundo); Participación y Eventos siguieron alrededor de 1.4 s porque ejecutan varias sentencias SQL. Todas respondieron 200 y no se hicieron escrituras.
- Navegador local 1440/375 contra API local: Resumen visible en ~1.6–1.9 s con backend calentado; las cinco secciones mostraron datos sin consultas nuevas tras el precargado. Regresión de Resumen, Participación, Retención, Conversaciones y Eventos PASS, sin errores JS ni overflow; escrituras bloqueadas en QA.

Los tiempos locales y públicos tienen rutas de red distintas. No afirmar una cifra de mejora en producción hasta medirla después del despliegue. Un arranque en frío de Render todavía puede requerir espera; esta corrección evita conexiones nuevas por cada sentencia cuando el proceso está activo.

## Publicación y comprobación pública

Kevin autorizó publicar esta corrección. El commit `7ca8a15` se envió a GitHub `main` y Render confirmó **Deploy succeeded / Live** para ese mismo commit. `/health` respondió 200. Vercel respondió 200 en `https://frontend-two-ecru-18.vercel.app/` y conservó el frontend con precarga; el cambio de rendimiento está en la API que usa esa página.

En Chrome automatizado contra Vercel, el Resumen mostró datos a los 2247 ms (1440 px) y 1881 ms (375 px) en una corrida; otra corrida dio 1721 y 1584 ms. Antes del cambio se había medido ~2600–2800 ms. Son observaciones de pocas corridas, no una garantía de tiempo fijo. La API `/dashboard/v2/resumen` tardó ~1172–1174 ms en la primera corrida pública, frente a ~1800–2000 ms antes. Las otras respuestas de precarga tardaron hasta ~2.9 s al ejecutarse en paralelo; navegar tras precarga no hizo nuevas peticiones y cada sección abrió en ~0.1–0.4 s en la prueba.

Regresión pública 1440/375: Resumen, Participación, Retención, Conversaciones y Eventos PASS, sin errores JavaScript ni desbordamiento horizontal. Prueba adicional de cinco secciones, filtros y navegación temprana a Eventos PASS. Los scripts de QA bloquearon POST/PUT/PATCH/DELETE, por lo que no modificaron datos de producción.

**Límite vigente:** Render usa una instancia gratuita que se suspende por inactividad; el primer acceso tras ese periodo puede tardar mucho más. La reutilización de conexiones acelera consultas cuando el proceso está activo, pero no elimina el arranque en frío de la instancia.
