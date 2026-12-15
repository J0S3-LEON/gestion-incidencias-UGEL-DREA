-- Spec 05: flujo de solicitudes e incidencias.
ALTER TABLE solicitud ADD COLUMN instancia TEXT NOT NULL DEFAULT 'UGEL'
  CHECK (instancia IN ('UGEL','DREA'));
ALTER TABLE solicitud ADD COLUMN respuesta TEXT;
ALTER TABLE solicitud ADD COLUMN atendido_en TEXT;

ALTER TABLE solicitud_historial ADD COLUMN accion TEXT;
ALTER TABLE solicitud_historial ADD COLUMN detalle TEXT;

CREATE INDEX idx_solicitud_bandeja ON solicitud(instancia, estado, ugel_id);
CREATE INDEX idx_solicitud_solicitante ON solicitud(solicitante_id, estado);
CREATE INDEX idx_solicitud_vencimiento ON solicitud(fecha_limite, estado);
