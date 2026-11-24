# -*- coding: utf-8 -*-
# Genera un PDF para LEER (no es entregable formal): resume las 6 fases que pide
# el documento del profe (COMMUNITY 360 BDEN) y lo que hicimos en cada una.
import os
from reportlab.lib.pagesizes import letter
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT
from reportlab.platypus import (SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
                                PageBreak, ListFlowable, ListItem, KeepTogether)

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# Ruta de salida: por defecto en entregables/, pero se puede sobrescribir con la
# variable de entorno RESUMEN_OUT (util si el PDF esta abierto y bloqueado).
OUT = os.environ.get("RESUMEN_OUT") or os.path.join(RAIZ, "entregables", "Resumen_Fases_Community360.pdf")
ACC = colors.HexColor("#1E40AF")      # azul marino del proyecto
ACC2 = colors.HexColor("#3B82F6")     # azul claro
OK = "#15803D"                        # verde "hecho"
WARN = "#B45309"                      # ámbar "pendiente"
LIGHT = colors.HexColor("#eef2fb")

ss = getSampleStyleSheet()
H1 = ParagraphStyle('H1', parent=ss['Heading1'], fontSize=14, textColor=ACC, spaceBefore=14, spaceAfter=4)
H2 = ParagraphStyle('H2', parent=ss['Heading2'], fontSize=11, textColor=colors.HexColor("#1a1a1a"), spaceBefore=7, spaceAfter=2)
BODY = ParagraphStyle('Body', parent=ss['BodyText'], fontSize=10, leading=14, alignment=TA_JUSTIFY, spaceAfter=5)
SMALL = ParagraphStyle('Small', parent=ss['BodyText'], fontSize=9, leading=12, alignment=TA_LEFT, spaceAfter=2)
CELL = ParagraphStyle('Cell', parent=ss['BodyText'], fontSize=8.5, leading=11)
CELLH = ParagraphStyle('CellH', parent=ss['BodyText'], fontSize=8.7, leading=11, textColor=colors.white, fontName='Helvetica-Bold')

def P(t, s=BODY): return Paragraph(t, s)
def bullets(items, s=SMALL):
    return ListFlowable([ListItem(P(i, s)) for i in items], bulletType='bullet', start='•', leftIndent=12, spaceBefore=1)

def table(data, widths):
    rows = [[Paragraph(c, CELLH if r == 0 else CELL) for c in row] for r, row in enumerate(data)]
    t = Table(rows, colWidths=widths, repeatRows=1)
    t.setStyle(TableStyle([('BACKGROUND', (0, 0), (-1, 0), ACC),
        ('GRID', (0, 0), (-1, -1), 0.4, colors.HexColor("#c9cde0")),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('TOPPADDING', (0, 0), (-1, -1), 4), ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ('LEFTPADDING', (0, 0), (-1, -1), 5), ('RIGHTPADDING', (0, 0), (-1, -1), 5),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, LIGHT])]))
    return t

def fase(num, titulo, pide, hicimos, estado_hex, estado_txt):
    chip = f'<font color="{estado_hex}"><b>[ {estado_txt} ]</b></font>'
    out = [P(f'Fase {num}. {titulo}', H1), P(chip, SMALL)]
    out += [P("Lo que pide el profe:", H2), bullets(pide)]
    out += [P("Lo que hicimos:", H2), bullets(hicimos)]
    out += [Spacer(1, 4)]
    return out

story = []
pc = lambda t, sz, b=False, sp=4, col="#1a1a1a": Paragraph(
    t, ParagraphStyle('pc', parent=ss['Title'], alignment=TA_CENTER, fontSize=sz, leading=sz + 4,
                      spaceAfter=sp, fontName='Helvetica-Bold' if b else 'Helvetica', textColor=colors.HexColor(col)))

# ---------- Portada compacta ----------
story += [Spacer(1, 0.6 * cm)]
story += [pc("COMMUNITY 360", 24, True, 4, "#1E40AF")]
story += [pc("Las 6 fases que pide el profe y qué hicimos en cada una", 12, False, 16)]
story += [pc("Bases de Datos en la Nube — Unidad III", 10, False, 2)]
story += [pc("Alumno: Vargas Guzmán Kevin Aarón · Mérida, Yucatán", 10, False, 14)]

