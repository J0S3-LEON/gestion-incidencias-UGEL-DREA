-- Datos de demostración (generado por scripts/generar-ejemplos.py). Personas e instituciones ficticias.
-- Idempotente: se puede ejecutar más de una vez sin duplicar filas.

INSERT OR IGNORE INTO institucion (codigo_modular, nombre, nivel, distrito, ugel_id) VALUES
  ('0900001', 'I.E. N° 38001 Los Libertadores', 'PRIMARIA', 'Ayacucho', (SELECT id FROM ugel WHERE codigo = 'UGEL-HUAMANGA')),
  ('0900002', 'I.E. San Juan Bautista', 'SECUNDARIA', 'San Juan Bautista', (SELECT id FROM ugel WHERE codigo = 'UGEL-HUAMANGA')),
  ('0900003', 'I.E.I. N° 412 Carmen Alto', 'INICIAL', 'Carmen Alto', (SELECT id FROM ugel WHERE codigo = 'UGEL-HUAMANGA')),
  ('0900004', 'I.E. N° 38009 Jesús Nazareno', 'PRIMARIA', 'Jesús Nazareno', (SELECT id FROM ugel WHERE codigo = 'UGEL-HUAMANGA')),
  ('0900005', 'CETPRO Huamanga', 'CETPRO', 'Ayacucho', (SELECT id FROM ugel WHERE codigo = 'UGEL-HUAMANGA')),
  ('0900006', 'I.E. Gonzales Vigil', 'SECUNDARIA', 'Huanta', (SELECT id FROM ugel WHERE codigo = 'UGEL-HUANTA')),
  ('0900007', 'I.E. N° 38200 Luricocha', 'PRIMARIA', 'Luricocha', (SELECT id FROM ugel WHERE codigo = 'UGEL-HUANTA')),
  ('0900008', 'I.E.I. N° 135 San Miguel', 'INICIAL', 'San Miguel', (SELECT id FROM ugel WHERE codigo = 'UGEL-LA-MAR')),
  ('0900009', 'I.E. N° 38300 Cangallo', 'PRIMARIA', 'Cangallo', (SELECT id FROM ugel WHERE codigo = 'UGEL-CANGALLO')),
  ('0900010', 'I.E. Manuel Prado de Puquio', 'SECUNDARIA', 'Puquio', (SELECT id FROM ugel WHERE codigo = 'UGEL-LUCANAS')),
  ('0900011', 'I.E. Inmaculada Concepción de Coracora', 'SECUNDARIA', 'Coracora', (SELECT id FROM ugel WHERE codigo = 'UGEL-PARINACOCHAS'));

INSERT OR IGNORE INTO usuario (email, nombres, rol, ugel_id, institucion_id) VALUES
  ('drea.planificacion@ejemplo.pe', 'Silvia Cárdenas Lozano', 'DREA', NULL, NULL),
  ('drea.gestion@ejemplo.pe', 'Óscar Ramos Prado', 'DREA', NULL, NULL),
  ('ugel.huamanga@ejemplo.pe', 'Jorge Bautista Aronés', 'UGEL', (SELECT id FROM ugel WHERE codigo = 'UGEL-HUAMANGA'), NULL),
  ('esp.huamanga@ejemplo.pe', 'Luis Alberto Vargas Prado', 'ESPECIALISTA', (SELECT id FROM ugel WHERE codigo = 'UGEL-HUAMANGA'), NULL),
  ('esp.huamanga2@ejemplo.pe', 'Patricia Huamaní Sulca', 'ESPECIALISTA', (SELECT id FROM ugel WHERE codigo = 'UGEL-HUAMANGA'), NULL),
  ('esp.huanta@ejemplo.pe', 'Raúl Cisneros Tello', 'ESPECIALISTA', (SELECT id FROM ugel WHERE codigo = 'UGEL-HUANTA'), NULL),
  ('esp.lucanas@ejemplo.pe', 'Nadia Pariona Quispe', 'ESPECIALISTA', (SELECT id FROM ugel WHERE codigo = 'UGEL-LUCANAS'), NULL),
  ('dir.libertadores@ejemplo.pe', 'Rosa Quispe Huamán', 'DIRECTOR', (SELECT id FROM ugel WHERE codigo = 'UGEL-HUAMANGA'), (SELECT id FROM institucion WHERE codigo_modular = '0900001')),
  ('dir.sanjuan@ejemplo.pe', 'Carlos Gutiérrez Palomino', 'DIRECTOR', (SELECT id FROM ugel WHERE codigo = 'UGEL-HUAMANGA'), (SELECT id FROM institucion WHERE codigo_modular = '0900002')),
  ('dir.carmenalto@ejemplo.pe', 'Ruth Ochoa Gamboa', 'DIRECTOR', (SELECT id FROM ugel WHERE codigo = 'UGEL-HUAMANGA'), (SELECT id FROM institucion WHERE codigo_modular = '0900003')),
  ('dir.huanta@ejemplo.pe', 'Elena Mendoza Cárdenas', 'DIRECTOR', (SELECT id FROM ugel WHERE codigo = 'UGEL-HUANTA'), (SELECT id FROM institucion WHERE codigo_modular = '0900006')),
  ('dir.luricocha@ejemplo.pe', 'Teófilo Huamán Llallahui', 'DIRECTOR', (SELECT id FROM ugel WHERE codigo = 'UGEL-HUANTA'), (SELECT id FROM institucion WHERE codigo_modular = '0900007')),
  ('dir.puquio@ejemplo.pe', 'Julio Ayala Ccorahua', 'DIRECTOR', (SELECT id FROM ugel WHERE codigo = 'UGEL-LUCANAS'), (SELECT id FROM institucion WHERE codigo_modular = '0900010')),
  ('dir.coracora@ejemplo.pe', 'Marisol Palomino Rojas', 'DIRECTOR', (SELECT id FROM ugel WHERE codigo = 'UGEL-PARINACOCHAS'), (SELECT id FROM institucion WHERE codigo_modular = '0900011')),
  ('doc.libertadores@ejemplo.pe', 'Miguel Ángel Rojas Pérez', 'DOCENTE', (SELECT id FROM ugel WHERE codigo = 'UGEL-HUAMANGA'), (SELECT id FROM institucion WHERE codigo_modular = '0900001'));

-- Duplicado de certificado de estudios de exalumna, promoción 2015
INSERT INTO solicitud (codigo, tipo, asunto, descripcion, prioridad, estado, instancia, servicio_id, area_id, institucion_id, ugel_id,
  solicitante_id, responsable_id, fecha_limite, respuesta, atendido_en, cerrado_en, satisfaccion, creado_en, actualizado_en)
SELECT 'EJ-' || hex(randomblob(6)), (SELECT tipo FROM servicio WHERE nombre = 'Certificado de estudios'), 'Duplicado de certificado de estudios de exalumna, promoción 2015', 'La exalumna Yesenia Ccente Lapa solicita el duplicado de su certificado de estudios de secundaria para postular a una beca. Se adjunta copia de DNI y constancia de pago.', (SELECT prioridad FROM servicio WHERE nombre = 'Certificado de estudios'), 'CERRADA',
  (SELECT instancia FROM servicio WHERE nombre = 'Certificado de estudios'), (SELECT id FROM servicio WHERE nombre = 'Certificado de estudios'), (SELECT area_id FROM servicio WHERE nombre = 'Certificado de estudios'), (SELECT id FROM institucion WHERE codigo_modular = '0900002'), (SELECT id FROM ugel WHERE codigo = 'UGEL-HUAMANGA'),
  (SELECT id FROM usuario WHERE email = 'dir.sanjuan@ejemplo.pe'), (SELECT id FROM usuario WHERE email = 'esp.huamanga2@ejemplo.pe'), date(datetime('now', '-170 days', 'start of day', '+14 hours', '+40 minutes'), '+' || CAST(((SELECT plazo_dias FROM servicio WHERE nombre = 'Certificado de estudios') * 7 + 4) / 5 AS INTEGER) || ' days'),
  'Se emitió el duplicado del certificado y se remitió a la institución para su entrega.', datetime('now', '-165 days', 'start of day', '+18 hours', '+5 minutes'), datetime('now', '-163 days', 'start of day', '+19 hours', '+41 minutes'), 5, datetime('now', '-170 days', 'start of day', '+14 hours', '+40 minutes'), datetime('now', '-163 days', 'start of day', '+19 hours', '+41 minutes')
