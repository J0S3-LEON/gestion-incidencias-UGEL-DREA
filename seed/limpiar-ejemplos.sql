-- Borra los datos de demostración que carga seed/ejemplos.sql, y todo lo que cuelga de ellos
-- (historial, comentarios, notificaciones, evidencias, compromisos, auditoría).
--
-- Los datos de ejemplo se reconocen por:
--   - instituciones con código modular 0900001 a 0900011
--   - usuarios con correo @ejemplo.pe
--   - solicitudes de esas instituciones o de esos usuarios
--   - actividades de esas instituciones, usuarios o solicitudes
--
-- No borra datos reales: si un registro real apunta a uno de ejemplo, solo se le quita la
-- referencia (queda en NULL). Mira antes la vista previa:
--   npx wrangler d1 execute drea-db --remote --file=seed/revisar-ejemplos.sql
-- y luego limpia:
--   npx wrangler d1 execute drea-db --remote --file=seed/limpiar-ejemplos.sql
--
-- D1 ejecuta el archivo de forma atómica: si algo falla, no se aplica nada.
-- Los archivos de evidencias en R2 no se borran desde SQL: la vista previa lista sus claves.
-- Se puede ejecutar más de una vez: si ya no hay datos de ejemplo, no hace nada.

-- Conjuntos de ids a borrar (tablas auxiliares, se eliminan al final)
DROP TABLE IF EXISTS _ej_inst;
DROP TABLE IF EXISTS _ej_usr;
DROP TABLE IF EXISTS _ej_sol;
DROP TABLE IF EXISTS _ej_act;

CREATE TABLE _ej_inst AS
  SELECT id FROM institucion WHERE codigo_modular BETWEEN '0900001' AND '0900011';
CREATE TABLE _ej_usr AS
  SELECT id FROM usuario WHERE email LIKE '%@ejemplo.pe';
CREATE TABLE _ej_sol AS
  SELECT id FROM solicitud
  WHERE institucion_id IN (SELECT id FROM _ej_inst) OR solicitante_id IN (SELECT id FROM _ej_usr);
CREATE TABLE _ej_act AS
  SELECT id FROM actividad
  WHERE institucion_id IN (SELECT id FROM _ej_inst) OR responsable_id IN (SELECT id FROM _ej_usr)
     OR creado_por IN (SELECT id FROM _ej_usr) OR solicitud_id IN (SELECT id FROM _ej_sol);

-- 1) Registros reales que apuntan a datos de ejemplo: se conservan, sin la referencia
UPDATE usuario SET institucion_id = NULL
WHERE id NOT IN (SELECT id FROM _ej_usr) AND institucion_id IN (SELECT id FROM _ej_inst);
UPDATE solicitud SET responsable_id = NULL
WHERE id NOT IN (SELECT id FROM _ej_sol) AND responsable_id IN (SELECT id FROM _ej_usr);
UPDATE solicitud_acceso SET usuario_id = NULL WHERE usuario_id IN (SELECT id FROM _ej_usr);
UPDATE solicitud_acceso SET revisado_por = NULL WHERE revisado_por IN (SELECT id FROM _ej_usr);

-- 2) Lo que depende de actividades y solicitudes
DELETE FROM compromiso WHERE actividad_id IN (SELECT id FROM _ej_act);
DELETE FROM evidencia
WHERE solicitud_id IN (SELECT id FROM _ej_sol) OR actividad_id IN (SELECT id FROM _ej_act)
   OR subido_por IN (SELECT id FROM _ej_usr);
DELETE FROM notificacion
WHERE usuario_id IN (SELECT id FROM _ej_usr) OR solicitud_id IN (SELECT id FROM _ej_sol);
DELETE FROM solicitud_historial
WHERE solicitud_id IN (SELECT id FROM _ej_sol) OR usuario_id IN (SELECT id FROM _ej_usr);

-- 3) Actividades y solicitudes
DELETE FROM actividad WHERE id IN (SELECT id FROM _ej_act);
DELETE FROM solicitud WHERE id IN (SELECT id FROM _ej_sol);

-- 4) Lo que depende de los usuarios
DELETE FROM asistente_mensaje WHERE usuario_id IN (SELECT id FROM _ej_usr);
DELETE FROM asistente_uso WHERE usuario_id IN (SELECT id FROM _ej_usr);
DELETE FROM auditoria
WHERE usuario_id IN (SELECT id FROM _ej_usr)
   OR (entidad = 'institucion' AND entidad_id IN (SELECT id FROM _ej_inst))
   OR (entidad = 'usuario' AND entidad_id IN (SELECT id FROM _ej_usr))
   OR (entidad = 'solicitud' AND entidad_id IN (SELECT id FROM _ej_sol))
   OR (entidad = 'actividad' AND entidad_id IN (SELECT id FROM _ej_act));

-- 5) Usuarios e instituciones de ejemplo
DELETE FROM usuario WHERE id IN (SELECT id FROM _ej_usr);
DELETE FROM institucion WHERE id IN (SELECT id FROM _ej_inst);

DROP TABLE _ej_inst;
DROP TABLE _ej_usr;
DROP TABLE _ej_sol;
DROP TABLE _ej_act;
