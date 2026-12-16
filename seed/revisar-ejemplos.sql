-- Vista previa de lo que borraría seed/limpiar-ejemplos.sql. SOLO LECTURA: no modifica nada.
--
-- Los datos de ejemplo se reconocen por:
--   - instituciones con código modular 0900001 a 0900011
--   - usuarios con correo @ejemplo.pe
--   - solicitudes de esas instituciones o de esos usuarios
--   - actividades de esas instituciones, usuarios o solicitudes
--
-- Uso: npx wrangler d1 execute drea-db --remote --file=seed/revisar-ejemplos.sql

-- 1) Cuántas filas se borrarían en cada tabla (una columna por tabla)
WITH
  ej_inst AS (SELECT id FROM institucion WHERE codigo_modular BETWEEN '0900001' AND '0900011'),
  ej_usr  AS (SELECT id FROM usuario WHERE email LIKE '%@ejemplo.pe'),
  ej_sol  AS (SELECT id FROM solicitud
              WHERE institucion_id IN (SELECT id FROM ej_inst) OR solicitante_id IN (SELECT id FROM ej_usr)),
  ej_act  AS (SELECT id FROM actividad
              WHERE institucion_id IN (SELECT id FROM ej_inst) OR responsable_id IN (SELECT id FROM ej_usr)
                 OR creado_por IN (SELECT id FROM ej_usr) OR solicitud_id IN (SELECT id FROM ej_sol))
SELECT
  (SELECT count(*) FROM ej_inst) AS institucion,
  (SELECT count(*) FROM ej_usr) AS usuario,
  (SELECT count(*) FROM ej_sol) AS solicitud,
  (SELECT count(*) FROM solicitud_historial
    WHERE solicitud_id IN (SELECT id FROM ej_sol) OR usuario_id IN (SELECT id FROM ej_usr)) AS solicitud_historial,
  (SELECT count(*) FROM ej_act) AS actividad,
  (SELECT count(*) FROM compromiso WHERE actividad_id IN (SELECT id FROM ej_act)) AS compromiso,
  (SELECT count(*) FROM evidencia
    WHERE solicitud_id IN (SELECT id FROM ej_sol) OR actividad_id IN (SELECT id FROM ej_act)
       OR subido_por IN (SELECT id FROM ej_usr)) AS evidencia,
  (SELECT count(*) FROM notificacion
    WHERE usuario_id IN (SELECT id FROM ej_usr) OR solicitud_id IN (SELECT id FROM ej_sol)) AS notificacion,
  (SELECT count(*) FROM asistente_mensaje WHERE usuario_id IN (SELECT id FROM ej_usr)) AS asistente_mensaje,
  (SELECT count(*) FROM asistente_uso WHERE usuario_id IN (SELECT id FROM ej_usr)) AS asistente_uso,
  (SELECT count(*) FROM auditoria
    WHERE usuario_id IN (SELECT id FROM ej_usr)
       OR (entidad = 'institucion' AND entidad_id IN (SELECT id FROM ej_inst))
       OR (entidad = 'usuario' AND entidad_id IN (SELECT id FROM ej_usr))
       OR (entidad = 'solicitud' AND entidad_id IN (SELECT id FROM ej_sol))
       OR (entidad = 'actividad' AND entidad_id IN (SELECT id FROM ej_act))) AS auditoria;

-- 2) Datos REALES que tocan datos de ejemplo. La limpieza no los borra: les quita
--    la referencia (queda en NULL). Revísalos antes de limpiar; lo normal es que no haya ninguno.
SELECT 'usuario real asignado a una institución de ejemplo' AS aviso, u.id, u.email AS detalle
FROM usuario u
WHERE u.email NOT LIKE '%@ejemplo.pe'
  AND u.institucion_id IN (SELECT id FROM institucion WHERE codigo_modular BETWEEN '0900001' AND '0900011');

SELECT 'solicitud real con responsable de ejemplo' AS aviso, s.id, s.codigo AS detalle
FROM solicitud s
WHERE s.responsable_id IN (SELECT id FROM usuario WHERE email LIKE '%@ejemplo.pe')
  AND s.institucion_id NOT IN (SELECT id FROM institucion WHERE codigo_modular BETWEEN '0900001' AND '0900011')
  AND s.solicitante_id NOT IN (SELECT id FROM usuario WHERE email LIKE '%@ejemplo.pe');

SELECT 'solicitud de acceso vinculada a un usuario de ejemplo' AS aviso, a.id, a.email AS detalle
FROM solicitud_acceso a
WHERE a.usuario_id IN (SELECT id FROM usuario WHERE email LIKE '%@ejemplo.pe')
   OR a.revisado_por IN (SELECT id FROM usuario WHERE email LIKE '%@ejemplo.pe');

-- 3) Archivos en R2 que quedarían huérfanos (borrarlos aparte del bucket de evidencias)
WITH
  ej_inst AS (SELECT id FROM institucion WHERE codigo_modular BETWEEN '0900001' AND '0900011'),
  ej_usr  AS (SELECT id FROM usuario WHERE email LIKE '%@ejemplo.pe'),
  ej_sol  AS (SELECT id FROM solicitud
              WHERE institucion_id IN (SELECT id FROM ej_inst) OR solicitante_id IN (SELECT id FROM ej_usr)),
  ej_act  AS (SELECT id FROM actividad
              WHERE institucion_id IN (SELECT id FROM ej_inst) OR responsable_id IN (SELECT id FROM ej_usr)
                 OR creado_por IN (SELECT id FROM ej_usr) OR solicitud_id IN (SELECT id FROM ej_sol))
SELECT e.r2_key, e.nombre
FROM evidencia e
WHERE e.solicitud_id IN (SELECT id FROM ej_sol)
   OR e.actividad_id IN (SELECT id FROM ej_act)
   OR e.subido_por IN (SELECT id FROM ej_usr);