WHERE NOT EXISTS (SELECT 1 FROM solicitud WHERE asunto = 'Duplicado de certificado de estudios de exalumna, promoción 2015' AND institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900002'));
INSERT INTO solicitud_historial (solicitud_id, usuario_id, accion, estado_antes, estado_nuevo, comentario, detalle, creado_en)
SELECT s.id, v.column1, v.column2, v.column3, v.column4, v.column5, v.column6, v.column7 FROM solicitud s,
 (VALUES
  ((SELECT id FROM usuario WHERE email = 'dir.sanjuan@ejemplo.pe'), 'crear', NULL, 'REGISTRADA', NULL, NULL, datetime('now', '-170 days', 'start of day', '+14 hours', '+40 minutes')),
  ((SELECT id FROM usuario WHERE email = 'ugel.huamanga@ejemplo.pe'), 'derivar', 'REGISTRADA', 'DERIVADA', NULL, json_object('responsable', (SELECT nombres FROM usuario WHERE email = 'esp.huamanga2@ejemplo.pe')), datetime('now', '-169 days', 'start of day', '+15 hours', '+33 minutes')),
  ((SELECT id FROM usuario WHERE email = 'esp.huamanga2@ejemplo.pe'), 'iniciar', 'DERIVADA', 'EN_ATENCION', NULL, NULL, datetime('now', '-168 days', 'start of day', '+16 hours', '+26 minutes')),
  ((SELECT id FROM usuario WHERE email = 'esp.huamanga2@ejemplo.pe'), 'atender', 'EN_ATENCION', 'ATENDIDA', 'Se emitió el duplicado del certificado y se remitió a la institución para su entrega.', NULL, datetime('now', '-165 days', 'start of day', '+17 hours', '+5 minutes')),
  ((SELECT id FROM usuario WHERE email = 'dir.sanjuan@ejemplo.pe'), 'cerrar', 'ATENDIDA', 'CERRADA', 'Recibido conforme.', NULL, datetime('now', '-163 days', 'start of day', '+18 hours', '+41 minutes'))) v
WHERE s.asunto = 'Duplicado de certificado de estudios de exalumna, promoción 2015' AND s.institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900002')
  AND NOT EXISTS (SELECT 1 FROM solicitud_historial h WHERE h.solicitud_id = s.id);

-- Constancia de trabajo para docente nombrada
INSERT INTO solicitud (codigo, tipo, asunto, descripcion, prioridad, estado, instancia, servicio_id, area_id, institucion_id, ugel_id,
  solicitante_id, responsable_id, fecha_limite, respuesta, atendido_en, cerrado_en, satisfaccion, creado_en, actualizado_en)
SELECT 'EJ-' || hex(randomblob(6)), (SELECT tipo FROM servicio WHERE nombre = 'Constancia de trabajo'), 'Constancia de trabajo para docente nombrada', 'Se requiere constancia de trabajo de la profesora Gloria Tineo Ruiz, docente nombrada desde 2009, para trámite de crédito.', (SELECT prioridad FROM servicio WHERE nombre = 'Constancia de trabajo'), 'CERRADA',
  (SELECT instancia FROM servicio WHERE nombre = 'Constancia de trabajo'), (SELECT id FROM servicio WHERE nombre = 'Constancia de trabajo'), (SELECT area_id FROM servicio WHERE nombre = 'Constancia de trabajo'), (SELECT id FROM institucion WHERE codigo_modular = '0900001'), (SELECT id FROM ugel WHERE codigo = 'UGEL-HUAMANGA'),
  (SELECT id FROM usuario WHERE email = 'dir.libertadores@ejemplo.pe'), (SELECT id FROM usuario WHERE email = 'esp.huamanga2@ejemplo.pe'), date(datetime('now', '-150 days', 'start of day', '+14 hours', '+0 minutes'), '+' || CAST(((SELECT plazo_dias FROM servicio WHERE nombre = 'Constancia de trabajo') * 7 + 4) / 5 AS INTEGER) || ' days'),
  'Se emitió la constancia N° 0452-2026-UGEL-H y se envió al correo institucional.', datetime('now', '-146 days', 'start of day', '+18 hours', '+22 minutes'), datetime('now', '-144 days', 'start of day', '+19 hours', '+8 minutes'), 5, datetime('now', '-150 days', 'start of day', '+14 hours', '+0 minutes'), datetime('now', '-144 days', 'start of day', '+19 hours', '+8 minutes')
WHERE NOT EXISTS (SELECT 1 FROM solicitud WHERE asunto = 'Constancia de trabajo para docente nombrada' AND institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900001'));
INSERT INTO solicitud_historial (solicitud_id, usuario_id, accion, estado_antes, estado_nuevo, comentario, detalle, creado_en)
SELECT s.id, v.column1, v.column2, v.column3, v.column4, v.column5, v.column6, v.column7 FROM solicitud s,
 (VALUES
  ((SELECT id FROM usuario WHERE email = 'dir.libertadores@ejemplo.pe'), 'crear', NULL, 'REGISTRADA', NULL, NULL, datetime('now', '-150 days', 'start of day', '+14 hours', '+0 minutes')),
  ((SELECT id FROM usuario WHERE email = 'ugel.huamanga@ejemplo.pe'), 'derivar', 'REGISTRADA', 'DERIVADA', NULL, json_object('responsable', (SELECT nombres FROM usuario WHERE email = 'esp.huamanga2@ejemplo.pe')), datetime('now', '-149 days', 'start of day', '+15 hours', '+43 minutes')),
  ((SELECT id FROM usuario WHERE email = 'esp.huamanga2@ejemplo.pe'), 'iniciar', 'DERIVADA', 'EN_ATENCION', NULL, NULL, datetime('now', '-148 days', 'start of day', '+16 hours', '+36 minutes')),
  ((SELECT id FROM usuario WHERE email = 'esp.huamanga2@ejemplo.pe'), 'atender', 'EN_ATENCION', 'ATENDIDA', 'Se emitió la constancia N° 0452-2026-UGEL-H y se envió al correo institucional.', NULL, datetime('now', '-146 days', 'start of day', '+17 hours', '+22 minutes')),
  ((SELECT id FROM usuario WHERE email = 'dir.libertadores@ejemplo.pe'), 'cerrar', 'ATENDIDA', 'CERRADA', 'Conforme, gracias por la atención oportuna.', NULL, datetime('now', '-144 days', 'start of day', '+18 hours', '+8 minutes'))) v
WHERE s.asunto = 'Constancia de trabajo para docente nombrada' AND s.institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900001')
  AND NOT EXISTS (SELECT 1 FROM solicitud_historial h WHERE h.solicitud_id = s.id);

-- Faltan textos de Matemática para 4.° grado
INSERT INTO solicitud (codigo, tipo, asunto, descripcion, prioridad, estado, instancia, servicio_id, area_id, institucion_id, ugel_id,
  solicitante_id, responsable_id, fecha_limite, respuesta, atendido_en, cerrado_en, satisfaccion, creado_en, actualizado_en)
SELECT 'EJ-' || hex(randomblob(6)), (SELECT tipo FROM servicio WHERE nombre = 'Dotación de materiales educativos'), 'Faltan textos de Matemática para 4.° grado', 'Llegaron 18 textos de Matemática para 4.° grado y la matrícula es de 27 estudiantes. Se solicita completar la dotación.', (SELECT prioridad FROM servicio WHERE nombre = 'Dotación de materiales educativos'), 'CERRADA',
  (SELECT instancia FROM servicio WHERE nombre = 'Dotación de materiales educativos'), (SELECT id FROM servicio WHERE nombre = 'Dotación de materiales educativos'), (SELECT area_id FROM servicio WHERE nombre = 'Dotación de materiales educativos'), (SELECT id FROM institucion WHERE codigo_modular = '0900007'), (SELECT id FROM ugel WHERE codigo = 'UGEL-HUANTA'),
  (SELECT id FROM usuario WHERE email = 'dir.luricocha@ejemplo.pe'), (SELECT id FROM usuario WHERE email = 'esp.huanta@ejemplo.pe'), date(datetime('now', '-130 days', 'start of day', '+14 hours', '+10 minutes'), '+' || CAST(((SELECT plazo_dias FROM servicio WHERE nombre = 'Dotación de materiales educativos') * 7 + 4) / 5 AS INTEGER) || ' days'),
  'Se redistribuyeron 9 textos del almacén de la UGEL; la institución debe recogerlos en sede.', datetime('now', '-118 days', 'start of day', '+18 hours', '+26 minutes'), datetime('now', '-112 days', 'start of day', '+19 hours', '+34 minutes'), 3, datetime('now', '-130 days', 'start of day', '+14 hours', '+10 minutes'), datetime('now', '-112 days', 'start of day', '+19 hours', '+34 minutes')
WHERE NOT EXISTS (SELECT 1 FROM solicitud WHERE asunto = 'Faltan textos de Matemática para 4.° grado' AND institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900007'));
INSERT INTO solicitud_historial (solicitud_id, usuario_id, accion, estado_antes, estado_nuevo, comentario, detalle, creado_en)
SELECT s.id, v.column1, v.column2, v.column3, v.column4, v.column5, v.column6, v.column7 FROM solicitud s,
 (VALUES
  ((SELECT id FROM usuario WHERE email = 'dir.luricocha@ejemplo.pe'), 'crear', NULL, 'REGISTRADA', NULL, NULL, datetime('now', '-130 days', 'start of day', '+14 hours', '+10 minutes')),
  ((SELECT id FROM usuario WHERE email = 'esp.huanta@ejemplo.pe'), 'derivar', 'REGISTRADA', 'DERIVADA', NULL, json_object('responsable', (SELECT nombres FROM usuario WHERE email = 'esp.huanta@ejemplo.pe')), datetime('now', '-129 days', 'start of day', '+15 hours', '+3 minutes')),
  ((SELECT id FROM usuario WHERE email = 'esp.huanta@ejemplo.pe'), 'iniciar', 'DERIVADA', 'EN_ATENCION', NULL, NULL, datetime('now', '-127 days', 'start of day', '+16 hours', '+39 minutes')),
  ((SELECT id FROM usuario WHERE email = 'esp.huanta@ejemplo.pe'), 'atender', 'EN_ATENCION', 'ATENDIDA', 'Se redistribuyeron 9 textos del almacén de la UGEL; la institución debe recogerlos en sede.', NULL, datetime('now', '-118 days', 'start of day', '+17 hours', '+26 minutes')),
  ((SELECT id FROM usuario WHERE email = 'dir.luricocha@ejemplo.pe'), 'cerrar', 'ATENDIDA', 'CERRADA', 'Se recogieron los textos, aunque el traslado corrió por cuenta de la institución.', NULL, datetime('now', '-112 days', 'start of day', '+18 hours', '+34 minutes'))) v
WHERE s.asunto = 'Faltan textos de Matemática para 4.° grado' AND s.institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900007')
  AND NOT EXISTS (SELECT 1 FROM solicitud_historial h WHERE h.solicitud_id = s.id);

-- Filtraciones en el techo del pabellón B
INSERT INTO solicitud (codigo, tipo, asunto, descripcion, prioridad, estado, instancia, servicio_id, area_id, institucion_id, ugel_id,
  solicitante_id, responsable_id, fecha_limite, respuesta, atendido_en, cerrado_en, satisfaccion, creado_en, actualizado_en)
SELECT 'EJ-' || hex(randomblob(6)), (SELECT tipo FROM servicio WHERE nombre = 'Reporte de infraestructura dañada'), 'Filtraciones en el techo del pabellón B', 'Con las lluvias de la semana se presentan filtraciones en tres aulas del pabellón B. Hay riesgo para el mobiliario y los equipos de cómputo.', (SELECT prioridad FROM servicio WHERE nombre = 'Reporte de infraestructura dañada'), 'CERRADA',
  (SELECT instancia FROM servicio WHERE nombre = 'Reporte de infraestructura dañada'), (SELECT id FROM servicio WHERE nombre = 'Reporte de infraestructura dañada'), (SELECT area_id FROM servicio WHERE nombre = 'Reporte de infraestructura dañada'), (SELECT id FROM institucion WHERE codigo_modular = '0900002'), (SELECT id FROM ugel WHERE codigo = 'UGEL-HUAMANGA'),
  (SELECT id FROM usuario WHERE email = 'dir.sanjuan@ejemplo.pe'), (SELECT id FROM usuario WHERE email = 'esp.huamanga@ejemplo.pe'), date(datetime('now', '-120 days', 'start of day', '+14 hours', '+40 minutes'), '+' || CAST(((SELECT plazo_dias FROM servicio WHERE nombre = 'Reporte de infraestructura dañada') * 7 + 4) / 5 AS INTEGER) || ' days'),
  'El mantenimiento correctivo del techo se ejecutó con el presupuesto de mantenimiento 2026.', datetime('now', '-110 days', 'start of day', '+18 hours', '+20 minutes'), datetime('now', '-108 days', 'start of day', '+19 hours', '+6 minutes'), 4, datetime('now', '-120 days', 'start of day', '+14 hours', '+40 minutes'), datetime('now', '-108 days', 'start of day', '+19 hours', '+6 minutes')
WHERE NOT EXISTS (SELECT 1 FROM solicitud WHERE asunto = 'Filtraciones en el techo del pabellón B' AND institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900002'));
INSERT INTO solicitud_historial (solicitud_id, usuario_id, accion, estado_antes, estado_nuevo, comentario, detalle, creado_en)
SELECT s.id, v.column1, v.column2, v.column3, v.column4, v.column5, v.column6, v.column7 FROM solicitud s,
 (VALUES
  ((SELECT id FROM usuario WHERE email = 'dir.sanjuan@ejemplo.pe'), 'crear', NULL, 'REGISTRADA', NULL, NULL, datetime('now', '-120 days', 'start of day', '+14 hours', '+40 minutes')),
  ((SELECT id FROM usuario WHERE email = 'ugel.huamanga@ejemplo.pe'), 'derivar', 'REGISTRADA', 'DERIVADA', NULL, json_object('responsable', (SELECT nombres FROM usuario WHERE email = 'esp.huamanga@ejemplo.pe')), datetime('now', '-119 days', 'start of day', '+15 hours', '+33 minutes')),
  ((SELECT id FROM usuario WHERE email = 'esp.huamanga@ejemplo.pe'), 'iniciar', 'DERIVADA', 'EN_ATENCION', 'Se programó visita técnica para el jueves.', NULL, datetime('now', '-117 days', 'start of day', '+16 hours', '+19 minutes')),
  ((SELECT id FROM usuario WHERE email = 'esp.huamanga@ejemplo.pe'), 'atender', 'EN_ATENCION', 'ATENDIDA', 'El mantenimiento correctivo del techo se ejecutó con el presupuesto de mantenimiento 2026.', NULL, datetime('now', '-110 days', 'start of day', '+17 hours', '+20 minutes')),
  ((SELECT id FROM usuario WHERE email = 'dir.sanjuan@ejemplo.pe'), 'cerrar', 'ATENDIDA', 'CERRADA', 'El techo ya no presenta filtraciones.', NULL, datetime('now', '-108 days', 'start of day', '+18 hours', '+6 minutes'))) v
WHERE s.asunto = 'Filtraciones en el techo del pabellón B' AND s.institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900002')
  AND NOT EXISTS (SELECT 1 FROM solicitud_historial h WHERE h.solicitud_id = s.id);

-- Actualización de legajo personal de tres docentes
INSERT INTO solicitud (codigo, tipo, asunto, descripcion, prioridad, estado, instancia, servicio_id, area_id, institucion_id, ugel_id,
  solicitante_id, responsable_id, fecha_limite, respuesta, atendido_en, cerrado_en, satisfaccion, creado_en, actualizado_en)
SELECT 'EJ-' || hex(randomblob(6)), (SELECT tipo FROM servicio WHERE nombre = 'Consulta sobre escalafón y legajo'), 'Actualización de legajo personal de tres docentes', 'Tres docentes reasignados este año no tienen su legajo actualizado en la UGEL. Se consulta qué documentos deben presentar.', (SELECT prioridad FROM servicio WHERE nombre = 'Consulta sobre escalafón y legajo'), 'CERRADA',
  (SELECT instancia FROM servicio WHERE nombre = 'Consulta sobre escalafón y legajo'), (SELECT id FROM servicio WHERE nombre = 'Consulta sobre escalafón y legajo'), (SELECT area_id FROM servicio WHERE nombre = 'Consulta sobre escalafón y legajo'), (SELECT id FROM institucion WHERE codigo_modular = '0900010'), (SELECT id FROM ugel WHERE codigo = 'UGEL-LUCANAS'),
  (SELECT id FROM usuario WHERE email = 'dir.puquio@ejemplo.pe'), (SELECT id FROM usuario WHERE email = 'esp.lucanas@ejemplo.pe'), date(datetime('now', '-100 days', 'start of day', '+14 hours', '+0 minutes'), '+' || CAST(((SELECT plazo_dias FROM servicio WHERE nombre = 'Consulta sobre escalafón y legajo') * 7 + 4) / 5 AS INTEGER) || ' days'),
  'Deben presentar resolución de reasignación, constancia de toma de posesión y ficha escalafonaria actualizada.', datetime('now', '-95 days', 'start of day', '+18 hours', '+15 minutes'), datetime('now', '-93 days', 'start of day', '+19 hours', '+1 minutes'), 4, datetime('now', '-100 days', 'start of day', '+14 hours', '+0 minutes'), datetime('now', '-93 days', 'start of day', '+19 hours', '+1 minutes')
WHERE NOT EXISTS (SELECT 1 FROM solicitud WHERE asunto = 'Actualización de legajo personal de tres docentes' AND institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900010'));
INSERT INTO solicitud_historial (solicitud_id, usuario_id, accion, estado_antes, estado_nuevo, comentario, detalle, creado_en)
SELECT s.id, v.column1, v.column2, v.column3, v.column4, v.column5, v.column6, v.column7 FROM solicitud s,
 (VALUES
  ((SELECT id FROM usuario WHERE email = 'dir.puquio@ejemplo.pe'), 'crear', NULL, 'REGISTRADA', NULL, NULL, datetime('now', '-100 days', 'start of day', '+14 hours', '+0 minutes')),
  ((SELECT id FROM usuario WHERE email = 'esp.lucanas@ejemplo.pe'), 'derivar', 'REGISTRADA', 'DERIVADA', NULL, json_object('responsable', (SELECT nombres FROM usuario WHERE email = 'esp.lucanas@ejemplo.pe')), datetime('now', '-99 days', 'start of day', '+15 hours', '+43 minutes')),
  ((SELECT id FROM usuario WHERE email = 'esp.lucanas@ejemplo.pe'), 'iniciar', 'DERIVADA', 'EN_ATENCION', NULL, NULL, datetime('now', '-98 days', 'start of day', '+16 hours', '+36 minutes')),
  ((SELECT id FROM usuario WHERE email = 'esp.lucanas@ejemplo.pe'), 'atender', 'EN_ATENCION', 'ATENDIDA', 'Deben presentar resolución de reasignación, constancia de toma de posesión y ficha escalafonaria actualizada.', NULL, datetime('now', '-95 days', 'start of day', '+17 hours', '+15 minutes')),
  ((SELECT id FROM usuario WHERE email = 'dir.puquio@ejemplo.pe'), 'cerrar', 'ATENDIDA', 'CERRADA', NULL, NULL, datetime('now', '-93 days', 'start of day', '+18 hours', '+1 minutes'))) v
WHERE s.asunto = 'Actualización de legajo personal de tres docentes' AND s.institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900010')
  AND NOT EXISTS (SELECT 1 FROM solicitud_historial h WHERE h.solicitud_id = s.id);

-- Deslizamiento afectó el cerco perimétrico
INSERT INTO solicitud (codigo, tipo, asunto, descripcion, prioridad, estado, instancia, servicio_id, area_id, institucion_id, ugel_id,
  solicitante_id, responsable_id, fecha_limite, respuesta, atendido_en, cerrado_en, satisfaccion, creado_en, actualizado_en)
SELECT 'EJ-' || hex(randomblob(6)), (SELECT tipo FROM servicio WHERE nombre = 'Emergencia por desastre natural'), 'Deslizamiento afectó el cerco perimétrico', 'Un deslizamiento por lluvias intensas derribó 20 metros del cerco perimétrico. Los estudiantes quedan expuestos a la vía.', (SELECT prioridad FROM servicio WHERE nombre = 'Emergencia por desastre natural'), 'CERRADA',
  (SELECT instancia FROM servicio WHERE nombre = 'Emergencia por desastre natural'), (SELECT id FROM servicio WHERE nombre = 'Emergencia por desastre natural'), (SELECT area_id FROM servicio WHERE nombre = 'Emergencia por desastre natural'), (SELECT id FROM institucion WHERE codigo_modular = '0900007'), (SELECT id FROM ugel WHERE codigo = 'UGEL-HUANTA'),
  (SELECT id FROM usuario WHERE email = 'dir.luricocha@ejemplo.pe'), (SELECT id FROM usuario WHERE email = 'drea.planificacion@ejemplo.pe'), date(datetime('now', '-90 days', 'start of day', '+14 hours', '+30 minutes'), '+' || CAST(((SELECT plazo_dias FROM servicio WHERE nombre = 'Emergencia por desastre natural') * 7 + 4) / 5 AS INTEGER) || ' days'),
  'Se instaló un cerco provisional y la reconstrucción quedó incluida en el plan de contingencia regional.', datetime('now', '-84 days', 'start of day', '+18 hours', '+38 minutes'), datetime('now', '-80 days', 'start of day', '+19 hours', '+10 minutes'), 4, datetime('now', '-90 days', 'start of day', '+14 hours', '+30 minutes'), datetime('now', '-80 days', 'start of day', '+19 hours', '+10 minutes')
WHERE NOT EXISTS (SELECT 1 FROM solicitud WHERE asunto = 'Deslizamiento afectó el cerco perimétrico' AND institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900007'));
INSERT INTO solicitud_historial (solicitud_id, usuario_id, accion, estado_antes, estado_nuevo, comentario, detalle, creado_en)
SELECT s.id, v.column1, v.column2, v.column3, v.column4, v.column5, v.column6, v.column7 FROM solicitud s,
 (VALUES
  ((SELECT id FROM usuario WHERE email = 'dir.luricocha@ejemplo.pe'), 'crear', NULL, 'REGISTRADA', NULL, NULL, datetime('now', '-90 days', 'start of day', '+14 hours', '+30 minutes')),
  ((SELECT id FROM usuario WHERE email = 'drea.gestion@ejemplo.pe'), 'derivar', 'REGISTRADA', 'DERIVADA', NULL, json_object('responsable', (SELECT nombres FROM usuario WHERE email = 'drea.planificacion@ejemplo.pe')), datetime('now', '-90 days', 'start of day', '+15 hours', '+30 minutes')),
  ((SELECT id FROM usuario WHERE email = 'drea.planificacion@ejemplo.pe'), 'iniciar', 'DERIVADA', 'EN_ATENCION', 'Se coordinó con Defensa Civil la evaluación de daños.', NULL, datetime('now', '-89 days', 'start of day', '+16 hours', '+23 minutes')),
  ((SELECT id FROM usuario WHERE email = 'drea.planificacion@ejemplo.pe'), 'atender', 'EN_ATENCION', 'ATENDIDA', 'Se instaló un cerco provisional y la reconstrucción quedó incluida en el plan de contingencia regional.', NULL, datetime('now', '-84 days', 'start of day', '+17 hours', '+38 minutes')),
  ((SELECT id FROM usuario WHERE email = 'dir.luricocha@ejemplo.pe'), 'cerrar', 'ATENDIDA', 'CERRADA', NULL, NULL, datetime('now', '-80 days', 'start of day', '+18 hours', '+10 minutes'))) v
WHERE s.asunto = 'Deslizamiento afectó el cerco perimétrico' AND s.institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900007')
  AND NOT EXISTS (SELECT 1 FROM solicitud_historial h WHERE h.solicitud_id = s.id);

-- Sin acceso a internet en el aula de innovación pedagógica
INSERT INTO solicitud (codigo, tipo, asunto, descripcion, prioridad, estado, instancia, servicio_id, area_id, institucion_id, ugel_id,
  solicitante_id, responsable_id, fecha_limite, respuesta, atendido_en, cerrado_en, satisfaccion, creado_en, actualizado_en)
SELECT 'EJ-' || hex(randomblob(6)), (SELECT tipo FROM servicio WHERE nombre = 'Problemas de conectividad o equipos'), 'Sin acceso a internet en el aula de innovación pedagógica', 'Desde hace dos semanas el aula de innovación no tiene conexión. El proveedor indica que el problema está en el router entregado por el sector.', (SELECT prioridad FROM servicio WHERE nombre = 'Problemas de conectividad o equipos'), 'CERRADA',
  (SELECT instancia FROM servicio WHERE nombre = 'Problemas de conectividad o equipos'), (SELECT id FROM servicio WHERE nombre = 'Problemas de conectividad o equipos'), (SELECT area_id FROM servicio WHERE nombre = 'Problemas de conectividad o equipos'), (SELECT id FROM institucion WHERE codigo_modular = '0900001'), (SELECT id FROM ugel WHERE codigo = 'UGEL-HUAMANGA'),
  (SELECT id FROM usuario WHERE email = 'dir.libertadores@ejemplo.pe'), (SELECT id FROM usuario WHERE email = 'esp.huamanga@ejemplo.pe'), date(datetime('now', '-75 days', 'start of day', '+14 hours', '+25 minutes'), '+' || CAST(((SELECT plazo_dias FROM servicio WHERE nombre = 'Problemas de conectividad o equipos') * 7 + 4) / 5 AS INTEGER) || ' days'),
  'Se reemplazó el router y se verificó la conexión en las 20 computadoras.', datetime('now', '-66 days', 'start of day', '+18 hours', '+12 minutes'), datetime('now', '-65 days', 'start of day', '+19 hours', '+5 minutes'), 4, datetime('now', '-75 days', 'start of day', '+14 hours', '+25 minutes'), datetime('now', '-65 days', 'start of day', '+19 hours', '+5 minutes')
WHERE NOT EXISTS (SELECT 1 FROM solicitud WHERE asunto = 'Sin acceso a internet en el aula de innovación pedagógica' AND institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900001'));
INSERT INTO solicitud_historial (solicitud_id, usuario_id, accion, estado_antes, estado_nuevo, comentario, detalle, creado_en)
SELECT s.id, v.column1, v.column2, v.column3, v.column4, v.column5, v.column6, v.column7 FROM solicitud s,
 (VALUES
  ((SELECT id FROM usuario WHERE email = 'dir.libertadores@ejemplo.pe'), 'crear', NULL, 'REGISTRADA', NULL, NULL, datetime('now', '-75 days', 'start of day', '+14 hours', '+25 minutes')),
  ((SELECT id FROM usuario WHERE email = 'ugel.huamanga@ejemplo.pe'), 'derivar', 'REGISTRADA', 'DERIVADA', NULL, json_object('responsable', (SELECT nombres FROM usuario WHERE email = 'esp.huamanga@ejemplo.pe')), datetime('now', '-74 days', 'start of day', '+15 hours', '+18 minutes')),
  ((SELECT id FROM usuario WHERE email = 'esp.huamanga@ejemplo.pe'), 'iniciar', 'DERIVADA', 'EN_ATENCION', NULL, NULL, datetime('now', '-73 days', 'start of day', '+16 hours', '+11 minutes')),
  ((SELECT id FROM usuario WHERE email = 'esp.huamanga@ejemplo.pe'), 'atender', 'EN_ATENCION', 'ATENDIDA', 'Se reemplazó el router y se verificó la conexión en las 20 computadoras.', NULL, datetime('now', '-66 days', 'start of day', '+17 hours', '+12 minutes')),
  ((SELECT id FROM usuario WHERE email = 'dir.libertadores@ejemplo.pe'), 'cerrar', 'ATENDIDA', 'CERRADA', NULL, NULL, datetime('now', '-65 days', 'start of day', '+18 hours', '+5 minutes'))) v
WHERE s.asunto = 'Sin acceso a internet en el aula de innovación pedagógica' AND s.institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900001')
  AND NOT EXISTS (SELECT 1 FROM solicitud_historial h WHERE h.solicitud_id = s.id);

-- Asistencia técnica en gestión del clima escolar
INSERT INTO solicitud (codigo, tipo, asunto, descripcion, prioridad, estado, instancia, servicio_id, area_id, institucion_id, ugel_id,
  solicitante_id, responsable_id, fecha_limite, respuesta, atendido_en, cerrado_en, satisfaccion, creado_en, actualizado_en)
SELECT 'EJ-' || hex(randomblob(6)), (SELECT tipo FROM servicio WHERE nombre = 'Asistencia técnica pedagógica'), 'Asistencia técnica en gestión del clima escolar', 'Se solicita asistencia técnica para elaborar las normas de convivencia del aula.', (SELECT prioridad FROM servicio WHERE nombre = 'Asistencia técnica pedagógica'), 'ANULADA',
  (SELECT instancia FROM servicio WHERE nombre = 'Asistencia técnica pedagógica'), (SELECT id FROM servicio WHERE nombre = 'Asistencia técnica pedagógica'), (SELECT area_id FROM servicio WHERE nombre = 'Asistencia técnica pedagógica'), (SELECT id FROM institucion WHERE codigo_modular = '0900011'), (SELECT id FROM ugel WHERE codigo = 'UGEL-PARINACOCHAS'),
  (SELECT id FROM usuario WHERE email = 'dir.coracora@ejemplo.pe'), NULL, date(datetime('now', '-70 days', 'start of day', '+14 hours', '+40 minutes'), '+' || CAST(((SELECT plazo_dias FROM servicio WHERE nombre = 'Asistencia técnica pedagógica') * 7 + 4) / 5 AS INTEGER) || ' days'),
  NULL, NULL, datetime('now', '-69 days', 'start of day', '+16 hours', '+33 minutes'), NULL, datetime('now', '-70 days', 'start of day', '+14 hours', '+40 minutes'), datetime('now', '-69 days', 'start of day', '+16 hours', '+33 minutes')
WHERE NOT EXISTS (SELECT 1 FROM solicitud WHERE asunto = 'Asistencia técnica en gestión del clima escolar' AND institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900011'));
INSERT INTO solicitud_historial (solicitud_id, usuario_id, accion, estado_antes, estado_nuevo, comentario, detalle, creado_en)
SELECT s.id, v.column1, v.column2, v.column3, v.column4, v.column5, v.column6, v.column7 FROM solicitud s,
 (VALUES
  ((SELECT id FROM usuario WHERE email = 'dir.coracora@ejemplo.pe'), 'crear', NULL, 'REGISTRADA', NULL, NULL, datetime('now', '-70 days', 'start of day', '+14 hours', '+40 minutes')),
  ((SELECT id FROM usuario WHERE email = 'dir.coracora@ejemplo.pe'), 'anular', 'REGISTRADA', 'ANULADA', 'Se registró por duplicado; se atenderá en la solicitud anterior.', NULL, datetime('now', '-69 days', 'start of day', '+15 hours', '+33 minutes'))) v
WHERE s.asunto = 'Asistencia técnica en gestión del clima escolar' AND s.institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900011')
  AND NOT EXISTS (SELECT 1 FROM solicitud_historial h WHERE h.solicitud_id = s.id);

-- Aplicación de la norma de evaluación formativa en secundaria
INSERT INTO solicitud (codigo, tipo, asunto, descripcion, prioridad, estado, instancia, servicio_id, area_id, institucion_id, ugel_id,
  solicitante_id, responsable_id, fecha_limite, respuesta, atendido_en, cerrado_en, satisfaccion, creado_en, actualizado_en)
SELECT 'EJ-' || hex(randomblob(6)), (SELECT tipo FROM servicio WHERE nombre = 'Consulta sobre normativa'), 'Aplicación de la norma de evaluación formativa en secundaria', 'Se consulta si las conclusiones descriptivas son obligatorias en todas las áreas del 1.° al 5.° de secundaria.', (SELECT prioridad FROM servicio WHERE nombre = 'Consulta sobre normativa'), 'ATENDIDA',
  (SELECT instancia FROM servicio WHERE nombre = 'Consulta sobre normativa'), (SELECT id FROM servicio WHERE nombre = 'Consulta sobre normativa'), (SELECT area_id FROM servicio WHERE nombre = 'Consulta sobre normativa'), (SELECT id FROM institucion WHERE codigo_modular = '0900006'), (SELECT id FROM ugel WHERE codigo = 'UGEL-HUANTA'),
  (SELECT id FROM usuario WHERE email = 'dir.huanta@ejemplo.pe'), (SELECT id FROM usuario WHERE email = 'drea.planificacion@ejemplo.pe'), date(datetime('now', '-60 days', 'start of day', '+14 hours', '+20 minutes'), '+' || CAST(((SELECT plazo_dias FROM servicio WHERE nombre = 'Consulta sobre normativa') * 7 + 4) / 5 AS INTEGER) || ' days'),
  'Sí. Las conclusiones descriptivas se registran en todas las áreas al cierre de cada periodo, según la norma vigente de evaluación.', datetime('now', '-55 days', 'start of day', '+18 hours', '+35 minutes'), NULL, NULL, datetime('now', '-60 days', 'start of day', '+14 hours', '+20 minutes'), datetime('now', '-55 days', 'start of day', '+18 hours', '+35 minutes')
WHERE NOT EXISTS (SELECT 1 FROM solicitud WHERE asunto = 'Aplicación de la norma de evaluación formativa en secundaria' AND institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900006'));
INSERT INTO solicitud_historial (solicitud_id, usuario_id, accion, estado_antes, estado_nuevo, comentario, detalle, creado_en)
SELECT s.id, v.column1, v.column2, v.column3, v.column4, v.column5, v.column6, v.column7 FROM solicitud s,
 (VALUES
  ((SELECT id FROM usuario WHERE email = 'dir.huanta@ejemplo.pe'), 'crear', NULL, 'REGISTRADA', NULL, NULL, datetime('now', '-60 days', 'start of day', '+14 hours', '+20 minutes')),
  ((SELECT id FROM usuario WHERE email = 'drea.gestion@ejemplo.pe'), 'derivar', 'REGISTRADA', 'DERIVADA', NULL, json_object('responsable', (SELECT nombres FROM usuario WHERE email = 'drea.planificacion@ejemplo.pe')), datetime('now', '-59 days', 'start of day', '+15 hours', '+13 minutes')),
  ((SELECT id FROM usuario WHERE email = 'drea.planificacion@ejemplo.pe'), 'iniciar', 'DERIVADA', 'EN_ATENCION', NULL, NULL, datetime('now', '-58 days', 'start of day', '+16 hours', '+6 minutes')),
  ((SELECT id FROM usuario WHERE email = 'drea.planificacion@ejemplo.pe'), 'atender', 'EN_ATENCION', 'ATENDIDA', 'Sí. Las conclusiones descriptivas se registran en todas las áreas al cierre de cada periodo, según la norma vigente de evaluación.', NULL, datetime('now', '-55 days', 'start of day', '+17 hours', '+35 minutes'))) v
WHERE s.asunto = 'Aplicación de la norma de evaluación formativa en secundaria' AND s.institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900006')
  AND NOT EXISTS (SELECT 1 FROM solicitud_historial h WHERE h.solicitud_id = s.id);

-- Licencia por capacitación oficializada
INSERT INTO solicitud (codigo, tipo, asunto, descripcion, prioridad, estado, instancia, servicio_id, area_id, institucion_id, ugel_id,
  solicitante_id, responsable_id, fecha_limite, respuesta, atendido_en, cerrado_en, satisfaccion, creado_en, actualizado_en)
SELECT 'EJ-' || hex(randomblob(6)), (SELECT tipo FROM servicio WHERE nombre = 'Licencia del personal'), 'Licencia por capacitación oficializada', 'El docente Willy Ore Gómez participará en un diplomado oficializado por el MINEDU durante 10 días hábiles.', (SELECT prioridad FROM servicio WHERE nombre = 'Licencia del personal'), 'CERRADA',
  (SELECT instancia FROM servicio WHERE nombre = 'Licencia del personal'), (SELECT id FROM servicio WHERE nombre = 'Licencia del personal'), (SELECT area_id FROM servicio WHERE nombre = 'Licencia del personal'), (SELECT id FROM institucion WHERE codigo_modular = '0900002'), (SELECT id FROM ugel WHERE codigo = 'UGEL-HUAMANGA'),
  (SELECT id FROM usuario WHERE email = 'dir.sanjuan@ejemplo.pe'), (SELECT id FROM usuario WHERE email = 'esp.huamanga2@ejemplo.pe'), date(datetime('now', '-55 days', 'start of day', '+14 hours', '+35 minutes'), '+' || CAST(((SELECT plazo_dias FROM servicio WHERE nombre = 'Licencia del personal') * 7 + 4) / 5 AS INTEGER) || ' days'),
  'Se emitió la resolución que otorga la licencia con goce de remuneraciones.', datetime('now', '-49 days', 'start of day', '+18 hours', '+43 minutes'), datetime('now', '-48 days', 'start of day', '+19 hours', '+36 minutes'), 4, datetime('now', '-55 days', 'start of day', '+14 hours', '+35 minutes'), datetime('now', '-48 days', 'start of day', '+19 hours', '+36 minutes')
WHERE NOT EXISTS (SELECT 1 FROM solicitud WHERE asunto = 'Licencia por capacitación oficializada' AND institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900002'));
INSERT INTO solicitud_historial (solicitud_id, usuario_id, accion, estado_antes, estado_nuevo, comentario, detalle, creado_en)
SELECT s.id, v.column1, v.column2, v.column3, v.column4, v.column5, v.column6, v.column7 FROM solicitud s,
 (VALUES
  ((SELECT id FROM usuario WHERE email = 'dir.sanjuan@ejemplo.pe'), 'crear', NULL, 'REGISTRADA', NULL, NULL, datetime('now', '-55 days', 'start of day', '+14 hours', '+35 minutes')),
  ((SELECT id FROM usuario WHERE email = 'ugel.huamanga@ejemplo.pe'), 'derivar', 'REGISTRADA', 'DERIVADA', NULL, json_object('responsable', (SELECT nombres FROM usuario WHERE email = 'esp.huamanga2@ejemplo.pe')), datetime('now', '-54 days', 'start of day', '+15 hours', '+28 minutes')),
  ((SELECT id FROM usuario WHERE email = 'esp.huamanga2@ejemplo.pe'), 'iniciar', 'DERIVADA', 'EN_ATENCION', NULL, NULL, datetime('now', '-53 days', 'start of day', '+16 hours', '+21 minutes')),
  ((SELECT id FROM usuario WHERE email = 'esp.huamanga2@ejemplo.pe'), 'atender', 'EN_ATENCION', 'ATENDIDA', 'Se emitió la resolución que otorga la licencia con goce de remuneraciones.', NULL, datetime('now', '-49 days', 'start of day', '+17 hours', '+43 minutes')),
  ((SELECT id FROM usuario WHERE email = 'dir.sanjuan@ejemplo.pe'), 'cerrar', 'ATENDIDA', 'CERRADA', NULL, NULL, datetime('now', '-48 days', 'start of day', '+18 hours', '+36 minutes'))) v
WHERE s.asunto = 'Licencia por capacitación oficializada' AND s.institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900002')
  AND NOT EXISTS (SELECT 1 FROM solicitud_historial h WHERE h.solicitud_id = s.id);

-- Requisitos para el ascenso de escala magisterial
INSERT INTO solicitud (codigo, tipo, asunto, descripcion, prioridad, estado, instancia, servicio_id, area_id, institucion_id, ugel_id,
  solicitante_id, responsable_id, fecha_limite, respuesta, atendido_en, cerrado_en, satisfaccion, creado_en, actualizado_en)
SELECT 'EJ-' || hex(randomblob(6)), (SELECT tipo FROM servicio WHERE nombre = 'Consulta sobre normativa'), 'Requisitos para el ascenso de escala magisterial', 'Docente de la cuarta escala consulta los requisitos y el cronograma del próximo concurso de ascenso.', (SELECT prioridad FROM servicio WHERE nombre = 'Consulta sobre normativa'), 'CERRADA',
  (SELECT instancia FROM servicio WHERE nombre = 'Consulta sobre normativa'), (SELECT id FROM servicio WHERE nombre = 'Consulta sobre normativa'), (SELECT area_id FROM servicio WHERE nombre = 'Consulta sobre normativa'), (SELECT id FROM institucion WHERE codigo_modular = '0900001'), (SELECT id FROM ugel WHERE codigo = 'UGEL-HUAMANGA'),
  (SELECT id FROM usuario WHERE email = 'doc.libertadores@ejemplo.pe'), (SELECT id FROM usuario WHERE email = 'drea.planificacion@ejemplo.pe'), date(datetime('now', '-45 days', 'start of day', '+14 hours', '+15 minutes'), '+' || CAST(((SELECT plazo_dias FROM servicio WHERE nombre = 'Consulta sobre normativa') * 7 + 4) / 5 AS INTEGER) || ' days'),
  'Se remitió la norma técnica del concurso y el cronograma publicado por el MINEDU.', datetime('now', '-41 days', 'start of day', '+18 hours', '+37 minutes'), datetime('now', '-40 days', 'start of day', '+19 hours', '+30 minutes'), 5, datetime('now', '-45 days', 'start of day', '+14 hours', '+15 minutes'), datetime('now', '-40 days', 'start of day', '+19 hours', '+30 minutes')
WHERE NOT EXISTS (SELECT 1 FROM solicitud WHERE asunto = 'Requisitos para el ascenso de escala magisterial' AND institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900001'));
INSERT INTO solicitud_historial (solicitud_id, usuario_id, accion, estado_antes, estado_nuevo, comentario, detalle, creado_en)
SELECT s.id, v.column1, v.column2, v.column3, v.column4, v.column5, v.column6, v.column7 FROM solicitud s,
 (VALUES
  ((SELECT id FROM usuario WHERE email = 'doc.libertadores@ejemplo.pe'), 'crear', NULL, 'REGISTRADA', NULL, NULL, datetime('now', '-45 days', 'start of day', '+14 hours', '+15 minutes')),
  ((SELECT id FROM usuario WHERE email = 'drea.gestion@ejemplo.pe'), 'derivar', 'REGISTRADA', 'DERIVADA', NULL, json_object('responsable', (SELECT nombres FROM usuario WHERE email = 'drea.planificacion@ejemplo.pe')), datetime('now', '-45 days', 'start of day', '+15 hours', '+15 minutes')),
  ((SELECT id FROM usuario WHERE email = 'drea.planificacion@ejemplo.pe'), 'iniciar', 'DERIVADA', 'EN_ATENCION', NULL, NULL, datetime('now', '-44 days', 'start of day', '+16 hours', '+8 minutes')),
  ((SELECT id FROM usuario WHERE email = 'drea.planificacion@ejemplo.pe'), 'atender', 'EN_ATENCION', 'ATENDIDA', 'Se remitió la norma técnica del concurso y el cronograma publicado por el MINEDU.', NULL, datetime('now', '-41 days', 'start of day', '+17 hours', '+37 minutes')),
  ((SELECT id FROM usuario WHERE email = 'doc.libertadores@ejemplo.pe'), 'cerrar', 'ATENDIDA', 'CERRADA', 'Muy clara la respuesta.', NULL, datetime('now', '-40 days', 'start of day', '+18 hours', '+30 minutes'))) v
WHERE s.asunto = 'Requisitos para el ascenso de escala magisterial' AND s.institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900001')
  AND NOT EXISTS (SELECT 1 FROM solicitud_historial h WHERE h.solicitud_id = s.id);

-- Servicios higiénicos inoperativos en el nivel secundario
INSERT INTO solicitud (codigo, tipo, asunto, descripcion, prioridad, estado, instancia, servicio_id, area_id, institucion_id, ugel_id,
  solicitante_id, responsable_id, fecha_limite, respuesta, atendido_en, cerrado_en, satisfaccion, creado_en, actualizado_en)
SELECT 'EJ-' || hex(randomblob(6)), (SELECT tipo FROM servicio WHERE nombre = 'Reporte de infraestructura dañada'), 'Servicios higiénicos inoperativos en el nivel secundario', 'Los servicios higiénicos de varones no funcionan por una tubería rota. Se habilitó temporalmente el baño del nivel primario.', (SELECT prioridad FROM servicio WHERE nombre = 'Reporte de infraestructura dañada'), 'EN_ATENCION',
  (SELECT instancia FROM servicio WHERE nombre = 'Reporte de infraestructura dañada'), (SELECT id FROM servicio WHERE nombre = 'Reporte de infraestructura dañada'), (SELECT area_id FROM servicio WHERE nombre = 'Reporte de infraestructura dañada'), (SELECT id FROM institucion WHERE codigo_modular = '0900006'), (SELECT id FROM ugel WHERE codigo = 'UGEL-HUANTA'),
  (SELECT id FROM usuario WHERE email = 'dir.huanta@ejemplo.pe'), (SELECT id FROM usuario WHERE email = 'esp.huanta@ejemplo.pe'), date(datetime('now', '-40 days', 'start of day', '+14 hours', '+30 minutes'), '+' || CAST(((SELECT plazo_dias FROM servicio WHERE nombre = 'Reporte de infraestructura dañada') * 7 + 4) / 5 AS INTEGER) || ' days'),
  NULL, NULL, NULL, NULL, datetime('now', '-40 days', 'start of day', '+14 hours', '+30 minutes'), datetime('now', '-36 days', 'start of day', '+17 hours', '+2 minutes')
WHERE NOT EXISTS (SELECT 1 FROM solicitud WHERE asunto = 'Servicios higiénicos inoperativos en el nivel secundario' AND institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900006'));
INSERT INTO solicitud_historial (solicitud_id, usuario_id, accion, estado_antes, estado_nuevo, comentario, detalle, creado_en)
SELECT s.id, v.column1, v.column2, v.column3, v.column4, v.column5, v.column6, v.column7 FROM solicitud s,
 (VALUES
  ((SELECT id FROM usuario WHERE email = 'dir.huanta@ejemplo.pe'), 'crear', NULL, 'REGISTRADA', NULL, NULL, datetime('now', '-40 days', 'start of day', '+14 hours', '+30 minutes')),
  ((SELECT id FROM usuario WHERE email = 'esp.huanta@ejemplo.pe'), 'derivar', 'REGISTRADA', 'DERIVADA', NULL, json_object('responsable', (SELECT nombres FROM usuario WHERE email = 'esp.huanta@ejemplo.pe')), datetime('now', '-39 days', 'start of day', '+15 hours', '+23 minutes')),
  ((SELECT id FROM usuario WHERE email = 'esp.huanta@ejemplo.pe'), 'iniciar', 'DERIVADA', 'EN_ATENCION', 'Se gestiona la intervención con la municipalidad provincial.', NULL, datetime('now', '-36 days', 'start of day', '+16 hours', '+2 minutes'))) v
WHERE s.asunto = 'Servicios higiénicos inoperativos en el nivel secundario' AND s.institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900006')
  AND NOT EXISTS (SELECT 1 FROM solicitud_historial h WHERE h.solicitud_id = s.id);

-- Demora en la atención de expediente de licencia
INSERT INTO solicitud (codigo, tipo, asunto, descripcion, prioridad, estado, instancia, servicio_id, area_id, institucion_id, ugel_id,
  solicitante_id, responsable_id, fecha_limite, respuesta, atendido_en, cerrado_en, satisfaccion, creado_en, actualizado_en)
SELECT 'EJ-' || hex(randomblob(6)), (SELECT tipo FROM servicio WHERE nombre = 'Queja por mala atención'), 'Demora en la atención de expediente de licencia', 'Un expediente de licencia presentado hace un mes no tiene respuesta. En mesa de partes no dan información.', (SELECT prioridad FROM servicio WHERE nombre = 'Queja por mala atención'), 'ATENDIDA',
  (SELECT instancia FROM servicio WHERE nombre = 'Queja por mala atención'), (SELECT id FROM servicio WHERE nombre = 'Queja por mala atención'), (SELECT area_id FROM servicio WHERE nombre = 'Queja por mala atención'), (SELECT id FROM institucion WHERE codigo_modular = '0900002'), (SELECT id FROM ugel WHERE codigo = 'UGEL-HUAMANGA'),
  (SELECT id FROM usuario WHERE email = 'dir.sanjuan@ejemplo.pe'), (SELECT id FROM usuario WHERE email = 'drea.gestion@ejemplo.pe'), date(datetime('now', '-35 days', 'start of day', '+14 hours', '+45 minutes'), '+' || CAST(((SELECT plazo_dias FROM servicio WHERE nombre = 'Queja por mala atención') * 7 + 4) / 5 AS INTEGER) || ' days'),
  'Se identificó el retraso en el área de personal y se atendió el expediente. Se recordó al personal los plazos de atención.', datetime('now', '-28 days', 'start of day', '+18 hours', '+46 minutes'), NULL, NULL, datetime('now', '-35 days', 'start of day', '+14 hours', '+45 minutes'), datetime('now', '-28 days', 'start of day', '+18 hours', '+46 minutes')
WHERE NOT EXISTS (SELECT 1 FROM solicitud WHERE asunto = 'Demora en la atención de expediente de licencia' AND institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900002'));
INSERT INTO solicitud_historial (solicitud_id, usuario_id, accion, estado_antes, estado_nuevo, comentario, detalle, creado_en)
SELECT s.id, v.column1, v.column2, v.column3, v.column4, v.column5, v.column6, v.column7 FROM solicitud s,
 (VALUES
  ((SELECT id FROM usuario WHERE email = 'dir.sanjuan@ejemplo.pe'), 'crear', NULL, 'REGISTRADA', NULL, NULL, datetime('now', '-35 days', 'start of day', '+14 hours', '+45 minutes')),
  ((SELECT id FROM usuario WHERE email = 'drea.gestion@ejemplo.pe'), 'derivar', 'REGISTRADA', 'DERIVADA', NULL, json_object('responsable', (SELECT nombres FROM usuario WHERE email = 'drea.gestion@ejemplo.pe')), datetime('now', '-34 days', 'start of day', '+15 hours', '+38 minutes')),
  ((SELECT id FROM usuario WHERE email = 'drea.gestion@ejemplo.pe'), 'iniciar', 'DERIVADA', 'EN_ATENCION', NULL, NULL, datetime('now', '-33 days', 'start of day', '+16 hours', '+31 minutes')),
  ((SELECT id FROM usuario WHERE email = 'drea.gestion@ejemplo.pe'), 'atender', 'EN_ATENCION', 'ATENDIDA', 'Se identificó el retraso en el área de personal y se atendió el expediente. Se recordó al personal los plazos de atención.', NULL, datetime('now', '-28 days', 'start of day', '+17 hours', '+46 minutes'))) v
WHERE s.asunto = 'Demora en la atención de expediente de licencia' AND s.institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900002')
  AND NOT EXISTS (SELECT 1 FROM solicitud_historial h WHERE h.solicitud_id = s.id);

-- Cuadernos de trabajo incompletos para 5 años
INSERT INTO solicitud (codigo, tipo, asunto, descripcion, prioridad, estado, instancia, servicio_id, area_id, institucion_id, ugel_id,
  solicitante_id, responsable_id, fecha_limite, respuesta, atendido_en, cerrado_en, satisfaccion, creado_en, actualizado_en)
SELECT 'EJ-' || hex(randomblob(6)), (SELECT tipo FROM servicio WHERE nombre = 'Dotación de materiales educativos'), 'Cuadernos de trabajo incompletos para 5 años', 'Faltan 12 cuadernos de trabajo para el aula de 5 años.', (SELECT prioridad FROM servicio WHERE nombre = 'Dotación de materiales educativos'), 'OBSERVADA',
  (SELECT instancia FROM servicio WHERE nombre = 'Dotación de materiales educativos'), (SELECT id FROM servicio WHERE nombre = 'Dotación de materiales educativos'), (SELECT area_id FROM servicio WHERE nombre = 'Dotación de materiales educativos'), (SELECT id FROM institucion WHERE codigo_modular = '0900003'), (SELECT id FROM ugel WHERE codigo = 'UGEL-HUAMANGA'),
  (SELECT id FROM usuario WHERE email = 'dir.carmenalto@ejemplo.pe'), (SELECT id FROM usuario WHERE email = 'esp.huamanga2@ejemplo.pe'), date(datetime('now', '-20 days', 'start of day', '+14 hours', '+40 minutes'), '+' || CAST(((SELECT plazo_dias FROM servicio WHERE nombre = 'Dotación de materiales educativos') * 7 + 4) / 5 AS INTEGER) || ' days'),
  NULL, NULL, NULL, NULL, datetime('now', '-20 days', 'start of day', '+14 hours', '+40 minutes'), datetime('now', '-15 days', 'start of day', '+18 hours', '+5 minutes')
WHERE NOT EXISTS (SELECT 1 FROM solicitud WHERE asunto = 'Cuadernos de trabajo incompletos para 5 años' AND institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900003'));
INSERT INTO solicitud_historial (solicitud_id, usuario_id, accion, estado_antes, estado_nuevo, comentario, detalle, creado_en)
SELECT s.id, v.column1, v.column2, v.column3, v.column4, v.column5, v.column6, v.column7 FROM solicitud s,
 (VALUES
  ((SELECT id FROM usuario WHERE email = 'dir.carmenalto@ejemplo.pe'), 'crear', NULL, 'REGISTRADA', NULL, NULL, datetime('now', '-20 days', 'start of day', '+14 hours', '+40 minutes')),
  ((SELECT id FROM usuario WHERE email = 'ugel.huamanga@ejemplo.pe'), 'derivar', 'REGISTRADA', 'DERIVADA', NULL, json_object('responsable', (SELECT nombres FROM usuario WHERE email = 'esp.huamanga2@ejemplo.pe')), datetime('now', '-19 days', 'start of day', '+15 hours', '+33 minutes')),
  ((SELECT id FROM usuario WHERE email = 'esp.huamanga2@ejemplo.pe'), 'iniciar', 'DERIVADA', 'EN_ATENCION', NULL, NULL, datetime('now', '-17 days', 'start of day', '+16 hours', '+19 minutes')),
  ((SELECT id FROM usuario WHERE email = 'esp.huamanga2@ejemplo.pe'), 'observar', 'EN_ATENCION', 'OBSERVADA', 'Adjuntar el acta de recepción de materiales y la nómina de matrícula 2026.', NULL, datetime('now', '-15 days', 'start of day', '+17 hours', '+5 minutes'))) v
WHERE s.asunto = 'Cuadernos de trabajo incompletos para 5 años' AND s.institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900003')
  AND NOT EXISTS (SELECT 1 FROM solicitud_historial h WHERE h.solicitud_id = s.id);

-- Aula de 3.° grado sin docente de Matemática
INSERT INTO solicitud (codigo, tipo, asunto, descripcion, prioridad, estado, instancia, servicio_id, area_id, institucion_id, ugel_id,
  solicitante_id, responsable_id, fecha_limite, respuesta, atendido_en, cerrado_en, satisfaccion, creado_en, actualizado_en)
SELECT 'EJ-' || hex(randomblob(6)), (SELECT tipo FROM servicio WHERE nombre = 'Falta de docente en aula'), 'Aula de 3.° grado sin docente de Matemática', 'La docente de Matemática renunció y 31 estudiantes de 3.° grado no tienen clases del área desde hace una semana.', 'CRITICA', 'EN_ATENCION',
  (SELECT instancia FROM servicio WHERE nombre = 'Falta de docente en aula'), (SELECT id FROM servicio WHERE nombre = 'Falta de docente en aula'), (SELECT area_id FROM servicio WHERE nombre = 'Falta de docente en aula'), (SELECT id FROM institucion WHERE codigo_modular = '0900010'), (SELECT id FROM ugel WHERE codigo = 'UGEL-LUCANAS'),
  (SELECT id FROM usuario WHERE email = 'dir.puquio@ejemplo.pe'), (SELECT id FROM usuario WHERE email = 'esp.lucanas@ejemplo.pe'), date(datetime('now', '-12 days', 'start of day', '+14 hours', '+34 minutes'), '+' || CAST(((SELECT plazo_dias FROM servicio WHERE nombre = 'Falta de docente en aula') * 7 + 4) / 5 AS INTEGER) || ' days'),
  NULL, NULL, NULL, NULL, datetime('now', '-12 days', 'start of day', '+14 hours', '+34 minutes'), datetime('now', '-10 days', 'start of day', '+17 hours', '+20 minutes')
WHERE NOT EXISTS (SELECT 1 FROM solicitud WHERE asunto = 'Aula de 3.° grado sin docente de Matemática' AND institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900010'));
INSERT INTO solicitud_historial (solicitud_id, usuario_id, accion, estado_antes, estado_nuevo, comentario, detalle, creado_en)
SELECT s.id, v.column1, v.column2, v.column3, v.column4, v.column5, v.column6, v.column7 FROM solicitud s,
 (VALUES
  ((SELECT id FROM usuario WHERE email = 'dir.puquio@ejemplo.pe'), 'crear', NULL, 'REGISTRADA', NULL, NULL, datetime('now', '-12 days', 'start of day', '+14 hours', '+34 minutes')),
  ((SELECT id FROM usuario WHERE email = 'esp.lucanas@ejemplo.pe'), 'derivar', 'REGISTRADA', 'DERIVADA', NULL, json_object('responsable', (SELECT nombres FROM usuario WHERE email = 'esp.lucanas@ejemplo.pe')), datetime('now', '-11 days', 'start of day', '+15 hours', '+27 minutes')),
  ((SELECT id FROM usuario WHERE email = 'esp.lucanas@ejemplo.pe'), 'iniciar', 'DERIVADA', 'EN_ATENCION', 'Se solicitó al área de Personal la adjudicación de un docente contratado.', NULL, datetime('now', '-10 days', 'start of day', '+16 hours', '+20 minutes'))) v
WHERE s.asunto = 'Aula de 3.° grado sin docente de Matemática' AND s.institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900010')
  AND NOT EXISTS (SELECT 1 FROM solicitud_historial h WHERE h.solicitud_id = s.id);

-- Acompañamiento en planificación curricular del área de Comunicación
INSERT INTO solicitud (codigo, tipo, asunto, descripcion, prioridad, estado, instancia, servicio_id, area_id, institucion_id, ugel_id,
  solicitante_id, responsable_id, fecha_limite, respuesta, atendido_en, cerrado_en, satisfaccion, creado_en, actualizado_en)
SELECT 'EJ-' || hex(randomblob(6)), (SELECT tipo FROM servicio WHERE nombre = 'Asistencia técnica pedagógica'), 'Acompañamiento en planificación curricular del área de Comunicación', 'Las docentes de 1.° y 2.° grado solicitan acompañamiento para elaborar sus unidades de aprendizaje.', (SELECT prioridad FROM servicio WHERE nombre = 'Asistencia técnica pedagógica'), 'EN_ATENCION',
  (SELECT instancia FROM servicio WHERE nombre = 'Asistencia técnica pedagógica'), (SELECT id FROM servicio WHERE nombre = 'Asistencia técnica pedagógica'), (SELECT area_id FROM servicio WHERE nombre = 'Asistencia técnica pedagógica'), (SELECT id FROM institucion WHERE codigo_modular = '0900001'), (SELECT id FROM ugel WHERE codigo = 'UGEL-HUAMANGA'),
  (SELECT id FROM usuario WHERE email = 'dir.libertadores@ejemplo.pe'), (SELECT id FROM usuario WHERE email = 'esp.huamanga@ejemplo.pe'), date(datetime('now', '-8 days', 'start of day', '+14 hours', '+6 minutes'), '+' || CAST(((SELECT plazo_dias FROM servicio WHERE nombre = 'Asistencia técnica pedagógica') * 7 + 4) / 5 AS INTEGER) || ' days'),
  NULL, NULL, NULL, NULL, datetime('now', '-8 days', 'start of day', '+14 hours', '+6 minutes'), datetime('now', '-5 days', 'start of day', '+17 hours', '+35 minutes')
WHERE NOT EXISTS (SELECT 1 FROM solicitud WHERE asunto = 'Acompañamiento en planificación curricular del área de Comunicación' AND institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900001'));
INSERT INTO solicitud_historial (solicitud_id, usuario_id, accion, estado_antes, estado_nuevo, comentario, detalle, creado_en)
SELECT s.id, v.column1, v.column2, v.column3, v.column4, v.column5, v.column6, v.column7 FROM solicitud s,
 (VALUES
  ((SELECT id FROM usuario WHERE email = 'dir.libertadores@ejemplo.pe'), 'crear', NULL, 'REGISTRADA', NULL, NULL, datetime('now', '-8 days', 'start of day', '+14 hours', '+6 minutes')),
  ((SELECT id FROM usuario WHERE email = 'ugel.huamanga@ejemplo.pe'), 'derivar', 'REGISTRADA', 'DERIVADA', NULL, json_object('responsable', (SELECT nombres FROM usuario WHERE email = 'esp.huamanga@ejemplo.pe')), datetime('now', '-7 days', 'start of day', '+15 hours', '+49 minutes')),
  ((SELECT id FROM usuario WHERE email = 'esp.huamanga@ejemplo.pe'), 'iniciar', 'DERIVADA', 'EN_ATENCION', 'Se coordinó una visita para la próxima semana.', NULL, datetime('now', '-5 days', 'start of day', '+16 hours', '+35 minutes'))) v
WHERE s.asunto = 'Acompañamiento en planificación curricular del área de Comunicación' AND s.institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900001')
  AND NOT EXISTS (SELECT 1 FROM solicitud_historial h WHERE h.solicitud_id = s.id);

-- Constancia de trabajo para trámite de pensión
INSERT INTO solicitud (codigo, tipo, asunto, descripcion, prioridad, estado, instancia, servicio_id, area_id, institucion_id, ugel_id,
  solicitante_id, responsable_id, fecha_limite, respuesta, atendido_en, cerrado_en, satisfaccion, creado_en, actualizado_en)
SELECT 'EJ-' || hex(randomblob(6)), (SELECT tipo FROM servicio WHERE nombre = 'Constancia de trabajo'), 'Constancia de trabajo para trámite de pensión', 'Se requiere constancia de trabajo del auxiliar de educación Aurelio Chávez Paucar.', (SELECT prioridad FROM servicio WHERE nombre = 'Constancia de trabajo'), 'ATENDIDA',
  (SELECT instancia FROM servicio WHERE nombre = 'Constancia de trabajo'), (SELECT id FROM servicio WHERE nombre = 'Constancia de trabajo'), (SELECT area_id FROM servicio WHERE nombre = 'Constancia de trabajo'), (SELECT id FROM institucion WHERE codigo_modular = '0900010'), (SELECT id FROM ugel WHERE codigo = 'UGEL-LUCANAS'),
  (SELECT id FROM usuario WHERE email = 'dir.puquio@ejemplo.pe'), (SELECT id FROM usuario WHERE email = 'esp.lucanas@ejemplo.pe'), date(datetime('now', '-6 days', 'start of day', '+14 hours', '+42 minutes'), '+' || CAST(((SELECT plazo_dias FROM servicio WHERE nombre = 'Constancia de trabajo') * 7 + 4) / 5 AS INTEGER) || ' days'),
  'Constancia emitida; puede recogerse en mesa de partes de la UGEL.', datetime('now', '-2 days', 'start of day', '+18 hours', '+14 minutes'), NULL, NULL, datetime('now', '-6 days', 'start of day', '+14 hours', '+42 minutes'), datetime('now', '-2 days', 'start of day', '+18 hours', '+14 minutes')
WHERE NOT EXISTS (SELECT 1 FROM solicitud WHERE asunto = 'Constancia de trabajo para trámite de pensión' AND institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900010'));
INSERT INTO solicitud_historial (solicitud_id, usuario_id, accion, estado_antes, estado_nuevo, comentario, detalle, creado_en)
SELECT s.id, v.column1, v.column2, v.column3, v.column4, v.column5, v.column6, v.column7 FROM solicitud s,
 (VALUES
  ((SELECT id FROM usuario WHERE email = 'dir.puquio@ejemplo.pe'), 'crear', NULL, 'REGISTRADA', NULL, NULL, datetime('now', '-6 days', 'start of day', '+14 hours', '+42 minutes')),
  ((SELECT id FROM usuario WHERE email = 'esp.lucanas@ejemplo.pe'), 'derivar', 'REGISTRADA', 'DERIVADA', NULL, json_object('responsable', (SELECT nombres FROM usuario WHERE email = 'esp.lucanas@ejemplo.pe')), datetime('now', '-5 days', 'start of day', '+15 hours', '+35 minutes')),
  ((SELECT id FROM usuario WHERE email = 'esp.lucanas@ejemplo.pe'), 'iniciar', 'DERIVADA', 'EN_ATENCION', NULL, NULL, datetime('now', '-4 days', 'start of day', '+16 hours', '+28 minutes')),
  ((SELECT id FROM usuario WHERE email = 'esp.lucanas@ejemplo.pe'), 'atender', 'EN_ATENCION', 'ATENDIDA', 'Constancia emitida; puede recogerse en mesa de partes de la UGEL.', NULL, datetime('now', '-2 days', 'start of day', '+17 hours', '+14 minutes'))) v
WHERE s.asunto = 'Constancia de trabajo para trámite de pensión' AND s.institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900010')
  AND NOT EXISTS (SELECT 1 FROM solicitud_historial h WHERE h.solicitud_id = s.id);

-- Licencia por salud de docente de Comunicación
INSERT INTO solicitud (codigo, tipo, asunto, descripcion, prioridad, estado, instancia, servicio_id, area_id, institucion_id, ugel_id,
  solicitante_id, responsable_id, fecha_limite, respuesta, atendido_en, cerrado_en, satisfaccion, creado_en, actualizado_en)
SELECT 'EJ-' || hex(randomblob(6)), (SELECT tipo FROM servicio WHERE nombre = 'Licencia del personal'), 'Licencia por salud de docente de Comunicación', 'Se adjunta el certificado de incapacidad temporal por 15 días.', (SELECT prioridad FROM servicio WHERE nombre = 'Licencia del personal'), 'DERIVADA',
  (SELECT instancia FROM servicio WHERE nombre = 'Licencia del personal'), (SELECT id FROM servicio WHERE nombre = 'Licencia del personal'), (SELECT area_id FROM servicio WHERE nombre = 'Licencia del personal'), (SELECT id FROM institucion WHERE codigo_modular = '0900006'), (SELECT id FROM ugel WHERE codigo = 'UGEL-HUANTA'),
  (SELECT id FROM usuario WHERE email = 'dir.huanta@ejemplo.pe'), (SELECT id FROM usuario WHERE email = 'esp.huanta@ejemplo.pe'), date(datetime('now', '-3 days', 'start of day', '+14 hours', '+21 minutes'), '+' || CAST(((SELECT plazo_dias FROM servicio WHERE nombre = 'Licencia del personal') * 7 + 4) / 5 AS INTEGER) || ' days'),
  NULL, NULL, NULL, NULL, datetime('now', '-3 days', 'start of day', '+14 hours', '+21 minutes'), datetime('now', '-2 days', 'start of day', '+16 hours', '+14 minutes')
WHERE NOT EXISTS (SELECT 1 FROM solicitud WHERE asunto = 'Licencia por salud de docente de Comunicación' AND institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900006'));
INSERT INTO solicitud_historial (solicitud_id, usuario_id, accion, estado_antes, estado_nuevo, comentario, detalle, creado_en)
SELECT s.id, v.column1, v.column2, v.column3, v.column4, v.column5, v.column6, v.column7 FROM solicitud s,
 (VALUES
  ((SELECT id FROM usuario WHERE email = 'dir.huanta@ejemplo.pe'), 'crear', NULL, 'REGISTRADA', NULL, NULL, datetime('now', '-3 days', 'start of day', '+14 hours', '+21 minutes')),
  ((SELECT id FROM usuario WHERE email = 'esp.huanta@ejemplo.pe'), 'derivar', 'REGISTRADA', 'DERIVADA', NULL, json_object('responsable', (SELECT nombres FROM usuario WHERE email = 'esp.huanta@ejemplo.pe')), datetime('now', '-2 days', 'start of day', '+15 hours', '+14 minutes'))) v
WHERE s.asunto = 'Licencia por salud de docente de Comunicación' AND s.institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900006')
  AND NOT EXISTS (SELECT 1 FROM solicitud_historial h WHERE h.solicitud_id = s.id);

-- Trato inadecuado en ventanilla de mesa de partes
INSERT INTO solicitud (codigo, tipo, asunto, descripcion, prioridad, estado, instancia, servicio_id, area_id, institucion_id, ugel_id,
  solicitante_id, responsable_id, fecha_limite, respuesta, atendido_en, cerrado_en, satisfaccion, creado_en, actualizado_en)
SELECT 'EJ-' || hex(randomblob(6)), (SELECT tipo FROM servicio WHERE nombre = 'Queja por mala atención'), 'Trato inadecuado en ventanilla de mesa de partes', 'Un padre de familia informa que recibió un trato inadecuado al presentar un documento.', (SELECT prioridad FROM servicio WHERE nombre = 'Queja por mala atención'), 'REGISTRADA',
  (SELECT instancia FROM servicio WHERE nombre = 'Queja por mala atención'), (SELECT id FROM servicio WHERE nombre = 'Queja por mala atención'), (SELECT area_id FROM servicio WHERE nombre = 'Queja por mala atención'), (SELECT id FROM institucion WHERE codigo_modular = '0900010'), (SELECT id FROM ugel WHERE codigo = 'UGEL-LUCANAS'),
  (SELECT id FROM usuario WHERE email = 'dir.puquio@ejemplo.pe'), NULL, date(datetime('now', '-2 days', 'start of day', '+14 hours', '+14 minutes'), '+' || CAST(((SELECT plazo_dias FROM servicio WHERE nombre = 'Queja por mala atención') * 7 + 4) / 5 AS INTEGER) || ' days'),
  NULL, NULL, NULL, NULL, datetime('now', '-2 days', 'start of day', '+14 hours', '+14 minutes'), datetime('now', '-2 days', 'start of day', '+15 hours', '+14 minutes')
WHERE NOT EXISTS (SELECT 1 FROM solicitud WHERE asunto = 'Trato inadecuado en ventanilla de mesa de partes' AND institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900010'));
INSERT INTO solicitud_historial (solicitud_id, usuario_id, accion, estado_antes, estado_nuevo, comentario, detalle, creado_en)
SELECT s.id, v.column1, v.column2, v.column3, v.column4, v.column5, v.column6, v.column7 FROM solicitud s,
 (VALUES
  ((SELECT id FROM usuario WHERE email = 'dir.puquio@ejemplo.pe'), 'crear', NULL, 'REGISTRADA', NULL, NULL, datetime('now', '-2 days', 'start of day', '+14 hours', '+14 minutes'))) v
WHERE s.asunto = 'Trato inadecuado en ventanilla de mesa de partes' AND s.institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900010')
  AND NOT EXISTS (SELECT 1 FROM solicitud_historial h WHERE h.solicitud_id = s.id);

-- Servidor del aula de innovación sin funcionamiento
INSERT INTO solicitud (codigo, tipo, asunto, descripcion, prioridad, estado, instancia, servicio_id, area_id, institucion_id, ugel_id,
  solicitante_id, responsable_id, fecha_limite, respuesta, atendido_en, cerrado_en, satisfaccion, creado_en, actualizado_en)
SELECT 'EJ-' || hex(randomblob(6)), (SELECT tipo FROM servicio WHERE nombre = 'Problemas de conectividad o equipos'), 'Servidor del aula de innovación sin funcionamiento', 'El servidor no enciende desde el corte de energía del fin de semana. Las tabletas no pueden sincronizar contenidos.', (SELECT prioridad FROM servicio WHERE nombre = 'Problemas de conectividad o equipos'), 'REGISTRADA',
  (SELECT instancia FROM servicio WHERE nombre = 'Problemas de conectividad o equipos'), (SELECT id FROM servicio WHERE nombre = 'Problemas de conectividad o equipos'), (SELECT area_id FROM servicio WHERE nombre = 'Problemas de conectividad o equipos'), (SELECT id FROM institucion WHERE codigo_modular = '0900011'), (SELECT id FROM ugel WHERE codigo = 'UGEL-PARINACOCHAS'),
  (SELECT id FROM usuario WHERE email = 'dir.coracora@ejemplo.pe'), NULL, date(datetime('now', '-1 days', 'start of day', '+14 hours', '+7 minutes'), '+' || CAST(((SELECT plazo_dias FROM servicio WHERE nombre = 'Problemas de conectividad o equipos') * 7 + 4) / 5 AS INTEGER) || ' days'),
  NULL, NULL, NULL, NULL, datetime('now', '-1 days', 'start of day', '+14 hours', '+7 minutes'), datetime('now', '-1 days', 'start of day', '+15 hours', '+7 minutes')
WHERE NOT EXISTS (SELECT 1 FROM solicitud WHERE asunto = 'Servidor del aula de innovación sin funcionamiento' AND institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900011'));
INSERT INTO solicitud_historial (solicitud_id, usuario_id, accion, estado_antes, estado_nuevo, comentario, detalle, creado_en)
SELECT s.id, v.column1, v.column2, v.column3, v.column4, v.column5, v.column6, v.column7 FROM solicitud s,
 (VALUES
  ((SELECT id FROM usuario WHERE email = 'dir.coracora@ejemplo.pe'), 'crear', NULL, 'REGISTRADA', NULL, NULL, datetime('now', '-1 days', 'start of day', '+14 hours', '+7 minutes'))) v
WHERE s.asunto = 'Servidor del aula de innovación sin funcionamiento' AND s.institucion_id = (SELECT id FROM institucion WHERE codigo_modular = '0900011')
  AND NOT EXISTS (SELECT 1 FROM solicitud_historial h WHERE h.solicitud_id = s.id);

-- Códigos definitivos con la misma regla que la aplicación: SOL-AAAA-NNNNNN (id).
UPDATE solicitud SET codigo = 'SOL-' || substr(creado_en, 1, 4) || '-' || printf('%06d', id) WHERE codigo LIKE 'EJ-%';

-- Actividad: Monitoreo de inicio del año escolar
INSERT INTO actividad (tipo, titulo, objetivo, institucion_id, ugel_id, responsable_id, fecha_programada, estado, resultados,
  participantes, fecha_ejecucion, motivo_cancelacion, creado_por, solicitud_id, creado_en, actualizado_en)
SELECT 'VISITA', 'Monitoreo de inicio del año escolar', 'Verificar las condiciones para el inicio de clases.', (SELECT id FROM institucion WHERE codigo_modular = '0900010'), (SELECT id FROM ugel WHERE codigo = 'UGEL-LUCANAS'), (SELECT id FROM usuario WHERE email = 'esp.lucanas@ejemplo.pe'), date('now', '-5 hours', '-150 days'), 'EJECUTADA',
  'La institución cuenta con docentes completos y materiales distribuidos. Se observó falta de mobiliario en dos aulas.', 5, date('now', '-5 hours', '-150 days'),
  NULL, (SELECT id FROM usuario WHERE email = 'esp.lucanas@ejemplo.pe'), NULL, datetime('now', '-157 days', 'start of day', '+14 hours', '+49 minutes'), datetime('now', '-150 days', 'start of day', '+14 hours', '+0 minutes')
WHERE NOT EXISTS (SELECT 1 FROM actividad WHERE titulo = 'Monitoreo de inicio del año escolar');
INSERT INTO compromiso (actividad_id, descripcion, responsable, fecha_limite, cumplido, cumplido_en)
SELECT a.id, 'Gestionar mobiliario para las aulas de 1.° A y 1.° B', 'Director', date('now', '-5 hours', '-120 days'), 1, datetime('now', '-122 days', 'start of day', '+14 hours', '+4 minutes')
FROM actividad a WHERE a.titulo = 'Monitoreo de inicio del año escolar'
  AND NOT EXISTS (SELECT 1 FROM compromiso c WHERE c.actividad_id = a.id AND c.descripcion = 'Gestionar mobiliario para las aulas de 1.° A y 1.° B');

-- Actividad: Supervisión de infraestructura del pabellón B
INSERT INTO actividad (tipo, titulo, objetivo, institucion_id, ugel_id, responsable_id, fecha_programada, estado, resultados,
  participantes, fecha_ejecucion, motivo_cancelacion, creado_por, solicitud_id, creado_en, actualizado_en)
SELECT 'VISITA', 'Supervisión de infraestructura del pabellón B', 'Evaluar los daños reportados en el techo.', (SELECT id FROM institucion WHERE codigo_modular = '0900002'), (SELECT id FROM ugel WHERE codigo = 'UGEL-HUAMANGA'), (SELECT id FROM usuario WHERE email = 'esp.huamanga@ejemplo.pe'), date('now', '-5 hours', '-116 days'), 'EJECUTADA',
  'Se confirmaron filtraciones en tres aulas por planchas rotas. Se recomendó el cambio de 14 planchas y la limpieza de canaletas.', 3, date('now', '-5 hours', '-116 days'),
  NULL, (SELECT id FROM usuario WHERE email = 'esp.huamanga@ejemplo.pe'), (SELECT id FROM solicitud WHERE asunto = 'Filtraciones en el techo del pabellón B'), datetime('now', '-123 days', 'start of day', '+14 hours', '+11 minutes'), datetime('now', '-116 days', 'start of day', '+14 hours', '+12 minutes')
WHERE NOT EXISTS (SELECT 1 FROM actividad WHERE titulo = 'Supervisión de infraestructura del pabellón B');
INSERT INTO compromiso (actividad_id, descripcion, responsable, fecha_limite, cumplido, cumplido_en)
SELECT a.id, 'Mantener limpias las canaletas antes de la temporada de lluvias', 'Personal de servicio', date('now', '-5 hours', '-100 days'), 1, datetime('now', '-102 days', 'start of day', '+14 hours', '+14 minutes')
FROM actividad a WHERE a.titulo = 'Supervisión de infraestructura del pabellón B'
  AND NOT EXISTS (SELECT 1 FROM compromiso c WHERE c.actividad_id = a.id AND c.descripcion = 'Mantener limpias las canaletas antes de la temporada de lluvias');

-- Actividad: Fortalecimiento de capacidades en convivencia escolar
INSERT INTO actividad (tipo, titulo, objetivo, institucion_id, ugel_id, responsable_id, fecha_programada, estado, resultados,
  participantes, fecha_ejecucion, motivo_cancelacion, creado_por, solicitud_id, creado_en, actualizado_en)
SELECT 'CAPACITACION', 'Fortalecimiento de capacidades en convivencia escolar', 'Brindar estrategias para la prevención de la violencia escolar.', NULL, (SELECT id FROM ugel WHERE codigo = 'UGEL-HUAMANGA'), (SELECT id FROM usuario WHERE email = 'esp.huamanga@ejemplo.pe'), date('now', '-5 hours', '-95 days'), 'EJECUTADA',
  'Participaron 38 directores y coordinadores de tutoría. Se compartieron protocolos de atención de casos y el uso del portal SíseVe.', 38, date('now', '-5 hours', '-95 days'),
  NULL, (SELECT id FROM usuario WHERE email = 'esp.huamanga@ejemplo.pe'), NULL, datetime('now', '-102 days', 'start of day', '+14 hours', '+14 minutes'), datetime('now', '-95 days', 'start of day', '+14 hours', '+15 minutes')
WHERE NOT EXISTS (SELECT 1 FROM actividad WHERE titulo = 'Fortalecimiento de capacidades en convivencia escolar');
INSERT INTO compromiso (actividad_id, descripcion, responsable, fecha_limite, cumplido, cumplido_en)
SELECT a.id, 'Actualizar las normas de convivencia de cada institución', 'Directores', date('now', '-5 hours', '-60 days'), 1, datetime('now', '-62 days', 'start of day', '+14 hours', '+34 minutes')
FROM actividad a WHERE a.titulo = 'Fortalecimiento de capacidades en convivencia escolar'
  AND NOT EXISTS (SELECT 1 FROM compromiso c WHERE c.actividad_id = a.id AND c.descripcion = 'Actualizar las normas de convivencia de cada institución');

-- Actividad: Monitoreo de la práctica pedagógica
INSERT INTO actividad (tipo, titulo, objetivo, institucion_id, ugel_id, responsable_id, fecha_programada, estado, resultados,
  participantes, fecha_ejecucion, motivo_cancelacion, creado_por, solicitud_id, creado_en, actualizado_en)
SELECT 'VISITA', 'Monitoreo de la práctica pedagógica', 'Observar sesiones de aprendizaje y brindar retroalimentación.', (SELECT id FROM institucion WHERE codigo_modular = '0900001'), (SELECT id FROM ugel WHERE codigo = 'UGEL-HUAMANGA'), (SELECT id FROM usuario WHERE email = 'esp.huamanga@ejemplo.pe'), date('now', '-5 hours', '-60 days'), 'EJECUTADA',
  'Se observaron 6 sesiones de aprendizaje; 4 docentes aplican adecuadamente la evaluación formativa.', 8, date('now', '-5 hours', '-60 days'),
  NULL, (SELECT id FROM usuario WHERE email = 'esp.huamanga@ejemplo.pe'), NULL, datetime('now', '-67 days', 'start of day', '+14 hours', '+19 minutes'), datetime('now', '-60 days', 'start of day', '+14 hours', '+20 minutes')
WHERE NOT EXISTS (SELECT 1 FROM actividad WHERE titulo = 'Monitoreo de la práctica pedagógica');
INSERT INTO compromiso (actividad_id, descripcion, responsable, fecha_limite, cumplido, cumplido_en)
SELECT a.id, 'Elaborar un plan de mejora de la evaluación formativa', 'Directora', date('now', '-5 hours', '-30 days'), 1, datetime('now', '-32 days', 'start of day', '+14 hours', '+24 minutes')
FROM actividad a WHERE a.titulo = 'Monitoreo de la práctica pedagógica'
  AND NOT EXISTS (SELECT 1 FROM compromiso c WHERE c.actividad_id = a.id AND c.descripcion = 'Elaborar un plan de mejora de la evaluación formativa');
INSERT INTO compromiso (actividad_id, descripcion, responsable, fecha_limite, cumplido, cumplido_en)
SELECT a.id, 'Socializar los resultados en jornada de reflexión', 'Equipo directivo', date('now', '-5 hours', '-45 days'), 1, datetime('now', '-47 days', 'start of day', '+14 hours', '+29 minutes')
FROM actividad a WHERE a.titulo = 'Monitoreo de la práctica pedagógica'
  AND NOT EXISTS (SELECT 1 FROM compromiso c WHERE c.actividad_id = a.id AND c.descripcion = 'Socializar los resultados en jornada de reflexión');

-- Actividad: Taller de planificación curricular por competencias
INSERT INTO actividad (tipo, titulo, objetivo, institucion_id, ugel_id, responsable_id, fecha_programada, estado, resultados,
  participantes, fecha_ejecucion, motivo_cancelacion, creado_por, solicitud_id, creado_en, actualizado_en)
SELECT 'CAPACITACION', 'Taller de planificación curricular por competencias', 'Fortalecer la elaboración de unidades didácticas.', NULL, (SELECT id FROM ugel WHERE codigo = 'UGEL-HUAMANGA'), (SELECT id FROM usuario WHERE email = 'esp.huamanga2@ejemplo.pe'), date('now', '-5 hours', '-40 days'), 'EJECUTADA',
  'Asistieron 45 docentes de primaria. Cada participante elaboró el borrador de una unidad didáctica.', 45, date('now', '-5 hours', '-40 days'),
  NULL, (SELECT id FROM usuario WHERE email = 'esp.huamanga2@ejemplo.pe'), NULL, datetime('now', '-47 days', 'start of day', '+14 hours', '+29 minutes'), datetime('now', '-40 days', 'start of day', '+14 hours', '+30 minutes')
WHERE NOT EXISTS (SELECT 1 FROM actividad WHERE titulo = 'Taller de planificación curricular por competencias');
INSERT INTO compromiso (actividad_id, descripcion, responsable, fecha_limite, cumplido, cumplido_en)
SELECT a.id, 'Remitir las unidades didácticas revisadas', 'Directores', date('now', '-5 hours', '-10 days'), 0, NULL
FROM actividad a WHERE a.titulo = 'Taller de planificación curricular por competencias'
  AND NOT EXISTS (SELECT 1 FROM compromiso c WHERE c.actividad_id = a.id AND c.descripcion = 'Remitir las unidades didácticas revisadas');
INSERT INTO compromiso (actividad_id, descripcion, responsable, fecha_limite, cumplido, cumplido_en)
SELECT a.id, 'Replicar el taller en las instituciones', 'Directores', date('now', '-5 hours', '+20 days'), 0, NULL
FROM actividad a WHERE a.titulo = 'Taller de planificación curricular por competencias'
  AND NOT EXISTS (SELECT 1 FROM compromiso c WHERE c.actividad_id = a.id AND c.descripcion = 'Replicar el taller en las instituciones');

-- Actividad: Reunión de coordinación con directores de Huanta
INSERT INTO actividad (tipo, titulo, objetivo, institucion_id, ugel_id, responsable_id, fecha_programada, estado, resultados,
  participantes, fecha_ejecucion, motivo_cancelacion, creado_por, solicitud_id, creado_en, actualizado_en)
SELECT 'REUNION', 'Reunión de coordinación con directores de Huanta', 'Coordinar el cierre del año escolar.', NULL, (SELECT id FROM ugel WHERE codigo = 'UGEL-HUANTA'), (SELECT id FROM usuario WHERE email = 'esp.huanta@ejemplo.pe'), date('now', '-5 hours', '-25 days'), 'EJECUTADA',
  'Se acordó el cronograma de entrega de actas y de la clausura del año escolar.', 22, date('now', '-5 hours', '-25 days'),
  NULL, (SELECT id FROM usuario WHERE email = 'esp.huanta@ejemplo.pe'), NULL, datetime('now', '-32 days', 'start of day', '+14 hours', '+24 minutes'), datetime('now', '-25 days', 'start of day', '+14 hours', '+25 minutes')
WHERE NOT EXISTS (SELECT 1 FROM actividad WHERE titulo = 'Reunión de coordinación con directores de Huanta');
INSERT INTO compromiso (actividad_id, descripcion, responsable, fecha_limite, cumplido, cumplido_en)
SELECT a.id, 'Actualizar la nómina de matrícula en el SIAGIE', 'Directores', date('now', '-5 hours', '-5 days'), 1, datetime('now', '-7 days', 'start of day', '+14 hours', '+49 minutes')
FROM actividad a WHERE a.titulo = 'Reunión de coordinación con directores de Huanta'
  AND NOT EXISTS (SELECT 1 FROM compromiso c WHERE c.actividad_id = a.id AND c.descripcion = 'Actualizar la nómina de matrícula en el SIAGIE');

-- Actividad: Asistencia técnica en gestión del riesgo de desastres
INSERT INTO actividad (tipo, titulo, objetivo, institucion_id, ugel_id, responsable_id, fecha_programada, estado, resultados,
  participantes, fecha_ejecucion, motivo_cancelacion, creado_por, solicitud_id, creado_en, actualizado_en)
SELECT 'ASISTENCIA_TECNICA', 'Asistencia técnica en gestión del riesgo de desastres', 'Apoyar la actualización del plan de gestión del riesgo.', (SELECT id FROM institucion WHERE codigo_modular = '0900007'), (SELECT id FROM ugel WHERE codigo = 'UGEL-HUANTA'), (SELECT id FROM usuario WHERE email = 'esp.huanta@ejemplo.pe'), date('now', '-5 hours', '-15 days'), 'EJECUTADA',
  'Se revisó el plan de gestión del riesgo y se identificaron las zonas seguras tras el deslizamiento.', 12, date('now', '-5 hours', '-15 days'),
  NULL, (SELECT id FROM usuario WHERE email = 'esp.huanta@ejemplo.pe'), (SELECT id FROM solicitud WHERE asunto = 'Deslizamiento afectó el cerco perimétrico'), datetime('now', '-22 days', 'start of day', '+14 hours', '+4 minutes'), datetime('now', '-15 days', 'start of day', '+14 hours', '+5 minutes')
WHERE NOT EXISTS (SELECT 1 FROM actividad WHERE titulo = 'Asistencia técnica en gestión del riesgo de desastres');
INSERT INTO compromiso (actividad_id, descripcion, responsable, fecha_limite, cumplido, cumplido_en)
SELECT a.id, 'Actualizar el plan de gestión del riesgo de desastres', 'Director', date('now', '-5 hours', '+15 days'), 0, NULL
FROM actividad a WHERE a.titulo = 'Asistencia técnica en gestión del riesgo de desastres'
  AND NOT EXISTS (SELECT 1 FROM compromiso c WHERE c.actividad_id = a.id AND c.descripcion = 'Actualizar el plan de gestión del riesgo de desastres');
INSERT INTO compromiso (actividad_id, descripcion, responsable, fecha_limite, cumplido, cumplido_en)
SELECT a.id, 'Realizar un simulacro de sismo', 'Comisión de gestión del riesgo', date('now', '-5 hours', '-3 days'), 0, NULL
FROM actividad a WHERE a.titulo = 'Asistencia técnica en gestión del riesgo de desastres'
  AND NOT EXISTS (SELECT 1 FROM compromiso c WHERE c.actividad_id = a.id AND c.descripcion = 'Realizar un simulacro de sismo');

-- Actividad: Visita de verificación de materiales
INSERT INTO actividad (tipo, titulo, objetivo, institucion_id, ugel_id, responsable_id, fecha_programada, estado, resultados,
  participantes, fecha_ejecucion, motivo_cancelacion, creado_por, solicitud_id, creado_en, actualizado_en)
SELECT 'VISITA', 'Visita de verificación de materiales', 'Verificar la recepción de cuadernos de trabajo.', (SELECT id FROM institucion WHERE codigo_modular = '0900003'), (SELECT id FROM ugel WHERE codigo = 'UGEL-HUAMANGA'), (SELECT id FROM usuario WHERE email = 'esp.huamanga2@ejemplo.pe'), date('now', '-5 hours', '-12 days'), 'CANCELADA',
  NULL, NULL, NULL,
  'El paro de transportistas impidió el traslado; se reprogramará.', (SELECT id FROM usuario WHERE email = 'esp.huamanga2@ejemplo.pe'), NULL, datetime('now', '-19 days', 'start of day', '+14 hours', '+33 minutes'), datetime('now', '-12 days', 'start of day', '+14 hours', '+34 minutes')
WHERE NOT EXISTS (SELECT 1 FROM actividad WHERE titulo = 'Visita de verificación de materiales');

-- Actividad: Monitoreo de servicios higiénicos
INSERT INTO actividad (tipo, titulo, objetivo, institucion_id, ugel_id, responsable_id, fecha_programada, estado, resultados,
  participantes, fecha_ejecucion, motivo_cancelacion, creado_por, solicitud_id, creado_en, actualizado_en)
SELECT 'VISITA', 'Monitoreo de servicios higiénicos', 'Verificar el avance de la reparación de servicios higiénicos.', (SELECT id FROM institucion WHERE codigo_modular = '0900006'), (SELECT id FROM ugel WHERE codigo = 'UGEL-HUANTA'), (SELECT id FROM usuario WHERE email = 'esp.huanta@ejemplo.pe'), date('now', '-5 hours', '-3 days'), 'PROGRAMADA',
  NULL, NULL, NULL,
  NULL, (SELECT id FROM usuario WHERE email = 'esp.huanta@ejemplo.pe'), (SELECT id FROM solicitud WHERE asunto = 'Servicios higiénicos inoperativos en el nivel secundario'), datetime('now', '-10 days', 'start of day', '+14 hours', '+20 minutes'), datetime('now', '-10 days', 'start of day', '+14 hours', '+20 minutes')
WHERE NOT EXISTS (SELECT 1 FROM actividad WHERE titulo = 'Monitoreo de servicios higiénicos');

-- Actividad: Acompañamiento a docente de Matemática
INSERT INTO actividad (tipo, titulo, objetivo, institucion_id, ugel_id, responsable_id, fecha_programada, estado, resultados,
  participantes, fecha_ejecucion, motivo_cancelacion, creado_por, solicitud_id, creado_en, actualizado_en)
SELECT 'VISITA', 'Acompañamiento a docente de Matemática', 'Acompañar al docente recién adjudicado en 3.° grado.', (SELECT id FROM institucion WHERE codigo_modular = '0900010'), (SELECT id FROM ugel WHERE codigo = 'UGEL-LUCANAS'), (SELECT id FROM usuario WHERE email = 'esp.lucanas@ejemplo.pe'), date('now', '-5 hours', '+3 days'), 'PROGRAMADA',
  NULL, NULL, NULL,
  NULL, (SELECT id FROM usuario WHERE email = 'esp.lucanas@ejemplo.pe'), (SELECT id FROM solicitud WHERE asunto = 'Aula de 3.° grado sin docente de Matemática'), datetime('now', '-7 days', 'start of day', '+14 hours', '+49 minutes'), datetime('now', '-7 days', 'start of day', '+14 hours', '+49 minutes')
WHERE NOT EXISTS (SELECT 1 FROM actividad WHERE titulo = 'Acompañamiento a docente de Matemática');

-- Actividad: Asistencia técnica en evaluación formativa
INSERT INTO actividad (tipo, titulo, objetivo, institucion_id, ugel_id, responsable_id, fecha_programada, estado, resultados,
  participantes, fecha_ejecucion, motivo_cancelacion, creado_por, solicitud_id, creado_en, actualizado_en)
SELECT 'ASISTENCIA_TECNICA', 'Asistencia técnica en evaluación formativa', 'Orientar en el uso de rúbricas en el nivel inicial.', (SELECT id FROM institucion WHERE codigo_modular = '0900003'), (SELECT id FROM ugel WHERE codigo = 'UGEL-HUAMANGA'), (SELECT id FROM usuario WHERE email = 'esp.huamanga2@ejemplo.pe'), date('now', '-5 hours', '+5 days'), 'PROGRAMADA',
  NULL, NULL, NULL,
  NULL, (SELECT id FROM usuario WHERE email = 'esp.huamanga2@ejemplo.pe'), NULL, datetime('now', '-7 days', 'start of day', '+14 hours', '+49 minutes'), datetime('now', '-7 days', 'start of day', '+14 hours', '+49 minutes')
WHERE NOT EXISTS (SELECT 1 FROM actividad WHERE titulo = 'Asistencia técnica en evaluación formativa');

-- Actividad: Reunión regional de especialistas de UGEL
INSERT INTO actividad (tipo, titulo, objetivo, institucion_id, ugel_id, responsable_id, fecha_programada, estado, resultados,
  participantes, fecha_ejecucion, motivo_cancelacion, creado_por, solicitud_id, creado_en, actualizado_en)
SELECT 'REUNION', 'Reunión regional de especialistas de UGEL', 'Evaluar el cumplimiento de metas del año 2026.', NULL, NULL, (SELECT id FROM usuario WHERE email = 'drea.planificacion@ejemplo.pe'), date('now', '-5 hours', '+7 days'), 'PROGRAMADA',
  NULL, NULL, NULL,
  NULL, (SELECT id FROM usuario WHERE email = 'drea.planificacion@ejemplo.pe'), NULL, datetime('now', '-7 days', 'start of day', '+14 hours', '+49 minutes'), datetime('now', '-7 days', 'start of day', '+14 hours', '+49 minutes')
WHERE NOT EXISTS (SELECT 1 FROM actividad WHERE titulo = 'Reunión regional de especialistas de UGEL');

-- Actividad: Taller de uso pedagógico de las tabletas
INSERT INTO actividad (tipo, titulo, objetivo, institucion_id, ugel_id, responsable_id, fecha_programada, estado, resultados,
  participantes, fecha_ejecucion, motivo_cancelacion, creado_por, solicitud_id, creado_en, actualizado_en)
SELECT 'CAPACITACION', 'Taller de uso pedagógico de las tabletas', 'Integrar las tabletas en las sesiones de aprendizaje.', (SELECT id FROM institucion WHERE codigo_modular = '0900010'), (SELECT id FROM ugel WHERE codigo = 'UGEL-LUCANAS'), (SELECT id FROM usuario WHERE email = 'esp.lucanas@ejemplo.pe'), date('now', '-5 hours', '+10 days'), 'PROGRAMADA',
  NULL, NULL, NULL,
  NULL, (SELECT id FROM usuario WHERE email = 'esp.lucanas@ejemplo.pe'), NULL, datetime('now', '-7 days', 'start of day', '+14 hours', '+49 minutes'), datetime('now', '-7 days', 'start of day', '+14 hours', '+49 minutes')
WHERE NOT EXISTS (SELECT 1 FROM actividad WHERE titulo = 'Taller de uso pedagógico de las tabletas');

-- Actividad: Acompañamiento en planificación curricular de Comunicación
INSERT INTO actividad (tipo, titulo, objetivo, institucion_id, ugel_id, responsable_id, fecha_programada, estado, resultados,
  participantes, fecha_ejecucion, motivo_cancelacion, creado_por, solicitud_id, creado_en, actualizado_en)
SELECT 'VISITA', 'Acompañamiento en planificación curricular de Comunicación', 'Atender el pedido de acompañamiento de la institución.', (SELECT id FROM institucion WHERE codigo_modular = '0900001'), (SELECT id FROM ugel WHERE codigo = 'UGEL-HUAMANGA'), (SELECT id FROM usuario WHERE email = 'esp.huamanga@ejemplo.pe'), date('now', '-5 hours', '+6 days'), 'PROGRAMADA',
  NULL, NULL, NULL,
  NULL, (SELECT id FROM usuario WHERE email = 'esp.huamanga@ejemplo.pe'), (SELECT id FROM solicitud WHERE asunto = 'Acompañamiento en planificación curricular del área de Comunicación'), datetime('now', '-7 days', 'start of day', '+14 hours', '+49 minutes'), datetime('now', '-7 days', 'start of day', '+14 hours', '+49 minutes')
WHERE NOT EXISTS (SELECT 1 FROM actividad WHERE titulo = 'Acompañamiento en planificación curricular de Comunicación');

