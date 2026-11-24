# -*- coding: utf-8 -*-
import os
from reportlab.lib.pagesizes import letter
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY
from reportlab.platypus import (SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
                                PageBreak, ListFlowable, ListItem, KeepTogether)
from reportlab.graphics.shapes import Drawing, Rect, String, Line

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(RAIZ, "entregables", "PROY_U3_Fase1_Vargas_Kevin.pdf")
ACC = colors.HexColor("#4a3cc7"); LIGHT = colors.HexColor("#eef0f8")

ss = getSampleStyleSheet()
H1 = ParagraphStyle('H1', parent=ss['Heading1'], fontSize=15, textColor=ACC, spaceBefore=14, spaceAfter=6)
H2 = ParagraphStyle('H2', parent=ss['Heading2'], fontSize=12, spaceBefore=8, spaceAfter=3)
BODY = ParagraphStyle('Body', parent=ss['BodyText'], fontSize=10, leading=14, alignment=TA_JUSTIFY, spaceAfter=5)
CELL = ParagraphStyle('Cell', parent=ss['BodyText'], fontSize=8.1, leading=10)
CELLH = ParagraphStyle('CellH', parent=ss['BodyText'], fontSize=8.3, leading=10, textColor=colors.white, fontName='Helvetica-Bold')