intro = ("Este documento es una guía de lectura: resume, en lenguaje sencillo, el problema que plantea "
         "el profesor (una comunidad virtual cuyos datos están en dos archivos CSV con errores, duplicados, "
         "campos vacíos y una regla de privacidad) y las seis fases que exige su documento. Para cada fase se "
         "anota qué pide y qué construimos nosotros. El objetivo del profe: integrar y limpiar esos datos, "
         "guardarlos en una base de datos en la nube y montar un sistema web seguro que combine consultas "
         "históricas (API REST) con actualizaciones en tiempo real (WebSockets), todo sobre datos reales.")
story += [P(intro)]
story += [Spacer(1, 2)]

# ---------- Fase 1 ----------
story += fase(1, "Análisis y modelado de datos",
    ["Inspeccionar los dos CSV: atributos, tipos de datos y dependencias.",
     "Reconocer la relación usuarios ↔ interacciones por <b>id_usuario</b> e identificar campos multivaluados.",
     "Diseñar el modelo de datos del paradigma elegido.",
     "Entregar: diccionario de datos, comparativa SQL vs. NoSQL, diagrama entidad-relación y justificación técnica."],
    ["Analizamos ambos CSV: <b>1,068 usuarios</b> y <b>1,000 interacciones</b>; detectamos nulos, duplicados y <b>793 interacciones huérfanas</b> (su usuario no existe en el padrón).",
     "Elegimos <b>SQL + JSONB sobre YugabyteDB Aeon</b> (YSQL, compatible con PostgreSQL), una herramienta nueva y con nube gratuita; lo justificamos con una comparativa SQL vs. NoSQL.",
     "Diseñamos un modelo relacional <b>normalizado (3NF)</b>: tablas de catálogo para los textos que se repiten (interés, plataforma, país, tema, etc.) enlazadas por ID.",
     "Entregamos diccionario de datos, DER (archivo <b>community360.dbml</b>) y el PDF <b>PROY_U3_Fase1</b>."],
    OK, "HECHO")

# ---------- Fase 2 ----------
story += fase(2, "Limpieza, transformación y carga (ETL)",
    ["Un script reproducible con 8 pasos: quitar duplicados, normalizar nulos, estandarizar, validar tipos, "
     "verificar referencias, borrar datos geográficos sin consentimiento, generar archivos depurados y cargar en la nube.",
     "Los registros huérfanos se documentan en <b>cuarentena</b> (no se borran en silencio) y se guarda una <b>bitácora</b>."],
    ["Escribimos <b>scripts/etl.py</b> con las 8 etapas; genera los archivos limpios en <b>datos/limpios/</b>.",
     "Las <b>793 huérfanas</b> van a la tabla <b>cuarentena_interacciones</b>; a los <b>171 usuarios sin consentimiento</b> se les elimina la ubicación.",
     "Cargamos en YugabyteDB: 10 catálogos, <b>1,068 usuarios</b>, <b>207 interacciones válidas</b>, 793 en cuarentena y las ubicaciones permitidas; queda registro en <b>bitacora_carga</b>.",
     "Entregamos el PDF <b>PROY_U3_Fase2</b> con la auditoría de calidad y las evidencias."],
    OK, "HECHO")

# ---------- Fase 3 ----------
story += fase(3, "Sistema de autenticación (login seguro)",
    ["Pantalla de login que valida contra la base en la nube.",
     "Contraseñas con hash seguro, sesiones/tokens, rutas del dashboard protegidas y endpoints REST que exigen autenticación.",
     "Cierre de sesión y credenciales en variables de entorno; nada de contraseñas en texto plano ni en el frontend."],
    ["<b>backend/routers/auth.py</b>: el login valida contra la tabla <b>usuarios_sistema</b>.",
     "Contraseñas con <b>bcrypt</b> (hash); la sesión usa un <b>token JWT</b> (caduca a las 8 horas).",
     "Todas las rutas de datos y dashboard exigen el token; hay botón de cerrar sesión.",
     "Las claves (JWT y conexión) viven en el archivo <b>.env</b>, nunca en el código ni en el navegador."],
    OK, "HECHO")

story += [PageBreak()]

