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

## Publicación

**Pendiente.** La autorización de Kevin para Vercel en su petición actual no publica por sí sola `backend/db.py` en Render. `AGENTS.md` exige OK específico para cada push y despliegue. Se solicitó autorización para GitHub y Render. Al publicar, comprobar `/health`, los permisos de escritura con ID inexistente, Resumen y las cinco secciones en el dominio Vercel; no escribir registros reales.
