-- Spec 08: evidencias en R2.
ALTER TABLE evidencia ADD COLUMN descripcion TEXT;
CREATE INDEX idx_evidencia_solicitud ON evidencia(solicitud_id);
CREATE INDEX idx_evidencia_actividad ON evidencia(actividad_id);
