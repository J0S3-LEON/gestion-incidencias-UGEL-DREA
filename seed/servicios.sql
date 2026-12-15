-- Catálogo inicial de ejemplo (spec 04). INSERT OR IGNORE: no duplica servicios con el mismo nombre.
-- Requisitos: uno por línea. Plazos en días hábiles.
INSERT OR IGNORE INTO servicio (nombre, descripcion, requisitos, plazo_dias, tipo, instancia, prioridad, area_id) VALUES
 ('Constancia de trabajo', 'Documento que acredita el tiempo de servicio del personal docente o administrativo.',
  'Solicitud dirigida al director de la UGEL' || char(10) || 'Copia de DNI' || char(10) || 'Última boleta de pago',
  5, 'SOLICITUD', 'UGEL', 'MEDIA', (SELECT id FROM area WHERE nombre = 'Administración')),
 ('Certificado de estudios', 'Duplicado del certificado de estudios de educación básica.',
  'Solicitud con datos del estudiante' || char(10) || 'Copia de DNI' || char(10) || 'Año y nombre de la institución donde estudió',
  10, 'SOLICITUD', 'UGEL', 'MEDIA', (SELECT id FROM area WHERE nombre = 'Gestión Institucional')),
 ('Licencia del personal', 'Licencia con o sin goce de remuneraciones para personal de la institución.',
  'Solicitud firmada' || char(10) || 'Documento que sustente el motivo (certificado médico, citación, etc.)' || char(10) || 'Visto bueno del director',
  7, 'SOLICITUD', 'UGEL', 'MEDIA', (SELECT id FROM area WHERE nombre = 'Administración')),
 ('Asistencia técnica pedagógica', 'Acompañamiento de un especialista en planificación curricular o evaluación.',
  'Descripción de la necesidad' || char(10) || 'Grados y áreas involucradas',
  15, 'SOLICITUD', 'UGEL', 'MEDIA', (SELECT id FROM area WHERE nombre = 'Gestión Pedagógica')),
 ('Dotación de materiales educativos', 'Pedido de cuadernos de trabajo, textos o kits faltantes.',
  'Relación de materiales faltantes' || char(10) || 'Número de estudiantes por grado',
  15, 'SOLICITUD', 'UGEL', 'MEDIA', (SELECT id FROM area WHERE nombre = 'Gestión Pedagógica')),
 ('Consulta sobre normativa', 'Orientación sobre normas, directivas y resoluciones del sector.',
  'Pregunta concreta y norma relacionada, si se conoce',
  7, 'CONSULTA', 'DREA', 'BAJA', (SELECT id FROM area WHERE nombre = 'Asesoría Jurídica')),
 ('Consulta sobre escalafón y legajo', 'Información sobre el legajo personal, ascensos y récord laboral.',
  'Copia de DNI',
  7, 'CONSULTA', 'UGEL', 'BAJA', (SELECT id FROM area WHERE nombre = 'Administración')),
 ('Queja por mala atención', 'Queja por demora, trato inadecuado o falta de respuesta en un trámite.',
  'Descripción de los hechos' || char(10) || 'Fecha y oficina donde ocurrió' || char(10) || 'Código del trámite, si lo hay',
  10, 'QUEJA', 'DREA', 'ALTA', (SELECT id FROM area WHERE nombre = 'Gestión Institucional')),
 ('Reporte de infraestructura dañada', 'Daños en aulas, techos, servicios higiénicos o cercos que ponen en riesgo a los estudiantes.',
  'Descripción del daño' || char(10) || 'Fotografías' || char(10) || 'Ambientes afectados',
  10, 'INCIDENCIA', 'UGEL', 'ALTA', (SELECT id FROM area WHERE nombre = 'Infraestructura')),
 ('Emergencia por desastre natural', 'Afectación por lluvias, huaicos, sismos o heladas que impide el servicio educativo.',
  'Descripción de la afectación' || char(10) || 'Número de estudiantes afectados' || char(10) || 'Fotografías',
  2, 'INCIDENCIA', 'DREA', 'CRITICA', (SELECT id FROM area WHERE nombre = 'Infraestructura')),
 ('Falta de docente en aula', 'Plaza vacante o ausencia prolongada de un docente sin reemplazo.',
  'Grado y sección afectados' || char(10) || 'Fecha desde la que falta el docente',
  5, 'INCIDENCIA', 'UGEL', 'ALTA', (SELECT id FROM area WHERE nombre = 'Gestión Institucional')),
 ('Problemas de conectividad o equipos', 'Fallas de internet, computadoras o tabletas entregadas por el sector.',
  'Equipo o servicio afectado' || char(10) || 'Código patrimonial, si lo tiene',
  10, 'INCIDENCIA', 'UGEL', 'MEDIA', (SELECT id FROM area WHERE nombre = 'Infraestructura'));

-- Completa los datos de los servicios del seed inicial (seed.sql), que no tenían tipo ni requisitos.
UPDATE servicio SET tipo = 'CONSULTA', instancia = 'DREA', prioridad = 'BAJA'
  WHERE nombre = 'Consulta sobre normativa' AND requisitos IS NULL;
UPDATE servicio SET tipo = 'INCIDENCIA', prioridad = 'ALTA'
  WHERE nombre = 'Reporte de infraestructura dañada' AND requisitos IS NULL;
UPDATE servicio SET requisitos = 'Solicitud dirigida al director de la UGEL' || char(10) || 'Copia de DNI' || char(10) || 'Última boleta de pago'
  WHERE nombre = 'Constancia de trabajo' AND requisitos IS NULL;
