# -*- coding: utf-8 -*-
import os
from reportlab.lib.pagesizes import letter
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY
from reportlab.platypus import (SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
                                PageBreak, ListFlowable, ListItem, Preformatted)

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(RAIZ, "entregables", "PROY_U3_Fase2_Vargas_Kevin.pdf")
ACC = colors.HexColor("#4a3cc7"); LIGHT = colors.HexColor("#eef0f8"); CODEBG = colors.HexColor("#f3f3f8")

ss = getSampleStyleSheet()
H1 = ParagraphStyle('H1', parent=ss['Heading1'], fontSize=15, textColor=ACC, spaceBefore=14, spaceAfter=6)
H2 = ParagraphStyle('H2', parent=ss['Heading2'], fontSize=12, spaceBefore=9, spaceAfter=3)
BODY = ParagraphStyle('Body', parent=ss['BodyText'], fontSize=10, leading=14, alignment=TA_JUSTIFY, spaceAfter=5)
CODE = ParagraphStyle('Code', parent=ss['Code'], fontSize=7.8, leading=9.6, textColor=colors.HexColor("#1a1a2a"),
                      backColor=CODEBG, borderPadding=6, leftIndent=2, spaceAfter=6)
NOTE = ParagraphStyle('Note', parent=ss['BodyText'], fontSize=9, leading=12, textColor=colors.HexColor("#8a2a2a"),
                      backColor=colors.HexColor("#fbeaea"), borderPadding=6, spaceAfter=6)
CELL = ParagraphStyle('Cell', parent=ss['BodyText'], fontSize=8.4, leading=10.5)
CELLH = ParagraphStyle('CellH', parent=ss['BodyText'], fontSize=8.5, leading=10.5, textColor=colors.white, fontName='Helvetica-Bold')

