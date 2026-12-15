-- Spec 09: índices para reportes por rango de fechas.
CREATE INDEX idx_solicitud_creado_ugel ON solicitud(creado_en, ugel_id);
CREATE INDEX idx_actividad_fecha_ugel ON actividad(fecha_programada, ugel_id);
