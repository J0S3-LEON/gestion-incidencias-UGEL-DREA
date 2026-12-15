"""Genera seed/ejemplos.sql: datos de demostración para Solicitudes y Actividades.

- Personas e instituciones son ficticias (correos @ejemplo.pe, sin cuenta de Firebase: no pueden ingresar).
- Las fechas son relativas al día en que se ejecuta el SQL, para que los plazos y la agenda tengan sentido.
- Es idempotente: cada fila se inserta solo si no existe, así que puede ejecutarse más de una vez.

Uso: python scripts/generar-ejemplos.py && npx wrangler d1 execute drea-db --local --file=seed/ejemplos.sql
"""

from pathlib import Path


def q(t):
    return "NULL" if t is None else "'" + str(t).replace("'", "''") + "'"


U = lambda e: f"(SELECT id FROM usuario WHERE email = {q(e)})"
IE = lambda c: f"(SELECT id FROM institucion WHERE codigo_modular = {q(c)})"
UG = lambda c: f"(SELECT id FROM ugel WHERE codigo = {q(c)})"
SV = lambda n, col="id": f"(SELECT {col} FROM servicio WHERE nombre = {q(n)})"
NOMBRE = lambda e: f"(SELECT nombres FROM usuario WHERE email = {q(e)})"


def hace(dias, horas=0):
    """Fecha y hora UTC de hace `dias` días (horario de oficina en Lima)."""
    return f"datetime('now', '-{dias} days', 'start of day', '+{14 + horas % 8} hours', '+{(dias * 7) % 50} minutes')"


def dia(rel):
    """Fecha (Lima) relativa a hoy: negativo = pasado."""
    return f"date('now', '-5 hours', '{rel:+d} days')"


INSTITUCIONES = [
    ("0900001", "I.E. N° 38001 Los Libertadores", "PRIMARIA", "Ayacucho", "UGEL-HUAMANGA"),
    ("0900002", "I.E. San Juan Bautista", "SECUNDARIA", "San Juan Bautista", "UGEL-HUAMANGA"),
    ("0900003", "I.E.I. N° 412 Carmen Alto", "INICIAL", "Carmen Alto", "UGEL-HUAMANGA"),
    ("0900004", "I.E. N° 38009 Jesús Nazareno", "PRIMARIA", "Jesús Nazareno", "UGEL-HUAMANGA"),
    ("0900005", "CETPRO Huamanga", "CETPRO", "Ayacucho", "UGEL-HUAMANGA"),
    ("0900006", "I.E. Gonzales Vigil", "SECUNDARIA", "Huanta", "UGEL-HUANTA"),
    ("0900007", "I.E. N° 38200 Luricocha", "PRIMARIA", "Luricocha", "UGEL-HUANTA"),
    ("0900008", "I.E.I. N° 135 San Miguel", "INICIAL", "San Miguel", "UGEL-LA-MAR"),
    ("0900009", "I.E. N° 38300 Cangallo", "PRIMARIA", "Cangallo", "UGEL-CANGALLO"),
    ("0900010", "I.E. Manuel Prado de Puquio", "SECUNDARIA", "Puquio", "UGEL-LUCANAS"),
    ("0900011", "I.E. Inmaculada Concepción de Coracora", "SECUNDARIA", "Coracora", "UGEL-PARINACOCHAS"),
]