# ---------- Fase 4 ----------
story += fase(4, "API REST",
    ["Una API REST para consultar el histórico y <b>administrar las interacciones</b>.",
     "Validar los datos recibidos y devolver códigos HTTP apropiados."],
    ["API en <b>FastAPI</b> con documentación automática (Swagger en /docs) y todas las rutas protegidas con token.",
     "<b>Consultas:</b> usuarios, interacciones (con filtros), perfil de un usuario, dispositivos e indicadores del dashboard.",
     "<b>Administrar interacciones:</b> <b>crear (POST)</b>, <b>editar (PUT)</b> y <b>borrar (DELETE)</b> interacciones, pensado para operarse desde Postman.",
     "Valida los datos y devuelve códigos correctos: 401 sin token, 400 si el usuario no existe, 422 si el sentimiento está fuera de rango (-1 a 1) y 404 si la interacción no existe."],
    OK, "HECHO")

# ---------- Fase 5 ----------
story += fase(5, "WebSockets (tiempo real)",
    ["Comunicación en tiempo real que notifique cambios sin recargar la página.",
     "Los indicadores se recalculan al cambiar los datos.",
     "<b>Restricción:</b> las interacciones nuevas, modificadas o eliminadas se mandan solo desde Postman; el dashboard <b>no</b> debe tener formularios para esas operaciones."],
    ["<b>backend/routers/ws.py</b>: un WebSocket (con token) que envía los <b>KPIs reales</b> recalculados desde la base cada pocos segundos; quitamos todo lo que estaba simulado.",
     "El dashboard cumple la restricción: es solo de lectura/análisis, no tiene formularios para crear ni borrar interacciones (esos cambios se mandan desde Postman).",
     "<b>Probado:</b> al crear una interacción desde Postman los indicadores suben en vivo (p. ej. interacciones 207 → 208) y al borrarla vuelven a bajar; así se cierra la demostración que pide el profe."],
    OK, "HECHO")

# ---------- Fase 6 ----------
story += fase(6, "Dashboard analítico",
    ["Interfaz responsiva que combine histórico (REST) y tiempo real (WebSockets).",
     "Indicadores con definición matemática documentada; gráficas de barras, dona, mapa de calor, etc.",
     "Los datos deben ser los reales de la nube, <b>sin valores estáticos ni simulados</b>."],
    ["Dashboard en <b>React</b> (responsivo, modo oscuro azul/ámbar) con login, menú por secciones, KPIs con contador animado y varias gráficas (sentimiento, temas, edades, dispositivos, país, fecha).",
     "Secciones extra de <b>Interacciones</b> (filtros + buscador + exportar CSV + perfil de usuario) y <b>Explorar</b> (“agrupar por” a elección) para consultas más detalladas.",
     "Panel de <b>Tiempo real</b> alimentado por el WebSocket con los KPIs reales y la hora de última actualización.",
     "Todo lee datos reales de YugabyteDB mediante la API; <b>ya no hay nada simulado</b>."],
    OK, "HECHO")

# ---------- Tabla resumen ----------
story += [Spacer(1, 6), P("Resumen rápido", H1)]
story += [table([
    ["Fase", "Qué es", "Estado"],
    ["1. Análisis y modelado", "Estudiar los CSV y diseñar el modelo (normalizado 3NF)", "Hecho"],
    ["2. Limpieza y carga (ETL)", "Script de 8 pasos; cuarentena y bitácora; carga en la nube", "Hecho"],
    ["3. Autenticación", "Login con bcrypt + token JWT; rutas protegidas", "Hecho"],
    ["4. API REST", "Consultar + crear/editar/borrar interacciones, con token", "Hecho"],
    ["5. WebSockets", "KPIs reales en tiempo real; reflejan los cambios de Postman", "Hecho"],
    ["6. Dashboard", "React con histórico (REST) + tiempo real; datos reales", "Hecho"],
], [3.9 * cm, 8.2 * cm, 3.2 * cm])]

nota = ("<b>En una frase:</b> las seis fases están completas y probadas contra la base real. "
        "La API consulta y además permite crear, editar y borrar interacciones desde Postman con "
        "validación y códigos HTTP correctos; esos cambios se reflejan en vivo en los indicadores del "
        "dashboard mediante el WebSocket, cerrando la demostración que pide el profe.")
story += [Spacer(1, 8), P(nota)]

SimpleDocTemplate(OUT, pagesize=letter, topMargin=1.6 * cm, bottomMargin=1.6 * cm,
                  leftMargin=1.8 * cm, rightMargin=1.8 * cm,
                  title="Resumen de fases - Community 360",
                  author="Vargas Guzman Kevin Aaron").build(story)
print("OK ->", OUT)