def P(t, s=BODY): return Paragraph(t, s)
def bullets(items): return ListFlowable([ListItem(P(i)) for i in items], bulletType='bullet', start='•', leftIndent=12)
def numbered(items): return ListFlowable([ListItem(P(i)) for i in items], bulletType='1', leftIndent=14)
def table(data, widths):
    rows = [[Paragraph(c, CELLH if r==0 else CELL) for c in row] for r,row in enumerate(data)]
    t = Table(rows, colWidths=widths, repeatRows=1)
    t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),ACC),('GRID',(0,0),(-1,-1),0.4,colors.HexColor("#c9cde0")),
        ('VALIGN',(0,0),(-1,-1),'MIDDLE'),('TOPPADDING',(0,0),(-1,-1),3),('BOTTOMPADDING',(0,0),(-1,-1),3),
        ('LEFTPADDING',(0,0),(-1,-1),5),('RIGHTPADDING',(0,0),(-1,-1),5),
        ('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white, LIGHT])]))
    return t

def er_diagram():
    d = Drawing(500, 330); white=colors.white; ink=colors.HexColor("#1a1a1a")
    def box(x, ytop, w, title, fields):
        bh = 18 + len(fields)*13 + 4
        d.add(Rect(x, ytop-bh, w, bh, fillColor=white, strokeColor=ACC, strokeWidth=0.8))
        d.add(Rect(x, ytop-18, w, 18, fillColor=ACC, strokeColor=ACC, strokeWidth=0.8))
        d.add(String(x+5, ytop-13, title, fontName='Helvetica-Bold', fontSize=8, fillColor=white))
        for i, f in enumerate(fields):
            d.add(String(x+5, ytop-18-13*(i+1)+4, f, fontName='Helvetica', fontSize=7, fillColor=ink))
    def rel(x1, x2, y, l, r):
        d.add(Line(x1, y, x2, y, strokeColor=ACC, strokeWidth=1))
        d.add(String(x1+1, y+3, l, fontName='Helvetica-Bold', fontSize=7.5, fillColor=ACC))
        d.add(String(x2-7, y+3, r, fontName='Helvetica-Bold', fontSize=7.5, fillColor=ACC))
    yt = 315
    box(4, yt, 116, "ubicacion_usuario", ["id_usuario (FK)","pais","ciudad","latitud","zona_horaria"])
    box(128, yt, 116, "usuarios", ["id_usuario (PK)","alias","estatus","consent._datos"])
    box(252, yt, 120, "interacciones", ["id_interaccion (PK)","id_usuario (FK)","id_dispositivo (FK)","tipo","etiquetas (jsonb)"])
    box(380, yt, 116, "ubicacion_interaccion", ["id_interaccion (FK)","pais","estado","ciudad"])
    ry = yt - 40
    rel(120, 128, ry, "1", "1")
    rel(244, 252, ry, "1", "N")
    rel(372, 380, ry, "1", "1")
    box(252, 175, 120, "dispositivos", ["id_dispositivo (PK)","nombre"])
    d.add(Line(312, 228, 312, 175, strokeColor=ACC, strokeWidth=1))
    d.add(String(316, 198, "N : 1", fontName='Helvetica-Bold', fontSize=7.5, fillColor=ACC))
    box(4, 92, 160, "cuarentena_interacciones", ["id_cuarentena (PK)","datos_originales (jsonb)"])
    box(180, 92, 140, "bitacora_carga", ["id_bitacora (PK)","detalle_calidad (jsonb)"])
    box(335, 92, 160, "usuarios_sistema", ["id (PK)","usuario (unico)","password_hash"])
    return d

story = []
pc = lambda t,sz,b=False,sp=4: Paragraph(t, ParagraphStyle('pc',parent=ss['Title'],alignment=TA_CENTER,fontSize=sz,leading=sz+4,spaceAfter=sp,fontName='Helvetica-Bold' if b else 'Helvetica',textColor=colors.HexColor("#1a1a1a")))
story += [Spacer(1,1.4*cm)]
story += [pc("UNIVERSIDAD TECNOLÓGICA METROPOLITANA",16,True,2), pc("DIVISIÓN TIC",12,False,18)]
story += [pc("BASES DE DATOS EN LA NUBE",13,True,2), pc("Unidad III — Persistencia en la nube, arquitectura de datos y consumo reactivo",10,False,40)]
story += [pc("COMMUNITY 360",22,True,4), pc("Arquitectura de datos en la nube y dashboard analítico en tiempo real",12,False,10)]
story += [pc("Fase 1 — Análisis, elección sustentada y modelado de datos",12,True,60)]
story += [pc("Alumno: Vargas Guzmán Kevin Aarón",12,True,4), pc("Asignatura: Bases de Datos en la Nube",10,False,4)]
story += [pc("Fecha de entrega: 20 de noviembre de 2026",10,False,4), pc("Mérida, Yucatán",10,False,4)]
story += [PageBreak()]

story += [P("2. Análisis exploratorio de los archivos CSV", H1)]
story += [P("La información proviene de dos archivos CSV que describen a los miembros de la comunidad y sus interacciones recientes. Ambos están relacionados y presentan inconsistencias que deben depurarse antes de persistir los datos en la nube.")]
story += [P("Estructura general", H2)]
story += [table([["Archivo","Registros","Columnas","Llave principal"],
                 ["comunidad_virtual_usuarios.csv","1,068","22","id_usuario"],
                 ["comunidad_virtual_1000_interacciones.csv","1,000","16","id_interaccion"]],[7.6*cm,2.5*cm,2.3*cm,3.2*cm])]
story += [Spacer(1,6), P("Atributos y tipos de datos", H2)]
story += [bullets([
  "<b>Identificadores y texto:</b> id_usuario, alias, id_interaccion, texto, tema, canal, tipo (cadenas).",
  "<b>Numéricos:</b> mensajes_30d, reacciones_30d, eventos_asistidos, comisiones_compradas, longitud_texto, reacciones_recibidas (enteros); latitud, longitud, sentimiento, sentimiento_promedio (decimales).",
  "<b>Booleanos:</b> es_artista y consentimiento_datos (llegan como 1/0 o si/no).",
  "<b>Fechas:</b> fecha_ingreso y ultima_actividad (usuarios); timestamp (interacciones)."])]
story += [Spacer(1,6), P("Valores nulos detectados", H2)]
story += [table([["Campo","Archivo","Nulos"],["latitud / longitud","usuarios","275"],
                 ["texto","interacciones","144"],["pais / estado / ciudad","interacciones","173"],
                 ["etiquetas","interacciones","231"]],[7*cm,5*cm,3*cm])]
story += [Spacer(1,6), P("Campos multivaluados y normalización", H2)]
story += [P("El campo <b>etiquetas</b> (interacciones) es multivaluado y de longitud variable; se almacena como <b>JSONB</b> (lista flexible) dentro de la misma tabla. Además, para un modelo más limpio, la <b>ubicación</b> (país, estado, ciudad, coordenadas y zona horaria) y el <b>dispositivo</b> se separan en tablas propias: ubicacion_usuario, ubicacion_interaccion y un catálogo de dispositivos.")]
story += [P("Relación entre los conjuntos de datos", H2)]
story += [P("Existe una relación <b>uno a muchos</b>: un usuario puede tener muchas interacciones, vinculadas por <b>id_usuario</b> (llave foránea). Se detectaron <b>793 interacciones cuyo id_usuario no existe</b> en el padrón (referencias huérfanas).")]
story += [P("Estrategia de depuración y privacidad", H2)]
story += [numbered([
  "Lectura en UTF-8 para corregir caracteres acentuados dañados.",
  "Eliminación de duplicados por identificador y verificación de alias/contenido.",
  "Normalización de nulos y estandarización de fechas, categorías y tipos.",
  "<b>Privacidad:</b> a los 171 usuarios con consentimiento_datos = \"no\" no se les crea registro de ubicación; la misma regla aplica a la ubicación de sus interacciones.",
  "<b>Integridad:</b> las 793 interacciones huérfanas se envían a una tabla de cuarentena documentada (no se eliminan).",
  "<b>Bitácora:</b> se registra todo el proceso (recibidos, aceptados, transformados, rechazados)."])]

story += [P("3. Comparativa técnica SQL vs. NoSQL", H1)]
story += [P("Los datos son tabulares, relacionados y de volumen fijo (aproximadamente 2,000 registros), con necesidad de integridad referencial y de consultas analíticas. La siguiente tabla contrasta ambos paradigmas frente a esos requerimientos.")]
story += [table([["Criterio","SQL (relacional)","NoSQL (documental)","Mejor aquí"],
  ["Estructura","Esquema fijo con tipos definidos","Esquema libre por documento","SQL: columnas fijas"],
  ["Integridad referencial","Llaves foráneas que se aplican solas","Sin llaves foráneas; se valida en código","SQL: detecta huérfanas"],
  ["Consultas y agregaciones","JOIN y GROUP BY nativos","Agregaciones limitadas; duplica datos","SQL: el dashboard agrega"],
  ["Escalabilidad","Vertical y distribuida","Horizontal masiva","Empate: ~2,000 filas"],
  ["Flexibilidad de esquema","Menor (salvo JSON/JSONB)","Alta","NoSQL, pero cubierto con JSONB"],
  ["Tiempo real","REST + WebSockets sobre el motor","Igual, a nivel de aplicación","Empate: capa de aplicación"]],
  [3.1*cm,4.2*cm,4.2*cm,3.5*cm])]
story += [Spacer(1,6), P("<b>Conclusión:</b> la mayor parte de los datos es estructurada y requiere integridad y agregaciones, fortalezas de SQL; la única necesidad de flexibilidad (listas variables) se resuelve dentro de SQL con <b>JSONB</b>, sin recurrir a un segundo motor.")]

story += [P("4. Elección sustentada de tecnología y arquitectura", H1)]
story += [P("Se elige una <b>arquitectura relacional con capacidades documentales (SQL + JSONB)</b> sobre <b>YugabyteDB Aeon</b>, usando su API <b>YSQL</b> (compatible con PostgreSQL), en su nivel gratuito en la nube.")]
story += [P("Por qué este enfoque", H2)]
story += [bullets([
  "Los datos son relacionales y requieren integridad (usuarios ↔ interacciones, cuarentena de huérfanas): el terreno natural de SQL.",
  "Las consultas del dashboard son agregaciones (participación por canal, temas, estatus, sentimiento), que SQL resuelve con GROUP BY.",
  "La flexibilidad que piden los campos variables (etiquetas) se obtiene con columnas JSONB dentro del mismo motor, sin añadir una segunda base de datos."])]
story += [P("Por qué YugabyteDB (herramienta nueva)", H2)]
story += [bullets([
  "Es una base SQL distribuida, compatible con PostgreSQL, no utilizada antes por el alumno (cumple el requisito de explorar una tecnología nueva; Astra DB ya se había usado).",
  "Ofrece un clúster gratuito en la nube (10 GB, un nodo), suficiente para el volumen del proyecto.",
  "Al disponer también de una cara NoSQL (YCQL), permite sustentar la comparativa de paradigmas con un mismo producto."])]
story += [P("Por qué no un híbrido de dos motores", H2)]
story += [P("Añadiría complejidad (dos conexiones, más código) sin un beneficio real, ya que JSONB cubre la parte flexible. Se prioriza la <b>coherencia entre el problema y la tecnología</b> sobre la cantidad de tecnologías utilizadas.")]

story += [P("5. Modelado formal de datos", H1)]
story += [P("El modelo es relacional y normalizado: la ubicación y el dispositivo se extraen a tablas propias. En total son <b>ocho tablas</b>. Las listas variables (etiquetas) y los registros rechazados se guardan como JSONB.")]
story += [table([["Tabla","Llave primaria","Llave foránea","Cardinalidad"],
  ["usuarios","id_usuario","—","1"],
  ["ubicacion_usuario","id_usuario","id_usuario → usuarios","1 a 1 con usuarios"],
  ["dispositivos","id_dispositivo","—","catálogo"],
  ["interacciones","id_interaccion","id_usuario → usuarios; id_dispositivo → dispositivos","N por usuario"],
  ["ubicacion_interaccion","id_interaccion","id_interaccion → interacciones","1 a 1 con interacciones"],
  ["cuarentena_interacciones","id_cuarentena","— (sin FK, a propósito)","independiente"],
  ["bitacora_carga","id_bitacora","—","independiente"],
  ["usuarios_sistema","id","—","independiente"]],[4.3*cm,3*cm,5.2*cm,2.8*cm])]
story += [Spacer(1,8), KeepTogether([P("Diagrama Entidad-Relación", H2), er_diagram()]), Spacer(1,8)]
story += [P("La ubicación vive en sus propias tablas (1 a 1): esto refuerza la privacidad, porque a los usuarios sin consentimiento simplemente no se les crea el registro de ubicación. La cuarentena no lleva llave foránea de forma intencional, pues almacena interacciones cuyo usuario no existe. El diagrama completo con todos los atributos se genera a partir del archivo community360.dbml en drawDB o dbdiagram.io.")]

story += [PageBreak(), P("6. Diccionario de datos", H1)]
def dic(title, data):
    story.append(P(title, H2)); story.append(table(data,[3.3*cm,1.7*cm,3.3*cm,1.2*cm,4.9*cm])); story.append(Spacer(1,8))
dic("Tabla: usuarios", [["Atributo","Tipo","Llave/Restricción","Oblig.","Descripción"],
 ["id_usuario","varchar","PK","Sí","Identificador único del miembro"],
 ["alias","varchar","not null","Sí","Nombre público o apodo"],
 ["fecha_ingreso","date","","Sí","Fecha en que se unió"],
 ["rango_edad","varchar","","No","Rango de edad (ej. 18-24)"],
 ["especie_fursona","varchar","","No","Especie del personaje (temática)"],
 ["interes_principal","varchar","","No","Interés principal declarado"],
 ["plataforma_principal","varchar","","No","Red donde más participa"],
 ["es_artista","boolean","","Sí","Si es creador (1) o no (0)"],
 ["mensajes_30d","int",">= 0","Sí","Mensajes en los últimos 30 días"],
 ["reacciones_30d","int",">= 0","Sí","Reacciones en 30 días"],
 ["eventos_asistidos","int",">= 0","Sí","Eventos a los que asistió"],
 ["comisiones_compradas","int",">= 0","Sí","Comisiones compradas"],
 ["sentimiento_promedio","numeric","-1 a 1","No","Sentimiento promedio de sus mensajes"],
 ["ultima_actividad","date","","No","Última fecha activa"],
 ["estatus","varchar","activo/en_riesgo/inactivo","Sí","Estado de participación"],
 ["consentimiento_datos","boolean","","Sí","Autoriza (1) o no (0) tratar su ubicación"]])
dic("Tabla: ubicacion_usuario", [["Atributo","Tipo","Llave/Restricción","Oblig.","Descripción"],
 ["id_usuario","varchar","PK, FK → usuarios","Sí","Usuario dueño (1 a 1)"],
 ["pais","varchar","","No","País"],["estado","varchar","","No","Estado o región"],
 ["ciudad","varchar","","No","Ciudad"],["latitud","numeric","","No","Coordenada"],
 ["longitud","numeric","","No","Coordenada"],["zona_horaria","varchar","","No","Zona horaria"]])
dic("Tabla: dispositivos", [["Atributo","Tipo","Llave/Restricción","Oblig.","Descripción"],
 ["id_dispositivo","serial","PK","Sí","Identificador del dispositivo"],
 ["nombre","varchar","único, not null","Sí","Android, iOS, Web, Escritorio"]])
dic("Tabla: interacciones", [["Atributo","Tipo","Llave/Restricción","Oblig.","Descripción"],
 ["id_interaccion","varchar","PK","Sí","Identificador único de la interacción"],
 ["id_usuario","varchar","FK → usuarios","Sí","Usuario que la realizó"],
 ["fecha_hora","timestamp","","Sí","Fecha y hora (columna timestamp del CSV)"],
 ["canal","varchar","","Sí","Red o canal (Telegram, Discord, etc.)"],
 ["tipo","varchar","","Sí","mensaje/comentario/reaccion/encuesta/rsvp"],
 ["texto","text","","No","Contenido del mensaje"],["tema","varchar","","No","Tema detectado"],
 ["sentimiento","numeric","-1 a 1","No","Sentimiento de la interacción"],
 ["idioma","varchar","","No","Idioma (es, en, etc.)"],
 ["id_dispositivo","int","FK → dispositivos","No","Dispositivo usado"],
 ["longitud_texto","int",">= 0","No","Número de caracteres"],
 ["reacciones_recibidas","int",">= 0","No","Reacciones que recibió"],
 ["etiquetas","jsonb","","No","Lista flexible de etiquetas"],
 ["metadatos","jsonb","","No","Datos extra por plataforma (opcional)"]])
dic("Tabla: ubicacion_interaccion", [["Atributo","Tipo","Llave/Restricción","Oblig.","Descripción"],
 ["id_interaccion","varchar","PK, FK → interacciones","Sí","Interacción dueña (1 a 1)"],
 ["pais","varchar","","No","País"],["estado","varchar","","No","Estado o región"],
 ["ciudad","varchar","","No","Ciudad"]])
story += [P("Tablas de apoyo", H2)]
story += [table([["Tabla","Campos clave","Descripción"],
 ["cuarentena_interacciones","id_cuarentena (PK), motivo, datos_originales (jsonb)","Guarda las interacciones huérfanas o rechazadas, sin eliminarlas"],
 ["bitacora_carga","id_bitacora (PK), recibidos, aceptados, rechazados, detalle_calidad (jsonb)","Registro reproducible de cada carga"],
 ["usuarios_sistema","id (PK), usuario (único), password_hash, rol","Credenciales del login del dashboard (contraseña con hash)"]],[4*cm,6*cm,5*cm])]

SimpleDocTemplate(OUT, pagesize=letter, topMargin=1.8*cm, bottomMargin=1.8*cm, leftMargin=1.8*cm, rightMargin=1.8*cm,
    title="Fase 1 - Community 360", author="Vargas Guzman Kevin Aaron").build(story)
print("OK ->", OUT)