# (email, nombres, rol, ugel, institucion)
USUARIOS = [
    ("drea.planificacion@ejemplo.pe", "Silvia Cárdenas Lozano", "DREA", None, None),
    ("drea.gestion@ejemplo.pe", "Óscar Ramos Prado", "DREA", None, None),
    ("ugel.huamanga@ejemplo.pe", "Jorge Bautista Aronés", "UGEL", "UGEL-HUAMANGA", None),
    ("esp.huamanga@ejemplo.pe", "Luis Alberto Vargas Prado", "ESPECIALISTA", "UGEL-HUAMANGA", None),
    ("esp.huamanga2@ejemplo.pe", "Patricia Huamaní Sulca", "ESPECIALISTA", "UGEL-HUAMANGA", None),
    ("esp.huanta@ejemplo.pe", "Raúl Cisneros Tello", "ESPECIALISTA", "UGEL-HUANTA", None),
    ("esp.lucanas@ejemplo.pe", "Nadia Pariona Quispe", "ESPECIALISTA", "UGEL-LUCANAS", None),
    ("dir.libertadores@ejemplo.pe", "Rosa Quispe Huamán", "DIRECTOR", "UGEL-HUAMANGA", "0900001"),
    ("dir.sanjuan@ejemplo.pe", "Carlos Gutiérrez Palomino", "DIRECTOR", "UGEL-HUAMANGA", "0900002"),
    ("dir.carmenalto@ejemplo.pe", "Ruth Ochoa Gamboa", "DIRECTOR", "UGEL-HUAMANGA", "0900003"),
    ("dir.huanta@ejemplo.pe", "Elena Mendoza Cárdenas", "DIRECTOR", "UGEL-HUANTA", "0900006"),
    ("dir.luricocha@ejemplo.pe", "Teófilo Huamán Llallahui", "DIRECTOR", "UGEL-HUANTA", "0900007"),
    ("dir.puquio@ejemplo.pe", "Julio Ayala Ccorahua", "DIRECTOR", "UGEL-LUCANAS", "0900010"),
    ("dir.coracora@ejemplo.pe", "Marisol Palomino Rojas", "DIRECTOR", "UGEL-PARINACOCHAS", "0900011"),
    ("doc.libertadores@ejemplo.pe", "Miguel Ángel Rojas Pérez", "DOCENTE", "UGEL-HUAMANGA", "0900001"),
]
UGEL_DE_IE = {c: u for c, _, _, _, u in INSTITUCIONES}
GESTOR = {  # quien deriva, según la UGEL (instancia UGEL) o la DREA
    "UGEL-HUAMANGA": "ugel.huamanga@ejemplo.pe",
    "DREA": "drea.gestion@ejemplo.pe",
}

