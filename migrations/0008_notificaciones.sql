-- Spec 06: seguimiento y notificaciones.
ALTER TABLE notificacion ADD COLUMN solicitud_id INTEGER REFERENCES solicitud(id);
ALTER TABLE notificacion ADD COLUMN tipo TEXT;

CREATE INDEX idx_notificacion_recientes ON notificacion(usuario_id, creado_en);
CREATE INDEX idx_notificacion_solicitud ON notificacion(solicitud_id, tipo);