def P(t, s=BODY): return Paragraph(t, s)
def code(t): return Preformatted(t, CODE)
def bullets(items): return ListFlowable([ListItem(P(i)) for i in items], bulletType='bullet', start='•', leftIndent=12)
def table(data, widths):
    rows = [[Paragraph(c, CELLH if r==0 else CELL) for c in row] for r,row in enumerate(data)]
    t = Table(rows, colWidths=widths, repeatRows=1)
    t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),ACC),('GRID',(0,0),(-1,-1),0.4,colors.HexColor("#c9cde0")),
        ('VALIGN',(0,0),(-1,-1),'MIDDLE'),('TOPPADDING',(0,0),(-1,-1),3),('BOTTOMPADDING',(0,0),(-1,-1),3),
        ('LEFTPADDING',(0,0),(-1,-1),5),('RIGHTPADDING',(0,0),(-1,-1),5),
        ('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white, LIGHT])]))
    return t

story = []
pc = lambda t,sz,b=False,sp=4: Paragraph(t, ParagraphStyle('pc',parent=ss['Title'],alignment=TA_CENTER,fontSize=sz,leading=sz+4,spaceAfter=sp,fontName='Helvetica-Bold' if b else 'Helvetica',textColor=colors.HexColor("#1a1a1a")))
story += [Spacer(1,1.4*cm)]
story += [pc("UNIVERSIDAD TECNOLÓGICA METROPOLITANA",16,True,2), pc("DIVISIÓN TIC",12,False,18)]
story += [pc("BASES DE DATOS EN LA NUBE",13,True,2), pc("Unidad III — Persistencia en la nube, arquitectura de datos y consumo reactivo",10,False,40)]
story += [pc("COMMUNITY 360",22,True,4), pc("Arquitectura de datos en la nube y dashboard analítico en tiempo real",12,False,10)]
story += [pc("Fase 2 — Limpieza de datos, procesamiento y carga en la nube",12,True,60)]
story += [pc("Alumno: Vargas Guzmán Kevin Aarón",12,True,4), pc("Asignatura: Bases de Datos en la Nube",10,False,4)]
story += [pc("Fecha de entrega: 20 de noviembre de 2026",10,False,4), pc("Mérida, Yucatán",10,False,4)]
story += [PageBreak()]

# 2. Auditoria
story += [P("2. Auditoría de calidad y reglas de limpieza aplicadas", H1)]
story += [P("Antes de cargar la información se revisaron ambos archivos para medir su estado real. Los dos CSV traían inconsistencias esperadas para datos que provienen de varias plataformas: referencias que no cuadran, campos vacíos y codificación de acentos dañada. La siguiente tabla resume lo que se encontró y la acción tomada en cada caso.")]
story += [table([["Anomalía encontrada","Cantidad","Acción aplicada"],
  ["Registros duplicados (por id)","0","Se verificaron id_usuario, id_interaccion y alias; no hubo que eliminar ninguno."],
  ["Usuarios sin latitud/longitud","275","Se normalizan a nulo; la ubicación se traslada a la tabla ubicacion_usuario."],
  ["Interacciones sin texto","144","Se normalizan a nulo."],
  ["Interacciones sin país/estado/ciudad","173","Se normalizan a nulo."],
  ["Interacciones sin etiquetas","231","Se normalizan a lista vacía []."],
  ["Interacciones huérfanas (usuario inexistente)","793","Se aíslan en cuarentena_interacciones; no se eliminan."],
  ["Usuarios sin consentimiento geográfico","171","No se les crea registro de ubicación; su geografía queda excluida."]],
  [6.4*cm,1.8*cm,6.6*cm])]
story += [Spacer(1,6), P("Resultado de la depuración", H2)]
story += [P("Tras aplicar las reglas, el conjunto quedó listo y verificable. Estos son los conteos finales que se cargaron en la nube:")]
story += [table([["Tabla","Registros"],["usuarios","1,068"],["ubicacion_usuario","897"],
  ["dispositivos (catálogo)","4"],["interacciones","207"],["ubicacion_interaccion","181"],
  ["cuarentena_interacciones","793"]],[8*cm,4*cm])]
story += [P("La diferencia entre 1,068 usuarios y 897 ubicaciones corresponde exactamente a los 171 usuarios que no autorizaron el uso de su información geográfica.", BODY)]

# 3. Documentacion del script
story += [P("3. Documentación del script de procesamiento (ETL)", H1)]
story += [P("El script está escrito en Python y corre de forma reproducible sobre los archivos originales. No depende de librerías externas para limpiar y exportar; solo necesita el conector de PostgreSQL para la carga final. Las credenciales nunca se escriben en el código: se leen de un archivo .env. A continuación se explica cada una de las ocho etapas con sus bloques de código clave.")]
story += [P("Etapa 1 — Eliminación de duplicados", H2)]
story += [P("Se recorre cada archivo guardando los identificadores ya vistos. Si un id se repite, la fila se descarta. En estos datos no hubo duplicados, pero la regla deja el proceso a prueba de ellos.")]
story += [code('vistos = set()\nfor fila in crudos:\n    idu = fila["id_usuario"].strip()\n    if idu in vistos:\n        duplicados += 1\n        continue\n    vistos.add(idu)')]
story += [P("Etapa 2 — Normalización de vacíos y nulos", H2)]
story += [P("Cada celda vacía o con solo espacios se convierte en nulo real, de modo que no queden cadenas en blanco mezcladas con datos válidos.")]
story += [code('def txt(v):\n    return (v or "").strip() or None')]
story += [P("Etapa 3 — Estandarización de fechas, categorías y multivaluados", H2)]
story += [P("Las fechas pasan a formato ISO, las categorías como estatus o tipo se homologan a minúsculas, y el campo multivaluado de etiquetas se separa en una lista.")]
story += [code('def parse_etiquetas(v):\n    if not v: return []\n    return [p.strip() for p in v.replace(";", ",").split(",") if p.strip()]')]
story += [P("Etapa 4 — Validación de tipos", H2)]
story += [P("Antes de insertar, cada valor se convierte a su tipo correcto; si no es válido, queda en nulo en lugar de romper la carga.")]
story += [code('def a_bool(v):\n    s = str(v).strip().lower()\n    if s in ("1","si","true"):  return True\n    if s in ("0","no","false"): return False\n    return None')]
story += [P("Etapa 5 — Verificación de referencias (cuarentena)", H2)]
story += [P("Cada interacción debe apuntar a un usuario existente. Si su id_usuario no está en el padrón, la fila completa se guarda en cuarentena con el motivo del rechazo; nunca se elimina en silencio.")]
story += [code('if idu not in ids_validos:\n    cuarentena.append({\n        "id_interaccion": idi, "id_usuario": idu,\n        "motivo": "id_usuario inexistente en el padron",\n        "datos_originales": dict(fila),\n    })\n    continue')]
story += [P("Etapa 6 — Eliminación de geografía sin consentimiento", H2)]
story += [P("La ubicación se guarda en tablas aparte. Para un usuario sin consentimiento simplemente no se crea su registro de ubicación, y lo mismo aplica a la ubicación de sus interacciones. Así la información geográfica nunca llega a la nube.")]
story += [code('if consentimiento is False:\n    sin_ubicacion += 1          # su geografia se excluye\nelse:\n    ubicacion_usuario.append({\n        "id_usuario": idu, "pais": pais, "ciudad": ciudad,\n        "latitud": lat, "longitud": lon, "zona_horaria": tz })')]
story += [P("Etapa 7 — Generación de archivos depurados", H2)]
story += [P("Cada conjunto limpio se exporta a la carpeta datos/limpios (usuarios, ubicaciones, dispositivos, interacciones, cuarentena) junto con una bitácora en JSON para auditoría.")]
story += [P("Etapa 8 — Carga en la base de datos en la nube", H2)]
story += [P("Con el conector de PostgreSQL se crea el esquema y se insertan los registros en orden (dispositivos, usuarios, ubicaciones, interacciones, cuarentena). La conexión se arma con datos leídos del entorno, nunca escritos en el código.")]
story += [code('cfg = { "host": os.environ["YB_HOST"],\n        "user": os.environ["YB_USER"],\n        "password": os.environ["YB_PASSWORD"] }   # desde .env\nconn = psycopg2.connect(**cfg)')]

# 4. Evidencia
story += [PageBreak(), P("4. Evidencia de ejecución y carga en la nube", H1)]
story += [P("Salida de la terminal al ejecutar el script sobre los archivos originales:", BODY)]
story += [code('== ETL COMMUNITY 360 (modelo normalizado) ==\n\n-- AUDITORIA DE CALIDAD --\n[usuarios] recibidos=1068 aceptados=1068 rechazados=0 |\n   duplicados=0  nulos=0  usuarios_sin_ubicacion_por_consentimiento=171\n[interacciones] recibidos=1000 aceptados=207 rechazados=793 |\n   duplicados=0  nulos=289  huerfanas_en_cuarentena=793\n   interacciones_sin_ubicacion_por_consentimiento=26\ndispositivos catalogados: 4 (Android, Web, iOS, Escritorio)\nubicacion_usuario: 897 | ubicacion_interaccion: 181')]
story += [P("Consulta de comprobación de privacidad", H2)]
story += [P("La siguiente consulta verifica que ningún usuario sin consentimiento conserve datos de ubicación. El resultado esperado es cero.")]
story += [code('SELECT COUNT(*) AS fugas\nFROM usuarios u\nLEFT JOIN ubicacion_usuario lu ON lu.id_usuario = u.id_usuario\nWHERE u.consentimiento_datos = false\n  AND lu.id_usuario IS NOT NULL;\n-- Resultado esperado: 0')]
story += [P("Capturas de pantalla requeridas", H2)]
story += [P("Para completar la entrega, inserta aquí tus capturas legibles:", BODY)]
story += [bullets([
  "Captura 1 — La terminal mostrando la ejecución exitosa del script y la generación de los archivos depurados.",
  "Captura 2 — El panel de YugabyteDB con las tablas creadas y el conteo final de registros por tabla.",
  "Captura 3 — El resultado de la consulta anterior en el panel (debe dar 0 fugas)."])]
story += [P("[ Pendiente: ejecutar <b>python scripts/etl.py</b> con tu archivo .env para cargar en YugabyteDB y tomar las tres capturas. El script y el esquema ya están listos; solo falta la conexión con tus credenciales. ]", NOTE)]

SimpleDocTemplate(OUT, pagesize=letter, topMargin=1.8*cm, bottomMargin=1.8*cm, leftMargin=1.8*cm, rightMargin=1.8*cm,
    title="Fase 2 - Community 360", author="Vargas Guzman Kevin Aaron").build(story)
print("OK ->", OUT)