# Cada solicitud: datos y su historia como (acción, días atrás, comentario). El estado sale de la historia.
SOLICITUDES = [
    dict(serv="Certificado de estudios", ie="0900002", sol="dir.sanjuan", resp="esp.huamanga2", dias=170,
         asunto="Duplicado de certificado de estudios de exalumna, promoción 2015",
         desc="La exalumna Yesenia Ccente Lapa solicita el duplicado de su certificado de estudios de secundaria para postular a una beca. Se adjunta copia de DNI y constancia de pago.",
         hist=[("derivar", 169, None), ("iniciar", 168, None),
               ("atender", 165, "Se emitió el duplicado del certificado y se remitió a la institución para su entrega."),
               ("cerrar", 163, "Recibido conforme.")], satisf=5),
    dict(serv="Constancia de trabajo", ie="0900001", sol="dir.libertadores", resp="esp.huamanga2", dias=150,
         asunto="Constancia de trabajo para docente nombrada",
         desc="Se requiere constancia de trabajo de la profesora Gloria Tineo Ruiz, docente nombrada desde 2009, para trámite de crédito.",
         hist=[("derivar", 149, None), ("iniciar", 148, None),
               ("atender", 146, "Se emitió la constancia N° 0452-2026-UGEL-H y se envió al correo institucional."),
               ("cerrar", 144, "Conforme, gracias por la atención oportuna.")], satisf=5),
    dict(serv="Dotación de materiales educativos", ie="0900007", sol="dir.luricocha", resp="esp.huanta", dias=130,
         asunto="Faltan textos de Matemática para 4.° grado",
         desc="Llegaron 18 textos de Matemática para 4.° grado y la matrícula es de 27 estudiantes. Se solicita completar la dotación.",
         hist=[("derivar", 129, None), ("iniciar", 127, None),
               ("atender", 118, "Se redistribuyeron 9 textos del almacén de la UGEL; la institución debe recogerlos en sede."),
               ("cerrar", 112, "Se recogieron los textos, aunque el traslado corrió por cuenta de la institución.")], satisf=3),
    dict(serv="Reporte de infraestructura dañada", ie="0900002", sol="dir.sanjuan", resp="esp.huamanga", dias=120,
         asunto="Filtraciones en el techo del pabellón B",
         desc="Con las lluvias de la semana se presentan filtraciones en tres aulas del pabellón B. Hay riesgo para el mobiliario y los equipos de cómputo.",
         hist=[("derivar", 119, None),
               ("iniciar", 117, "Se programó visita técnica para el jueves."),
               ("atender", 110, "El mantenimiento correctivo del techo se ejecutó con el presupuesto de mantenimiento 2026."),
               ("cerrar", 108, "El techo ya no presenta filtraciones.")], satisf=4),
    dict(serv="Consulta sobre escalafón y legajo", ie="0900010", sol="dir.puquio", resp="esp.lucanas", dias=100,
         asunto="Actualización de legajo personal de tres docentes",
         desc="Tres docentes reasignados este año no tienen su legajo actualizado en la UGEL. Se consulta qué documentos deben presentar.",
         hist=[("derivar", 99, None), ("iniciar", 98, None),
               ("atender", 95, "Deben presentar resolución de reasignación, constancia de toma de posesión y ficha escalafonaria actualizada."),
               ("cerrar", 93, None)], satisf=4),
    dict(serv="Emergencia por desastre natural", ie="0900007", sol="dir.luricocha", resp="drea.planificacion", dias=90,
         asunto="Deslizamiento afectó el cerco perimétrico",
         desc="Un deslizamiento por lluvias intensas derribó 20 metros del cerco perimétrico. Los estudiantes quedan expuestos a la vía.",
         hist=[("derivar", 90, None), ("iniciar", 89, "Se coordinó con Defensa Civil la evaluación de daños."),
               ("atender", 84, "Se instaló un cerco provisional y la reconstrucción quedó incluida en el plan de contingencia regional."),
               ("cerrar", 80, None)], satisf=4),
    dict(serv="Problemas de conectividad o equipos", ie="0900001", sol="dir.libertadores", resp="esp.huamanga", dias=75,
         asunto="Sin acceso a internet en el aula de innovación pedagógica",
         desc="Desde hace dos semanas el aula de innovación no tiene conexión. El proveedor indica que el problema está en el router entregado por el sector.",
         hist=[("derivar", 74, None), ("iniciar", 73, None),
               ("atender", 66, "Se reemplazó el router y se verificó la conexión en las 20 computadoras."),
               ("cerrar", 65, None)], satisf=4),
    dict(serv="Asistencia técnica pedagógica", ie="0900011", sol="dir.coracora", resp=None, dias=70,
         asunto="Asistencia técnica en gestión del clima escolar",
         desc="Se solicita asistencia técnica para elaborar las normas de convivencia del aula.",
         hist=[("anular", 69, "Se registró por duplicado; se atenderá en la solicitud anterior.")]),
    dict(serv="Consulta sobre normativa", ie="0900006", sol="dir.huanta", resp="drea.planificacion", dias=60,
         asunto="Aplicación de la norma de evaluación formativa en secundaria",
         desc="Se consulta si las conclusiones descriptivas son obligatorias en todas las áreas del 1.° al 5.° de secundaria.",
         hist=[("derivar", 59, None), ("iniciar", 58, None),
               ("atender", 55, "Sí. Las conclusiones descriptivas se registran en todas las áreas al cierre de cada periodo, según la norma vigente de evaluación.")]),
    dict(serv="Licencia del personal", ie="0900002", sol="dir.sanjuan", resp="esp.huamanga2", dias=55,
         asunto="Licencia por capacitación oficializada",
         desc="El docente Willy Ore Gómez participará en un diplomado oficializado por el MINEDU durante 10 días hábiles.",
         hist=[("derivar", 54, None), ("iniciar", 53, None),
               ("atender", 49, "Se emitió la resolución que otorga la licencia con goce de remuneraciones."),
               ("cerrar", 48, None)], satisf=4),
    dict(serv="Consulta sobre normativa", ie="0900001", sol="doc.libertadores", resp="drea.planificacion", dias=45,
         asunto="Requisitos para el ascenso de escala magisterial",
         desc="Docente de la cuarta escala consulta los requisitos y el cronograma del próximo concurso de ascenso.",
         hist=[("derivar", 45, None), ("iniciar", 44, None),
               ("atender", 41, "Se remitió la norma técnica del concurso y el cronograma publicado por el MINEDU."),
               ("cerrar", 40, "Muy clara la respuesta.")], satisf=5),
    dict(serv="Reporte de infraestructura dañada", ie="0900006", sol="dir.huanta", resp="esp.huanta", dias=40,
         asunto="Servicios higiénicos inoperativos en el nivel secundario",
         desc="Los servicios higiénicos de varones no funcionan por una tubería rota. Se habilitó temporalmente el baño del nivel primario.",
         hist=[("derivar", 39, None), ("iniciar", 36, "Se gestiona la intervención con la municipalidad provincial.")]),
    dict(serv="Queja por mala atención", ie="0900002", sol="dir.sanjuan", resp="drea.gestion", dias=35,
         asunto="Demora en la atención de expediente de licencia",
         desc="Un expediente de licencia presentado hace un mes no tiene respuesta. En mesa de partes no dan información.",
         hist=[("derivar", 34, None), ("iniciar", 33, None),
               ("atender", 28, "Se identificó el retraso en el área de personal y se atendió el expediente. Se recordó al personal los plazos de atención.")]),
    dict(serv="Dotación de materiales educativos", ie="0900003", sol="dir.carmenalto", resp="esp.huamanga2", dias=20,
         asunto="Cuadernos de trabajo incompletos para 5 años",
         desc="Faltan 12 cuadernos de trabajo para el aula de 5 años.",
         hist=[("derivar", 19, None), ("iniciar", 17, None),
               ("observar", 15, "Adjuntar el acta de recepción de materiales y la nómina de matrícula 2026.")]),
    dict(serv="Falta de docente en aula", ie="0900010", sol="dir.puquio", resp="esp.lucanas", dias=12, prioridad="CRITICA",
         asunto="Aula de 3.° grado sin docente de Matemática",
         desc="La docente de Matemática renunció y 31 estudiantes de 3.° grado no tienen clases del área desde hace una semana.",
         hist=[("derivar", 11, None), ("iniciar", 10, "Se solicitó al área de Personal la adjudicación de un docente contratado.")]),
    dict(serv="Asistencia técnica pedagógica", ie="0900001", sol="dir.libertadores", resp="esp.huamanga", dias=8,
         asunto="Acompañamiento en planificación curricular del área de Comunicación",
         desc="Las docentes de 1.° y 2.° grado solicitan acompañamiento para elaborar sus unidades de aprendizaje.",
         hist=[("derivar", 7, None), ("iniciar", 5, "Se coordinó una visita para la próxima semana.")]),
    dict(serv="Constancia de trabajo", ie="0900010", sol="dir.puquio", resp="esp.lucanas", dias=6,
         asunto="Constancia de trabajo para trámite de pensión",
         desc="Se requiere constancia de trabajo del auxiliar de educación Aurelio Chávez Paucar.",
         hist=[("derivar", 5, None), ("iniciar", 4, None),
               ("atender", 2, "Constancia emitida; puede recogerse en mesa de partes de la UGEL.")]),
    dict(serv="Licencia del personal", ie="0900006", sol="dir.huanta", resp="esp.huanta", dias=3,
         asunto="Licencia por salud de docente de Comunicación",
         desc="Se adjunta el certificado de incapacidad temporal por 15 días.",
         hist=[("derivar", 2, None)]),
    dict(serv="Queja por mala atención", ie="0900010", sol="dir.puquio", resp=None, dias=2,
         asunto="Trato inadecuado en ventanilla de mesa de partes",
         desc="Un padre de familia informa que recibió un trato inadecuado al presentar un documento.",
         hist=[]),
    dict(serv="Problemas de conectividad o equipos", ie="0900011", sol="dir.coracora", resp=None, dias=1,
         asunto="Servidor del aula de innovación sin funcionamiento",
         desc="El servidor no enciende desde el corte de energía del fin de semana. Las tabletas no pueden sincronizar contenidos.",
         hist=[]),
]

