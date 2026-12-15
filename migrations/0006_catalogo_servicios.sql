-- Spec 04: catálogo de servicios. El servicio decide el tipo de pedido, quién lo atiende
-- primero (UGEL o DREA), su prioridad por defecto y el plazo en días hábiles.
ALTER TABLE servicio ADD COLUMN tipo TEXT NOT NULL DEFAULT 'SOLICITUD'
  CHECK (tipo IN ('SOLICITUD','CONSULTA','QUEJA','INCIDENCIA'));
ALTER TABLE servicio ADD COLUMN instancia TEXT NOT NULL DEFAULT 'UGEL'
  CHECK (instancia IN ('UGEL','DREA'));
ALTER TABLE servicio ADD COLUMN prioridad TEXT NOT NULL DEFAULT 'MEDIA'
  CHECK (prioridad IN ('BAJA','MEDIA','ALTA','CRITICA'));
ALTER TABLE servicio ADD COLUMN actualizado_en TEXT;

CREATE UNIQUE INDEX uq_servicio_nombre ON servicio(lower(nombre));
CREATE INDEX idx_servicio_activo ON servicio(activo, tipo);
