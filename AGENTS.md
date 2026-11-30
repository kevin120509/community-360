# Community 360 · Continuidad entre Codex y Claude

## Inicio de cada tarea

1. Lee el estado vigente al inicio de `CLAUDE.md` y la cola `PENDIENTES_COMMUNITY360.md`. Lee las secciones históricas y propuestas relacionadas con la tarea. Comprueba Git, el código y el entorno antes de dar por vigente una nota.
2. Consulta la memoria local de Claude en `~/.claude/projects/C--Users-kevin-Desktop-Escuela-Bases-de-Datos-Proyecto-U3-Community-360/memory/MEMORY.md`. Sigue sus referencias a `community360-stack.md` y `community360-local-only.md` cuando apliquen. Si faltan en otra máquina, usa el contexto versionable del proyecto. Aplica las decisiones de este proyecto y la solicitud vigente de Kevin.
3. Informa brevemente qué contexto revisaste y atiende el encargo actual. Al cerrar un hito, actualiza `CLAUDE.md` y el estado del pendiente correspondiente con fecha, archivos, comprobaciones, fallos y siguiente paso.

## Skills que ya usa el proyecto

Abre el `SKILL.md` aplicable antes de trabajar y consulta sus referencias cuando se necesiten. Usa las copias de `.agents/skills/` del ámbito correspondiente; las de `.claude/skills/` están disponibles como referencia equivalente documentada. Consulta primero las guías y revisa cualquier script antes de ejecutarlo.

| Trabajo | Skills y ubicación |
| --- | --- |
| Diseño y revisión de la interfaz | `frontend/.agents/skills/frontend-design`, `frontend/.agents/skills/accessibility` y `~/.claude/skills/ui-ux-pro-max` |
| Movimiento en la interfaz | `~/.claude/skills/animaciones-web`. Aplica las pautas pertinentes al panel y conserva el soporte de movimiento reducido. |
| Componentes React, estilos y compilación | `frontend/.agents/skills/` con `react-best-practices`, `composition-patterns`, `tailwind-css-patterns`, `typescript-advanced-types` o `vite` según la tarea. |
| Rutas y pruebas del backend | `backend/.agents/skills/` con `fastapi`, `fastapi-python` o `python-testing-patterns`. Consulta `fastapi-templates` y `python-executor` cuando se trabaje con plantillas o scripts de desarrollo. |

El proyecto tiene un frontend React/Vite y un backend Python/FastAPI. Aplica SEO a páginas públicas cuando corresponda. Cada push o despliegue requiere el OK de Kevin para esa ocasión. Usa las reglas del proyecto para las pruebas sobre datos reales y conserva credenciales y tokens fuera de los archivos de continuidad.