TRANSICION = {"crear": (None, "REGISTRADA"), "derivar": ("REGISTRADA", "DERIVADA"), "iniciar": ("DERIVADA", "EN_ATENCION"),
              "observar": ("EN_ATENCION", "OBSERVADA"), "atender": ("EN_ATENCION", "ATENDIDA"),
              "cerrar": ("ATENDIDA", "CERRADA"), "anular": ("REGISTRADA", "ANULADA")}

# (tipo, titulo, objetivo, ie, ugel, responsable, dias relativos, estado, extra)
ACTIVIDADES = [
    ("VISITA", "Monitoreo de inicio del año escolar", "Verificar las condiciones para el inicio de clases.", "0900010", "UGEL-LUCANAS", "esp.lucanas", -150, "EJECUTADA",
     dict(resultados="La institución cuenta con docentes completos y materiales distribuidos. Se observó falta de mobiliario en dos aulas.", participantes=5,
          comp=[("Gestionar mobiliario para las aulas de 1.° A y 1.° B", "Director", -120, True)])),
    ("VISITA", "Supervisión de infraestructura del pabellón B", "Evaluar los daños reportados en el techo.", "0900002", "UGEL-HUAMANGA", "esp.huamanga", -116, "EJECUTADA",
     dict(resultados="Se confirmaron filtraciones en tres aulas por planchas rotas. Se recomendó el cambio de 14 planchas y la limpieza de canaletas.", participantes=3,
          solicitud="Filtraciones en el techo del pabellón B",
          comp=[("Mantener limpias las canaletas antes de la temporada de lluvias", "Personal de servicio", -100, True)])),
    ("CAPACITACION", "Fortalecimiento de capacidades en convivencia escolar", "Brindar estrategias para la prevención de la violencia escolar.", None, "UGEL-HUAMANGA", "esp.huamanga", -95, "EJECUTADA",
     dict(resultados="Participaron 38 directores y coordinadores de tutoría. Se compartieron protocolos de atención de casos y el uso del portal SíseVe.", participantes=38,
          comp=[("Actualizar las normas de convivencia de cada institución", "Directores", -60, True)])),
    ("VISITA", "Monitoreo de la práctica pedagógica", "Observar sesiones de aprendizaje y brindar retroalimentación.", "0900001", "UGEL-HUAMANGA", "esp.huamanga", -60, "EJECUTADA",
     dict(resultados="Se observaron 6 sesiones de aprendizaje; 4 docentes aplican adecuadamente la evaluación formativa.", participantes=8,
          comp=[("Elaborar un plan de mejora de la evaluación formativa", "Directora", -30, True),
                ("Socializar los resultados en jornada de reflexión", "Equipo directivo", -45, True)])),
    ("CAPACITACION", "Taller de planificación curricular por competencias", "Fortalecer la elaboración de unidades didácticas.", None, "UGEL-HUAMANGA", "esp.huamanga2", -40, "EJECUTADA",
     dict(resultados="Asistieron 45 docentes de primaria. Cada participante elaboró el borrador de una unidad didáctica.", participantes=45,
          comp=[("Remitir las unidades didácticas revisadas", "Directores", -10, False),
                ("Replicar el taller en las instituciones", "Directores", 20, False)])),
    ("REUNION", "Reunión de coordinación con directores de Huanta", "Coordinar el cierre del año escolar.", None, "UGEL-HUANTA", "esp.huanta", -25, "EJECUTADA",
     dict(resultados="Se acordó el cronograma de entrega de actas y de la clausura del año escolar.", participantes=22,
          comp=[("Actualizar la nómina de matrícula en el SIAGIE", "Directores", -5, True)])),
    ("ASISTENCIA_TECNICA", "Asistencia técnica en gestión del riesgo de desastres", "Apoyar la actualización del plan de gestión del riesgo.", "0900007", "UGEL-HUANTA", "esp.huanta", -15, "EJECUTADA",
     dict(resultados="Se revisó el plan de gestión del riesgo y se identificaron las zonas seguras tras el deslizamiento.", participantes=12,
          solicitud="Deslizamiento afectó el cerco perimétrico",
          comp=[("Actualizar el plan de gestión del riesgo de desastres", "Director", 15, False),
                ("Realizar un simulacro de sismo", "Comisión de gestión del riesgo", -3, False)])),
    ("VISITA", "Visita de verificación de materiales", "Verificar la recepción de cuadernos de trabajo.", "0900003", "UGEL-HUAMANGA", "esp.huamanga2", -12, "CANCELADA",
     dict(motivo="El paro de transportistas impidió el traslado; se reprogramará.")),
    ("VISITA", "Monitoreo de servicios higiénicos", "Verificar el avance de la reparación de servicios higiénicos.", "0900006", "UGEL-HUANTA", "esp.huanta", -3, "PROGRAMADA",
     dict(solicitud="Servicios higiénicos inoperativos en el nivel secundario")),
    ("VISITA", "Acompañamiento a docente de Matemática", "Acompañar al docente recién adjudicado en 3.° grado.", "0900010", "UGEL-LUCANAS", "esp.lucanas", 3, "PROGRAMADA",
     dict(solicitud="Aula de 3.° grado sin docente de Matemática")),
    ("ASISTENCIA_TECNICA", "Asistencia técnica en evaluación formativa", "Orientar en el uso de rúbricas en el nivel inicial.", "0900003", "UGEL-HUAMANGA", "esp.huamanga2", 5, "PROGRAMADA", {}),
    ("REUNION", "Reunión regional de especialistas de UGEL", "Evaluar el cumplimiento de metas del año 2026.", None, None, "drea.planificacion", 7, "PROGRAMADA", {}),
    ("CAPACITACION", "Taller de uso pedagógico de las tabletas", "Integrar las tabletas en las sesiones de aprendizaje.", "0900010", "UGEL-LUCANAS", "esp.lucanas", 10, "PROGRAMADA", {}),
    ("VISITA", "Acompañamiento en planificación curricular de Comunicación", "Atender el pedido de acompañamiento de la institución.", "0900001", "UGEL-HUAMANGA", "esp.huamanga", 6, "PROGRAMADA",
     dict(solicitud="Acompañamiento en planificación curricular del área de Comunicación")),
]


def sql():
    o = ["-- Datos de demostración (generado por scripts/generar-ejemplos.py). Personas e instituciones ficticias.",
         "-- Idempotente: se puede ejecutar más de una vez sin duplicar filas.", ""]

    o.append("INSERT OR IGNORE INTO institucion (codigo_modular, nombre, nivel, distrito, ugel_id) VALUES")
    o.append(",\n".join(f"  ({q(c)}, {q(n)}, {q(nv)}, {q(d)}, {UG(u)})" for c, n, nv, d, u in INSTITUCIONES) + ";")
    o.append("")
    o.append("INSERT OR IGNORE INTO usuario (email, nombres, rol, ugel_id, institucion_id) VALUES")
    o.append(",\n".join(
        f"  ({q(e)}, {q(n)}, {q(r)}, {UG(u) if u else 'NULL'}, {IE(i) if i else 'NULL'})" for e, n, r, u, i in USUARIOS) + ";")
    o.append("")

    for s in SOLICITUDES:
        sol = f"{s['sol']}@ejemplo.pe"
        resp = f"{s['resp']}@ejemplo.pe" if s["resp"] else None
        ie = s["ie"]
        hist = [("crear", s["dias"], None)] + s["hist"]
        estado = TRANSICION[hist[-1][0]][1]
        creado = hace(s["dias"])
        ult = hace(hist[-1][1], len(hist))
        atendido = next((hace(d, i + 1) for i, (a, d, _) in enumerate(hist) if a == "atender"), None)
        cerrado = next((hace(d, i + 1) for i, (a, d, _) in enumerate(hist) if a in ("cerrar", "anular")), None)
        respuesta = next((c for a, _, c in hist if a == "atender"), None)
        plazo = f"CAST(({SV(s['serv'], 'plazo_dias')} * 7 + 4) / 5 AS INTEGER)"
        prioridad = q(s["prioridad"]) if s.get("prioridad") else SV(s["serv"], "prioridad")
        tiene_resp = resp and estado not in ("REGISTRADA", "ANULADA")
        o.append(f"-- {s['asunto']}")
        o.append(
            "INSERT INTO solicitud (codigo, tipo, asunto, descripcion, prioridad, estado, instancia, servicio_id, area_id, institucion_id, ugel_id,\n"
            "  solicitante_id, responsable_id, fecha_limite, respuesta, atendido_en, cerrado_en, satisfaccion, creado_en, actualizado_en)\n"
            f"SELECT 'EJ-' || hex(randomblob(6)), {SV(s['serv'], 'tipo')}, {q(s['asunto'])}, {q(s['desc'])}, {prioridad}, {q(estado)},\n"
            f"  {SV(s['serv'], 'instancia')}, {SV(s['serv'])}, {SV(s['serv'], 'area_id')}, {IE(ie)}, {UG(UGEL_DE_IE[ie])},\n"
            f"  {U(sol)}, {U(resp) if tiene_resp else 'NULL'}, date({creado}, '+' || {plazo} || ' days'),\n"
            f"  {q(respuesta) if estado in ('ATENDIDA', 'CERRADA') else 'NULL'}, {atendido or 'NULL'}, {cerrado or 'NULL'}, {s.get('satisf') or 'NULL'}, {creado}, {ult}\n"
            f"WHERE NOT EXISTS (SELECT 1 FROM solicitud WHERE asunto = {q(s['asunto'])} AND institucion_id = {IE(ie)});")
        filas = []
        for i, (accion, d, comentario) in enumerate(hist):
            antes, nuevo = TRANSICION[accion]
            if accion in ("crear", "cerrar", "anular"):
                quien = sol
            elif accion == "derivar":
                quien = GESTOR.get(UGEL_DE_IE[ie] if s["serv"] not in ("Consulta sobre normativa", "Queja por mala atención", "Emergencia por desastre natural") else "DREA", f"{s['resp']}@ejemplo.pe")
            else:
                quien = resp
            detalle = f"json_object('responsable', {NOMBRE(resp)})" if accion == "derivar" else "NULL"
            filas.append(f"  ({U(quien)}, {q(accion)}, {q(antes)}, {q(nuevo)}, {q(comentario)}, {detalle}, {hace(d, i)})")
        o.append(
            "INSERT INTO solicitud_historial (solicitud_id, usuario_id, accion, estado_antes, estado_nuevo, comentario, detalle, creado_en)\n"
            "SELECT s.id, v.column1, v.column2, v.column3, v.column4, v.column5, v.column6, v.column7 FROM solicitud s,\n"
            f" (VALUES\n" + ",\n".join(filas) + ") v\n"
            f"WHERE s.asunto = {q(s['asunto'])} AND s.institucion_id = {IE(ie)}\n"
            "  AND NOT EXISTS (SELECT 1 FROM solicitud_historial h WHERE h.solicitud_id = s.id);")
        o.append("")

    o.append("-- Códigos definitivos con la misma regla que la aplicación: SOL-AAAA-NNNNNN (id).")
    o.append("UPDATE solicitud SET codigo = 'SOL-' || substr(creado_en, 1, 4) || '-' || printf('%06d', id) WHERE codigo LIKE 'EJ-%';")
    o.append("")

    for tipo, titulo, objetivo, ie, ugel, resp, rel, estado, x in ACTIVIDADES:
        r = f"{resp}@ejemplo.pe"
        ejec = estado == "EJECUTADA"
        sol = f"(SELECT id FROM solicitud WHERE asunto = {q(x['solicitud'])})" if x.get("solicitud") else "NULL"
        creado = hace(max(-rel, 0) + 7)
        o.append(f"-- Actividad: {titulo}")
        o.append(
            "INSERT INTO actividad (tipo, titulo, objetivo, institucion_id, ugel_id, responsable_id, fecha_programada, estado, resultados,\n"
            "  participantes, fecha_ejecucion, motivo_cancelacion, creado_por, solicitud_id, creado_en, actualizado_en)\n"
            f"SELECT {q(tipo)}, {q(titulo)}, {q(objetivo)}, {IE(ie) if ie else 'NULL'}, {UG(ugel) if ugel else 'NULL'}, {U(r)}, {dia(rel)}, {q(estado)},\n"
            f"  {q(x.get('resultados')) if ejec else 'NULL'}, {x.get('participantes') if ejec else 'NULL'}, {dia(rel) if ejec else 'NULL'},\n"
            f"  {q(x.get('motivo'))}, {U(r)}, {sol}, {creado}, {hace(max(-rel, 0)) if estado != 'PROGRAMADA' else creado}\n"
            f"WHERE NOT EXISTS (SELECT 1 FROM actividad WHERE titulo = {q(titulo)});")
        for desc, quien, lim, ok in x.get("comp", []):
            o.append(
                "INSERT INTO compromiso (actividad_id, descripcion, responsable, fecha_limite, cumplido, cumplido_en)\n"
                f"SELECT a.id, {q(desc)}, {q(quien)}, {dia(lim)}, {1 if ok else 0}, {hace(-lim + 2) if ok else 'NULL'}\n"
                f"FROM actividad a WHERE a.titulo = {q(titulo)}\n"
                f"  AND NOT EXISTS (SELECT 1 FROM compromiso c WHERE c.actividad_id = a.id AND c.descripcion = {q(desc)});")
        o.append("")
    return "\n".join(o) + "\n"


destino = Path(__file__).resolve().parent.parent / "seed" / "ejemplos.sql"
destino.write_text(sql(), encoding="utf-8", newline="\n")
print(f"Escrito {destino} ({len(SOLICITUDES)} solicitudes, {len(ACTIVIDADES)} actividades)")
